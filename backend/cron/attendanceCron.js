const cron = require("node-cron");
const Attendance = require("../models/Attendance");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Leave = require("../models/Leave");
const WorkSchedule = require("../models/WorkSchedule");
const { normalizeDate, parseTimeToDate, detectAndSyncUnjustifiedAbsences, syncPastBusinessDays } = require("../utils/attendanceService");

/**
 * Tâche 1 : Détection des absences de pointage (EF-05, EF-16)
 * Tout collaborateur sans pointage d'arrivée après le seuil est directement considéré en absence non justifiée
 * Se déclenche toutes les 15 minutes entre 08h00 et 18h00 (du lundi au vendredi)
 */
async function detectPresumedAbsences() {
  try {
    await detectAndSyncUnjustifiedAbsences(new Date());
  } catch (error) {
    console.error("Erreur dans detectPresumedAbsences (cron):", error.message);
  }
}

/**
 * Tâche 2 : Détection des départs manquants et pointages incomplets (EF-06, EF-11, EF-16)
 * Se déclenche chaque soir à 21h00
 */
async function detectMissingClockOuts() {
  try {
    const now = new Date();
    const today = normalizeDate(now);

    const attendances = await Attendance.find({
      date: today,
      "clockIn.time": { $ne: null },
      "clockOut.time": null,
    });

    for (const att of attendances) {
      // Clôturer toute pause ouverte
      const openBreak = att.breaks.find((b) => !b.endTime);
      if (openBreak) {
        openBreak.endTime = now;
        att.anomalies.push({
          code: "UNCLOSED_BREAK",
          description: "Pause non terminée manuellement avant la fin de journée.",
          detectedAt: now,
        });
      }

      att.presenceStatus = "Pointage incomplet";
      att.currentStatus = "Pointage incomplet";
      att.anomalies.push({
        code: "MISSING_CLOCK_OUT",
        description: "Pointage de départ manquant à la clôture de la journée.",
        detectedAt: now,
      });

      att.recalculateDurations();
      await att.save();
    }
  } catch (error) {
    console.error("Erreur dans detectMissingClockOuts (cron):", error.message);
  }
}

/**
 * Initialisation des cron jobs
 */
function initAttendanceCron() {
  console.log("Initialisation des tâches planifiées de gestion des présences...");

  // Rattrapage initial des absences des 30 derniers jours ouvrés au démarrage
  syncPastBusinessDays(30)
    .then(() => console.log("[CRON] Rattrapage des absences passées terminé avec succès."))
    .catch((err) => console.error("[CRON] Erreur lors du rattrapage des absences passées:", err.message));

  // 1. Détection après fermeture de la fenêtre d'arrivée du matin (09h31)
  cron.schedule("31 9 * * 1-5", () => {
    console.log("[CRON] Détection des absences non justifiées du matin (09h31)");
    detectPresumedAbsences();
  });

  // 2. Détection après fermeture de la fenêtre d'arrivée de l'après-midi (15h01)
  cron.schedule("1 15 * * 1-5", () => {
    console.log("[CRON] Détection des absences non justifiées de l'après-midi (15h01)");
    detectPresumedAbsences();
  });

  // 3. Clôture et bilan de fin de journée à 18h16 (après fermeture de la badgeuse à 18h15)
  cron.schedule("16 18 * * 1-5", () => {
    console.log("[CRON] Clôture et bilan de fin de journée (18h16)");
    detectPresumedAbsences();
  });

  // 4. Polling de sécurité toutes les 15 minutes du lundi au vendredi entre 08h et 19h
  cron.schedule("*/15 8-19 * * 1-5", () => {
    detectPresumedAbsences();
  });

  // 5. Chaque soir à 21h00 du lundi au vendredi : clôture des pointages incomplets
  cron.schedule("0 21 * * 1-5", () => {
    detectMissingClockOuts();
  });
}

module.exports = {
  initAttendanceCron,
  detectPresumedAbsences,
  detectMissingClockOuts,
};
