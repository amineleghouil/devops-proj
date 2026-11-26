const Attendance = require("../models/Attendance");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const AuditLog = require("../models/AuditLog");
const { evaluateGeofence } = require("../utils/geofenceService");
const {
  normalizeDate,
  getApplicableSchedule,
  evaluateArrivalWindow,
  evaluateDepartureWindow,
  evaluateEmergencyDepartureWindow,
  getCurrentWindowInfo,
  computeDailySummary,
  syncSessionAbsence,
  detectAndSyncUnjustifiedAbsences,
} = require("../utils/attendanceService");

// @desc    Obtenir l'état en temps réel de la badgeuse (fenêtres horaires & autorisations)
// @route   GET /api/attendances/window-status
// @access  Private
exports.getWindowStatus = async (req, res) => {
  try {
    const info = getCurrentWindowInfo(new Date());
    res.status(200).json(info);
  } catch (error) {
    console.error("Erreur getWindowStatus:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Pointer l'arrivée (Clock In) avec respect strict des plages horaires
// @route   POST /api/attendances/clock-in
// @access  Private
exports.clockIn = async (req, res) => {
  try {
    const now = new Date();
    const today = normalizeDate(now);
    const ipAddress = req.ip || req.connection.remoteAddress;

    // 1. Vérification des plages horaires strictes (EF-04)
    const windowRes = evaluateArrivalWindow(now);
    if (!windowRes.allowed) {
      return res.status(400).json({
        message: windowRes.message,
        isClosedForSession: windowRes.isClosedForSession || false,
      });
    }

    // 1.b Évaluation géographique & Geofencing
    const geoEval = await evaluateGeofence(req.body);
    if (geoEval.isRejected) {
      return res.status(403).json({
        message: geoEval.rejectionMessage,
        distance: geoEval.distance,
        verificationStatus: geoEval.status,
      });
    }

    const session = windowRes.session; // "morning" ou "afternoon"
    const schedule = await getApplicableSchedule(req.user._id);

    // 2. Recherche ou création de la fiche Attendance du jour
    let attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    });

    if (!attendance) {
      attendance = new Attendance({
        user: req.user._id,
        employee: req.user.employee || null,
        date: today,
        schedule: schedule._id,
      });
    }

    // 3. Vérification de doublon sur la session courante
    if (session === "morning") {
      if (attendance.morning?.clockIn?.time) {
        return res.status(400).json({
          message: "Pointage d'arrivée du matin déjà effectué.",
        });
      }
      attendance.morning.clockIn = {
        time: now,
        status: windowRes.status,
        lateMinutes: windowRes.lateMinutes,
      };
      attendance.morning.status = windowRes.status === "En retard" ? "En retard" : "Présent";
    } else {
      if (attendance.afternoon?.clockIn?.time) {
        return res.status(400).json({
          message: "Pointage d'arrivée de l'après-midi déjà effectué.",
        });
      }
      attendance.afternoon.clockIn = {
        time: now,
        status: windowRes.status,
        lateMinutes: windowRes.lateMinutes,
      };
      attendance.afternoon.status = windowRes.status === "En retard" ? "En retard" : "Présent";
    }

    // Initialisation du premier clockIn de la journée (compatibilité)
    if (!attendance.clockIn?.time) {
      attendance.clockIn = {
        time: now,
        ipAddress,
        location: geoEval.geoData,
        status: windowRes.status,
        lateMinutes: windowRes.lateMinutes,
      };
    } else if (geoEval.geoData?.latitude) {
      attendance.clockIn.location = geoEval.geoData;
    }

    attendance.currentStatus = "Présent";

    // Enregistrement d'anomalie de retard si applicable
    if (windowRes.isLate) {
      attendance.anomalies.push({
        code: "LATE",
        description: `Arrivée tardive (${session === "morning" ? "Matin" : "Après-midi"}) de ${windowRes.lateMinutes} minute(s) (Arrivée: ${now.toLocaleTimeString("fr-FR")}).`,
        detectedAt: now,
      });
    }

    // Enregistrement d'anomalie de géofence si hors zone ou incertain
    if (geoEval.anomaly) {
      attendance.anomalies.push({
        code: geoEval.anomaly.code,
        description: geoEval.anomaly.description,
        detectedAt: now,
      });
    }

    // 4. Calcul du bilan journalier
    computeDailySummary(attendance);
    attendance.recalculateDurations();
    await attendance.save();

    // 5. Synchronisation avec le module Absences / Retards
    let employeeId = req.user.employee?._id || req.user.employee || attendance.employee;
    if (!employeeId) {
      const emp = await Employee.findOne({ user: req.user._id });
      if (emp) {
        employeeId = emp._id;
        attendance.employee = emp._id;
        await attendance.save();
      }
    }

    if (employeeId) {
      await syncSessionAbsence({
        user: req.user,
        employeeId,
        today,
        session,
        isLate: windowRes.isLate,
        lateMinutes: windowRes.lateMinutes,
        clockInDate: now,
        createdBy: req.user._id,
      });
    }

    // 6. Audit Log
    await AuditLog.create({
      action: "POINTAGE_ARRIVEE",
      performedBy: req.user._id,
      targetUser: req.user._id,
      targetAttendance: attendance._id,
      source: "WEB",
      newValue: {
        time: now,
        session,
        status: windowRes.status,
        lateMinutes: windowRes.lateMinutes,
      },
      reason: `Pointage arrivée ${session === "morning" ? "matin" : "après-midi"} (${windowRes.status})`,
      ipAddress,
    });

    res.status(201).json({
      message: windowRes.message,
      session,
      status: windowRes.status,
      lateMinutes: windowRes.lateMinutes,
      geofence: {
        distance: geoEval.distance,
        status: geoEval.status,
        inside: geoEval.status === "INSIDE",
      },
      attendance,
    });
  } catch (error) {
    console.error("Erreur clockIn:", error);
    res.status(500).json({ message: "Erreur serveur lors du pointage d'arrivée." });
  }
};

// @desc    Pointer le départ (Déjeuner ou Départ définitif)
// @route   POST /api/attendances/clock-out
// @access  Private
exports.clockOut = async (req, res) => {
  try {
    const now = new Date();
    const today = normalizeDate(now);
    const ipAddress = req.ip || req.connection.remoteAddress;

    // 1. Évaluation de la plage horaire de départ
    const windowRes = evaluateDepartureWindow(now);
    if (!windowRes.allowed) {
      return res.status(400).json({
        message: windowRes.message,
        canUseEmergency: Boolean(windowRes.canUseEmergency),
      });
    }

    // 1.b Évaluation géographique & Geofencing
    const geoEval = await evaluateGeofence(req.body);
    if (geoEval.isRejected) {
      return res.status(403).json({
        message: geoEval.rejectionMessage,
        distance: geoEval.distance,
        verificationStatus: geoEval.status,
      });
    }

    const attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    });

    if (!attendance) {
      return res.status(400).json({
        message: "Aucun pointage trouvé pour aujourd'hui.",
      });
    }

    // Si une pause est encore ouverte, la clôturer
    const openBreak = attendance.breaks.find((b) => !b.endTime);
    if (openBreak) {
      openBreak.endTime = now;
      attendance.anomalies.push({
        code: "UNCLOSED_BREAK",
        description: `Pause fermée automatiquement lors du départ.`,
        detectedAt: now,
      });
    }

    // 2. Traitement selon type de départ : pause déjeuner vs départ définitif
    if (windowRes.type === "lunch_break") {
      if (!attendance.morning?.clockIn?.time) {
        return res.status(400).json({ message: "Impossible de pointer le départ déjeuner sans arrivée préalable le matin." });
      }

      if (attendance.morning?.emergencyExit?.time) {
        return res.status(400).json({ message: "Un départ d'urgence a déjà été enregistré pour la session du matin." });
      }

      if (attendance.morning?.clockOut?.time) {
        return res.status(400).json({ message: "Le départ pour la pause déjeuner a déjà été enregistré." });
      }

      attendance.morning.clockOut = {
        time: now,
        isLunchBreak: true,
      };
      attendance.currentStatus = "En pause déjeuner";

      if (geoEval.anomaly) {
        attendance.anomalies.push({
          code: geoEval.anomaly.code,
          description: geoEval.anomaly.description,
          detectedAt: now,
        });
      }

      computeDailySummary(attendance, now);
      attendance.recalculateDurations();
      await attendance.save();

      await AuditLog.create({
        action: "DEPART_DEJEUNER",
        performedBy: req.user._id,
        targetUser: req.user._id,
        targetAttendance: attendance._id,
        source: "WEB",
        newValue: { time: now },
        reason: "Départ pour la pause déjeuner (12h30 - 12h45)",
        ipAddress,
      });

      return res.status(200).json({
        message: "Départ pour la pause déjeuner enregistré. Bon appétit !",
        type: "lunch_break",
        geofence: {
          distance: geoEval.distance,
          status: geoEval.status,
          inside: geoEval.status === "INSIDE",
        },
        attendance,
      });
    }

    // Départ définitif (18h00 – 18h15)
    if (!attendance.afternoon?.clockIn?.time) {
      return res.status(400).json({
        message: "Impossible de pointer le départ définitif : aucun pointage d'arrivée enregistré pour l'après-midi.",
      });
    }

    if (attendance.afternoon?.emergencyExit?.time) {
      return res.status(400).json({
        message: "Un départ d'urgence a déjà été enregistré pour cet après-midi.",
      });
    }

    if (attendance.afternoon?.clockOut?.time) {
      return res.status(400).json({ message: "Le départ définitif a déjà été enregistré pour aujourd'hui." });
    }

    attendance.afternoon.clockOut = { time: now };
    attendance.clockOut = {
      time: now,
      ipAddress,
      location: geoEval.geoData,
      isEarly: false,
      earlyMinutes: 0,
    };
    attendance.currentStatus = "Terminé";

    if (geoEval.anomaly) {
      attendance.anomalies.push({
        code: geoEval.anomaly.code,
        description: geoEval.anomaly.description,
        detectedAt: now,
      });
    }

    computeDailySummary(attendance, now);
    attendance.recalculateDurations();
    await attendance.save();

    await AuditLog.create({
      action: "POINTAGE_DEPART_DEFINITIF",
      performedBy: req.user._id,
      targetUser: req.user._id,
      targetAttendance: attendance._id,
      source: "WEB",
      newValue: { time: now, workedDurationMinutes: attendance.workedDurationMinutes },
      reason: "Départ définitif fin de journée (18h00 - 18h15)",
      ipAddress,
    });

    res.status(200).json({
      message: "Départ définitif enregistré avec succès. Bonne fin de journée !",
      type: "final_exit",
      geofence: {
        distance: geoEval.distance,
        status: geoEval.status,
        inside: geoEval.status === "INSIDE",
      },
      attendance,
    });
  } catch (error) {
    console.error("Erreur clockOut:", error);
    res.status(500).json({ message: "Erreur serveur lors du pointage de départ." });
  }
};

// @desc    Départ d'urgence (Matin 08h30-12h30 ou Après-midi 14h00-18h00)
// @route   POST /api/attendances/emergency-exit
// @access  Private
exports.emergencyExit = async (req, res) => {
  try {
    const { reason = "" } = req.body;
    const emergencyReason = reason && reason.trim() ? reason.trim() : "Départ d'urgence";

    const now = new Date();
    const today = normalizeDate(now);
    const ipAddress = req.ip || req.connection.remoteAddress;

    // 1. Vérifier si on est dans une plage autorisée de départ d'urgence (08h30-12h30 ou 14h00-18h00)
    const windowRes = evaluateEmergencyDepartureWindow(now);
    if (!windowRes.allowed) {
      return res.status(400).json({ message: windowRes.message });
    }

    const session = windowRes.session; // "morning" ou "afternoon"

    let attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    });

    if (!attendance) {
      return res.status(400).json({ message: "Aucune fiche de présence pour aujourd'hui. Vous devez avoir pointé votre arrivée." });
    }

    // 2. Vérifier que l'employé est bien arrivé pour la session en cours
    if (session === "morning") {
      if (!attendance.morning?.clockIn?.time) {
        return res.status(400).json({ message: "Impossible d'effectuer un départ d'urgence le matin sans pointage d'arrivée préalable." });
      }
      if (attendance.morning?.emergencyExit?.time) {
        return res.status(400).json({ message: "Départ d'urgence du matin déjà enregistré." });
      }
      if (attendance.morning?.clockOut?.time) {
        return res.status(400).json({ message: "Le départ pour la pause déjeuner a déjà été enregistré pour la session du matin." });
      }
      attendance.morning.emergencyExit = {
        time: now,
        reason: emergencyReason,
      };
      attendance.morning.status = "Départ d'urgence";
    } else {
      if (!attendance.afternoon?.clockIn?.time) {
        return res.status(400).json({ message: "Impossible d'effectuer un départ d'urgence l'après-midi sans pointage d'arrivée préalable." });
      }
      if (attendance.afternoon?.emergencyExit?.time) {
        return res.status(400).json({ message: "Départ d'urgence de l'après-midi déjà enregistré." });
      }
      if (attendance.afternoon?.clockOut?.time) {
        return res.status(400).json({ message: "Votre départ définitif a déjà été enregistré." });
      }
      attendance.afternoon.emergencyExit = {
        time: now,
        reason: emergencyReason,
      };
      attendance.afternoon.status = "Départ d'urgence";
    }

    attendance.currentStatus = "Départ d'urgence";

    attendance.anomalies.push({
      code: "EMERGENCY_EXIT",
      description: `Départ d'urgence (${session === "morning" ? "Matin" : "Après-midi"}) enregistré à ${now.toLocaleTimeString("fr-FR")} : ${emergencyReason}. Présence conservée.`,
      detectedAt: now,
    });

    computeDailySummary(attendance);
    attendance.recalculateDurations();
    await attendance.save();

    // 3. Sauvegarde dans la collection Absence (Présence conservée, traçabilité RH)
    const empId = req.user.employee?._id || req.user.employee || attendance.employee;
    if (empId) {
      const Absence = require("../models/Absence");
      await Absence.create({
        employee: empId,
        date: today,
        demiJournee: session === "morning" ? "Matin" : "Après-midi",
        type: "Départ d'urgence",
        motif: reason.trim(),
        heureDepart: now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        justifiee: true,
        commentaire: `Départ d'urgence enregistré à ${now.toLocaleTimeString("fr-FR")} : présence de la demi-journée conservée.`,
        createdBy: req.user._id,
      });
    }

    await AuditLog.create({
      action: "DEPART_URGENCE",
      performedBy: req.user._id,
      targetUser: req.user._id,
      targetAttendance: attendance._id,
      source: "WEB",
      newValue: { time: now, session, reason: reason.trim() },
      reason: `Départ d'urgence (${session}) : ${reason.trim()}`,
      ipAddress,
    });

    res.status(200).json({
      message: `Départ d'urgence enregistré avec succès (${session === "morning" ? "Matin" : "Après-midi"}). Votre présence pour cette demi-journée est conservée.`,
      session,
      attendance,
    });
  } catch (error) {
    console.error("Erreur emergencyExit:", error);
    res.status(500).json({ message: "Erreur serveur lors du départ d'urgence." });
  }
};

// @desc    Débuter une pause ou sortie autorisée
// @route   POST /api/attendances/break/start
// @access  Private
exports.startBreak = async (req, res) => {
  try {
    const { type = "Pause café", reason = "" } = req.body;
    const now = new Date();
    const today = normalizeDate(now);

    const attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    });

    if (!attendance || !attendance.clockIn?.time) {
      return res.status(400).json({
        message: "Vous devez pointer votre arrivée avant de pouvoir démarrer une pause.",
      });
    }

    if (attendance.clockOut?.time) {
      return res.status(400).json({
        message: "Votre journée est déjà terminée.",
      });
    }

    // Vérifier si une pause est déjà en cours
    const activeBreak = attendance.breaks.find((b) => !b.endTime);
    if (activeBreak) {
      return res.status(400).json({
        message: `Une pause (${activeBreak.type}) est déjà en cours. Veuillez l'interrompre avant d'en commencer une autre.`,
      });
    }

    attendance.breaks.push({
      type,
      startTime: now,
      reason,
    });

    attendance.currentStatus = type.toLowerCase().includes("sortie") || type.toLowerCase().includes("mission") ? "En sortie" : "En pause";
    await attendance.save();

    res.status(200).json({
      message: `Début de ${type} enregistré.`,
      attendance,
    });
  } catch (error) {
    console.error("Erreur startBreak:", error);
    res.status(500).json({ message: "Erreur serveur lors du début de pause." });
  }
};

// @desc    Terminer la pause en cours
// @route   POST /api/attendances/break/end
// @access  Private
exports.endBreak = async (req, res) => {
  try {
    const now = new Date();
    const today = normalizeDate(now);

    const attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    });

    if (!attendance) {
      return res.status(404).json({ message: "Pointage introuvable pour aujourd'hui." });
    }

    const activeBreak = attendance.breaks.find((b) => !b.endTime);
    if (!activeBreak) {
      return res.status(400).json({ message: "Aucune pause active à terminer." });
    }

    activeBreak.endTime = now;
    attendance.currentStatus = "Présent";

    attendance.recalculateDurations();
    await attendance.save();

    res.status(200).json({
      message: "Retour de pause enregistré. Bon retour au travail !",
      attendance,
    });
  } catch (error) {
    console.error("Erreur endBreak:", error);
    res.status(500).json({ message: "Erreur serveur lors de la fin de pause." });
  }
};

// @desc    Obtenir la fiche de présence du jour pour l'utilisateur
// @route   GET /api/attendances/me/today
// @access  Private
exports.getTodayAttendance = async (req, res) => {
  try {
    const now = new Date();
    const today = normalizeDate(now);
    const schedule = await getApplicableSchedule(req.user._id);
    const windowInfo = getCurrentWindowInfo(now);

    // Si l'utilisateur connecté est un administrateur sans fiche employé, il n'est pas soumis au pointage
    if (req.user.role === "admin" && !req.user.employee) {
      return res.status(200).json({
        attendance: null,
        currentStatus: "Administrateur",
        schedule,
        windowInfo,
      });
    }

    let attendance = await Attendance.findOne({
      user: req.user._id,
      date: today,
    }).populate("schedule");

    const minutesNow = (now.getHours() * 60) + now.getMinutes();
    const { TIME_WINDOWS, recordHalfDayUnjustifiedAbsence } = require("../utils/attendanceService");

    const currentDay = now.getDay();
    const isWeekend = currentDay === 0 || currentDay === 6;
    const isWorkingDay = !isWeekend && (schedule?.workingDays ? schedule.workingDays.includes(currentDay) : true);

    if (attendance) {
      computeDailySummary(attendance, now);
      attendance.recalculateDurations();
      await attendance.save();
    } else if (isWorkingDay && minutesNow > TIME_WINDOWS.MORNING_LATE_END) {
      // Uniquement sur les jours ouvrés (samedi et dimanche ne sont pas travaillés)
      attendance = await recordHalfDayUnjustifiedAbsence({
        user: req.user,
        today,
        session: "morning",
        now,
      });
      if (minutesNow > TIME_WINDOWS.AFTERNOON_LATE_END) {
        attendance = await recordHalfDayUnjustifiedAbsence({
          user: req.user,
          today,
          session: "afternoon",
          now,
        });
      }
    }

    res.status(200).json({
      attendance: attendance || null,
      currentStatus: attendance ? attendance.currentStatus : "Non pointé",
      schedule,
      windowInfo,
    });
  } catch (error) {
    console.error("Erreur getTodayAttendance:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Obtenir l'historique personnel de l'employé
// @route   GET /api/attendances/me/history
// @access  Private
exports.getMyHistory = async (req, res) => {
  try {
    const { month, year } = req.query;
    const filter = { user: req.user._id };

    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59, 999);
      filter.date = { $gte: startDate, $lte: endDate };
    }

    const attendances = await Attendance.find(filter)
      .sort({ date: -1 })
      .limit(60);

    // Calcul des statistiques de l'employé
    const totalDays = attendances.length;
    const onTimeCount = attendances.filter((a) => a.presenceStatus === "À l'heure" || a.clockIn?.status === "À l'heure").length;
    const lateCount = attendances.filter((a) => a.presenceStatus === "En retard" || (a.dailySummary?.totalLateMinutes || 0) > 0).length;
    const emergencyExitCount = attendances.filter((a) => a.presenceStatus === "Départ d'urgence" || a.dailySummary?.hasEmergencyExit).length;
    const anomaliesCount = attendances.filter((a) => a.anomalies && a.anomalies.length > 0).length;
    const totalWorkedMinutes = attendances.reduce((acc, a) => acc + (a.workedDurationMinutes || 0), 0);

    res.status(200).json({
      attendances,
      stats: {
        totalDays,
        onTimeCount,
        lateCount,
        emergencyExitCount,
        anomaliesCount,
        totalWorkedHours: Math.round((totalWorkedMinutes / 60) * 10) / 10,
        punctualityRate: totalDays > 0 ? Math.round((onTimeCount / totalDays) * 100) : 100,
      },
    });
  } catch (error) {
    console.error("Erreur getMyHistory:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Obtenir toutes les présences (Admin RH avec filtres)
// @route   GET /api/attendances
// @access  Private (Admin)
exports.getAllAttendances = async (req, res) => {
  try {
    const { date, status, department, search, page = 1, limit = 50 } = req.query;
    const filter = { employee: { $ne: null } };

    const targetDate = date ? normalizeDate(new Date(date)) : normalizeDate(new Date());
    await detectAndSyncUnjustifiedAbsences(targetDate);

    if (date) {
      filter.date = targetDate;
    }

    if (status === "ABSENCES_ONLY") {
      filter.presenceStatus = {
        $in: [
          "Absent le matin",
          "Absent l'après-midi",
          "Absent toute la journée",
          "Absent non justifié",
          "Absent présumé",
          "Absent confirmé",
        ],
      };
    } else if (status && status !== "ALL") {
      filter.presenceStatus = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    let query = Attendance.find(filter)
      .populate("user", "name email role")
      .populate("employee", "nom prenom matricule departement poste")
      .sort({ date: -1, "clockIn.time": -1 });

    let results = await query.skip(skip).limit(parseInt(limit));
    const total = await Attendance.countDocuments(filter);

    // Filtrer par département ou recherche si nécessaire
    if (department || search) {
      results = results.filter((att) => {
        const emp = att.employee;
        const matchesDept = !department || (emp && emp.departement === department);
        const term = (search || "").toLowerCase();
        const matchesSearch =
          !search ||
          (att.user?.name && att.user.name.toLowerCase().includes(term)) ||
          (emp?.nom && emp.nom.toLowerCase().includes(term)) ||
          (emp?.prenom && emp.prenom.toLowerCase().includes(term)) ||
          (emp?.matricule && emp.matricule.toLowerCase().includes(term));
        return matchesDept && matchesSearch;
      });
    }

    res.status(200).json({
      attendances: results,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    console.error("Erreur getAllAttendances:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Obtenir les statistiques KPI du tableau de bord Admin
// @route   GET /api/attendances/dashboard-stats
// @access  Private (Admin)
exports.getDashboardStats = async (req, res) => {
  try {
    const targetDate = req.query.date ? normalizeDate(new Date(req.query.date)) : normalizeDate(new Date());

    // Détection automatique en temps réel des absences de pointage non justifiées
    await detectAndSyncUnjustifiedAbsences(targetDate);

    // 1. Nombre total d'employés actifs attendus
    const totalEmployees = await Employee.countDocuments({ statut: "Actif" });

    // 2. Fiches de présence pour aujourd'hui (collaborateurs réels uniquement)
    const attendances = await Attendance.find({ date: targetDate, employee: { $ne: null } })
      .populate("user", "name email")
      .populate("employee", "nom prenom matricule departement");

    const clockInCount = attendances.filter((a) => a.clockIn?.time || a.morning?.clockIn?.time || a.afternoon?.clockIn?.time).length;
    const onTimeCount = attendances.filter((a) => a.presenceStatus === "À l'heure").length;
    const lateCount = attendances.filter((a) => a.presenceStatus === "En retard" || (a.dailySummary?.totalLateMinutes || 0) > 0).length;
    const emergencyExitCount = attendances.filter((a) => a.presenceStatus === "Départ d'urgence" || a.dailySummary?.hasEmergencyExit).length;
    const morningAbsentCount = attendances.filter((a) => a.presenceStatus === "Absent le matin" || a.morning?.status === "Absent").length;
    const afternoonAbsentCount = attendances.filter((a) => a.presenceStatus === "Absent l'après-midi" || a.afternoon?.status === "Absent").length;
    const allDayAbsentCount = attendances.filter((a) => a.presenceStatus === "Absent toute la journée" || a.presenceStatus === "Absent non justifié" || a.presenceStatus === "Absent présumé").length;
    const presumedAbsenceCount = allDayAbsentCount + morningAbsentCount + afternoonAbsentCount;
    const incompleteCount = attendances.filter((a) => a.presenceStatus === "Pointage incomplet").length;
    
    // Actuellement présents (en session de travail ou en pause)
    const currentlyPresentCount = attendances.filter((a) => ["Présent", "En pause", "En sortie", "En pause déjeuner"].includes(a.currentStatus)).length;

    // Anomalies non résolues
    let unresolvedAnomalies = [];
    attendances.forEach((a) => {
      if (a.anomalies && a.anomalies.length > 0) {
        a.anomalies.forEach((ano) => {
          if (!ano.resolved) {
            unresolvedAnomalies.push({
              attendanceId: a._id,
              user: a.user,
              employee: a.employee,
              anomaly: ano,
            });
          }
        });
      }
    });

    res.status(200).json({
      date: targetDate,
      totalEmployees,
      clockInCount,
      onTimeCount,
      lateCount,
      emergencyExitCount,
      morningAbsentCount,
      afternoonAbsentCount,
      allDayAbsentCount,
      presumedAbsenceCount,
      unjustifiedAbsenceCount: presumedAbsenceCount,
      incompleteCount,
      currentlyPresentCount,
      anomaliesCount: unresolvedAnomalies.length,
      anomaliesList: unresolvedAnomalies,
    });
  } catch (error) {
    console.error("Erreur getDashboardStats:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Résoudre une anomalie (Admin)
// @route   PUT /api/attendances/:attendanceId/anomalies/:anomalyId/resolve
// @access  Private (Admin)
exports.resolveAnomaly = async (req, res) => {
  try {
    const { attendanceId, anomalyId } = req.params;
    const { reason } = req.body;

    const attendance = await Attendance.findById(attendanceId);
    if (!attendance) {
      return res.status(404).json({ message: "Pointage introuvable." });
    }

    const anomaly = attendance.anomalies.id(anomalyId);
    if (!anomaly) {
      return res.status(404).json({ message: "Anomalie introuvable." });
    }

    anomaly.resolved = true;
    anomaly.resolvedAt = new Date();
    anomaly.resolvedBy = req.user._id;

    await attendance.save();

    await AuditLog.create({
      action: "RESOLUTION_ANOMALIE",
      performedBy: req.user._id,
      targetUser: attendance.user,
      targetAttendance: attendance._id,
      source: "ADMIN_PANEL",
      newValue: { anomalyId, resolved: true, reason },
      reason: reason || "Anomalie vérifiée et validée par l'administrateur",
    });

    res.status(200).json({ message: "Anomalie résolue avec succès.", attendance });
  } catch (error) {
    console.error("Erreur resolveAnomaly:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Correction administrative d'un pointage (Admin)
// @route   PUT /api/attendances/:id/admin-correct
// @access  Private (Admin)
exports.adminCorrectAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { clockInTime, clockOutTime, presenceStatus, reason } = req.body;

    if (!reason) {
      return res.status(400).json({ message: "Le motif de la correction est obligatoire." });
    }

    const attendance = await Attendance.findById(id);
    if (!attendance) {
      return res.status(404).json({ message: "Pointage introuvable." });
    }

    const previousValue = {
      clockIn: attendance.clockIn,
      clockOut: attendance.clockOut,
      presenceStatus: attendance.presenceStatus,
    };

    if (clockInTime) {
      attendance.clockIn.time = new Date(clockInTime);
    }
    if (clockOutTime) {
      attendance.clockOut.time = new Date(clockOutTime);
    }
    if (presenceStatus) {
      attendance.presenceStatus = presenceStatus;
    }

    attendance.isRegularized = true;
    attendance.regularizationDetails = {
      reason,
      approvedAt: new Date(),
      approvedBy: req.user._id,
    };

    attendance.recalculateDurations();
    await attendance.save();

    // Synchronisation avec la collection Absence
    const empId = attendance.employee;
    if (empId) {
      const Absence = require("../models/Absence");
      const targetDate = attendance.date;
      const dayStart = new Date(targetDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(targetDate);
      dayEnd.setHours(23, 59, 59, 999);

      if (presenceStatus === "À l'heure" || presenceStatus === "Régularisé") {
        await Absence.updateMany(
          { employee: empId, date: { $gte: dayStart, $lte: dayEnd } },
          { $set: { justifiee: true, commentaire: `[Régularisation Admin] ${reason}` } }
        );
      } else if (presenceStatus === "Absent non justifié" || presenceStatus === "Absent présumé") {
        await Absence.findOneAndUpdate(
          { employee: empId, date: { $gte: dayStart, $lte: dayEnd } },
          {
            employee: empId,
            date: targetDate,
            type: "Absence",
            motif: "Absence de pointage non justifiée",
            justifiee: false,
            retardMinutes: 0,
            commentaire: `[Correction Admin] ${reason}`,
            createdBy: req.user._id,
          },
          { upsert: true }
        );
      }
    }

    await AuditLog.create({
      action: "CORRECTION_ADMIN",
      performedBy: req.user._id,
      targetUser: attendance.user,
      targetAttendance: attendance._id,
      source: "ADMIN_PANEL",
      previousValue,
      newValue: {
        clockInTime,
        clockOutTime,
        presenceStatus,
      },
      reason,
    });

    res.status(200).json({ message: "Pointage corrigé avec succès.", attendance });
  } catch (error) {
    console.error("Erreur adminCorrectAttendance:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Exportation CSV des présences (EF-15)
// @route   GET /api/attendances/export/csv
// @access  Private (Admin)
exports.exportAttendancesCsv = async (req, res) => {
  try {
    const { startDate, endDate, department } = req.query;
    const filter = {};

    if (startDate && endDate) {
      filter.date = {
        $gte: normalizeDate(new Date(startDate)),
        $lte: normalizeDate(new Date(endDate)),
      };
    }

    const attendances = await Attendance.find(filter)
      .populate("user", "name email")
      .populate("employee", "nom prenom matricule departement")
      .sort({ date: -1 });

    // Génération du CSV
    const headers = [
      "Date",
      "Matricule",
      "Employe",
      "Email",
      "Departement",
      "Heure Arrivee",
      "Statut Arrivee",
      "Retard (min)",
      "Heure Depart",
      "Temps Travaille (min)",
      "Pauses (min)",
      "Statut Journee",
      "Anomalies",
      "Regularise",
    ];

    const rows = attendances.map((a) => {
      const dateStr = a.date ? a.date.toISOString().split("T")[0] : "";
      const matricule = a.employee?.matricule || "N/A";
      const nom = a.employee ? `${a.employee.nom} ${a.employee.prenom}` : (a.user?.name || "N/A");
      const email = a.user?.email || "N/A";
      const dept = a.employee?.departement || "N/A";
      const arrTime = a.clockIn?.time ? new Date(a.clockIn.time).toLocaleTimeString("fr-FR") : "-";
      const arrStatut = a.clockIn?.status || "-";
      const retard = a.clockIn?.lateMinutes || 0;
      const depTime = a.clockOut?.time ? new Date(a.clockOut.time).toLocaleTimeString("fr-FR") : "-";
      const workedMin = a.workedDurationMinutes || 0;
      const breakMin = a.totalBreakMinutes || 0;
      const stat = a.presenceStatus || "Non pointé";
      const anoCount = a.anomalies?.length || 0;
      const reg = a.isRegularized ? "Oui" : "Non";

      return [
        dateStr,
        `"${matricule}"`,
        `"${nom}"`,
        `"${email}"`,
        `"${dept}"`,
        arrTime,
        arrStatut,
        retard,
        depTime,
        workedMin,
        breakMin,
        stat,
        anoCount,
        reg,
      ].join(";");
    });

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\r\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="presences_export_${new Date().toISOString().split("T")[0]}.csv"`);
    res.status(200).send(csvContent);
  } catch (error) {
    console.error("Erreur exportAttendancesCsv:", error);
    res.status(500).json({ message: "Erreur serveur lors de l'export CSV." });
  }
};

// @desc    Obtenir le détail d'une fiche de pointage avec géolocalisation
// @route   GET /api/attendances/:id
// @access  Private
exports.getAttendanceById = async (req, res) => {
  try {
    const { id } = req.params;
    const attendance = await Attendance.findById(id)
      .populate("user", "name email role")
      .populate("employee", "nom prenom matricule departement poste telephone photo")
      .populate("schedule");

    if (!attendance) {
      return res.status(404).json({ message: "Fiche de pointage introuvable." });
    }

    res.status(200).json(attendance);
  } catch (error) {
    console.error("Erreur getAttendanceById:", error);
    res.status(500).json({ message: "Erreur serveur lors de la récupération du pointage." });
  }
};
