const CompanySettings = require("../models/CompanySettings");

// @desc    Obtenir la configuration de géolocalisation de l'entreprise
// @route   GET /api/company-settings
// @access  Private
exports.getCompanySettings = async (req, res) => {
  try {
    const settings = await CompanySettings.getSettings();
    res.status(200).json(settings);
  } catch (error) {
    console.error("Erreur getCompanySettings:", error);
    res.status(500).json({ message: "Erreur lors de la récupération des paramètres." });
  }
};

// @desc    Mettre à jour la configuration de géolocalisation de l'entreprise
// @route   PUT /api/company-settings
// @access  Private (Admin)
exports.updateCompanySettings = async (req, res) => {
  try {
    const {
      companyName,
      location,
      allowedRadius,
      maxAccuracyThreshold,
      enforceGeofenceStrict,
      geofenceActive,
    } = req.body;

    let settings = await CompanySettings.getSettings();

    if (companyName !== undefined) settings.companyName = companyName;
    if (location) {
      if (location.latitude !== undefined) settings.location.latitude = Number(location.latitude);
      if (location.longitude !== undefined) settings.location.longitude = Number(location.longitude);
      if (location.address !== undefined) settings.location.address = location.address;
    }
    if (allowedRadius !== undefined) settings.allowedRadius = Math.max(10, Number(allowedRadius));
    if (maxAccuracyThreshold !== undefined) {
      settings.maxAccuracyThreshold = Math.max(5, Number(maxAccuracyThreshold));
    }
    if (enforceGeofenceStrict !== undefined) {
      settings.enforceGeofenceStrict = Boolean(enforceGeofenceStrict);
    }
    if (geofenceActive !== undefined) {
      settings.geofenceActive = Boolean(geofenceActive);
    }

    await settings.save();

    res.status(200).json({
      message: "Paramètres de l'entreprise mis à jour avec succès.",
      settings,
    });
  } catch (error) {
    console.error("Erreur updateCompanySettings:", error);
    res.status(500).json({ message: "Erreur lors de la mise à jour des paramètres." });
  }
};
