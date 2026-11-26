const CompanySettings = require("../models/CompanySettings");
const { calculateDistance, isValidCoordinates } = require("./distance");

/**
 * Normalise les coordonnées reçues quel que soit le format
 * { location: { latitude, longitude, accuracy } } ou { lat, lng } ou { latitude, longitude }
 */
const normalizeIncomingCoords = (body) => {
  if (!body) return null;

  const loc = body.location || body;
  const lat = loc.latitude !== undefined ? Number(loc.latitude) : (loc.lat !== undefined ? Number(loc.lat) : null);
  const lng = loc.longitude !== undefined ? Number(loc.longitude) : (loc.lng !== undefined ? Number(loc.lng) : null);
  const accuracy = loc.accuracy !== undefined ? Number(loc.accuracy) : null;

  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return {
    latitude: lat,
    longitude: lng,
    lat,
    lng,
    accuracy: accuracy !== null && Number.isFinite(accuracy) ? Math.round(accuracy) : null,
  };
};

/**
 * Évalue la position géographique par rapport aux paramètres de l'entreprise
 * @param {object} rawCoords - Données brutes reçues du frontend
 * @returns {Promise<object>} Résultat avec structure de stockage et statut
 */
const evaluateGeofence = async (rawCoords) => {
  const coords = normalizeIncomingCoords(rawCoords);
  const settings = await CompanySettings.getSettings();

  // Si le géofencing est désactivé globalement dans les réglages
  if (!settings.geofenceActive) {
    return {
      geoData: {
        lat: coords?.lat || null,
        lng: coords?.lng || null,
        latitude: coords?.latitude || null,
        longitude: coords?.longitude || null,
        accuracy: coords?.accuracy || null,
        distance: null,
        geofenceStatus: coords ? "INSIDE" : "NOT_PROVIDED",
        capturedAt: coords ? new Date() : null,
      },
      isRejected: false,
      anomaly: null,
      status: coords ? "INSIDE" : "NOT_PROVIDED",
      distance: null,
      settings,
    };
  }

  // 1. Aucune coordonnée fournie
  if (!coords) {
    const isRejected = settings.enforceGeofenceStrict;
    return {
      geoData: {
        lat: null,
        lng: null,
        latitude: null,
        longitude: null,
        accuracy: null,
        distance: null,
        geofenceStatus: "NOT_PROVIDED",
        capturedAt: null,
      },
      isRejected,
      rejectionMessage: "Localisation GPS obligatoire pour effectuer le pointage.",
      anomaly: {
        code: "GPS_MISMATCH",
        description: "Pointage effectué sans transmission des coordonnées GPS.",
      },
      status: "NOT_PROVIDED",
      distance: null,
      settings,
    };
  }

  // 2. Calcul de la distance
  const distance = calculateDistance(
    settings.location.latitude,
    settings.location.longitude,
    coords.latitude,
    coords.longitude
  );

  let geofenceStatus = "INSIDE";
  let anomaly = null;

  // 3. Vérification de l'imprécision (ex: sur PC où la localisation est basée sur l'IP)
  if (coords.accuracy && coords.accuracy > settings.maxAccuracyThreshold) {
    geofenceStatus = "UNCERTAIN";
    anomaly = {
      code: "GPS_MISMATCH",
      description: `Précision GPS insuffisante (±${coords.accuracy}m > tolérance de ${settings.maxAccuracyThreshold}m). Localisation classée comme incertaine.`,
    };
  } else if (distance > settings.allowedRadius) {
    geofenceStatus = "OUTSIDE";
    anomaly = {
      code: "GPS_MISMATCH",
      description: `Pointage hors zone autorisée (${distance}m du siège, rayon autorisé : ${settings.allowedRadius}m).`,
    };
  }

  const isRejected = settings.enforceGeofenceStrict && geofenceStatus === "OUTSIDE";

  return {
    geoData: {
      lat: coords.latitude,
      lng: coords.longitude,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      distance,
      geofenceStatus,
      capturedAt: new Date(),
    },
    isRejected,
    rejectionMessage: isRejected
      ? `Pointage refusé : vous êtes à ${distance}m de l'entreprise (zone autorisée : ${settings.allowedRadius}m maximum).`
      : null,
    anomaly,
    status: geofenceStatus,
    distance,
    settings,
  };
};

module.exports = {
  normalizeIncomingCoords,
  evaluateGeofence,
};
