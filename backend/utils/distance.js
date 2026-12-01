/**
 * Calcule la distance orthodromique entre deux coordonnées géographiques
 * à l'aide de la formule de Haversine.
 * 
 * @param {number} lat1 - Latitude du premier point (en degrés)
 * @param {number} lon1 - Longitude du premier point (en degrés)
 * @param {number} lat2 - Latitude du deuxième point (en degrés)
 * @param {number} lon2 - Longitude du deuxième point (en degrés)
 * @returns {number} Distance arrondie en mètres
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return null;
  }

  const EARTH_RADIUS = 6371000; // Rayon moyen de la Terre en mètres

  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS * c);
};

/**
 * Valide si les coordonnées reçues sont cohérentes
 * @param {object} coords - { latitude, longitude, accuracy }
 * @returns {boolean}
 */
const isValidCoordinates = (coords) => {
  if (!coords) return false;
  const lat = coords.latitude ?? coords.lat;
  const lng = coords.longitude ?? coords.lng;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90) return false;
  if (lng < -180 || lng > 180) return false;

  return true;
};

module.exports = {
  calculateDistance,
  isValidCoordinates,
};
