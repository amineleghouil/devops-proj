const mongoose = require("mongoose");

const workScheduleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      default: "Horaire Standard Entreprise",
    },
    isDefault: {
      type: Boolean,
      default: true,
    },
    // Applicabilité: globale, par département ou par employé
    scope: {
      type: String,
      enum: ["GLOBAL", "DEPARTMENT", "EMPLOYEE"],
      default: "GLOBAL",
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    // Heure de début standard (ex: "08:30")
    startTime: {
      type: String,
      required: true,
      default: "08:30",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    // Heure de fin standard (ex: "18:00")
    endTime: {
      type: String,
      required: true,
      default: "18:00",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    // Tolérance retard en minutes (ex: 15 min -> 08:00 à 08:15 = "À l'heure")
    lateGraceMinutes: {
      type: Number,
      required: true,
      default: 15,
      min: 0,
    },
    // Seuil de retard en minutes (ex: 60 min -> 08:16 à 09:00 = "En retard")
    // Au-delà de ce seuil (09:01), l'absence de pointage devient une absence présumée
    absenceThresholdMinutes: {
      type: Number,
      required: true,
      default: 60,
      min: 0,
    },
    // Jours ouvrés (0 = Dimanche, 1 = Lundi, ..., 5 = Vendredi, 6 = Samedi)
    // Entreprise active du Lundi au Vendredi
    workingDays: {
      type: [Number],
      default: [1, 2, 3, 4, 5], // Lundi au Vendredi
    },
    // Durée forfaitaire pause déjeuner (en minutes)
    defaultBreakMinutes: {
      type: Number,
      default: 60,
      min: 0,
    },
    // Tolérance pause max avant anomalie
    maxBreakMinutes: {
      type: Number,
      default: 90,
      min: 0,
    },
    // Description ou note
    description: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

// Méthode helper pour récupérer l'horaire par défaut
workScheduleSchema.statics.getDefaultSchedule = async function () {
  let schedule = await this.findOne({ isDefault: true });
  if (!schedule) {
    schedule = await this.create({
      name: "Horaire Standard 08h30 - 18h00 (Pause 12h30 - 14h00)",
      isDefault: true,
      scope: "GLOBAL",
      startTime: "08:30",
      endTime: "18:00",
      lateGraceMinutes: 15,
      absenceThresholdMinutes: 60,
      workingDays: [1, 2, 3, 4, 5],
      defaultBreakMinutes: 90,
    });
  }
  return schedule;
};

module.exports = mongoose.model("WorkSchedule", workScheduleSchema);
