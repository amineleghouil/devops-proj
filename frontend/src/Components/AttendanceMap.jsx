import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation, Building2, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { formatDistance } from "../utils/geolocation";

// Configuration des icônes Leaflet pour Vite
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

export const AttendanceMap = ({
  attendance,
  companySettings,
  mode = "clockIn", // "clockIn" ou "clockOut"
}) => {
  const mapRef = useRef(null);
  const containerRef = useRef(null);

  const loc = mode === "clockOut" ? attendance?.clockOut?.location : attendance?.clockIn?.location;
  const companyLoc = companySettings?.location || { latitude: 35.8256, longitude: 10.6411 };
  const radius = companySettings?.allowedRadius || 100;

  const empLat = loc?.latitude ?? loc?.lat;
  const empLng = loc?.longitude ?? loc?.lng;
  const compLat = companyLoc.latitude;
  const compLng = companyLoc.longitude;

  const status = loc?.geofenceStatus || "NOT_PROVIDED";
  const distance = loc?.distance;
  const accuracy = loc?.accuracy;

  useEffect(() => {
    if (!containerRef.current) return;

    // Nettoyer la carte précédente si elle existe
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const defaultCenter = empLat && empLng ? [empLat, empLng] : [compLat, compLng];
    const map = L.map(containerRef.current).setView(defaultCenter, 16);
    mapRef.current = map;

    // Fond OpenStreetMap
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    // 1. Cercle de zone autorisée (Entreprise)
    const circleColor = status === "INSIDE" ? "#10B981" : status === "UNCERTAIN" ? "#F59E0B" : "#EF4444";
    const geofenceCircle = L.circle([compLat, compLng], {
      color: circleColor,
      fillColor: circleColor,
      fillOpacity: 0.15,
      weight: 2,
      radius: radius,
    }).addTo(map);

    geofenceCircle.bindPopup(`
      <div style="font-size: 12px; line-height: 1.4;">
        <strong style="color: #1F2937;">${companySettings?.companyName || "Designet Web Agency"}</strong><br/>
        Zone autorisée : <b>${radius} m</b> autour du site
      </div>
    `);

    // 2. Marqueur Siège Entreprise (icône spécifique)
    const companyIcon = L.divIcon({
      className: "custom-company-pin",
      html: `
        <div style="background-color: #2563EB; color: white; border-radius: 9999px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.2); border: 2px solid white;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect>
            <path d="M9 22v-4h6v4"></path>
            <path d="M8 6h.01"></path>
            <path d="M16 6h.01"></path>
            <path d="M8 10h.01"></path>
            <path d="M16 10h.01"></path>
            <path d="M8 14h.01"></path>
            <path d="M16 14h.01"></path>
          </svg>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });

    L.marker([compLat, compLng], { icon: companyIcon })
      .addTo(map)
      .bindPopup(`
        <div style="font-size: 12px;">
          <b>${companySettings?.companyName || "Siège Entreprise"}</b><br/>
          ${companySettings?.location?.address || "Site principal"}
        </div>
      `);

    // 3. Marqueur Employé (si position disponible)
    if (empLat && empLng) {
      const pinColor = status === "INSIDE" ? "#10B981" : status === "UNCERTAIN" ? "#F59E0B" : "#EF4444";
      const empIcon = L.divIcon({
        className: "custom-emp-pin",
        html: `
          <div style="background-color: ${pinColor}; color: white; border-radius: 9999px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.25); border: 2px solid white;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      const empMarker = L.marker([empLat, empLng], { icon: empIcon }).addTo(map);

      const empName = attendance?.employee
        ? `${attendance.employee.nom} ${attendance.employee.prenom}`
        : attendance?.user?.name || "Collaborateur";

      empMarker.bindPopup(`
        <div style="font-size: 12px; line-height: 1.4;">
          <strong style="color: #111827;">${empName}</strong><br/>
          Pointage : <b>${mode === "clockOut" ? "Départ" : "Arrivée"}</b><br/>
          Distance : <b>${formatDistance(distance)}</b><br/>
          Précision GPS : <b>±${accuracy || "?"} m</b><br/>
          Statut : <span style="font-weight: bold; color: ${pinColor};">${
            status === "INSIDE" ? "Dans la zone autorisée" : status === "UNCERTAIN" ? "Position incertaine" : "Hors zone autorisée"
          }</span>
        </div>
      `);

      empMarker.openPopup();

      // Cercle de précision GPS autour de l'employé
      if (accuracy && accuracy > 0) {
        L.circle([empLat, empLng], {
          color: pinColor,
          fillColor: pinColor,
          fillOpacity: 0.08,
          weight: 1,
          dashArray: "4, 4",
          radius: accuracy,
        }).addTo(map);
      }

      // Ligne reliant l'employé au siège
      const polyline = L.polyline([
        [compLat, compLng],
        [empLat, empLng],
      ], {
        color: "#6B7280",
        dashArray: "6, 8",
        weight: 2,
      }).addTo(map);

      // Cadrer la carte pour afficher à la fois l'entreprise et l'employé
      const bounds = L.latLngBounds([
        [compLat, compLng],
        [empLat, empLng],
      ]);
      map.fitBounds(bounds, { padding: [60, 60] });
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [empLat, empLng, compLat, compLng, radius, status, distance, accuracy, mode]);

  return (
    <div className="space-y-3">
      {/* Panneau de synthèse */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-gray-50 p-3 rounded-xl border border-gray-200 text-xs">
        <div className="flex items-center gap-2">
          {status === "INSIDE" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : status === "UNCERTAIN" ? (
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
          ) : status === "OUTSIDE" ? (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <MapPin className="w-5 h-5 text-gray-400 shrink-0" />
          )}
          <div>
            <div className="text-gray-500 text-[10px]">Statut géofencing</div>
            <div className="font-bold text-gray-800">
              {status === "INSIDE" && <span className="text-emerald-700">Dans la zone ({formatDistance(distance)})</span>}
              {status === "OUTSIDE" && <span className="text-rose-700">Hors zone ({formatDistance(distance)})</span>}
              {status === "UNCERTAIN" && <span className="text-amber-700">Incertain ({formatDistance(distance)})</span>}
              {status === "NOT_PROVIDED" && <span className="text-gray-500">Non géolocalisé</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Navigation className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <div className="text-gray-500 text-[10px]">Précision de l'appareil</div>
            <div className="font-semibold text-gray-800">
              {accuracy ? `±${accuracy} mètres` : "Non spécifiée"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-indigo-600 shrink-0" />
          <div>
            <div className="text-gray-500 text-[10px]">Périmètre entreprise</div>
            <div className="font-semibold text-gray-800">
              Rayon max : {radius} m
            </div>
          </div>
        </div>
      </div>

      {/* Conteneur de carte Leaflet */}
      <div
        ref={containerRef}
        className="w-full h-[380px] rounded-xl border border-gray-200 overflow-hidden shadow-inner z-0"
        style={{ minHeight: "380px" }}
      />
    </div>
  );
};
