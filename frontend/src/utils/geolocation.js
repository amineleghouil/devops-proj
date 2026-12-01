/**
 * Utilitaire de gestion de la géolocalisation pour le pointage
 */

export const getDeviceLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      return reject(
        new Error(
          "La géolocalisation n'est pas prise en charge par votre navigateur ou votre appareil."
        )
      );
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy ? Math.round(position.coords.accuracy) : null,
          capturedAt: new Date(),
        });
      },
      (error) => {
        let message = "Impossible d'accéder à votre position GPS.";
        switch (error.code) {
          case error.PERMISSION_DENIED:
            message =
              "Autorisation GPS refusée. Veuillez autoriser l'accès à la localisation dans les paramètres de votre navigateur pour pouvoir pointer.";
            break;
          case error.POSITION_UNAVAILABLE:
            message =
              "Position GPS indisponible. Veuillez vérifier que les services de localisation sont bien activés sur votre appareil.";
            break;
          case error.TIMEOUT:
            message =
              "Délai d'attente dépassé pour récupérer votre position GPS. Veuillez réessayer.";
            break;
        }
        const err = new Error(message);
        err.code = error.code;
        reject(err);
      },
      {
        enableHighAccuracy: true, // Force le GPS haute précision (essentiel sur mobile)
        timeout: 12000,           // 12 secondes
        maximumAge: 0,            // Ne pas utiliser de position mise en cache
      }
    );
  });
};

/**
 * Formate la distance en mètres ou kilomètres
 * @param {number} meters 
 * @returns {string}
 */
export const formatDistance = (meters) => {
  if (meters === null || meters === undefined) return "Inconnue";
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
};
