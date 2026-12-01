import React, { useState, useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { X, Building2, Save, MapPin, ShieldCheck, Check } from "lucide-react";

export const CompanyLocationSettingsModal = ({
  isOpen,
  onClose,
  initialSettings,
  onSettingsSaved,
  api,
}) => {
  const [formData, setFormData] = useState({
    companyName: "Designet Web Agency",
    latitude: 36.7823,
    longitude: 10.9864,
    address: "Rue de la Révolution, 8080 Menzel Temime, Tunisie",
    allowedRadius: 100,
    maxAccuracyThreshold: 80,
    enforceGeofenceStrict: false,
    geofenceActive: true,
  });

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const mapContainerRef = useRef(null);

  useEffect(() => {
    if (initialSettings) {
      setFormData({
        companyName: initialSettings.companyName || "Designet Web Agency",
        latitude: initialSettings.location?.latitude ?? 36.7823,
        longitude: initialSettings.location?.longitude ?? 10.9864,
        address: initialSettings.location?.address || "",
        allowedRadius: initialSettings.allowedRadius ?? 100,
        maxAccuracyThreshold: initialSettings.maxAccuracyThreshold ?? 80,
        enforceGeofenceStrict: initialSettings.enforceGeofenceStrict ?? false,
        geofenceActive: initialSettings.geofenceActive ?? true,
      });
    }
  }, [initialSettings, isOpen]);

  // Initialisation de la carte interactive
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const lat = Number(formData.latitude) || 35.8256;
    const lng = Number(formData.longitude) || 10.6411;
    const rad = Number(formData.allowedRadius) || 100;

    const map = L.map(mapContainerRef.current).setView([lat, lng], 16);
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    markerRef.current = marker;

    const circle = L.circle([lat, lng], {
      color: "#2563EB",
      fillColor: "#3B82F6",
      fillOpacity: 0.15,
      weight: 2,
      radius: rad,
    }).addTo(map);
    circleRef.current = circle;

    // Mise à jour au clic sur la carte
    map.on("click", (e) => {
      const newLat = parseFloat(e.latlng.lat.toFixed(6));
      const newLng = parseFloat(e.latlng.lng.toFixed(6));
      setFormData((prev) => ({ ...prev, latitude: newLat, longitude: newLng }));
      marker.setLatLng([newLat, newLng]);
      circle.setLatLng([newLat, newLng]);
    });

    // Mise à jour au drag du marqueur
    marker.on("dragend", (e) => {
      const pos = e.target.getLatLng();
      const newLat = parseFloat(pos.lat.toFixed(6));
      const newLng = parseFloat(pos.lng.toFixed(6));
      setFormData((prev) => ({ ...prev, latitude: newLat, longitude: newLng }));
      circle.setLatLng([newLat, newLng]);
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isOpen]);

  // Synchroniser le cercle lors du changement de rayon
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(Number(formData.allowedRadius) || 100);
    }
  }, [formData.allowedRadius]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const payload = {
        companyName: formData.companyName,
        location: {
          latitude: Number(formData.latitude),
          longitude: Number(formData.longitude),
          address: formData.address,
        },
        allowedRadius: Number(formData.allowedRadius),
        maxAccuracyThreshold: Number(formData.maxAccuracyThreshold),
        enforceGeofenceStrict: Boolean(formData.enforceGeofenceStrict),
        geofenceActive: Boolean(formData.geofenceActive),
      };

      const res = await api.put("/company-settings", payload);
      setFeedback({ type: "success", message: "Paramètres enregistrés avec succès !" });
      if (onSettingsSaved) onSettingsSaved(res.data.settings);
      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || "Erreur lors de la sauvegarde.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-gray-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-6 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-800">Paramètres de Géolocalisation & Geofencing</h2>
              <p className="text-[11px] text-gray-400">Configurez le siège et le rayon autorisé pour le pointage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulaire & Carte */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              <Check className="w-4 h-4 shrink-0" />
              {feedback.message}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Nom de l'établissement</label>
              <input
                type="text"
                required
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Adresse ou Ville</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="Ex: Rue de la Révolution, 8080 Menzel Temime, Tunisie"
                className="w-full text-xs px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                required
                value={formData.latitude}
                onChange={(e) => setFormData({ ...formData, latitude: parseFloat(e.target.value) })}
                className="w-full text-xs px-2.5 py-2 font-mono border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                required
                value={formData.longitude}
                onChange={(e) => setFormData({ ...formData, longitude: parseFloat(e.target.value) })}
                className="w-full text-xs px-2.5 py-2 font-mono border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Rayon max (mètres)</label>
              <input
                type="number"
                min="10"
                max="5000"
                required
                value={formData.allowedRadius}
                onChange={(e) => setFormData({ ...formData, allowedRadius: parseInt(e.target.value) || 100 })}
                className="w-full text-xs px-2.5 py-2 font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-gray-700 mb-1">Tolérance GPS (m)</label>
              <input
                type="number"
                min="10"
                max="500"
                required
                value={formData.maxAccuracyThreshold}
                onChange={(e) => setFormData({ ...formData, maxAccuracyThreshold: parseInt(e.target.value) || 80 })}
                className="w-full text-xs px-2.5 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Options de contrôle */}
          <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 space-y-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.geofenceActive}
                onChange={(e) => setFormData({ ...formData, geofenceActive: e.target.checked })}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="font-semibold text-gray-800">Activer le contrôle de géofencing</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.enforceGeofenceStrict}
                onChange={(e) => setFormData({ ...formData, enforceGeofenceStrict: e.target.checked })}
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
              />
              <span className="text-gray-700">
                <b>Mode strict :</b> Bloquer immédiatement le pointage si l'employé est hors zone (sinon pointage accepté mais consigné en anomalie RH).
              </span>
            </label>
          </div>

          {/* Carte interactive de sélection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                Positionner sur la carte (cliquez ou déplacez le repère)
              </span>
              <span className="text-[11px] text-gray-400">Rayon représenté par le cercle bleu</span>
            </div>
            <div
              ref={mapContainerRef}
              className="w-full h-56 rounded-xl border border-gray-200 overflow-hidden shadow-inner"
            />
          </div>

          {/* Boutons d'action */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Enregistrement..." : "Enregistrer les paramètres"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
