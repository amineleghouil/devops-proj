import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Bell, LogOut, Menu, ChevronDown, Settings, CheckCircle2, X } from "lucide-react";
import api from "../api/axios";

export default function Topbar({ profile, onLogout, onOpenSidebar }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen]       = useState(false);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef  = useRef(null);
  const notifRef     = useRef(null);
  const navigate     = useNavigate();

  const currentRole = (profile?.role || "").toLowerCase().trim();
  const isEmployee  = currentRole === "employe" || currentRole === "employee";
  const initials    = profile?.name ? profile.name.charAt(0).toUpperCase() : "?";
  const rolLabel    = profile?.role === "admin" ? "Administrateur RH" : "Collaborateur";

  // Charger les notifications pour l'employé
  const fetchNotifications = useCallback(async () => {
    if (!isEmployee) return;
    try {
      const { data } = await api.get("/users/me/notifications");
      setNotifications(Array.isArray(data) ? data : []);
    } catch (_) {}
  }, [isEmployee]);

  useEffect(() => {
    fetchNotifications();
    // Polling léger toutes les 60 secondes
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.lu).length;

  const markAsRead = async (notifId) => {
    try {
      await api.patch(`/users/me/notifications/${notifId}/lu`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === notifId ? { ...n, lu: true } : n))
      );
    } catch (_) {}
  };

  // Fermer les dropdowns en cliquant ailleurs
  useEffect(() => {
    const h = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-5 shrink-0 z-30">

      {/* Left : hamburger */}
      <div className="flex items-center gap-3 flex-1 max-w-lg">
        <button onClick={onOpenSidebar}
          className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors">
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Right : notifications + profile */}
      <div className="flex items-center gap-2">

        {/* Gmail shortcut pour employé */}
        {isEmployee && (
          <a href="https://mail.google.com/" target="_blank" rel="noopener noreferrer"
             title="Gmail"
             className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors flex items-center gap-1.5">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
              <path d="M2 6C2 4.89543 2.89543 4 4 4H7V13.5L2 9.5V6Z" fill="#4285F4"/>
              <path d="M17 4H20C21.1046 4 22 4.89543 22 6V9.5L17 13.5V4Z" fill="#34A853"/>
              <path d="M2 9.5L12 17L22 9.5V18C22 19.1046 21.1046 20 20 20H4C2.89543 20 2 19.1046 2 18V9.5Z" fill="#EA4335"/>
              <path d="M7 4L12 8L17 4H7Z" fill="#FBBC05"/>
            </svg>
          </a>
        )}

        {/* Cloche notifications (employé uniquement) */}
        {isEmployee && (
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
              title="Mes notifications RH"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-gray-200 shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-slate-50">
                  <span className="text-xs font-black text-slate-800">Décisions RH — Mes absences</span>
                  <button onClick={() => setNotifOpen(false)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-gray-50">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-center text-gray-400 font-medium">Aucune notification pour le moment.</p>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif._id}
                        className={`px-4 py-3 flex items-start gap-3 cursor-pointer hover:bg-slate-50 transition-colors ${!notif.lu ? "bg-blue-50/40" : ""}`}
                        onClick={() => markAsRead(notif._id)}
                      >
                        <div className={`mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${!notif.lu ? "bg-blue-100 text-blue-600" : "bg-gray-100 text-gray-400"}`}>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs leading-snug ${!notif.lu ? "font-bold text-slate-900" : "font-medium text-slate-600"}`}>
                            {notif.message}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {new Date(notif.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                        </div>
                        {!notif.lu && (
                          <span className="shrink-0 w-2 h-2 rounded-full bg-blue-500 mt-1.5"></span>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="px-4 py-2.5 border-t border-gray-100 bg-slate-50">
                    <button
                      onClick={() => { setNotifOpen(false); navigate("/absences"); }}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      Voir mes absences →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Profile dropdown */}
        <div className="relative ml-1" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2.5 pl-2 pr-1 py-1 rounded-xl hover:bg-gray-100 transition-colors focus:outline-none">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm"
                 style={{ background: "var(--primary)" }}>
              {initials}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-bold leading-tight" style={{ color: "var(--ink)" }}>
                {profile?.name || "Utilisateur"}
              </p>
              <p className="text-[10px] text-gray-400">{rolLabel}</p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden sm:block ml-1" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-gray-200 shadow-lg py-1.5 z-50 animate-fade-in">
              <div className="px-4 py-2.5 border-b border-gray-100 md:hidden">
                <p className="text-xs font-bold" style={{ color: "var(--ink)" }}>{profile?.name}</p>
                <p className="text-[10px] text-gray-400">{rolLabel}</p>
              </div>

              <button
                onClick={() => { setDropdownOpen(false); navigate("/settings"); }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                <Settings className="w-4 h-4 text-gray-400" />
                Profil & Paramètres
              </button>

              <div className="border-t border-gray-100 my-1" />

              <button
                onClick={() => { setDropdownOpen(false); onLogout(); }}
                className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 transition-colors">
                <LogOut className="w-4 h-4" />
                Se déconnecter
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}