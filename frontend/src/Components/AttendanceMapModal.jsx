import React, { useState } from "react";
import { X, MapPin, User, Calendar, Clock, Navigation } from "lucide-react";
import { AttendanceMap } from "./AttendanceMap";
import { formatDistance } from "../utils/geolocation";

export const AttendanceMapModal = ({
  isOpen,
  onClose,
  attendance,
  companySettings,
}) => {
  const [activeTab, setActiveTab] = useState("clockIn"); // "clockIn" ou "clockOut"

  if (!isOpen || !attendance) return null;

  const empName = attendance.employee
    ? `${attendance.employee.nom} ${attendance.employee.prenom}`
    : attendance.user?.name || "Collaborateur";

  const matricule = attendance.employee?.matricule || "N/A";
  const departement = attendance.employee?.departement || "-";

  const dateStr = attendance.date
    ? new Date(attendance.date).toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

  const hasClockInLoc = Boolean(attendance.clockIn?.location?.latitude || attendance.clockIn?.location?.lat);
  const hasClockOutLoc = Boolean(attendance.clockOut?.location?.latitude || attendance.clockOut?.location?.lat);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-gray-100 overflow-hidden max-h-[92vh] flex flex-col">
        {/* En-tête */}
        <div className="flex items-center justify-between p-4 px-6 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-gray-800">{empName}</h2>
                <span className="text-[10px] text-gray-400 font-mono bg-gray-200/60 px-1.5 py-0.5 rounded">
                  {matricule}
                </span>
                <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded font-medium">
                  {departement}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 capitalize flex items-center gap-1 mt-0.5">
                <Calendar className="w-3 h-3 text-gray-400" />
                {dateStr}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Onglets Arrivée / Départ si les deux sont disponibles */}
        <div className="px-6 pt-3 border-b border-gray-100 flex items-center gap-2 bg-white">
          <button
            onClick={() => setActiveTab("clockIn")}
            className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
              activeTab === "clockIn"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Position d'arrivée ({attendance.clockIn?.time ? new Date(attendance.clockIn.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "--:--"})
            {hasClockInLoc && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>

          <button
            onClick={() => setActiveTab("clockOut")}
            className={`pb-2.5 px-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
              activeTab === "clockOut"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Position de départ ({attendance.clockOut?.time ? new Date(attendance.clockOut.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "--:--"})
            {hasClockOutLoc && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>

        {/* Corps avec la carte */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeTab === "clockIn" && !hasClockInLoc && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl text-center text-xs text-gray-500">
              Aucune coordonnée GPS enregistrée pour l'arrivée.
            </div>
          )}

          {activeTab === "clockOut" && !hasClockOutLoc && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl text-center text-xs text-gray-500">
              Aucune coordonnée GPS enregistrée pour le départ.
            </div>
          )}

          {((activeTab === "clockIn" && hasClockInLoc) || (activeTab === "clockOut" && hasClockOutLoc)) && (
            <AttendanceMap
              attendance={attendance}
              companySettings={companySettings}
              mode={activeTab}
            />
          )}
        </div>

        {/* Pied de modal */}
        <div className="p-3 px-6 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>
            {companySettings?.companyName || "Designet Web Agency"} &bull; {companySettings?.location?.address || "Rue de la Révolution, 8080 Menzel Temime, Tunisie"}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold rounded-lg transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
