const Absence = require("../models/Absence");
const Employee = require("../models/Employee");
const Attendance = require("../models/Attendance");
const { detectAndSyncUnjustifiedAbsences, syncPastBusinessDays } = require("../utils/attendanceService");

const getAbsences = async (req, res) => {
  try {
    // Synchroniser en temps réel les absences de pointage non justifiées
    try {
      await detectAndSyncUnjustifiedAbsences(new Date());
      if (req.user && req.user.role === "admin") {
        await syncPastBusinessDays(25);
      }
    } catch (e) {
      console.error("Erreur sync absences non justifiées:", e.message);
    }

    const filter = {};

    // Si l'utilisateur n'est pas administrateur, il ne consulte que ses propres absences
    if (req.user && req.user.role !== "admin") {
      if (!req.user.employee) {
        return res.json([]);
      }
      filter.employee = req.user.employee;
    }

    if (req.query.type) filter.type = req.query.type;
    if (req.query.justifiee !== undefined) {
      filter.justifiee = req.query.justifiee === "true";
    }
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    if (req.query.month) {
      const [year, month] = req.query.month.split("-");
      const monthStart = new Date(Number(year), Number(month) - 1, 1);
      const monthEnd = new Date(Number(year), Number(month), 1);
      filter.date = {
        $gte: monthStart,
        $lt: monthEnd > todayEnd ? todayEnd : monthEnd,
      };
    } else {
      filter.date = { $lte: todayEnd };
    }
    const rawAbsences = await Absence.find(filter)
      .populate("employee", "matricule nom prenom email poste departement typeContrat")
      .populate("createdBy", "name email")
      .sort({ date: -1 });

    // Consolidation : si un employé a été absent le matin ET l'après-midi le même jour,
    // fusionner les deux entrées en une seule "Absence toute la journée".
    // Afficher séparément seulement s'il est absent uniquement le matin ou uniquement l'après-midi.
    const consolidatedMap = new Map();
    const finalAbsences = [];

    for (const item of rawAbsences) {
      const empId = item.employee?._id?.toString() || item.employee?.toString() || "unknown";
      const d = item.date ? new Date(item.date) : new Date();
      const dateKey = !isNaN(d.getTime())
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
        : "nodate";
      const groupKey = `${empId}_${dateKey}`;

      if (item.type === "Absence") {
        if (!consolidatedMap.has(groupKey)) {
          consolidatedMap.set(groupKey, [item]);
        } else {
          consolidatedMap.get(groupKey).push(item);
        }
      } else {
        // Retards, Télétravail, etc. sont conservés tels quels
        finalAbsences.push(item);
      }
    }

    // Traitement des absences par employé et par jour
    for (const [key, group] of consolidatedMap.entries()) {
      const hasMorning = group.some((a) => a.demiJournee === "Matin" || a.motif?.toLowerCase().includes("matin"));
      const hasAfternoon = group.some((a) => a.demiJournee === "Après-midi" || a.motif?.toLowerCase().includes("après-midi"));
      const hasFull = group.some(
        (a) => a.demiJournee === "Journée entière" || !a.demiJournee || a.motif?.toLowerCase().includes("toute la journée")
      );

      if ((hasMorning && hasAfternoon) || hasFull || group.length > 1) {
        // Fusionner en une seule entrée "Absence toute la journée"
        const primary = group[0].toObject ? group[0].toObject() : { ...group[0] };
        primary.demiJournee = "Journée entière";
        primary.motif = "Absence toute la journée";
        primary.commentaire = "Absence constatée matin et après-midi (absence toute la journée).";
        primary.justifiee = group.every((a) => a.justifiee);
        finalAbsences.push(primary);
      } else {
        const single = group[0].toObject ? group[0].toObject() : { ...group[0] };
        if (hasMorning && !hasAfternoon) {
          single.demiJournee = "Matin";
          single.motif = "Absence le matin";
        } else if (hasAfternoon && !hasMorning) {
          single.demiJournee = "Après-midi";
          single.motif = "Absence l'après-midi";
        } else {
          single.demiJournee = "Journée entière";
          single.motif = "Absence toute la journée";
        }
        finalAbsences.push(single);
      }
    }

    // Trier du plus récent au plus ancien
    finalAbsences.sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

    const validFinalAbsences = finalAbsences.filter((a) => {
      const d = a.date ? new Date(a.date) : null;
      return !d || d <= todayEnd;
    });

    res.json(validFinalAbsences);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAbsenceById = async (req, res) => {
  try {
    const absence = await Absence.findById(req.params.id)
      .populate("employee", "matricule nom prenom email poste departement typeContrat");
    if (!absence)
      return res.status(404).json({ message: "Absence introuvable" });

    // Contrôle d'accès pour les collaborateurs
    if (req.user && req.user.role !== "admin") {
      if (!req.user.employee || absence.employee._id.toString() !== req.user.employee.toString()) {
        return res.status(403).json({
          message: "Accès refusé. Vous ne pouvez consulter que vos propres absences.",
        });
      }
    }

    res.json(absence);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const createAbsence = async (req, res) => {
  try {
    const {
      employee, date, type, demiJournee, motif, justifiee,
      heureArrivee, heureDepart, retardMinutes, commentaire,
      decisionDetails
    } = req.body;

    // Validation du jour de l'incident : travail du Lundi au Vendredi, pas de samedi ni dimanche
    if (date) {
      const d = new Date(date);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      if (d > todayEnd) {
        return res.status(400).json({
          message: "Impossible d'enregistrer une absence ou un retard pour une date future. Les absences planifiées doivent faire l'objet d'une demande de congé.",
        });
      }
      const day = d.getDay();
      if (day === 0 || day === 6) {
        return res.status(400).json({
          message: "Impossible d'enregistrer une absence pour le samedi ou le dimanche : l'entreprise travaille uniquement du lundi au vendredi.",
        });
      }
    }

    const existingEmployee = await Employee.findById(employee);
    if (!existingEmployee)
      return res.status(404).json({ message: "Employé introuvable" });

    const absenceData = {
      employee,
      date,
      type: type || "Absence",
      demiJournee: demiJournee || "Journée entière",
      motif,
      justifiee: !!justifiee,
      heureArrivee: heureArrivee || "",
      heureDepart: heureDepart || "",
      retardMinutes: Number(retardMinutes) || 0,
      commentaire: commentaire || "",
      createdBy: req.user._id,
    };

    if (justifiee && decisionDetails) {
      absenceData.decisionRH = {
        mode: decisionDetails.mode || "Tolérance exceptionnelle",
        note: decisionDetails.note || "",
        decidePar: req.user._id,
        decideAt: new Date(),
        notifieEmploye: false,
        notifieAt: null,
      };
    }

    const absence = await Absence.create(absenceData);
    const result = await Absence.findById(absence._id)
      .populate("employee", "matricule nom prenom email poste departement typeContrat");

    // Synchronisation avec Attendance en cas d'absence créée régularisée
    if (justifiee && result.employee?._id) {
      const dayStart = new Date(result.date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(result.date);
      dayEnd.setHours(23, 59, 59, 999);

      await Attendance.updateMany(
        { employee: result.employee._id, date: { $gte: dayStart, $lte: dayEnd } },
        {
          $set: {
            isRegularized: true,
            presenceStatus: "Régularisé",
            "regularizationDetails.reason": result.commentaire || "Justifié par décision RH",
            "regularizationDetails.approvedAt": new Date(),
            "regularizationDetails.approvedBy": req.user._id,
          },
        }
      );
    }

    // Transmission de la décision à l'employé concerné en précisant pour quelle absence
    if (justifiee && result.employee?._id) {
      try {
        const User = require("../models/User");
        const employeeUser = await User.findOne({
          $or: [
            { employee: result.employee._id },
            { email: result.employee.email?.toLowerCase() },
          ],
        });

        if (employeeUser) {
          const absenceDate = result.date
            ? new Date(result.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : "N/A";
          const detailType = result.type === "Retard"
            ? "retard de " + (result.retardMinutes || 0) + " min"
            : result.demiJournee && result.demiJournee !== "Journée entière"
            ? "absence (" + result.demiJournee.toLowerCase() + ")"
            : "absence de la journée";

          const mode = decisionDetails?.mode || "Tolérance exceptionnelle";
          const noteText = decisionDetails?.note ? " Note RH : « " + decisionDetails.note + " »" : "";
          const message = "Décision RH sur votre " + detailType + " du " + absenceDate + " : Mode retenu : « " + mode + " »." + noteText;

          if (Array.isArray(employeeUser.notifications)) {
            employeeUser.notifications.push({
              type: "decision_rh",
              message,
              absenceId: result._id,
              lu: false,
              createdAt: new Date(),
            });
            await employeeUser.save();
          }

          await Absence.findByIdAndUpdate(result._id, {
            "decisionRH.notifieEmploye": true,
            "decisionRH.notifieAt": new Date(),
          });
        }
      } catch (notifErr) {
        console.error("Erreur notification employé (createAbsence):", notifErr.message);
      }
    }

    res.status(201).json({
      message: "Absence enregistrée avec succès",
      absence: result
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const updateAbsence = async (req, res) => {
  try {
    const ALLOWED_FIELDS = [
      "date", "type", "motif", "justifiee",
      "heureArrivee", "heureDepart", "retardMinutes",
      "commentaire", "justificatifUrl"
    ];
    const updateData = {};
    ALLOWED_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) updateData[field] = req.body[field];
    });
    if (updateData.retardMinutes !== undefined) {
      updateData.retardMinutes = Number(updateData.retardMinutes) || 0;
    }

    if (updateData.date) {
      const d = new Date(updateData.date);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      if (d > todayEnd) {
        return res.status(400).json({
          message: "Impossible d'enregistrer une absence ou un retard pour une date future. Les absences planifiées doivent faire l'objet d'une demande de congé.",
        });
      }
      const day = d.getDay();
      if (day === 0 || day === 6) {
        return res.status(400).json({
          message: "Impossible d'enregistrer une absence pour le samedi ou le dimanche : l'entreprise travaille uniquement du lundi au vendredi.",
        });
      }
    }

    // Si la décision RH est transmise, on l'enregistre dans le sous-document
    const { notifyEmployee, decisionDetails } = req.body;
    if (updateData.justifiee === true && decisionDetails) {
      updateData.decisionRH = {
        mode: decisionDetails.mode || "",
        note: decisionDetails.note || "",
        decidePar: req.user._id,
        decideAt: new Date(),
        notifieEmploye: false,
        notifieAt: null,
      };
    }

    const absence = await Absence.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate("employee", "matricule nom prenom email poste departement typeContrat");
    if (!absence)
      return res.status(404).json({ message: "Absence introuvable" });

    // Synchronisation avec Attendance en cas de régularisation / justification par RH
    if (updateData.justifiee === true && absence.employee?._id) {
      const dayStart = new Date(absence.date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(absence.date);
      dayEnd.setHours(23, 59, 59, 999);

      await Attendance.updateMany(
        { employee: absence.employee._id, date: { $gte: dayStart, $lte: dayEnd } },
        {
          $set: {
            isRegularized: true,
            presenceStatus: "Régularisé",
            "regularizationDetails.reason": updateData.commentaire || "Justifié par décision RH",
            "regularizationDetails.approvedAt": new Date(),
            "regularizationDetails.approvedBy": req.user._id,
          },
        }
      );
    }

    // Créer une notification interne pour l'employé si demandé
    if (notifyEmployee && absence.employee?._id && decisionDetails) {
      try {
        // Chercher le User lié à l'employé
        const User = require("../models/User");
        const employeeUser = await User.findOne({
          $or: [
            { employee: absence.employee._id },
            { email: absence.employee.email?.toLowerCase() },
          ],
        });
        if (employeeUser) {
          const absenceDate = absence.date
            ? new Date(absence.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : "N/A";
          const detailType = absence.type === "Retard"
            ? `Retard de ${absence.retardMinutes || 0} min`
            : absence.demiJournee && absence.demiJournee !== "Journée entière"
            ? `Absence (${absence.demiJournee.toLowerCase()})`
            : "Absence";
          const message =
            `Décision RH sur votre ${detailType} du ${absenceDate} : ` +
            `Mode d'arbitrage : « ${decisionDetails.mode} ». ` +
            (decisionDetails.note ? `Note RH : « ${decisionDetails.note} »` : "Dossier régularisé par les RH.");

          // Utiliser le tableau notifications du User si existant, sinon enregistrer dans l'absence
          if (Array.isArray(employeeUser.notifications)) {
            employeeUser.notifications.push({
              type: "decision_rh",
              message,
              absenceId: absence._id,
              lu: false,
              createdAt: new Date(),
            });
            await employeeUser.save();
          }

          // Marquer la décision comme notifiée dans l'absence
          await Absence.findByIdAndUpdate(absence._id, {
            "decisionRH.notifieEmploye": true,
            "decisionRH.notifieAt": new Date(),
          });
        }
      } catch (notifErr) {
        console.error("Erreur notification employé:", notifErr.message);
        // On ne bloque pas la réponse : la décision est enregistrée même si la notif échoue
      }
    }

    res.json({ message: "Absence modifiée avec succès. Décision transmise à l'employé.", absence });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const deleteAbsence = async (req, res) => {
  try {
    const absence = await Absence.findByIdAndDelete(req.params.id);
    if (!absence)
      return res.status(404).json({ message: "Absence introuvable" });

    if (absence.employee) {
      const dayStart = new Date(absence.date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(absence.date);
      dayEnd.setHours(23, 59, 59, 999);

      const att = await Attendance.findOne({
        employee: absence.employee,
        date: { $gte: dayStart, $lte: dayEnd },
      });
      if (att && (att.presenceStatus === "Absent non justifié" || att.presenceStatus === "Absent présumé")) {
        att.presenceStatus = "Non pointé";
        att.currentStatus = "Non pointé";
        await att.save();
      }
    }

    res.json({ message: "Absence supprimée avec succès" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
  getAbsences,
  getAbsenceById,
  createAbsence,
  updateAbsence,
  deleteAbsence
};