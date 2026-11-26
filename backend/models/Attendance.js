const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
      index: true,
    },
    // Date du jour normalisée (ex: 2026-10-12T00:00:00.000Z)
    date: {
      type: Date,
      required: true,
      index: true,
    },
    schedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkSchedule",
      default: null,
    },

    // Pointage d'arrivée (Clock In)
    clockIn: {
      time: { type: Date, default: null },
      ipAddress: { type: String, default: null },
      location: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
        accuracy: { type: Number, default: null },
        distance: { type: Number, default: null },
        geofenceStatus: {
          type: String,
          enum: ["INSIDE", "OUTSIDE", "UNCERTAIN", "NOT_PROVIDED"],
          default: "NOT_PROVIDED",
        },
        capturedAt: { type: Date, default: null },
      },
      status: {
        type: String,
        enum: ["À l'heure", "En retard"],
        default: "À l'heure",
      },
      lateMinutes: { type: Number, default: 0, min: 0 },
    },

    // Pointage de départ (Clock Out)
    clockOut: {
      time: { type: Date, default: null },
      ipAddress: { type: String, default: null },
      location: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
        accuracy: { type: Number, default: null },
        distance: { type: Number, default: null },
        geofenceStatus: {
          type: String,
          enum: ["INSIDE", "OUTSIDE", "UNCERTAIN", "NOT_PROVIDED"],
          default: "NOT_PROVIDED",
        },
        capturedAt: { type: Date, default: null },
      },
      isEarly: { type: Boolean, default: false },
      earlyMinutes: { type: Number, default: 0, min: 0 },
    },

    // Session Matin (08h30 - 12h30)
    morning: {
      clockIn: {
        time: { type: Date, default: null },
        status: { type: String, enum: ["À l'heure", "En retard", null], default: null },
        lateMinutes: { type: Number, default: 0, min: 0 },
      },
      clockOut: {
        time: { type: Date, default: null },
        isLunchBreak: { type: Boolean, default: false },
      },
      emergencyExit: {
        time: { type: Date, default: null },
        reason: { type: String, default: "" },
      },
      status: {
        type: String,
        enum: ["Non pointé", "Présent", "En retard", "Absent", "Départ d'urgence"],
        default: "Non pointé",
      },
    },

    // Session Après-midi (14h00 - 18h00)
    afternoon: {
      clockIn: {
        time: { type: Date, default: null },
        status: { type: String, enum: ["À l'heure", "En retard", null], default: null },
        lateMinutes: { type: Number, default: 0, min: 0 },
      },
      clockOut: {
        time: { type: Date, default: null },
      },
      emergencyExit: {
        time: { type: Date, default: null },
        reason: { type: String, default: "" },
      },
      status: {
        type: String,
        enum: ["Non pointé", "Présent", "En retard", "Absent", "Départ d'urgence"],
        default: "Non pointé",
      },
    },

    // Bilan de journée (EF-16)
    dailySummary: {
      morningStatus: { type: String, default: "Non pointé" },
      afternoonStatus: { type: String, default: "Non pointé" },
      totalLateMinutes: { type: Number, default: 0 },
      hasEmergencyExit: { type: Boolean, default: false },
      emergencyDetails: { type: String, default: "" },
      summaryText: { type: String, default: "" },
      isFinalized: { type: Boolean, default: false },
      finalizedAt: { type: Date, default: null },
    },

    // Pauses & Sorties
    breaks: [
      {
        type: {
          type: String,
          enum: ["Pause café", "Déjeuner", "Sortie autorisée", "Mission pro", "Autre"],
          default: "Pause café",
        },
        startTime: { type: Date, required: true },
        endTime: { type: Date, default: null },
        durationMinutes: { type: Number, default: 0, min: 0 },
        reason: { type: String, default: "" },
      },
    ],

    // Statut en direct (pour savoir ce que fait l'employé en ce moment)
    currentStatus: {
      type: String,
      enum: [
        "Non pointé",
        "Présent",
        "En pause",
        "En sortie",
        "En pause déjeuner",
        "Départ d'urgence",
        "Terminé",
        "Absent présumé",
        "Absent non justifié",
        "Absent le matin",
        "Absent l'après-midi",
        "Absent toute la journée",
        "Pointage incomplet",
        "Régularisé",
      ],
      default: "Non pointé",
    },

    // Statut de synthèse de la journée (pour les rapports RH)
    presenceStatus: {
      type: String,
      enum: [
        "Non pointé",
        "À l'heure",
        "En retard",
        "Départ d'urgence",
        "Absent le matin",
        "Absent l'après-midi",
        "Absent toute la journée",
        "Absent présumé",
        "Absent confirmé",
        "Absent non justifié",
        "Pointage incomplet",
        "Régularisé",
      ],
      default: "Non pointé",
    },

    // Durées cumulées en minutes
    workedDurationMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalBreakMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Liste des anomalies détectées
    anomalies: [
      {
        code: {
          type: String,
          enum: [
            "LATE",
            "PRESUMED_ABSENCE",
            "UNJUSTIFIED_ABSENCE",
            "MORNING_ABSENCE",
            "AFTERNOON_ABSENCE",
            "EMERGENCY_EXIT",
            "MISSING_CLOCK_OUT",
            "MISSING_CLOCK_IN",
            "UNCLOSED_BREAK",
            "EXCESSIVE_BREAK",
            "IP_MISMATCH",
            "GPS_MISMATCH",
            "INCONSISTENT_TIMESTAMPS",
            "OTHER",
          ],
        },
        description: { type: String, required: true },
        detectedAt: { type: Date, default: Date.now },
        resolved: { type: Boolean, default: false },
        resolvedAt: { type: Date },
        resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],

    // Statut de régularisation
    isRegularized: {
      type: Boolean,
      default: false,
    },
    regularizationDetails: {
      requestId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "CorrectionRequest",
      },
      reason: { type: String, default: "" },
      approvedAt: { type: Date },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },

    notes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// Index composé pour s'assurer d'une seule fiche Attendance par utilisateur et par jour
attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

// Calcul des durées à la volée avant sauvegarde
attendanceSchema.methods.recalculateDurations = function () {
  let breakTotal = 0;
  if (this.breaks && this.breaks.length > 0) {
    this.breaks.forEach((b) => {
      if (b.startTime && b.endTime) {
        const diff = Math.max(0, Math.round((new Date(b.endTime) - new Date(b.startTime)) / 60000));
        b.durationMinutes = diff;
        breakTotal += diff;
      }
    });
  }
  this.totalBreakMinutes = breakTotal;

  // Calcul du temps travaillé cumulé par session
  let workedTotal = 0;

  if (this.morning?.clockIn?.time) {
    const endMorning = this.morning.emergencyExit?.time || this.morning.clockOut?.time;
    if (endMorning) {
      const morningMinutes = Math.max(0, Math.round((new Date(endMorning) - new Date(this.morning.clockIn.time)) / 60000));
      workedTotal += morningMinutes;
    }
  }

  if (this.afternoon?.clockIn?.time) {
    const endAfternoon = this.afternoon.emergencyExit?.time || this.afternoon.clockOut?.time;
    if (endAfternoon) {
      const afternoonMinutes = Math.max(0, Math.round((new Date(endAfternoon) - new Date(this.afternoon.clockIn.time)) / 60000));
      workedTotal += afternoonMinutes;
    }
  }

  // Fallback si pointage standard unique
  if (workedTotal === 0 && this.clockIn?.time && this.clockOut?.time) {
    const rawMinutes = Math.max(0, Math.round((new Date(this.clockOut.time) - new Date(this.clockIn.time)) / 60000));
    workedTotal = Math.max(0, rawMinutes - breakTotal);
  }

  this.workedDurationMinutes = workedTotal;
};

module.exports = mongoose.model("Attendance", attendanceSchema);
