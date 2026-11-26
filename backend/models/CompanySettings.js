const mongoose = require("mongoose");

const companySettingsSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      default: "Designet Web Agency",
      trim: true,
    },
    location: {
      latitude: {
        type: Number,
        required: true,
        min: -90,
        max: 90,
        default: 36.7823, // Menzel Temime par défaut
      },
      longitude: {
        type: Number,
        required: true,
        min: -180,
        max: 180,
        default: 10.9864,
      },
      address: {
        type: String,
        default: "Rue de la Révolution, 8080 Menzel Temime, Tunisie",
        trim: true,
      },
    },
    // Rayon autorisé en mètres (ex: 100 mètres)
    allowedRadius: {
      type: Number,
      required: true,
      default: 100,
      min: 10,
    },
    // Tolérance d'imprécision GPS en mètres avant de considérer la position comme UNCERTAIN
    maxAccuracyThreshold: {
      type: Number,
      default: 80,
      min: 5,
    },
    // Bloquer strictement le pointage si hors zone (true) ou enregistrer avec anomalie (false)
    enforceGeofenceStrict: {
      type: Boolean,
      default: false,
    },
    // Activer ou désactiver la vérification du geofencing
    geofenceActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Méthode statique pratique pour toujours récupérer ou initialiser la config unique
companySettingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({
      companyName: "Designet Web Agency",
      location: {
        latitude: 36.7823,
        longitude: 10.9864,
        address: "Rue de la Révolution, 8080 Menzel Temime, Tunisie",
      },
      allowedRadius: 100,
      maxAccuracyThreshold: 80,
      enforceGeofenceStrict: false,
      geofenceActive: true,
    });
  }
  return settings;
};

module.exports = mongoose.model("CompanySettings", companySettingsSchema);
