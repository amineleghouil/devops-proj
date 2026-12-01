import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, Users, Building2, CalendarX, FileText, 
  Award, Folder, Settings, X, Fingerprint, LogOut, Wifi, 
  AlertTriangle, CheckCircle, Clock, Briefcase, Lightbulb, MessageCircle
} from "lucide-react";
import api from "../api/axios";
import useIdleTimeout from "../hooks/useIdleTimeout";

const adminNavItems = [
  { label: "Tableau de bord", path: "/dashboard", icon: LayoutDashboard },
  { label: "Présences & Pointage", path: "/attendances", icon: Fingerprint },
  { label: "Collaborateurs",  path: "/employees",  icon: Users },
  { label: "Postes",          path: "/positions",  icon: Briefcase },
  { label: "Congés",          path: "/leaves",     icon: CalendarX },
  { label: "Absences",        path: "/absences",   icon: Clock },
  { label: "Départements",    path: "/departments",icon: Building2 },
  { label: "Contrats",        path: "/contracts",  icon: FileText },
  { label: "Documents",       path: "/documents",  icon: Folder },
  { label: "Boîte à idées",   path: "/suggestions",icon: Lightbulb },
  { label: "Assistant RH",   path: "/assistant", icon: MessageCircle },
  { label: "Paramètres",      path: "/settings",   icon: Settings },
];

const employeeNavItems = [
  { label: "Tableau de bord", path: "/dashboard",  icon: LayoutDashboard },
  { label: "Présences & Pointage", path: "/attendances", icon: Fingerprint },
  { label: "Congés",          path: "/leaves",     icon: CalendarX },
  { label: "Absences",        path: "/absences",   icon: Clock },
  { label: "Boîte à idées",   path: "/suggestions",icon: Lightbulb },
  { label: "Assistant RH",   path: "/assistant", icon: MessageCircle },
  { label: "Gmail",           path: "https://mail.google.com/", isExternal: true },
  { label: "Paramètres",      path: "/settings",   icon: Settings },
];

const statusConfig = {
  "Non pointé": { dot: "bg-gray-400",    label: "Non pointé",  color: "text-gray-400" },
  "Présent":    { dot: "bg-green-500",   label: "Présent",     color: "text-green-500" },
  "En ligne":   { dot: "bg-green-500",   label: "Présent",     color: "text-green-500" },
  "En pause":   { dot: "bg-amber-500",   label: "En pause",    color: "text-amber-500" },
  "En sortie":  { dot: "bg-blue-500",    label: "En sortie",   color: "text-blue-500" },
  "Inactif":    { dot: "bg-yellow-500",  label: "Inactif",     color: "text-yellow-500" },
  "Terminé":    { dot: "bg-gray-400",    label: "Terminé",     color: "text-gray-400" },
  "Anomalie":   { dot: "bg-red-500",     label: "Anomalie",    color: "text-red-500" },
};

export default function Sidebar({ isOpen, onClose, user: propUser }) {
  const location = useLocation();
  const storedUser    = JSON.parse(localStorage.getItem("user") || "{}");
  const currentUser   = propUser || storedUser;
  const currentRole   = (currentUser?.role || storedUser?.role || "").toLowerCase().trim();
  const isAdmin       = currentRole === "admin";
  const visibleNavItems = isAdmin ? adminNavItems : employeeNavItems;

  const [pointage, setPointage]           = useState(null);
  const [windowInfo, setWindowInfo]       = useState(null);
  const [loadingPointage, setLoadingPointage] = useState(false);
  const [geoError, setGeoError]           = useState(null);
  const [currentTime, setCurrentTime]     = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchPointage = async () => {
    try {
      const r = await api.get("/attendances/me/today");
      setPointage(r.data.attendance);
      if (r.data.windowInfo) setWindowInfo(r.data.windowInfo);
    } catch {}
  };

  useEffect(() => {
    fetchPointage();
    const interval = setInterval(async () => {
      try {
        const res = await api.get("/attendances/window-status");
        setWindowInfo(res.data);
      } catch {}
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  const handleIdle = useCallback(async () => {
    if (pointage?.currentStatus === "Présent" || pointage?.status === "En ligne") {
      try { await api.post("/pointage/status", { status: "Inactif" }); fetchPointage(); } catch {}
    }
  }, [pointage]);

  const isIdle = useIdleTimeout(handleIdle, 15 * 60 * 1000);

  useEffect(() => {
    if (!isIdle && pointage?.status === "Inactif") {
      (async () => {
        try { await api.post("/pointage/status", { status: "En ligne" }); fetchPointage(); } catch {}
      })();
    }
  }, [isIdle]);

  const handleClockIn = async () => {
    setLoadingPointage(true); setGeoError(null);
    const doClockIn = async (payload = {}) => {
      try {
        const r = await api.post("/attendances/clock-in", payload);
        setPointage(r.data.attendance);
        fetchPointage();
      } catch (e) {
        setGeoError(e.response?.data?.message || "Erreur lors du pointage.");
      } finally {
        setLoadingPointage(false);
      }
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (p) => doClockIn({ lat: p.coords.latitude, lng: p.coords.longitude }),
        async () => { await doClockIn(); },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      await doClockIn();
    }
  };

  const handleClockOut = async () => {
    setLoadingPointage(true); setGeoError(null);
    try {
      const r = await api.post("/attendances/clock-out", {});
      setPointage(r.data.attendance);
      fetchPointage();
    } catch (e) {
      setGeoError(e.response?.data?.message || "Erreur pointage départ.");
    } finally {
      setLoadingPointage(false);
    }
  };

  const clockInTime = pointage?.clockIn?.time || pointage?.clockInTime;
  const clockOutTime = pointage?.clockOut?.time || pointage?.clockOutTime;
  const currentStatus = pointage?.currentStatus || pointage?.status || "Non pointé";
  const config        = statusConfig[currentStatus] || statusConfig["Non pointé"];
  const fmt           = (d) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  // Évaluation stricte de la disponibilité des plages horaires de pointage
  // Règle client : Dans le dashboard (Admin et Employé), dans les horaires indisponibles,
  // le système de pointage ne doit pas être visible complètement.
  const isWeekend = currentTime.getDay() === 0 || currentTime.getDay() === 6;
  const mins = currentTime.getHours() * 60 + currentTime.getMinutes();

  // 4 plages officielles de pointage autorisé :
  // - 08h15 à 09h30 : Arrivée matin
  // - 12h30 à 12h45 : Départ déjeuner
  // - 13h45 à 15h00 : Arrivée après-midi
  // - 18h00 à 18h15 : Départ définitif
  const morningArr = mins >= 8 * 60 + 15 && mins <= 9 * 60 + 30;
  const lunchDep   = mins >= 12 * 60 + 30 && mins <= 12 * 60 + 45;
  const afternoonArr = mins >= 13 * 60 + 45 && mins <= 15 * 60;
  const finalDep   = mins >= 18 * 60 && mins <= 18 * 60 + 15;
  const isTimeWindowOpen = morningArr || lunchDep || afternoonArr || finalDep;

  const isPointageAvailable = !isWeekend && (
    windowInfo ? (
      Boolean(windowInfo.arrival?.allowed) ||
      Boolean(windowInfo.departure?.allowed)
    ) : isTimeWindowOpen
  );

  // Masquage complet du système de pointage hors des plages autorisées
  // L'admin n'est pas soumis au système de pointage → on masque toujours la badgeuse pour lui
  const shouldHidePointage = !isPointageAvailable || isAdmin;

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div onClick={onClose}
          className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-40 lg:hidden" />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static top-0 left-0 z-50 h-full bg-white border-r border-gray-200 shadow-sm
        flex flex-col shrink-0 transition-transform duration-300 ease-in-out
        ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
      `} style={{ width: "260px" }}>

        {/* ── Logo ──────────────────────────────── */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-extrabold text-sm shadow"
                 style={{ background: "var(--primary)" }}>
              D
            </div>
            <span className="text-base font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
              Designet <span style={{ color: "var(--primary)" }}>HR</span>
            </span>
          </div>
          <button onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Nav ───────────────────────────────── */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-0.5">
          <p className="section-label mb-2">Menu</p>

          {visibleNavItems.map((item) => {
            const Icon     = item.icon;
            const isActive = location.pathname === item.path;

            if (item.isExternal) return (
              <a key={item.label} href={item.path} target="_blank" rel="noopener noreferrer"
                 onClick={onClose}
                 className="nav-item" title="Gmail">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                  <path d="M2 6C2 4.89543 2.89543 4 4 4H7V13.5L2 9.5V6Z" fill="#4285F4"/>
                  <path d="M17 4H20C21.1046 4 22 4.89543 22 6V9.5L17 13.5V4Z" fill="#34A853"/>
                  <path d="M2 9.5L12 17L22 9.5V18C22 19.1046 21.1046 20 20 20H4C2.89543 20 2 19.1046 2 18V9.5Z" fill="#EA4335"/>
                  <path d="M7 4L12 8L17 4H7Z" fill="#FBBC05"/>
                </svg>
                <span>{item.label}</span>
                <span className="ml-auto text-[9px] text-gray-400">↗</span>
              </a>
            );

            return (
              <Link key={item.path} to={item.path} onClick={onClose}
                    className={`nav-item ${isActive ? "active" : ""}`}>
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* ── Badgeuse (Système de pointage) ──────────────────────────── */}
        {!shouldHidePointage && (
        <div className="px-3 pb-4 shrink-0 transition-opacity duration-300">
          <div className="rounded-lg border border-gray-200 p-3.5 bg-gray-50">
            {/* Header */}
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <Fingerprint className="w-3.5 h-3.5" style={{ color: "var(--primary)" }} />
                <span className="text-xs font-bold" style={{ color: "var(--ink)" }}>Badgeuse</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${config.dot}`} />
                <span className={`text-[10px] font-semibold ${config.color}`}>{config.label}</span>
              </div>
            </div>

            {/* Clock */}
            <div className="text-center mb-2.5">
              <p className="text-xl font-extrabold tabular-nums" style={{ color: "var(--ink)" }}>
                {currentTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </p>
              <p className="text-[10px] text-gray-400 mt-0.5 capitalize">
                {currentTime.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
              </p>
            </div>

            {/* Horaires */}
            {clockInTime && (
              <div className="flex justify-between text-[10px] text-gray-400 mb-2.5 px-0.5">
                <span className="flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" />
                  Arr. <strong className="text-gray-600">{fmt(clockInTime)}</strong>
                </span>
                {clockOutTime && (
                  <span className="flex items-center gap-1">
                    <LogOut className="w-2.5 h-2.5" />
                    Dép. <strong className="text-gray-600">{fmt(clockOutTime)}</strong>
                  </span>
                )}
              </div>
            )}

            {/* Indicateurs IP / GPS */}
            {clockInTime && (
              <div className="flex gap-1.5 mb-2.5 flex-wrap">
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-green-50 text-green-600 border-green-200 flex items-center gap-1">
                  <Wifi className="w-2 h-2" /> Réseau OK
                </span>
                {currentStatus === "Présent" && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-green-50 text-green-600 border-green-200 flex items-center gap-1">
                    <CheckCircle className="w-2 h-2" /> OK
                  </span>
                )}
                {currentStatus === "Anomalie" && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border bg-red-50 text-red-500 border-red-200 flex items-center gap-1">
                    <AlertTriangle className="w-2 h-2" /> Anomalie
                  </span>
                )}
              </div>
            )}

            {/* Actions */}
            {currentStatus === "Non pointé" && (
              <button onClick={handleClockIn} disabled={loadingPointage}
                className="w-full py-2 rounded-lg text-white text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                style={{ background: "var(--primary)" }}>
                <Fingerprint className="w-3.5 h-3.5" />
                {loadingPointage ? "Pointage..." : "Pointer l'arrivée"}
              </button>
            )}
            {["Présent","En ligne","Inactif","En pause","En sortie","Anomalie"].includes(currentStatus) && !clockOutTime && (
              <button onClick={handleClockOut} disabled={loadingPointage}
                className="w-full py-2 rounded-lg bg-gray-700 hover:bg-gray-800 text-white text-xs font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-1.5">
                <LogOut className="w-3.5 h-3.5" />
                {loadingPointage ? "En cours..." : "Pointer le départ"}
              </button>
            )}
            {currentStatus === "Terminé" && (
              <p className="text-center text-[10px] font-bold text-green-600 flex items-center justify-center gap-1 py-1.5">
                <CheckCircle className="w-3 h-3" /> Journée terminée
              </p>
            )}
            {geoError && <p className="text-[10px] text-red-500 text-center mt-1.5">{geoError}</p>}
            <Link
              to="/attendances"
              onClick={onClose}
              className="mt-2 text-center text-[10px] text-indigo-600 hover:text-indigo-800 font-semibold block transition-colors"
            >
              Badgeuse détaillée & pointages 1/2J →
            </Link>
          </div>
        </div>
        )}
      </aside>
    </>
  );
}
