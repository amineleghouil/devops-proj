const Employee = require("../models/Employee");
const Leave = require("../models/Leave");
const Absence = require("../models/Absence");
const Attendance = require("../models/Attendance");
const Pointage = require("../models/Pointage");
const CorrectionRequest = require("../models/CorrectionRequest");
const User = require("../models/User");
const Department = require("../models/Department");
const { normalizeDate, detectAndSyncUnjustifiedAbsences, TIME_WINDOWS } = require("../utils/attendanceService");

const getDashboardStats = async (req, res) => {
  try {
    const queryDate = req.query?.date ? new Date(req.query.date) : null;
    const targetDate = queryDate && !isNaN(queryDate.getTime()) ? queryDate : new Date();
    const now = new Date();
    const today = normalizeDate(targetDate);
    const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
    const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);
    const startOfMonth = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
    const startOfNextMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 1);
    const isTargetToday = normalizeDate(now).getTime() === today.getTime();
    const isPastDate = today.getTime() < normalizeDate(now).getTime();

    // Détecter et synchroniser automatiquement les absences non justifiées STRICTEMENT pour aujourd'hui ou les dates passées
    if (today.getTime() <= normalizeDate(now).getTime()) {
      try {
        await detectAndSyncUnjustifiedAbsences(targetDate);
      } catch (syncErr) {
        console.error("Erreur sync absences dashboard:", syncErr.message);
      }
    }

    // =========================================================================
    // BRANCHE COLLABORATEUR (RÔLE EMPLOYÉ) : STATISTIQUES STRICTEMENT PERSONNELLES
    // =========================================================================
    if (req.user && req.user.role === "employe") {
      const employeeId = req.user.employee;
      const userId = req.user._id;

      // 1. Pointage du jour de l'employé (vérifier Attendance en priorité, puis Pointage en fallback)
      const [myAttendanceToday, myLegacyPointageToday] = await Promise.all([
        Attendance.findOne({
          $or: [
            { user: userId, date: today },
            { user: userId, date: { $gte: startOfDay, $lte: endOfDay } },
          ],
        }),
        Pointage.findOne({
          user: userId,
          date: { $gte: startOfDay, $lte: endOfDay },
        }),
      ]);

      const clockInTime =
        myAttendanceToday?.clockIn?.time || myLegacyPointageToday?.clockInTime || null;
      const clockOutTime =
        myAttendanceToday?.clockOut?.time || myLegacyPointageToday?.clockOutTime || null;

      // 2. Absence / Télétravail du jour de l'employé
      const myAbsenceToday = employeeId
        ? await Absence.findOne({
            employee: employeeId,
            date: { $gte: startOfDay, $lte: endOfDay },
          })
        : null;

      // 3. Congé actif aujourd'hui de l'employé
      const myLeaveToday = employeeId
        ? await Leave.findOne({
            employee: employeeId,
            statut: "Approuvé",
            dateDebut: { $lte: endOfDay },
            dateFin: { $gte: startOfDay },
          })
        : null;

      // 4. Congés en attente et approuvés de l'employé
      const [myPendingLeaves, myApprovedLeaves] = await Promise.all([
        employeeId ? Leave.countDocuments({ employee: employeeId, statut: "En attente" }) : 0,
        employeeId ? Leave.countDocuments({ employee: employeeId, statut: "Approuvé" }) : 0,
      ]);

      // 5. Absences et retards du mois pour l'employé
      const [myMonthAbsences, myMonthAttendances] = await Promise.all([
        employeeId
          ? Absence.find({
              employee: employeeId,
              date: { $gte: startOfMonth, $lt: startOfNextMonth },
            })
          : [],
        Attendance.find({
          user: userId,
          date: { $gte: startOfMonth, $lt: startOfNextMonth },
        }),
      ]);

      const myAbsencesFromAbsence = myMonthAbsences.filter((a) => a.type === "Absence").length;
      const myTeleworkThisMonth = myMonthAbsences.filter((a) => a.type === "Télétravail").length;

      // Calcul des retards consolidés
      const delaysFromAbsence = myMonthAbsences.filter((a) => a.type === "Retard").length;
      const delaysFromAttendance = myMonthAttendances.filter(
        (a) => a.clockIn?.status === "En retard" || a.presenceStatus === "En retard"
      ).length;
      const myDelaysThisMonth = Math.max(delaysFromAbsence, delaysFromAttendance);

      // Calcul des absences consolidées
      const presumedAbsencesAttendance = myMonthAttendances.filter(
        (a) => a.presenceStatus === "Absent présumé" || a.presenceStatus === "Absent confirmé"
      ).length;
      const myAbsencesThisMonth = Math.max(myAbsencesFromAbsence, presumedAbsencesAttendance);

      // 6. Mes derniers événements / demandes récents
      // Les signalements récents ne doivent afficher que des dates passées ou aujourd'hui
      // (jamais des absences planifiées pour des dates futures)
      const [myRecentLeaves, myRecentAbsences] = await Promise.all([
        employeeId
          ? Leave.find({ employee: employeeId }).sort({ createdAt: -1 }).limit(5)
          : [],
        employeeId
          ? Absence.find({ employee: employeeId, date: { $lte: endOfDay } }).sort({ date: -1 }).limit(5)
          : [],
      ]);

      // Détermination de l'état actuel de l'employé
      let currentStatusText = "Non pointé";
      if (myLeaveToday) {
        currentStatusText = `En congé (${myLeaveToday.typeConge})`;
      } else if (myAbsenceToday) {
        currentStatusText = myAbsenceToday.type;
      } else if (myAttendanceToday?.currentStatus && myAttendanceToday.currentStatus !== "Non pointé") {
        currentStatusText = myAttendanceToday.currentStatus;
      } else if (myAttendanceToday?.clockIn?.time) {
        currentStatusText = "Présent";
      } else if (myLegacyPointageToday?.clockInTime) {
        currentStatusText = myLegacyPointageToday.status || "Présent";
      }

      // Indicateurs de présence matin / après-midi pour la carte statut
      const presentMorning = Boolean(
        myAttendanceToday?.morning?.clockIn?.time ||
        myAttendanceToday?.morning?.status === "Présent" ||
        (myAttendanceToday?.clockIn?.time && !myAttendanceToday?.morning)
      );
      const presentAfternoon = Boolean(
        myAttendanceToday?.afternoon?.clockIn?.time ||
        myAttendanceToday?.afternoon?.status === "Présent"
      );
      const absentMorning = Boolean(
        myAttendanceToday?.morning?.status === "Absent" ||
        myAttendanceToday?.presenceStatus === "Absent le matin" ||
        (myAbsenceToday && (myAbsenceToday.demiJournee === "Matin" || myAbsenceToday.demiJournee === "Journée entière"))
      );
      const absentAfternoon = Boolean(
        myAttendanceToday?.afternoon?.status === "Absent" ||
        myAttendanceToday?.presenceStatus === "Absent l'après-midi" ||
        (myAbsenceToday && (myAbsenceToday.demiJournee === "Après-midi" || myAbsenceToday.demiJournee === "Journée entière"))
      );
      const fullDayAbsence = absentMorning && absentAfternoon;

      return res.json({
        isEmployee: true,
        cards: {
          currentStatus: currentStatusText,
          clockInTime,
          clockOutTime,
          presentMorning,
          presentAfternoon,
          absentMorning,
          absentAfternoon,
          fullDayAbsence,
          pendingLeaves: myPendingLeaves,
          approvedLeaves: myApprovedLeaves,
          delaysThisMonth: myDelaysThisMonth,
          absencesThisMonth: myAbsencesThisMonth,
          teleworkThisMonth: myTeleworkThisMonth,
        },
        myRecentLeaves,
        myRecentAbsences,
        myPointageToday: myAttendanceToday || myLegacyPointageToday,
      });
    }

    // =========================================================================
    // BRANCHE ADMINISTRATEUR : VUE GLOBALE RH DE L'ENTREPRISE (DONNÉES RÉELLES CONSOLIDÉES)
    // =========================================================================

    // 1. Effectifs
    const [totalEmployees, activeEmployees, inactiveEmployees, onLeaveEmployees] =
      await Promise.all([
        Employee.countDocuments(),
        Employee.countDocuments({ statut: "Actif" }),
        Employee.countDocuments({ statut: "Inactif" }),
        Employee.countDocuments({ statut: "En congé" }),
      ]);

    // 2. Données du jour : Présences (Attendance & Pointage), Absences et Congés
    const [
      attendancesToday,
      legacyPointagesToday,
      absencesToday,
      leavesActiveToday,
      correctionRequestsPending,
    ] = await Promise.all([
      Attendance.find({
        employee: { $ne: null },
        $or: [
          { date: today },
          { date: { $gte: startOfDay, $lte: endOfDay } },
        ],
      })
        .populate("employee", "matricule nom prenom poste departement telephone email")
        .populate("user", "name email role"),
      Pointage.find({
        date: { $gte: startOfDay, $lte: endOfDay },
      }).populate("user", "name email role"),
      Absence.find({
        employee: { $ne: null },
        date: { $gte: startOfDay, $lte: endOfDay },
      }).populate("employee", "matricule nom prenom poste departement telephone email"),
      Leave.find({
        employee: { $ne: null },
        statut: "Approuvé",
        dateDebut: { $lte: endOfDay },
        dateFin: { $gte: startOfDay },
      }).populate("employee", "matricule nom prenom poste departement telephone email"),
      CorrectionRequest.countDocuments({ status: "En attente" }),
    ]);

    // Télétravail aujourd'hui (enregistré dans Absence)
    const teleworkToday = absencesToday.filter((a) => a.type === "Télétravail").length;

    // Retards du jour consolidés (Attendance + Absence de type Retard)
    const attendanceLatesToday = attendancesToday.filter(
      (a) =>
        a.clockIn?.status === "En retard" ||
        a.presenceStatus === "En retard" ||
        (a.clockIn?.lateMinutes || 0) > 0
    );

    const absenceDelaysToday = absencesToday.filter((a) => a.type === "Retard");

    // Map unique par identifiant employé/user pour éviter les doublons
    const delaysTodayMap = new Map();
    attendanceLatesToday.forEach((att) => {
      const key = (att.employee?._id || att.user?._id || att._id).toString();
      delaysTodayMap.set(key, {
        retardMinutes: att.clockIn?.lateMinutes || 0,
        employee: att.employee,
        user: att.user,
        type: "Retard",
        date: att.date || now,
        justifiee: att.isRegularized || false,
        heureArrivee: att.clockIn?.time
          ? new Date(att.clockIn.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
          : "",
      });
    });

    absenceDelaysToday.forEach((abs) => {
      const key = (abs.employee?._id || abs._id).toString();
      if (!delaysTodayMap.has(key)) {
        delaysTodayMap.set(key, {
          retardMinutes: abs.retardMinutes || 0,
          employee: abs.employee,
          type: "Retard",
          date: abs.date,
          justifiee: abs.justifiee || false,
          motif: abs.motif || "",
          heureArrivee: abs.heureArrivee || "",
        });
      }
    });

    const delaysTodayCount = delaysTodayMap.size;

    // Retards du mois pour calcul de la moyenne et historique
    const [monthAttendances, monthAbsences] = await Promise.all([
      Attendance.find({
        employee: { $ne: null },
        date: { $gte: startOfMonth, $lt: startOfNextMonth },
      }).populate("employee", "departement"),
      Absence.find({
        employee: { $ne: null },
        date: { $gte: startOfMonth, $lt: startOfNextMonth },
      }).populate("employee", "departement"),
    ]);

    const monthDelaysFromAbsence = monthAbsences.filter((a) => a.type === "Retard");
    const monthDelaysFromAttendance = monthAttendances.filter(
      (a) =>
        a.clockIn?.status === "En retard" ||
        a.presenceStatus === "En retard" ||
        (a.clockIn?.lateMinutes || 0) > 0
    );

    // Calcul de la durée moyenne de retard en minutes
    const allDelayMinutes = [
      ...monthDelaysFromAttendance.map((a) => a.clockIn?.lateMinutes || 0),
      ...monthDelaysFromAbsence.map((a) => a.retardMinutes || 0),
    ].filter((m) => m > 0);

    const avgDelayMinutes =
      allDelayMinutes.length > 0
        ? Math.round(allDelayMinutes.reduce((sum, val) => sum + val, 0) / allDelayMinutes.length)
        : Array.from(delaysTodayMap.values()).length > 0
        ? Math.round(
            Array.from(delaysTodayMap.values()).reduce((sum, item) => sum + (item.retardMinutes || 0), 0) /
              delaysTodayMap.size
          )
        : 0;

    // Congés actifs aujourd'hui
    const congesToday = leavesActiveToday.length;

    // Absences pour motif maladie aujourd'hui
    const maladieLeavesToday = leavesActiveToday.filter((l) =>
      /malad/i.test(l.typeConge || "")
    ).length;
    const maladieAbsencesToday = absencesToday.filter(
      (a) => a.type === "Absence" && /malad/i.test(a.motif || "")
    ).length;
    const maladieToday = maladieLeavesToday + maladieAbsencesToday;

    // Absences non justifiées / présumées aujourd'hui (sans pointage ni congé validé)
    const presumedAbsencesToday = attendancesToday.filter(
      (a) =>
        a.presenceStatus === "Absent non justifié" ||
        a.presenceStatus === "Absent présumé" ||
        a.presenceStatus === "Absent confirmé" ||
        a.presenceStatus === "Absent le matin" ||
        a.presenceStatus === "Absent l'après-midi" ||
        a.presenceStatus === "Absent toute la journée" ||
        (!a.clockIn?.time && !a.morning?.clockIn?.time && !a.afternoon?.clockIn?.time && (a.currentStatus === "Absent non justifié" || a.currentStatus === "Absent présumé"))
    );

    const regularAbsencesToday = absencesToday.filter((a) => a.type === "Absence");

    // Déduplication par collaborateur pour éviter le double comptage
    const allAbsentEmployeeIds = new Set();
    regularAbsencesToday.forEach((a) => {
      const id = a.employee?._id || a.employee;
      if (id) allAbsentEmployeeIds.add(id.toString());
    });
    presumedAbsencesToday.forEach((a) => {
      const id = a.employee?._id || a.employee || a.user?._id || a.user;
      if (id) allAbsentEmployeeIds.add(id.toString());
    });

    const absencesTodayCount = allAbsentEmployeeIds.size + congesToday;

    // Absences injustifiées du jour dédupliquées
    const allUnjustifiedEmployeeIds = new Set();
    regularAbsencesToday
      .filter((a) => !a.justifiee)
      .forEach((a) => {
        const id = a.employee?._id || a.employee;
        if (id) allUnjustifiedEmployeeIds.add(id.toString());
      });
    presumedAbsencesToday
      .filter((a) => !a.isRegularized)
      .forEach((a) => {
        const id = a.employee?._id || a.employee || a.user?._id || a.user;
        if (id) allUnjustifiedEmployeeIds.add(id.toString());
      });

    const unjustifiedTodayCount = allUnjustifiedEmployeeIds.size;

    // Présence effective aujourd'hui :
    // Collaborateurs ayant réellement pointé leur arrivée (ou télétravail déclaré)
    const clockedInAttendanceUsers = new Set(
      attendancesToday
        .filter((a) => a.clockIn?.time || a.morning?.clockIn?.time || a.afternoon?.clockIn?.time)
        .map((a) => (a.employee?._id || a.user?._id || a._id).toString())
    );
    legacyPointagesToday
      .filter((p) => p.clockInTime)
      .forEach((p) => clockedInAttendanceUsers.add((p.user?._id || p.user || p._id).toString()));

    const clockedInCount = clockedInAttendanceUsers.size;

    // Horaires de travail officiels :
    // - Avant 08h15 : badgeuse fermée, la journée de travail n'a pas encore commencé.
    // Il n'est pas logique d'avoir un taux de présence de 100% à 07h00 avant le début de la journée !
    // Horaires de travail officiels :
    // - Avant 08h15 : badgeuse fermée, la journée de travail n'a pas encore commencé.
    const minutesNow = isTargetToday ? now.getHours() * 60 + now.getMinutes() : 23 * 60;
    const workdayStarted = isPastDate ? true : minutesNow >= (TIME_WINDOWS?.MORNING_OPEN || 8 * 60 + 15); // 08:15 (ouverture badgeuse)

    // Présence effective : strictly real pointages
    const effectivePresent = clockedInCount;

    // Taux de présence réel : 0% si la journée n'a pas commencé ou si personne n'a encore pointé
    const presenceRate =
      activeEmployees > 0 && workdayStarted && effectivePresent > 0
        ? Number(((effectivePresent / activeEmployees) * 100).toFixed(1))
        : 0;

    const onSiteCount = Math.max(0, effectivePresent - teleworkToday);

    // 3. Demandes en attente (Congés à valider + Régularisations de pointage)
    const pendingLeaves = await Leave.countDocuments({ statut: "En attente" });
    const approvedLeaves = await Leave.countDocuments({ statut: "Approuvé" });

    // 4. Ponctualité & Assiduité par Département (Données réelles consolidées journalières)
    const allEmployees = await Employee.find({ statut: { $ne: "Inactif" } });
    const allDepartments = await Department.find();
    const allUsers = await User.find({ employee: { $ne: null } }).select("_id employee email");

    const empToUserMap = new Map();
    const userToEmpMap = new Map();
    allUsers.forEach((u) => {
      if (u.employee) {
        const eId = u.employee.toString();
        const uId = u._id.toString();
        empToUserMap.set(eId, uId);
        userToEmpMap.set(uId, eId);
      }
    });

    const deptAliasMap = {
      "engineering": "Ingénierie & Produit",
      "ingénierie": "Ingénierie & Produit",
      "ingenierie & produit": "Ingénierie & Produit",
      "sales": "Ventes & Dév. Commercial",
      "ventes": "Ventes & Dév. Commercial",
      "ventes & dév. commercial": "Ventes & Dév. Commercial",
      "marketing": "Marketing & Communication",
      "marketing & communication": "Marketing & Communication",
      "rh": "RH & Talents",
      "hr": "RH & Talents",
      "rh & talents": "RH & Talents",
      "finance": "Finance & Juridique",
      "finance & juridique": "Finance & Juridique",
      "support": "Support & Customer Success",
      "support & customer success": "Support & Customer Success",
      "informatique": "Ingénierie & Produit",
    };

    const normalizeDeptName = (rawName) => {
      if (!rawName) return "Général";
      const key = rawName.toLowerCase().trim();
      return deptAliasMap[key] || rawName;
    };

    // Grouper les employés par département normalisé
    const deptEmployeesMap = new Map();

    // Initialiser avec les départements enregistrés
    allDepartments.forEach((dept) => {
      const normName = normalizeDeptName(dept.name);
      if (!deptEmployeesMap.has(normName)) {
        deptEmployeesMap.set(normName, []);
      }
    });

    // Assigner les collaborateurs
    allEmployees.forEach((emp) => {
      const normName = normalizeDeptName(emp.departement);
      if (!deptEmployeesMap.has(normName)) {
        deptEmployeesMap.set(normName, []);
      }
      deptEmployeesMap.get(normName).push(emp);
    });

    const evaluateEmployeeDay = (emp) => {
      const empId = emp._id.toString();
      const linkedUserId = empToUserMap.get(empId);

      const att = attendancesToday.find((a) => {
        const aEmpId = (a.employee?._id || a.employee)?.toString();
        const aUserId = (a.user?._id || a.user)?.toString();
        return (aEmpId && aEmpId === empId) || (linkedUserId && aUserId && aUserId === linkedUserId);
      });

      const legPtg = legacyPointagesToday.find((p) => {
        const pUserId = (p.user?._id || p.user)?.toString();
        return linkedUserId && pUserId && pUserId === linkedUserId;
      });

      const empAbsList = absencesToday.filter((a) => {
        const aEmpId = (a.employee?._id || a.employee)?.toString();
        return aEmpId && aEmpId === empId;
      });

      const empLeave = leavesActiveToday.find((l) => {
        const lEmpId = (l.employee?._id || l.employee)?.toString();
        return lEmpId && lEmpId === empId;
      });

      // 1. Présence effective : pointage réel, statut de présence ou télétravail
      const hasClockIn = Boolean(
        att?.clockIn?.time ||
        att?.morning?.clockIn?.time ||
        att?.afternoon?.clockIn?.time ||
        legPtg?.clockInTime
      );
      const hasPresentStatus = att && (
        ["Présent", "En pause", "En sortie", "En pause déjeuner", "Terminé", "Régularisé"].includes(att.currentStatus) ||
        ["À l'heure", "En retard", "Départ d'urgence", "Régularisé"].includes(att.presenceStatus)
      );
      const hasTelework = empAbsList.some((a) => a.type === "Télétravail");

      const isPresent = Boolean(hasClockIn || hasPresentStatus || hasTelework);

      // 2. Retard constaté
      const isLate = Boolean(
        isPresent && (
          att?.clockIn?.status === "En retard" ||
          att?.presenceStatus === "En retard" ||
          (att?.clockIn?.lateMinutes || 0) > 0 ||
          (att?.morning?.clockIn?.lateMinutes || 0) > 0 ||
          att?.morning?.clockIn?.status === "En retard" ||
          (att?.afternoon?.clockIn?.lateMinutes || 0) > 0 ||
          att?.afternoon?.clockIn?.status === "En retard" ||
          (att?.dailySummary?.totalLateMinutes || 0) > 0 ||
          empAbsList.some((a) => a.type === "Retard") ||
          legPtg?.status === "En retard"
        )
      );

      // 3. Ponctualité : Présent ET à l'heure
      // Règle métier stricte : Un employé absent ne doit JAMAIS être considéré comme ponctuel.
      const isOnTime = Boolean(isPresent && !isLate);

      // 4. Absence constatée
      const hasAbsenceRecord = empAbsList.some((a) => a.type === "Absence");
      const isAttendanceAbsent = Boolean(
        att && (
          ["Absent", "Absent le matin", "Absent l'après-midi", "Absent toute la journée", "Absent présumé", "Absent confirmé", "Absent non justifié"].includes(att.presenceStatus) ||
          ["Absent le matin", "Absent l'après-midi", "Absent toute la journée", "Absent présumé", "Absent non justifié"].includes(att.currentStatus) ||
          att.morning?.status === "Absent" ||
          att.afternoon?.status === "Absent"
        )
      );

      // Ne pas déclarer les collaborateurs absents prématurément avant la fin de leur plage horaire de pointage
      const isAbsent = Boolean(empLeave || hasAbsenceRecord || (!isPresent && isAttendanceAbsent));

      return { isPresent, isOnTime, isLate, isAbsent };
    };

    const deptStats = [];
    for (const [deptName, emps] of deptEmployeesMap.entries()) {
      const totalDept = emps.length;
      if (totalDept === 0) continue; // Afficher uniquement les départements existants avec des collaborateurs

      let deptPresentCount = 0;
      let deptOnTimeCount = 0;
      let deptLateCount = 0;
      let deptAbsentCount = 0;

      emps.forEach((emp) => {
        const res = evaluateEmployeeDay(emp);
        if (res.isPresent) deptPresentCount++;
        if (res.isOnTime) deptOnTimeCount++;
        if (res.isLate) deptLateCount++;
        if (res.isAbsent) deptAbsentCount++;
      });

      // Règle métier stricte :
      // Taux d'assiduité = (Employés présents / Effectif total) * 100
      // Taux de ponctualité = (Employés présents à l'heure / Effectif total) * 100
      // Même dénominateur pour les deux indicateurs : totalDept
      const computedAssiduite = Number(((deptPresentCount / totalDept) * 100).toFixed(1));
      const computedPonctualite = Number(((deptOnTimeCount / totalDept) * 100).toFixed(1));

      deptStats.push({
        name: deptName,
        count: `${totalDept} collaborateur${totalDept > 1 ? "s" : ""}`,
        rawCount: totalDept,
        rate: computedAssiduite,
        tauxPonctualite: computedPonctualite,
        retard: deptLateCount,
        absences: deptAbsentCount,
        cible: 95,
      });
    }

    // Si aucun département n'a de collaborateur rattaché, ajouter Général avec calculs réels
    if (deptStats.length === 0 && allEmployees.length > 0) {
      let genPresentCount = 0;
      let genOnTimeCount = 0;
      let genLateCount = 0;
      let genAbsentCount = 0;

      allEmployees.forEach((emp) => {
        const res = evaluateEmployeeDay(emp);
        if (res.isPresent) genPresentCount++;
        if (res.isOnTime) genOnTimeCount++;
        if (res.isLate) genLateCount++;
        if (res.isAbsent) genAbsentCount++;
      });

      const totalGen = allEmployees.length;
      deptStats.push({
        name: "Général",
        count: `${totalGen} collaborateur${totalGen > 1 ? "s" : ""}`,
        rawCount: totalGen,
        rate: Number(((genPresentCount / totalGen) * 100).toFixed(1)),
        tauxPonctualite: Number(((genOnTimeCount / totalGen) * 100).toFixed(1)),
        retard: genLateCount,
        absences: genAbsentCount,
        cible: 95,
      });
    }

    // Trier par effectif décroissant
    deptStats.sort((a, b) => b.rawCount - a.rawCount);

    // 5. Liste des Absences non justifiées urgentes (pour la carte d'alerte RH)
    // Règle stricte : si un collaborateur est absent le matin ET l'après-midi -> "Absence toute la journée"
    // S'il est absent uniquement le matin -> "Absence le matin"
    // S'il est absent uniquement l'après-midi -> "Absence l'après-midi"
    const unjustifiedList = [];

    // Ajouter les absences présumées d'aujourd'hui
    presumedAbsencesToday
      .filter((a) => !a.isRegularized)
      .forEach((a) => {
        let absLabel = "Absence toute la journée";
        if (a.presenceStatus === "Absent le matin") absLabel = "Absence le matin";
        else if (a.presenceStatus === "Absent l'après-midi") absLabel = "Absence l'après-midi";
        else if (a.presenceStatus === "Absent toute la journée") absLabel = "Absence toute la journée";

        unjustifiedList.push({
          _id: a._id,
          employee: a.employee || {
            nom: a.user?.name || "Collaborateur",
            prenom: "",
            poste: "Employé",
            departement: "Général",
            email: a.user?.email || "",
          },
          date: a.date || now,
          type: absLabel,
          motif: absLabel,
          justifiee: false,
          source: "attendance",
        });
      });

    // Ajouter les absences injustifiées déclarées dans la collection Absence STRICTEMENT pour aujourd'hui
    const unjusAbsencesDb = await Absence.find({
      date: { $gte: startOfDay, $lte: endOfDay },
      justifiee: false,
    })
      .populate("employee", "matricule nom prenom poste departement telephone email")
      .sort({ createdAt: -1 })
      .limit(8);

    // Regrouper par employé et date pour fusionner matin + après-midi
    const groupedUnjusMap = new Map();
    unjusAbsencesDb.forEach((abs) => {
      const empId = abs.employee?._id?.toString() || "unknown";
      const d = abs.date ? new Date(abs.date) : new Date();
      const dKey = !isNaN(d.getTime())
        ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
        : "today";
      const key = `${empId}_${dKey}`;
      if (!groupedUnjusMap.has(key)) {
        groupedUnjusMap.set(key, [abs]);
      } else {
        groupedUnjusMap.get(key).push(abs);
      }
    });

    for (const [key, absGroup] of groupedUnjusMap.entries()) {
      const hasMorning = absGroup.some((a) => a.demiJournee === "Matin" || a.motif?.toLowerCase().includes("matin"));
      const hasAfternoon = absGroup.some((a) => a.demiJournee === "Après-midi" || a.motif?.toLowerCase().includes("après-midi"));
      const hasFull = absGroup.some((a) => a.demiJournee === "Journée entière" || !a.demiJournee || a.motif?.toLowerCase().includes("toute la journée"));

      const ref = absGroup[0];
      let displayType = "Absence toute la journée";
      if ((hasMorning && hasAfternoon) || hasFull) {
        displayType = "Absence toute la journée";
      } else if (hasMorning && !hasAfternoon) {
        displayType = "Absence le matin";
      } else if (hasAfternoon && !hasMorning) {
        displayType = "Absence l'après-midi";
      }

      // Éviter le doublon avec ce qui a été ajouté via presumedAbsencesToday
      const exists = unjustifiedList.some(
        (item) => item.employee?._id && ref.employee?._id && item.employee._id.toString() === ref.employee._id.toString()
      );

      if (!exists) {
        unjustifiedList.push({
          _id: ref._id,
          employee: ref.employee,
          date: ref.date,
          type: displayType,
          motif: displayType,
          justifiee: false,
          source: "absence",
        });
      }
    }

    const unjustifiedAbsencesList = unjustifiedList.slice(0, 5);

    // 6. Derniers Incidents du Jour (Journal des anomalies réelles strictement de la journée)
    const incidentItems = [];
    const addedIncidentsMap = new Set();

    // Ajouter les retards de pointage du jour
    attendanceLatesToday.forEach((att) => {
      const emp = att.employee || (att.user?.employee ? allEmployees.find(e => e._id.toString() === att.user.employee.toString()) : null) || {
        nom: att.user?.name || "Collaborateur",
        prenom: "",
        matricule: "POINTAGE",
        departement: "Général",
      };
      const empId = (emp._id || att._id).toString();
      const lateMin = att.clockIn?.lateMinutes || att.morning?.clockIn?.lateMinutes || att.afternoon?.clockIn?.lateMinutes || 0;

      addedIncidentsMap.add(`${empId}_Retard`);
      incidentItems.push({
        _id: att._id,
        employee: emp,
        type: "Retard",
        date: att.date || targetDate,
        retardMinutes: lateMin,
        motif: `Arrivée tardive (${lateMin} min)`,
        justifiee: att.isRegularized || false,
        createdAt: att.clockIn?.time || att.morning?.clockIn?.time || att.createdAt || targetDate,
      });
    });

    // Ajouter les départs anticipés de pointage du jour
    attendancesToday
      .filter((a) => a.clockOut?.isEarly || (a.clockOut?.earlyMinutes || 0) > 0)
      .forEach((att) => {
        const emp = att.employee || (att.user?.employee ? allEmployees.find(e => e._id.toString() === att.user.employee.toString()) : null) || {
          nom: att.user?.name || "Collaborateur",
          prenom: "",
          matricule: "POINTAGE",
          departement: "Général",
        };
        const empId = (emp._id || att._id).toString();
        addedIncidentsMap.add(`${empId}_Départ anticipé`);
        incidentItems.push({
          _id: att._id,
          employee: emp,
          type: "Départ anticipé",
          date: att.date || targetDate,
          heureDepart: att.clockOut?.time
            ? new Date(att.clockOut.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
            : "--:--",
          motif: `Départ anticipé (${att.clockOut?.earlyMinutes || 0} min avant l'horaire)`,
          justifiee: att.isRegularized || false,
          createdAt: att.clockOut?.time || att.createdAt || targetDate,
        });
      });

    // Ajouter les départs d'urgence du jour
    attendancesToday
      .filter((a) => a.presenceStatus === "Départ d'urgence" || a.morning?.emergencyExit?.time || a.afternoon?.emergencyExit?.time)
      .forEach((att) => {
        const emp = att.employee || (att.user?.employee ? allEmployees.find(e => e._id.toString() === att.user.employee.toString()) : null) || {
          nom: att.user?.name || "Collaborateur",
          prenom: "",
          matricule: "POINTAGE",
          departement: "Général",
        };
        const empId = (emp._id || att._id).toString();
        if (!addedIncidentsMap.has(`${empId}_Départ d'urgence`)) {
          addedIncidentsMap.add(`${empId}_Départ d'urgence`);
          const exitTime = att.afternoon?.emergencyExit?.time || att.morning?.emergencyExit?.time || att.updatedAt || targetDate;
          const exitReason = att.afternoon?.emergencyExit?.reason || att.morning?.emergencyExit?.reason || "Départ d'urgence";
          incidentItems.push({
            _id: att._id,
            employee: emp,
            type: "Départ d'urgence",
            date: att.date || targetDate,
            heureDepart: exitTime ? new Date(exitTime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "--:--",
            motif: exitReason,
            justifiee: att.isRegularized || false,
            createdAt: exitTime,
          });
        }
      });

    // Ajouter les absences et incidents enregistrés dans la collection Absence STRICTEMENT pour la journée en cours
    // Regrouper par employé pour fusionner matin + après-midi
    const groupedIncidentsMap = new Map();
    absencesToday.forEach((abs) => {
      const empId = (abs.employee?._id || abs.employee)?.toString() || "unknown";
      if (!groupedIncidentsMap.has(empId)) {
        groupedIncidentsMap.set(empId, []);
      }
      groupedIncidentsMap.get(empId).push(abs);
    });

    for (const [empId, absGroup] of groupedIncidentsMap.entries()) {
      const absRecords = absGroup.filter((a) => a.type === "Absence");
      const otherRecords = absGroup.filter((a) => a.type !== "Absence" && a.type !== "Télétravail");

      if (absRecords.length > 0) {
        const hasMorning = absRecords.some((a) => a.demiJournee === "Matin" || a.motif?.toLowerCase().includes("matin"));
        const hasAfternoon = absRecords.some((a) => a.demiJournee === "Après-midi" || a.motif?.toLowerCase().includes("après-midi"));
        const hasFull = absRecords.some(
          (a) => a.demiJournee === "Journée entière" || !a.demiJournee || a.motif?.toLowerCase().includes("toute la journée")
        );

        let typeLabel = "Absence toute la journée";
        let motifLabel = "Absence toute la journée";

        if ((hasMorning && hasAfternoon) || hasFull || absRecords.length > 1) {
          typeLabel = "Absence toute la journée";
          motifLabel = "Absence toute la journée";
        } else if (hasMorning && !hasAfternoon) {
          typeLabel = "Absence le matin";
          motifLabel = "Absence le matin";
        } else if (hasAfternoon && !hasMorning) {
          typeLabel = "Absence l'après-midi";
          motifLabel = "Absence l'après-midi";
        }

        const ref = absRecords[0];
        addedIncidentsMap.add(`${empId}_Absence`);
        incidentItems.push({
          _id: ref._id,
          employee: ref.employee,
          type: typeLabel,
          date: ref.date,
          retardMinutes: ref.retardMinutes || 0,
          heureDepart: ref.heureDepart || "",
          motif: ref.motif && !ref.motif.toLowerCase().includes("pointage") ? ref.motif : motifLabel,
          justifiee: absRecords.every((a) => a.justifiee),
          createdAt: ref.createdAt || ref.date || targetDate,
        });
      }

      otherRecords.forEach((ref) => {
        const key = `${empId}_${ref.type}`;
        if (!addedIncidentsMap.has(key)) {
          addedIncidentsMap.add(key);
          incidentItems.push({
            _id: ref._id,
            employee: ref.employee,
            type: ref.type,
            date: ref.date,
            retardMinutes: ref.retardMinutes || 0,
            heureDepart: ref.heureDepart || "",
            motif: ref.motif || ref.type,
            justifiee: ref.justifiee || false,
            createdAt: ref.createdAt || ref.date || targetDate,
          });
        }
      });
    }

    // Ajouter les absences présumées d'Attendance du jour si non déjà présentes
    presumedAbsencesToday.forEach((att) => {
      const emp = att.employee || (att.user?.employee ? allEmployees.find(e => e._id.toString() === att.user.employee.toString()) : null) || {
        nom: att.user?.name || "Collaborateur",
        prenom: "",
        matricule: "POINTAGE",
        departement: "Général",
      };
      const empId = (emp._id || att._id).toString();
      if (!addedIncidentsMap.has(`${empId}_Absence`)) {
        addedIncidentsMap.add(`${empId}_Absence`);
        let absLabel = "Absence toute la journée";
        if (att.presenceStatus === "Absent le matin" || att.morning?.status === "Absent") absLabel = "Absence le matin";
        else if (att.presenceStatus === "Absent l'après-midi" || att.afternoon?.status === "Absent") absLabel = "Absence l'après-midi";

        incidentItems.push({
          _id: att._id,
          employee: emp,
          type: absLabel,
          date: att.date || targetDate,
          retardMinutes: 0,
          heureDepart: "",
          motif: absLabel,
          justifiee: att.isRegularized || false,
          createdAt: att.updatedAt || att.createdAt || targetDate,
        });
      }
    });

    // Filtrer STRICTEMENT les incidents de la journée en cours
    // et trier du plus récent au plus ancien (limité à 8)
    const recentIncidents = incidentItems
      .filter((inc) => {
        const d = new Date(inc.date || inc.createdAt);
        return !isNaN(d.getTime()) && d >= startOfDay && d <= endOfDay;
      })
      .sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date))
      .slice(0, 8);

    // 7. Motifs d'absence du mois (distribution réelle consolidée)
    const paidLeavesMonth = await Leave.countDocuments({
      $or: [
        { typeConge: /annuel|payé|rtt/i },
        { typeConge: "Congé annuel" },
      ],
      statut: "Approuvé",
      dateDebut: { $gte: startOfMonth, $lt: startOfNextMonth },
    });

    const sickLeavesMonth = await Leave.countDocuments({
      typeConge: /malad/i,
      statut: "Approuvé",
      dateDebut: { $gte: startOfMonth, $lt: startOfNextMonth },
    });

    const otherLeavesMonth = await Leave.countDocuments({
      typeConge: { $not: /annuel|payé|rtt|malad/i },
      statut: "Approuvé",
      dateDebut: { $gte: startOfMonth, $lt: startOfNextMonth },
    });

    const sickAbsences = monthAbsences.filter(
      (a) => a.type === "Absence" && /malad|santé|médic/i.test(a.motif || "")
    ).length;

    const personalAbsences = monthAbsences.filter(
      (a) => a.type === "Absence" && /personn|famill|urgence/i.test(a.motif || "")
    ).length;

    const unjustifiedMonthAbsence = monthAbsences.filter(
      (a) => a.type === "Absence" && !a.justifiee && !/malad|santé|personn|famill/i.test(a.motif || "")
    ).length;

    const presumedMonthAttendance = monthAttendances.filter(
      (a) => (a.presenceStatus === "Absent présumé" || a.presenceStatus === "Absent confirmé") && !a.isRegularized
    ).length;

    const unjustifiedMonth = Math.max(unjustifiedMonthAbsence, presumedMonthAttendance);
    const delaysMonth = Math.max(monthDelaysFromAbsence.length, monthDelaysFromAttendance.length);

    const congesVal = paidLeavesMonth + otherLeavesMonth;
    const maladieVal = sickLeavesMonth + sickAbsences;
    const persoVal = personalAbsences;
    const retardsVal = delaysMonth;
    const injustifieesVal = unjustifiedMonth;

    const totalEvents = congesVal + maladieVal + persoVal + retardsVal + injustifieesVal;
    const safeTotal = totalEvents > 0 ? totalEvents : 1;

    let motifs = [];
    if (totalEvents > 0) {
      motifs = [
        {
          name: "Congés payés & RTT",
          count: congesVal,
          color: "#2563eb",
          percent: Math.round((congesVal / safeTotal) * 100),
        },
        {
          name: "Maladie & Santé",
          count: maladieVal,
          color: "#0d9488",
          percent: Math.round((maladieVal / safeTotal) * 100),
        },
        {
          name: "Raisons personnelles",
          count: persoVal,
          color: "#8b5cf6",
          percent: Math.round((persoVal / safeTotal) * 100),
        },
        {
          name: "Absences non justifiées",
          count: injustifieesVal,
          color: "#dc2626",
          percent: Math.round((injustifieesVal / safeTotal) * 100),
        },
        {
          name: "Retards de pointage",
          count: retardsVal,
          color: "#f59e0b",
          percent: Math.max(0, 100 - (
            Math.round((congesVal / safeTotal) * 100) +
            Math.round((maladieVal / safeTotal) * 100) +
            Math.round((persoVal / safeTotal) * 100) +
            Math.round((injustifieesVal / safeTotal) * 100)
          )),
        },
      ].filter((m) => m.count > 0 || totalEvents === 0);
    } else {
      // Aucun incident enregistré ce mois : afficher une répartition nominale saine
      motifs = [
        { name: "Congés & Repos", count: 0, percent: 50, color: "#2563eb" },
        { name: "Maladie", count: 0, percent: 25, color: "#0d9488" },
        { name: "Raisons personnelles", count: 0, percent: 15, color: "#8b5cf6" },
        { name: "Non justifiées", count: 0, percent: 10, color: "#dc2626" },
      ];
    }

    res.json({
      cards: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        onLeaveEmployees,
        presenceRate,
        onSiteCount,
        teleworkToday,
        delaysToday: delaysTodayCount,
        avgDelayMinutes,
        absencesToday: absencesTodayCount,
        congesToday,
        maladieToday,
        unjustifiedToday: unjustifiedTodayCount,
        pendingLeaves,
        approvedLeaves,
        correctionRequestsPending,
        absencesThisMonth: monthAbsences.length + presumedMonthAttendance,
        delaysThisMonth: delaysMonth,
        unjustifiedAbsences: unjustifiedMonth,
      },
      employeesByDepartment: deptStats,
      unjustifiedAbsencesList,
      recentIncidents,
      motifsAbsence: {
        totalDays: totalEvents,
        items: motifs,
      },
    });
  } catch (error) {
    console.error("Erreur getDashboardStats:", error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getDashboardStats };