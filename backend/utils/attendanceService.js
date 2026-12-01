const mongoose = require("mongoose");
const WorkSchedule = require("../models/WorkSchedule");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Department = require("../models/Department");

/**
 * Normalise une date à minuit (00:00:00.000) en heure locale pour l'unicité journalière
 */
function normalizeDate(d = new Date()) {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  return date;
}

/**
 * Convertit une chaîne "HH:mm" pour une date donnée en objet Date
 */
function parseTimeToDate(dateObj, timeStr) {
  const [hours, minutes] = timeStr.split(":").map(Number);
  const result = new Date(dateObj);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

/**
 * Convertit un objet Date en minutes depuis minuit (heure locale)
 */
function getMinutesFromMidnight(date = new Date()) {
  const d = new Date(date);
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * Plages horaires strictes de l'entreprise
 * - Matin : 08h30 - 12h30
 * - Pause déjeuner : 12h30 - 14h00
 * - Après-midi : 14h00 - 18h00
 */
const TIME_WINDOWS = {
  // Matin
  MORNING_OPEN: 8 * 60 + 15,          // 08:15 (495) ouverture badgeuse
  MORNING_START: 8 * 60 + 30,         // 08:30 (510) début travail
  MORNING_ON_TIME_END: 8 * 60 + 45,   // 08:45 (525) fin arrivée à l'heure
  MORNING_LATE_END: 9 * 60 + 30,      // 09:30 (570) fin arrivée en retard (au-delà: indisponible)

  MORNING_EMERGENCY_START: 8 * 60 + 30, // 08:30 (510)
  MORNING_EMERGENCY_END: 12 * 60 + 30,  // 12:30 (750)

  LUNCH_DEPARTURE_START: 12 * 60 + 30, // 12:30 (750) départ pause déjeuner autorisé
  LUNCH_DEPARTURE_END: 12 * 60 + 45,   // 12:45 (765) fin fenêtre départ déjeuner

  // Après-midi
  AFTERNOON_OPEN: 13 * 60 + 45,        // 13:45 (825) ouverture badgeuse après-midi
  AFTERNOON_START: 14 * 60 + 0,        // 14:00 (840) début travail après-midi
  AFTERNOON_ON_TIME_END: 14 * 60 + 15, // 14:15 (855) fin arrivée à l'heure
  AFTERNOON_LATE_END: 15 * 60 + 0,     // 15:00 (900) fin arrivée en retard (au-delà: indisponible)

  AFTERNOON_EMERGENCY_START: 14 * 60 + 0, // 14:00 (840)
  AFTERNOON_EMERGENCY_END: 18 * 60 + 0,   // 18:00 (1080)

  FINAL_EXIT_START: 18 * 60 + 0,       // 18:00 (1080) départ définitif autorisé
  FINAL_EXIT_END: 18 * 60 + 15,        // 18:15 (1095) fin départ / fermeture badgeuse
};

/**
 * Récupère l'horaire de travail applicable pour un utilisateur
 */
async function getApplicableSchedule(userId) {
  const user = await User.findById(userId).populate("employee");
  if (user && user.employee) {
    const empId = user.employee._id || user.employee;
    const empSchedule = await WorkSchedule.findOne({
      scope: "EMPLOYEE",
      employee: empId,
    });
    if (empSchedule) return empSchedule;

    if (user.employee.departement) {
      let deptSchedule = null;
      if (mongoose.Types.ObjectId.isValid(user.employee.departement)) {
        deptSchedule = await WorkSchedule.findOne({
          scope: "DEPARTMENT",
          department: user.employee.departement,
        });
      } else {
        const deptDoc = await Department.findOne({ name: user.employee.departement });
        if (deptDoc) {
          deptSchedule = await WorkSchedule.findOne({
            scope: "DEPARTMENT",
            department: deptDoc._id,
          });
        }
      }
      if (deptSchedule) return deptSchedule;
    }
  }
  return await WorkSchedule.getDefaultSchedule();
}

/**
 * Évalue une tentative de pointage d'arrivée (Clock In)
 */
function evaluateArrivalWindow(clockInDate = new Date()) {
  const currentDay = clockInDate.getDay();
  if (currentDay === 0 || currentDay === 6) {
    return {
      allowed: false,
      session: null,
      isWeekend: true,
      message: "Pointage indisponible le week-end (samedi et dimanche ne sont pas travaillés).",
    };
  }

  const minutes = getMinutesFromMidnight(clockInDate);

  // 1. Avant 08h15 : pointage indisponible
  if (minutes < TIME_WINDOWS.MORNING_OPEN) {
    return {
      allowed: false,
      session: "morning",
      message: "Pointage indisponible avant 08h15. La badgeuse du matin ouvre à 08h15.",
    };
  }

  // 2. 08h15 – 08h45 : Arrivée à l'heure (Matin)
  if (minutes >= TIME_WINDOWS.MORNING_OPEN && minutes <= TIME_WINDOWS.MORNING_ON_TIME_END) {
    return {
      allowed: true,
      session: "morning",
      status: "À l'heure",
      lateMinutes: 0,
      isLate: false,
      message: "Arrivée du matin enregistrée à l'heure.",
    };
  }

  // 3. Après 08h45 – 09h30 : Arrivée en retard (Matin, retard calculé par rapport à 08h30)
  if (minutes > TIME_WINDOWS.MORNING_ON_TIME_END && minutes <= TIME_WINDOWS.MORNING_LATE_END) {
    const lateMinutes = Math.max(1, minutes - TIME_WINDOWS.MORNING_START);
    return {
      allowed: true,
      session: "morning",
      status: "En retard",
      lateMinutes,
      isLate: true,
      message: `Arrivée du matin enregistrée en retard (${lateMinutes} min de retard par rapport à 08h30).`,
    };
  }

  // 4. Après 09h30 et avant 13h45 : Pointage arrivée matin indisponible
  if (minutes > TIME_WINDOWS.MORNING_LATE_END && minutes < TIME_WINDOWS.AFTERNOON_OPEN) {
    return {
      allowed: false,
      isClosedForSession: true,
      session: "morning",
      message: "Pointage d'arrivée du matin fermé depuis 09h30. Absence constatée pour le matin. Prochaine ouverture à 13h45 pour l'après-midi.",
    };
  }

  // 5. 13h45 – 14h15 : Arrivée à l'heure (Après-midi)
  if (minutes >= TIME_WINDOWS.AFTERNOON_OPEN && minutes <= TIME_WINDOWS.AFTERNOON_ON_TIME_END) {
    return {
      allowed: true,
      session: "afternoon",
      status: "À l'heure",
      lateMinutes: 0,
      isLate: false,
      message: "Arrivée de l'après-midi enregistrée à l'heure.",
    };
  }

  // 6. Après 14h15 – 15h00 : Arrivée en retard (Après-midi, retard calculé par rapport à 14h00)
  if (minutes > TIME_WINDOWS.AFTERNOON_ON_TIME_END && minutes <= TIME_WINDOWS.AFTERNOON_LATE_END) {
    const lateMinutes = Math.max(1, minutes - TIME_WINDOWS.AFTERNOON_START);
    return {
      allowed: true,
      session: "afternoon",
      status: "En retard",
      lateMinutes,
      isLate: true,
      message: `Arrivée de l'après-midi enregistrée en retard (${lateMinutes} min de retard par rapport à 14h00).`,
    };
  }

  // 7. Après 15h00 : Pointage d'arrivée après-midi indisponible
  return {
    allowed: false,
    isClosedForSession: true,
    session: "afternoon",
    message: "Pointage d'arrivée indisponible après 15h00. Les arrivées de l'après-midi sont closes.",
  };
}

/**
 * Évalue une tentative de pointage de départ (Clock Out standard)
 */
function evaluateDepartureWindow(clockOutDate = new Date()) {
  const currentDay = clockOutDate.getDay();
  if (currentDay === 0 || currentDay === 6) {
    return {
      allowed: false,
      session: null,
      isWeekend: true,
      message: "Pointage de départ indisponible le week-end (samedi et dimanche ne sont pas travaillés).",
    };
  }

  const minutes = getMinutesFromMidnight(clockOutDate);

  // 1. Départ pour la pause déjeuner (12h30 – 12h45)
  if (minutes >= TIME_WINDOWS.LUNCH_DEPARTURE_START && minutes <= TIME_WINDOWS.LUNCH_DEPARTURE_END) {
    return {
      allowed: true,
      type: "lunch_break",
      session: "morning",
      message: "Départ pour la pause déjeuner autorisé.",
    };
  }

  // 2. Départ définitif autorisé (18h00 – 18h15)
  if (minutes >= TIME_WINDOWS.FINAL_EXIT_START && minutes <= TIME_WINDOWS.FINAL_EXIT_END) {
    return {
      allowed: true,
      type: "final_exit",
      session: "afternoon",
      message: "Départ définitif autorisé. Fin de journée et bilan de présence.",
    };
  }

  // 3. Avant 12h30
  if (minutes < TIME_WINDOWS.LUNCH_DEPARTURE_START) {
    return {
      allowed: false,
      canUseEmergency: minutes >= TIME_WINDOWS.MORNING_EMERGENCY_START,
      message: "Le départ pour le déjeuner est autorisé entre 12h30 et 12h45. En cas d'impératif, effectuez un départ d'urgence.",
    };
  }

  // 4. Entre 12h45 et 18h00
  if (minutes > TIME_WINDOWS.LUNCH_DEPARTURE_END && minutes < TIME_WINDOWS.FINAL_EXIT_START) {
    return {
      allowed: false,
      canUseEmergency: minutes >= TIME_WINDOWS.AFTERNOON_EMERGENCY_START,
      message: "Le départ définitif est autorisé entre 18h00 et 18h15. En cas d'impératif, effectuez un départ d'urgence.",
    };
  }

  // 5. Après 18h15
  return {
    allowed: false,
    canUseEmergency: false,
    message: "Pointage indisponible après 18h15. La badgeuse est fermée pour la journée.",
  };
}

/**
 * Évalue une demande de départ d'urgence
 * - 08h30 – 12h30 pour le matin
 * - 14h00 – 18h00 pour l'après-midi
 */
function evaluateEmergencyDepartureWindow(date = new Date()) {
  const minutes = getMinutesFromMidnight(date);

  if (minutes >= TIME_WINDOWS.MORNING_EMERGENCY_START && minutes <= TIME_WINDOWS.MORNING_EMERGENCY_END) {
    return {
      allowed: true,
      session: "morning",
      message: "Départ d'urgence du matin autorisé. Présence du matin conservée avec mention « Départ d'urgence ».",
    };
  }

  if (minutes >= TIME_WINDOWS.AFTERNOON_EMERGENCY_START && minutes <= TIME_WINDOWS.AFTERNOON_EMERGENCY_END) {
    return {
      allowed: true,
      session: "afternoon",
      message: "Départ d'urgence de l'après-midi autorisé. Présence de l'après-midi conservée avec mention « Départ d'urgence ».",
    };
  }

  return {
    allowed: false,
    session: null,
    message: "Départ d'urgence non applicable en dehors des plages d'activité (08h30-12h30 et 14h00-18h00).",
  };
}

/**
 * Fournit les informations en temps réel sur la fenêtre de pointage actuelle
 */
function getCurrentWindowInfo(date = new Date()) {
  const minutes = getMinutesFromMidnight(date);
  const arr = evaluateArrivalWindow(date);
  const dep = evaluateDepartureWindow(date);
  const emg = evaluateEmergencyDepartureWindow(date);

  let currentPeriodName = "Fermé";
  let badgeColor = "gray";

  if (minutes < TIME_WINDOWS.MORNING_OPEN) {
    currentPeriodName = "Avant ouverture matin (Ouverture à 08h15)";
    badgeColor = "gray";
  } else if (minutes <= TIME_WINDOWS.MORNING_ON_TIME_END) {
    currentPeriodName = "Arrivée Matin (À l'heure)";
    badgeColor = "emerald";
  } else if (minutes <= TIME_WINDOWS.MORNING_LATE_END) {
    currentPeriodName = "Arrivée Matin (En retard)";
    badgeColor = "amber";
  } else if (minutes < TIME_WINDOWS.LUNCH_DEPARTURE_START) {
    currentPeriodName = "Travail Matin (Arrivée fermée / Départ d'urgence possible)";
    badgeColor = "blue";
  } else if (minutes <= TIME_WINDOWS.LUNCH_DEPARTURE_END) {
    currentPeriodName = "Départ Pause Déjeuner (12h30 - 12h45)";
    badgeColor = "emerald";
  } else if (minutes < TIME_WINDOWS.AFTERNOON_OPEN) {
    currentPeriodName = "Pause Déjeuner (Reprise à 13h45)";
    badgeColor = "indigo";
  } else if (minutes <= TIME_WINDOWS.AFTERNOON_ON_TIME_END) {
    currentPeriodName = "Arrivée Après-midi (À l'heure)";
    badgeColor = "emerald";
  } else if (minutes <= TIME_WINDOWS.AFTERNOON_LATE_END) {
    currentPeriodName = "Arrivée Après-midi (En retard)";
    badgeColor = "amber";
  } else if (minutes < TIME_WINDOWS.FINAL_EXIT_START) {
    currentPeriodName = "Travail Après-midi (Arrivée fermée / Départ d'urgence possible)";
    badgeColor = "blue";
  } else if (minutes <= TIME_WINDOWS.FINAL_EXIT_END) {
    currentPeriodName = "Départ Définitif (18h00 - 18h15)";
    badgeColor = "purple";
  } else {
    currentPeriodName = "Badgeuse fermée pour la journée";
    badgeColor = "rose";
  }

  const isAvailable = Boolean(arr.allowed || dep.allowed || emg.allowed);

  return {
    minutes,
    currentPeriodName,
    badgeColor,
    arrival: arr,
    departure: dep,
    emergency: emg,
    timeWindows: TIME_WINDOWS,
    isAvailable,
    isClosed: !isAvailable,
  };
}

/**
 * Calcule la synthèse de présence journalière en évaluant le matin et l'après-midi de manière indépendante
 */
function computeDailySummary(attendance, referenceDate = new Date()) {
  if (!attendance) return;

  const now = referenceDate;
  const minutesNow = getMinutesFromMidnight(now);
  const attendanceDate = normalizeDate(attendance.date || now);
  const isTargetToday = normalizeDate(now).getTime() === attendanceDate.getTime();
  const isPastDay = normalizeDate(now).getTime() > attendanceDate.getTime();

  // Détection du passage des seuils horaires
  const morningCutoffPassed = isPastDay || (isTargetToday && minutesNow > TIME_WINDOWS.MORNING_LATE_END);
  const afternoonCutoffPassed = isPastDay || (isTargetToday && minutesNow > TIME_WINDOWS.AFTERNOON_LATE_END);
  const dayEnded = isPastDay || (isTargetToday && minutesNow >= TIME_WINDOWS.FINAL_EXIT_END);

  // 1. Évaluation Matin (08h30 – 12h30)
  // - Arrivée enregistrée : présence établie (À l'heure ou En retard)
  // - Départ d'urgence : présence conservée avec mention « Départ d'urgence »
  // - Aucune arrivée après 09h30 : absent le matin
  let morningStatus = "Non pointé";
  if (attendance.morning?.emergencyExit?.time) {
    morningStatus = "Présent (Départ d'urgence)";
    if (attendance.morning) attendance.morning.status = "Départ d'urgence";
  } else if (attendance.morning?.clockIn?.status === "En retard") {
    morningStatus = "En retard";
    if (attendance.morning) attendance.morning.status = "En retard";
  } else if (attendance.morning?.clockIn?.time) {
    morningStatus = "Présent";
    if (attendance.morning) attendance.morning.status = "Présent";
  } else if (attendance.morning?.status === "Absent" || morningCutoffPassed) {
    morningStatus = "Absent";
    if (attendance.morning) attendance.morning.status = "Absent";
  }

  // 2. Évaluation Après-midi (14h00 – 18h00)
  // - Arrivée enregistrée : présence établie (À l'heure ou En retard)
  // - Départ d'urgence : présence conservée avec mention « Départ d'urgence »
  // - Aucune arrivée après 15h00 : absent l'après-midi, même si présent le matin
  let afternoonStatus = "Non pointé";
  if (attendance.afternoon?.emergencyExit?.time) {
    afternoonStatus = "Présent (Départ d'urgence)";
    if (attendance.afternoon) attendance.afternoon.status = "Départ d'urgence";
  } else if (attendance.afternoon?.clockIn?.status === "En retard") {
    afternoonStatus = "En retard";
    if (attendance.afternoon) attendance.afternoon.status = "En retard";
  } else if (attendance.afternoon?.clockIn?.time) {
    afternoonStatus = "Présent";
    if (attendance.afternoon) attendance.afternoon.status = "Présent";
  } else if (attendance.afternoon?.status === "Absent" || afternoonCutoffPassed) {
    afternoonStatus = "Absent";
    if (attendance.afternoon) attendance.afternoon.status = "Absent";
  }

  // Calcul du retard total cumulé (en minutes)
  const morningLate = attendance.morning?.clockIn?.lateMinutes || 0;
  const afternoonLate = attendance.afternoon?.clockIn?.lateMinutes || 0;
  const totalLateMinutes = morningLate + afternoonLate;

  const morningEmergency = Boolean(attendance.morning?.emergencyExit?.time);
  const afternoonEmergency = Boolean(attendance.afternoon?.emergencyExit?.time);
  const hasEmergencyExit = morningEmergency || afternoonEmergency;

  const emergencyParts = [];
  if (morningEmergency) {
    const timeStr = new Date(attendance.morning.emergencyExit.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const reasonStr = attendance.morning.emergencyExit.reason ? ` - ${attendance.morning.emergencyExit.reason}` : "";
    emergencyParts.push(`Matin (${timeStr}${reasonStr})`);
  }
  if (afternoonEmergency) {
    const timeStr = new Date(attendance.afternoon.emergencyExit.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const reasonStr = attendance.afternoon.emergencyExit.reason ? ` - ${attendance.afternoon.emergencyExit.reason}` : "";
    emergencyParts.push(`Après-midi (${timeStr}${reasonStr})`);
  }
  const emergencyDetails = emergencyParts.join(" | ");

  // 3. Détermination du statut de présence global (Bilan journée)
  let presenceStatus = "Non pointé";
  let summaryText = "";

  const isMorningPresent = morningStatus.startsWith("Présent") || morningStatus === "En retard";
  const isAfternoonPresent = afternoonStatus.startsWith("Présent") || afternoonStatus === "En retard";
  const isMorningAbsent = morningStatus === "Absent";
  const isAfternoonAbsent = afternoonStatus === "Absent";

  if (isMorningAbsent && isAfternoonAbsent) {
    presenceStatus = "Absent toute la journée";
    summaryText = "Absent toute la journée (Aucun pointage matin et après-midi).";
  } else if (isMorningAbsent && isAfternoonPresent) {
    presenceStatus = "Absent le matin";
    summaryText = `Absent le matin | Après-midi: ${afternoonStatus}${afternoonLate > 0 ? ` (${afternoonLate} min retard)` : ""}`;
  } else if (isMorningPresent && isAfternoonAbsent) {
    presenceStatus = "Absent l'après-midi";
    summaryText = `Matin: ${morningStatus}${morningLate > 0 ? ` (${morningLate} min retard)` : ""} | Absent l'après-midi`;
  } else if (isMorningPresent && isAfternoonPresent) {
    if (hasEmergencyExit) {
      presenceStatus = "Départ d'urgence";
      summaryText = `Présent sur les deux demi-journées avec mention « Départ d'urgence » (${emergencyDetails || "Présence conservée"}). Retard cumulé: ${totalLateMinutes} min.`;
    } else if (totalLateMinutes > 0) {
      presenceStatus = "En retard";
      summaryText = `Présent toute la journée avec ${totalLateMinutes} min de retard cumulé (Matin: ${morningLate} min, Après-midi: ${afternoonLate} min).`;
    } else {
      presenceStatus = "À l'heure";
      summaryText = "Présent toute la journée à l'heure sur les deux sessions.";
    }
  } else if (isMorningPresent && afternoonStatus === "Non pointé") {
    if (morningEmergency) {
      presenceStatus = "Départ d'urgence";
    } else if (morningLate > 0) {
      presenceStatus = "En retard";
    } else {
      presenceStatus = "À l'heure";
    }
    summaryText = `Matin: ${morningStatus}${morningLate > 0 ? ` (${morningLate} min retard)` : ""} | Après-midi: En attente`;
  } else if (isMorningAbsent && afternoonStatus === "Non pointé") {
    presenceStatus = "Absent le matin";
    summaryText = "Absent le matin | Après-midi: En attente";
  } else {
    presenceStatus = "Non pointé";
    summaryText = "En attente du pointage d'arrivée du matin.";
  }

  // Mise à jour de l'objet attendance
  if (!attendance.dailySummary) attendance.dailySummary = {};
  attendance.dailySummary.morningStatus = morningStatus;
  attendance.dailySummary.afternoonStatus = afternoonStatus;
  attendance.dailySummary.totalLateMinutes = totalLateMinutes;
  attendance.dailySummary.hasEmergencyExit = hasEmergencyExit;
  attendance.dailySummary.emergencyDetails = emergencyDetails;
  attendance.dailySummary.summaryText = summaryText;

  // Si on a dépassé 18h15 ou si on évalue une date passée, marquer comme clôturé
  if (dayEnded) {
    attendance.dailySummary.isFinalized = true;
    if (!attendance.dailySummary.finalizedAt) attendance.dailySummary.finalizedAt = now;
  }

  attendance.presenceStatus = presenceStatus;
  return attendance;
}

/**
 * Synchronise un pointage d'arrivée avec le module des Absences et Retards
 */
async function syncSessionAbsence({
  user,
  employeeId,
  today,
  session = "morning",
  isLate,
  lateMinutes,
  clockInDate = new Date(),
  createdBy,
}) {
  const Absence = require("../models/Absence");
  if (!employeeId) return null;

  const todayStart = new Date(today);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  const demiJournee = session === "morning" ? "Matin" : "Après-midi";
  const refTime = session === "morning" ? "08:30" : "14:00";
  const timeStr = clockInDate.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  if (!isLate) {
    // Si à l'heure : annuler toute absence non justifiée enregistrée pour cette demi-journée
    await Absence.deleteMany({
      employee: employeeId,
      date: { $gte: todayStart, $lte: todayEnd },
      demiJournee,
      type: "Absence",
      justifiee: false,
      motif: /pointage/i,
    });
    return null;
  }

  // En retard : créer ou mettre à jour la fiche Retard pour cette demi-journée
  const existingAbsence = await Absence.findOne({
    employee: employeeId,
    date: { $gte: todayStart, $lte: todayEnd },
    demiJournee,
  });

  if (existingAbsence) {
    existingAbsence.type = "Retard";
    existingAbsence.retardMinutes = lateMinutes;
    existingAbsence.heureArrivee = timeStr;
    existingAbsence.motif = `Retard ${demiJournee.toLowerCase()} (${lateMinutes} min)`;
    existingAbsence.commentaire = `Arrivée constatée à ${timeStr} avec un retard de ${lateMinutes} min (horaire de référence: ${refTime}).`;
    await existingAbsence.save();
    return existingAbsence;
  }

  const newRetard = await Absence.create({
    employee: employeeId,
    date: today,
    demiJournee,
    type: "Retard",
    retardMinutes: lateMinutes,
    heureArrivee: timeStr,
    motif: `Retard ${demiJournee.toLowerCase()} (${lateMinutes} min)`,
    justifiee: false,
    commentaire: `Pointage d'arrivée tardif à ${timeStr} (${lateMinutes} min de retard par rapport à ${refTime}).`,
    createdBy: createdBy || user?._id || employeeId,
  });

  return newRetard;
}

/**
 * Enregistre une absence non justifiée pour une demi-journée spécifique
 */
async function recordHalfDayUnjustifiedAbsence({
  user,
  employee,
  today,
  session = "morning", // "morning" | "afternoon"
  now = new Date(),
}) {
  const Attendance = require("../models/Attendance");
  const Absence = require("../models/Absence");
  const Employee = require("../models/Employee");

  // Règle absolue : L'administrateur n'est JAMAIS marqué absent
  if (user && user.role === "admin" && !user.employee && !employee) {
    return null;
  }

  const todayStart = new Date(today);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  const demiJournee = session === "morning" ? "Matin" : "Après-midi";
  const limitTime = session === "morning" ? "09h30" : "15h00";

  let empId = employee?._id || employee || user?.employee?._id || user?.employee;
  if (!empId && user?._id) {
    const empDoc = await Employee.findOne({ user: user._id });
    if (empDoc) empId = empDoc._id;
  }

  // Ne jamais créer d'absence si aucun collaborateur réel n'est rattaché
  if (!empId || !user?._id) {
    return null;
  }

  let attendance = await Attendance.findOne({ employee: empId, date: today });
  if (!attendance && user?._id) {
    attendance = await Attendance.findOne({ user: user._id, date: today });
  }

  if (!attendance) {
    attendance = new Attendance({
      user: user?._id || null,
      employee: empId,
      date: today,
    });
  } else {
    if (!attendance.employee) attendance.employee = empId;
    if (!attendance.user && user?._id) attendance.user = user._id;
  }

  // Mise à jour de la session
  if (session === "morning" && !attendance.morning?.clockIn?.time) {
    attendance.morning.status = "Absent";
    const code = "MORNING_ABSENCE";
    if (!attendance.anomalies.some((a) => a.code === code)) {
      attendance.anomalies.push({
        code,
        description: `Aucun pointage d'arrivée enregistré pour le matin après 09h30. Absent le matin.`,
        detectedAt: now,
      });
    }
  }

  if (session === "afternoon" && !attendance.afternoon?.clockIn?.time) {
    attendance.afternoon.status = "Absent";
    const code = "AFTERNOON_ABSENCE";
    if (!attendance.anomalies.some((a) => a.code === code)) {
      attendance.anomalies.push({
        code,
        description: `Aucun pointage d'arrivée enregistré pour l'après-midi après 15h00. Absent l'après-midi.`,
        detectedAt: now,
      });
    }
  }

  computeDailySummary(attendance);
  await attendance.save();

  // Sauvegarde dans la collection Absence
  if (empId) {
    const existingFullDay = await Absence.findOne({
      employee: empId,
      date: { $gte: todayStart, $lte: todayEnd },
      demiJournee: "Journée entière",
    });

    if (existingFullDay) {
      // Déjà enregistré pour toute la journée
      return attendance;
    }

    const otherRegex = session === "morning" ? /après-midi|apres-midi/i : /matin/i;
    const existingOtherSession = await Absence.findOne({
      employee: empId,
      date: { $gte: todayStart, $lte: todayEnd },
      type: "Absence",
      $or: [
        { demiJournee: { $regex: otherRegex } },
        { motif: { $regex: otherRegex } },
      ],
    });

    const existingCurrentSession = await Absence.findOne({
      employee: empId,
      date: { $gte: todayStart, $lte: todayEnd },
      demiJournee,
    });

    if (existingOtherSession) {
      // Absent le matin ET l'après-midi : enregistrer une seule "Absence toute la journée"
      existingOtherSession.demiJournee = "Journée entière";
      existingOtherSession.type = "Absence";
      existingOtherSession.motif = "Absence toute la journée";
      existingOtherSession.commentaire = "Absence constatée matin et après-midi (absence toute la journée).";
      await existingOtherSession.save();

      // Supprimer le doublon potentiel
      if (existingCurrentSession && existingCurrentSession._id.toString() !== existingOtherSession._id.toString()) {
        await Absence.deleteOne({ _id: existingCurrentSession._id });
      }
    } else if (existingCurrentSession) {
      if (existingCurrentSession.type === "Absence" && !existingCurrentSession.justifiee) {
        existingCurrentSession.demiJournee = demiJournee;
        existingCurrentSession.motif = session === "morning" ? "Absence le matin" : "Absence l'après-midi";
        await existingCurrentSession.save();
      }
    } else {
      // Absent seulement pour cette demi-journée
      await Absence.create({
        employee: empId,
        date: today,
        demiJournee,
        type: "Absence",
        motif: session === "morning" ? "Absence le matin" : "Absence l'après-midi",
        justifiee: false,
        retardMinutes: 0,
        commentaire: `Absence non justifiée constatée automatiquement : aucun pointage après ${limitTime} (${demiJournee.toLowerCase()}).`,
        createdBy: user?._id || empId,
      });
    }
  }

  return attendance;
}

/**
 * Tâche globale de détection des absences par demi-journée et bilan journalier
 */
async function detectAndSyncUnjustifiedAbsences(targetDate = new Date()) {
  const Attendance = require("../models/Attendance");
  const Leave = require("../models/Leave");
  const Employee = require("../models/Employee");
  const User = require("../models/User");

  const now = new Date();
  const today = normalizeDate(targetDate);
  const todayNormalized = normalizeDate(now);

  // RÈGLE MÉTIER STRICTE : Une absence ou un retard ne peut JAMAIS être constaté ou synchronisé
  // pour une date future ! (Seuls les congés validés peuvent exister dans le futur).
  if (today.getTime() > todayNormalized.getTime()) {
    return;
  }

  const isTargetToday = todayNormalized.getTime() === today.getTime();
  const currentDay = targetDate.getDay();

  // Travail du Lundi au Vendredi : le week-end (Samedi et Dimanche) n'est pas ouvré
  if (currentDay === 0 || currentDay === 6) {
    return; // Samedi et Dimanche ne sont pas travaillés
  }

  const defaultSchedule = await WorkSchedule.getDefaultSchedule();
  if (defaultSchedule.workingDays && !defaultSchedule.workingDays.includes(currentDay)) {
    return;
  }

  const minutesNow = isTargetToday ? getMinutesFromMidnight(now) : 23 * 60;

  // Parcourir TOUS les employés actifs de l'entreprise
  const activeEmployees = await Employee.find({ statut: "Actif" });
  const todayStart = new Date(today);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);

  for (const emp of activeEmployees) {
    const empId = emp._id;

    // Trouver le compte utilisateur employé associé
    let user = await User.findOne({
      $or: [{ employee: empId }, { email: emp.email }],
      role: { $ne: "admin" },
    });

    // Attendance requires a real user; an unlinked employee cannot be auto-pointed.
    if (!user) continue;

    // Vérifier si un congé approuvé couvre aujourd'hui
    const leave = await Leave.findOne({
      employee: empId,
      statut: "Approuvé",
      dateDebut: { $lte: todayEnd },
      dateFin: { $gte: todayStart },
    });

    if (leave) {
      continue;
    }

    let attendance = await Attendance.findOne({ employee: empId, date: today });
    if (!attendance && user._id) {
      attendance = await Attendance.findOne({ user: user._id, date: today });
    }

    // 1. Détection absence Matin (après 09h30)
    if (minutesNow > TIME_WINDOWS.MORNING_LATE_END) {
      if (!attendance?.morning?.clockIn?.time && !attendance?.clockIn?.time) {
        attendance = await recordHalfDayUnjustifiedAbsence({
          user,
          employee: emp,
          today,
          session: "morning",
          now,
        });
      }
    }

    // 2. Détection absence Après-midi (après 15h00)
    if (minutesNow > TIME_WINDOWS.AFTERNOON_LATE_END) {
      if (!attendance?.afternoon?.clockIn?.time) {
        attendance = await recordHalfDayUnjustifiedAbsence({
          user,
          employee: emp,
          today,
          session: "afternoon",
          now,
        });
      }
    }

    // 3. Finalisation du bilan (après 18h15)
    if (minutesNow >= TIME_WINDOWS.FINAL_EXIT_END && attendance) {
      computeDailySummary(attendance);
      await attendance.save();
    }
  }
}

/**
 * Rattrape et synchronise automatiquement les absences non justifiées
 * des jours ouvrés passés (du lundi au vendredi) sur les N derniers jours.
 */
async function syncPastBusinessDays(daysBack = 30) {
  try {
    const now = new Date();
    const today = normalizeDate(now);

    for (let i = daysBack; i >= 1; i--) {
      const pastDate = new Date(today);
      pastDate.setDate(pastDate.getDate() - i);
      const dayOfWeek = pastDate.getDay();

      // Ne traiter que les jours ouvrés (du lundi au vendredi)
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        await detectAndSyncUnjustifiedAbsences(pastDate);
      }
    }
  } catch (error) {
    console.error("Erreur dans syncPastBusinessDays:", error.message);
  }
}

/**
 * Synchronisation non bloquante pour les lectures (pages absences / présences / dashboard).
 * Le cron reste la source principale ; ici on limite à une exécution par jour cible
 * toutes les BACKGROUND_SYNC_INTERVAL_MS et on mutualise les appels simultanés,
 * pour que l'affichage n'attende jamais des centaines de requêtes MongoDB.
 */
const BACKGROUND_SYNC_INTERVAL_MS = 5 * 60 * 1000;
const lastBackgroundSync = new Map();
const runningBackgroundSync = new Map();

function requestBackgroundSync(targetDate = new Date()) {
  const key = normalizeDate(targetDate).getTime();
  if (runningBackgroundSync.has(key)) return runningBackgroundSync.get(key);

  const last = lastBackgroundSync.get(key);
  if (last && Date.now() - last < BACKGROUND_SYNC_INTERVAL_MS) return Promise.resolve();

  const run = detectAndSyncUnjustifiedAbsences(targetDate)
    .catch((error) => console.error("Erreur sync absences (arrière-plan):", error.message))
    .then(() => undefined)
    .finally(() => {
      lastBackgroundSync.set(key, Date.now());
      runningBackgroundSync.delete(key);
    });
  runningBackgroundSync.set(key, run);
  return run;
}

function resetBackgroundSyncState() {
  lastBackgroundSync.clear();
  runningBackgroundSync.clear();
}

/**
 * Fonction de compatibilité avec l'ancien evaluateClockInStatus
 */
function evaluateClockInStatus(clockInDate) {
  const res = evaluateArrivalWindow(clockInDate);
  return {
    status: res.status || "À l'heure",
    lateMinutes: res.lateMinutes || 0,
    isLate: Boolean(res.isLate),
    session: res.session,
    allowed: res.allowed,
    message: res.message,
  };
}

module.exports = {
  normalizeDate,
  parseTimeToDate,
  getMinutesFromMidnight,
  TIME_WINDOWS,
  getApplicableSchedule,
  evaluateArrivalWindow,
  evaluateDepartureWindow,
  evaluateEmergencyDepartureWindow,
  getCurrentWindowInfo,
  computeDailySummary,
  syncSessionAbsence,
  recordHalfDayUnjustifiedAbsence,
  detectAndSyncUnjustifiedAbsences,
  syncPastBusinessDays,
  requestBackgroundSync,
  resetBackgroundSyncState,
  evaluateClockInStatus,
};
