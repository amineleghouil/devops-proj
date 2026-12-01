import React, { useState, useEffect, useCallback } from "react";
import {
  Fingerprint, Clock, CheckCircle2, AlertTriangle, AlertCircle,
  Coffee, LogOut, ArrowRight, Calendar, User, Search,
  Filter, Check, X, ShieldAlert, Settings, RefreshCw, ChevronRight,
  TrendingUp, Award, Briefcase, FileSpreadsheet,
  SlidersHorizontal, CheckSquare, Trash2, Sun, Moon, Info, Lock,
  MapPin, Navigation
} from "lucide-react";
import api from "../api/axios";
import { getDeviceLocation, formatDistance } from "../utils/geolocation";
import { AttendanceMapModal } from "../Components/AttendanceMapModal";
import { CompanyLocationSettingsModal } from "../Components/CompanyLocationSettingsModal";

export default function Attendance() {
  const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = (storedUser?.role || "").toLowerCase().trim() === "admin";

  // Navigation par onglets
  const [activeTab, setActiveTab] = useState(isAdmin ? "dashboard" : "badgeuse");

  // Données du jour (Employé uniquement)
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [todaySchedule, setTodaySchedule] = useState(null);
  const [windowInfo, setWindowInfo] = useState(null);
  const [loadingToday, setLoadingToday] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Modal Départ d'urgence
  const [emergencyModal, setEmergencyModal] = useState({ open: false, reason: "" });
  const [submittingEmergency, setSubmittingEmergency] = useState(false);

  // Horloge temps réel
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Historique Personnel (Employé uniquement)
  const [myHistory, setMyHistory] = useState([]);
  const [myStats, setMyStats] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Absences à régulariser (Admin)
  const [allAbsences, setAllAbsences] = useState([]);
  const [unregularizedAbsences, setUnregularizedAbsences] = useState([]);
  const [loadingUnreg, setLoadingUnreg] = useState(false);

  // Modal Régularisation d'une absence
  const [resolveAbsenceModal, setResolveAbsenceModal] = useState({ open: false, absence: null });
  const [regulationMode, setRegulationMode] = useState("recuperation"); // tolerance, recuperation, retenue
  const [rhNote, setRhNote] = useState("");
  const [notifyManager, setNotifyManager] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Dashboard Admin
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [adminAttendances, setAdminAttendances] = useState([]);
  const [kpiStats, setKpiStats] = useState(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  // Configuration des horaires
  const [scheduleConfig, setScheduleConfig] = useState(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Géolocalisation & Geofencing
  const [companySettings, setCompanySettings] = useState(null);
  const [companySettingsModalOpen, setCompanySettingsModalOpen] = useState(false);
  const [mapModal, setMapModal] = useState({ open: false, attendance: null });
  const [locating, setLocating] = useState(false);
  const [geoPrompt, setGeoPrompt] = useState("");

  // Messages flash
  const [alert, setAlert] = useState(null);
  const showAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 5000);
  };

  // ─────────────────────────────────────────────────────────────
  // CHARGEMENT DES DONNÉES
  // ─────────────────────────────────────────────────────────────

  // Pointage du jour : employé uniquement (l'admin n'est pas soumis au pointage)
  const fetchTodayData = useCallback(async () => {
    if (isAdmin) return;
    try {
      setLoadingToday(true);
      const res = await api.get("/attendances/me/today");
      setTodayAttendance(res.data.attendance);
      setTodaySchedule(res.data.schedule);
      if (res.data.windowInfo) setWindowInfo(res.data.windowInfo);
    } catch (err) {
      console.error("Erreur chargement pointage du jour:", err);
    } finally {
      setLoadingToday(false);
    }
  }, [isAdmin]);

  // Rafraîchissement régulier des fenêtres de pointage (toutes les 15s) : employé uniquement
  useEffect(() => {
    if (isAdmin) return;
    const fetchWindow = async () => {
      try {
        const res = await api.get("/attendances/window-status");
        setWindowInfo(res.data);
      } catch {
        // silent
      }
    };
    fetchWindow();
    const interval = setInterval(fetchWindow, 15000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  const fetchMyHistory = useCallback(async () => {
    if (isAdmin) return;
    try {
      setLoadingHistory(true);
      const res = await api.get("/attendances/me/history");
      setMyHistory(res.data.attendances || []);
      setMyStats(res.data.stats || null);
    } catch (err) {
      console.error("Erreur chargement historique:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, [isAdmin]);

  // Absences non régularisées (Admin) : source = module Absences
  const fetchUnregularizedAbsences = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setLoadingUnreg(true);
      const res = await api.get("/absences");
      const list = Array.isArray(res.data) ? res.data : [];
      setAllAbsences(list);
      const toLocalDate = (d) => {
        const x = new Date(d);
        if (isNaN(x.getTime())) return "";
        return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
      };
      const todayStr = toLocalDate(new Date());
      setUnregularizedAbsences(
        list
          .filter((a) => {
            if (a.type !== "Absence" || a.justifiee) return false;
            // Exclure les absences pour des dates futures
            const absDate = toLocalDate(a.date || a.createdAt);
            return absDate <= todayStr;
          })
          .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt))
      );
    } catch (err) {
      console.error("Erreur chargement absences à régulariser:", err);
    } finally {
      setLoadingUnreg(false);
    }
  }, [isAdmin]);

  const fetchAdminDashboard = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setLoadingAdmin(true);
      const [statsRes, listRes] = await Promise.all([
        api.get(`/attendances/dashboard-stats?date=${selectedDate}`),
        api.get(`/attendances?date=${selectedDate}&status=${statusFilter}&search=${encodeURIComponent(searchTerm)}`),
      ]);
      setKpiStats(statsRes.data);
      // Les administrateurs ne sont pas soumis au pointage : on les exclut de la feuille de présence
      setAdminAttendances(
        (listRes.data.attendances || []).filter(
          (att) => (att.user?.role || "").toLowerCase().trim() !== "admin"
        )
      );
    } catch (err) {
      console.error("Erreur chargement dashboard admin:", err);
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdmin, selectedDate, statusFilter, searchTerm]);

  const fetchScheduleConfig = useCallback(async () => {
    try {
      setLoadingSchedule(true);
      const res = await api.get("/schedules/default");
      setScheduleConfig(res.data);
    } catch (err) {
      console.error("Erreur chargement horaires:", err);
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  const fetchCompanySettings = useCallback(async () => {
    try {
      const res = await api.get("/company-settings");
      setCompanySettings(res.data);
    } catch (err) {
      console.error("Erreur chargement configuration entreprise:", err);
    }
  }, []);

  useEffect(() => {
    fetchCompanySettings();
    if (isAdmin) {
      fetchAdminDashboard();
      fetchUnregularizedAbsences();
      fetchScheduleConfig();
    } else {
      fetchTodayData();
      fetchMyHistory();
    }
  }, [isAdmin, fetchCompanySettings, fetchTodayData, fetchUnregularizedAbsences, fetchAdminDashboard, fetchScheduleConfig, fetchMyHistory]);

  // ─────────────────────────────────────────────────────────────
  // ACTIONS DE POINTAGE (EMPLOYÉ)
  // ─────────────────────────────────────────────────────────────

  const handleClockIn = async () => {
    try {
      setLocating(true);
      setGeoPrompt("Acquisition de votre position GPS...");
      let location = null;
      try {
        location = await getDeviceLocation();
      } catch (geoErr) {
        console.warn("Avertissement GPS:", geoErr.message);
      }

      setGeoPrompt("Validation du pointage...");
      const res = await api.post("/attendances/clock-in", { location });
      showAlert("success", res.data.message);
      fetchTodayData();
      fetchMyHistory();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors du pointage d'arrivée.");
    } finally {
      setLocating(false);
      setGeoPrompt("");
    }
  };

  const handleClockOut = async () => {
    if (!window.confirm("Confirmez-vous votre pointage de départ ?")) return;
    try {
      setLocating(true);
      setGeoPrompt("Acquisition de votre position GPS...");
      let location = null;
      try {
        location = await getDeviceLocation();
      } catch (geoErr) {
        console.warn("Avertissement GPS:", geoErr.message);
      }

      setGeoPrompt("Validation du départ...");
      const res = await api.post("/attendances/clock-out", { location });
      showAlert("success", res.data.message);
      fetchTodayData();
      fetchMyHistory();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors du pointage de départ.");
    } finally {
      setLocating(false);
      setGeoPrompt("");
    }
  };

  const handleEmergencyExit = async (e) => {
    e?.preventDefault();
    try {
      setSubmittingEmergency(true);
      const res = await api.post("/attendances/emergency-exit", {
        reason: emergencyModal.reason ? emergencyModal.reason.trim() : "Départ d'urgence",
      });
      showAlert("success", res.data.message);
      setEmergencyModal({ open: false, reason: "" });
      fetchTodayData();
      fetchMyHistory();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors du départ d'urgence.");
    } finally {
      setSubmittingEmergency(false);
    }
  };

  const handleStartBreak = async (type = "Pause café") => {
    try {
      const res = await api.post("/attendances/break/start", { type });
      showAlert("success", res.data.message);
      fetchTodayData();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors du début de pause.");
    }
  };

  const handleEndBreak = async () => {
    try {
      const res = await api.post("/attendances/break/end");
      showAlert("success", res.data.message);
      fetchTodayData();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors de la fin de pause.");
    }
  };

  // Ouvre la fenêtre d'arbitrage RH (même processus que la page Absences)
  const openRegularizeModal = (absence) => {
    setResolveAbsenceModal({ open: true, absence });
    setRegulationMode("recuperation");
    setRhNote(absence.commentaire || "");
    setNotifyManager(true);
  };

  // Depuis la feuille de présence : retrouve l'absence correspondante (régularisée ou non)
  const ABSENT_STATUSES = ["Absent le matin", "Absent l'après-midi", "Absent toute la journée", "Absent non justifié", "Absent présumé"];
  const isAbsentStatus = (status) => ABSENT_STATUSES.includes(status);
  const dayKey = (d) => {
    const x = new Date(d);
    if (isNaN(x.getTime())) return "";
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };
  const halfOf = (a) => (a.demiJournee === "Matin" || a.demiJournee === "Après-midi" ? a.demiJournee : null);
  const wantedHalf = (att) =>
    att.presenceStatus === "Absent le matin" ? "Matin"
    : att.presenceStatus === "Absent l'après-midi" ? "Après-midi"
    : null;

  // Absences enregistrées pour cet employé, ce jour (et cette demi-journée si la ligne est une demi-journée)
  const getAbsenceMatches = (att) => {
    const empId = (att.employee?._id || att.employee || "").toString();
    const day = dayKey(att.date);
    const wanted = wantedHalf(att);
    return allAbsences.filter(
      (a) =>
        a.type === "Absence" &&
        (a.employee?._id || a.employee || "").toString() === empId &&
        dayKey(a.date) === day &&
        (!wanted || !halfOf(a) || halfOf(a) === wanted)
    );
  };

  // done = situation déjà régularisée (on n'affiche plus le bouton) ; sinon absence à régulariser (existante ou à créer)
  const getRegularizeInfo = (att) => {
    const matches = getAbsenceMatches(att);
    const pending = matches.find((a) => !a.justifiee);
    if (pending) return { done: false, absence: pending };
    const wanted = wantedHalf(att);
    const justified = matches.filter((a) => a.justifiee);
    const covered = wanted
      ? justified.length > 0
      : justified.some((a) => !halfOf(a)) ||
        (justified.some((a) => halfOf(a) === "Matin") && justified.some((a) => halfOf(a) === "Après-midi"));
    return { done: covered, absence: justified[0] || null };
  };

  const openRegularizeFromAttendance = (att) => {
    const info = getRegularizeInfo(att);
    if (info.done) return;
    const empId = (att.employee?._id || att.employee || "").toString();
    openRegularizeModal(
      info.absence || {
        _id: null,
        type: "Absence",
        date: att.date,
        demiJournee: wantedHalf(att) || undefined,
        motif: "",
        employee: typeof att.employee === "object" && att.employee ? { ...att.employee, _id: empId } : { _id: empId },
      }
    );
  };

  // Régularisation d'une absence (Admin) : même logique que la page Absences
  // Suppression d'une absence (Admin)
  const handleDeleteAbsence = async () => {
    const { absence } = resolveAbsenceModal;
    if (!absence || !absence._id) return;
    try {
      setActionLoading(true);
      await api.delete(`/absences/${absence._id}`);
      showAlert("success", "Absence supprimée avec succès.");
      setResolveAbsenceModal({ open: false, absence: null });
      fetchUnregularizedAbsences();
      fetchAdminDashboard();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors de la suppression.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolveAbsence = async () => {
    const { absence } = resolveAbsenceModal;
    if (!absence) return;
    setActionLoading(true);
    try {
      const modeLabel =
        regulationMode === "tolerance"
          ? "Tolérance exceptionnelle"
          : regulationMode === "recuperation"
          ? "Récupération d'heures"
          : "Retenue sur salaire";

      const updatedCommentaire = rhNote
        ? `[Décision RH: ${modeLabel}] ${rhNote}`
        : `[Décision RH: ${modeLabel}] Régularisé par RH`;

      const decisionDetails = {
        mode: modeLabel,
        note: rhNote || "Régularisé par RH",
        date: new Date().toISOString(),
        absenceDate: absence.date,
        absenceType: absence.type,
        employe: `${absence.employee?.prenom || ""} ${absence.employee?.nom || ""}`,
      };

      if (absence._id) {
        await api.put(`/absences/${absence._id}`, {
          justifiee: true,
          commentaire: updatedCommentaire,
          notifyEmployee: true, // déclenche la notification côté backend
          notifyManager,
          decisionDetails,
        });
      } else {
        // Aucune déclaration d'absence n'existe encore : on la crée directement régularisée
        await api.post("/absences", {
          employee: absence.employee?._id,
          date: dayKey(absence.date),
          type: "Absence",
          ...(absence.demiJournee ? { demiJournee: absence.demiJournee } : {}),
          motif: absence.motif || "Absence constatée par la badgeuse",
          justifiee: true,
          commentaire: updatedCommentaire,
          notifyEmployee: true,
          notifyManager,
          decisionDetails,
        });
      }

      showAlert("success", "Dossier validé et régularisé avec succès. Décision transmise à l'employé.");
      setResolveAbsenceModal({ open: false, absence: null });
      setRhNote("");
      fetchUnregularizedAbsences();
      fetchAdminDashboard();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors de la régularisation.");
    } finally {
      setActionLoading(false);
    }
  };

  // Sauvegarde des horaires par défaut (Admin)
  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    try {
      setSavingSchedule(true);
      await api.put("/schedules/default", scheduleConfig);
      showAlert("success", "Horaires de référence mis à jour avec succès.");
      fetchScheduleConfig();
    } catch (err) {
      showAlert("error", err.response?.data?.message || "Erreur lors de la mise à jour des horaires.");
    } finally {
      setSavingSchedule(false);
    }
  };

  // Helpers de formatage
  const formatTime = (d) => {
    if (!d) return "--:--";
    return new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  };
  const formatDateFr = (d) => {
    if (!d) return "";
    return new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  };

  // Ajoute des minutes à une heure "HH:MM"
  const addMinutes = (hhmm, delta) => {
    const [h, m] = (hhmm || "00:00").split(":").map(Number);
    const t = h * 60 + m + (Number(delta) || 0);
    return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };
  const diffMinutes = (from, to) => {
    const [h1, m1] = (from || "00:00").split(":").map(Number);
    const [h2, m2] = (to || "00:00").split(":").map(Number);
    return h2 * 60 + m2 - (h1 * 60 + m1);
  };

  const absenceLabel = (a) => {
    if (a.demiJournee === "Matin") return "Absence le matin";
    if (a.demiJournee === "Après-midi") return "Absence l'après-midi";
    const m = (a.motif || "").toLowerCase();
    if (m.includes("matin") && !m.includes("après-midi")) return "Absence le matin";
    if (m.includes("après-midi") && !m.includes("matin")) return "Absence l'après-midi";
    return "Absence toute la journée";
  };

  // Valeurs de configuration des deux sessions (valeurs par défaut : 08h30-12h30 / 14h00-18h00)
  const cfgMorningStart = scheduleConfig?.morningStart || "08:30";
  const cfgMorningEnd = scheduleConfig?.morningEnd || "12:30";
  const cfgAfternoonStart = scheduleConfig?.afternoonStart || "14:00";
  const cfgAfternoonEnd = scheduleConfig?.afternoonEnd || "18:00";
  const cfgGrace = Number(scheduleConfig?.lateGraceMinutes ?? 15);
  const cfgAbsence = Number(scheduleConfig?.absenceThresholdMinutes ?? 60);

  const getStatusBadge = (status) => {
    switch (status) {
      case "À l'heure":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3 h-3" /> À l'heure</span>;
      case "En retard":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"><Clock className="w-3 h-3" /> En retard</span>;
      case "Présent":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3 h-3" /> Présent</span>;
      case "Absent le matin":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"><AlertCircle className="w-3 h-3" /> Absent le matin</span>;
      case "Absent l'après-midi":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200"><AlertCircle className="w-3 h-3" /> Absent l'après-midi</span>;
      case "Absent toute la journée":
      case "Absent non justifié":
      case "Absent présumé":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"><AlertCircle className="w-3 h-3" /> {status}</span>;
      case "Absent confirmé":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300"><AlertCircle className="w-3 h-3" /> Absent confirmé</span>;
      case "Départ d'urgence":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200"><AlertTriangle className="w-3 h-3" /> Départ d'urgence</span>;
      case "En pause déjeuner":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"><Coffee className="w-3 h-3" /> Pause déjeuner</span>;
      case "Pointage incomplet":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200"><AlertTriangle className="w-3 h-3" /> Incomplet</span>;
      case "Régularisé":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"><ShieldAlert className="w-3 h-3" /> Régularisé</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-50 text-gray-600 border border-gray-200">{status || "Non pointé"}</span>;
    }
  };

  const currentLiveStatus = todayAttendance?.currentStatus || "Non pointé";
  const activeBreak = todayAttendance?.breaks?.find((b) => !b.endTime);

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* ── ALERTE FLASH ── */}
      {alert && (
        <div className={`p-4 rounded-xl flex items-center justify-between shadow-sm border ${
          alert.type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"
        }`}>
          <div className="flex items-center gap-2 text-sm font-medium">
            {alert.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertCircle className="w-5 h-5 text-rose-600" />}
            {alert.message}
          </div>
          <button onClick={() => setAlert(null)} className="text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── HEADER DE PAGE ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <Fingerprint className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Module de Gestion des Présences & Pointage</h1>
              <p className="text-xs text-gray-500">Traçabilité des arrivées, retards, pauses et détection des anomalies</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Horloge serveur / dynamique */}
          <div className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-right">
            <p className="text-xs text-gray-400 font-medium capitalize">
              {currentTime.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <p className="text-lg font-extrabold text-gray-800 tabular-nums leading-tight">
              {currentTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </p>
          </div>

        </div>
      </div>

      {/* ── NAVIGATION DES ONGLETS ── */}
      <div className="flex border-b border-gray-200 gap-2 overflow-x-auto">
        {isAdmin ? (
          <>
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === "dashboard" ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <TrendingUp className="w-4 h-4" /> Vue Temps Réel & Présences
            </button>
            <button
              onClick={() => setActiveTab("anomalies")}
              className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap relative ${
                activeTab === "anomalies" ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <AlertTriangle className="w-4 h-4" /> À régulariser
              {unregularizedAbsences.length > 0 && (
                <span className="w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unregularizedAbsences.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === "settings" ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Settings className="w-4 h-4" /> Horaires & Tolérances RH
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setActiveTab("badgeuse")}
              className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === "badgeuse" ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Fingerprint className="w-4 h-4" /> Pointer ma présence
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === "history" ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Clock className="w-4 h-4" /> Mon Historique & Statistiques
            </button>
          </>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          1. ONGLET ADMIN : TABLEAU DE BORD & FEUILLE DE PRÉSENCE
      ───────────────────────────────────────────────────────────── */}
      {isAdmin && activeTab === "dashboard" && (
        <div className="space-y-6">
          {/* Bandeau KPI temps réel (EF-09) */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Attendus</p>
              <p className="text-2xl font-black text-gray-900 mt-1">{kpiStats?.totalEmployees ?? "-"}</p>
              <p className="text-[10px] text-gray-500 mt-0.5">Effectif actif</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">Présents</p>
              <p className="text-2xl font-black text-emerald-600 mt-1">{kpiStats?.currentlyPresentCount ?? "-"}</p>
              <p className="text-[10px] text-gray-500 mt-0.5">En ce moment</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">À l'heure</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">{kpiStats?.onTimeCount ?? "-"}</p>
              <p className="text-[10px] text-emerald-600 font-medium mt-0.5">08h15–08h45 / 13h45–14h15</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">En retard</p>
              <p className="text-2xl font-black text-amber-700 mt-1">{kpiStats?.lateCount ?? "-"}</p>
              <p className="text-[10px] text-amber-600 font-medium mt-0.5">08h45–09h30 / 14h15–15h00</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-purple-700 uppercase tracking-wider">Départs urgence</p>
              <p className="text-2xl font-black text-purple-700 mt-1">{kpiStats?.emergencyExitCount ?? "-"}</p>
              <p className="text-[10px] text-purple-600 font-medium mt-0.5">Présence conservée</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">Absences 1/2J</p>
              <p className="text-2xl font-black text-rose-700 mt-1">{kpiStats?.presumedAbsenceCount ?? "-"}</p>
              <p className="text-[10px] text-rose-600 font-medium mt-0.5">Matin / A-M / Journée</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
              <p className="text-[11px] font-semibold text-orange-700 uppercase tracking-wider">Incomplets</p>
              <p className="text-2xl font-black text-orange-700 mt-1">{kpiStats?.incompleteCount ?? "-"}</p>
              <p className="text-[10px] text-orange-600 font-medium mt-0.5">Départ manquant</p>
            </div>
          </div>

          {/* Filtres & Recherche */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5">
                <Calendar className="w-4 h-4 text-gray-400" />
                <input
                  type="date"
                  value={selectedDate}
                  max={new Date().toISOString().split("T")[0]}
                  onChange={(e) => {
                    const today = new Date().toISOString().split("T")[0];
                    const val = e.target.value;
                    setSelectedDate(val > today ? today : val);
                  }}
                  className="bg-transparent text-xs font-semibold text-gray-700 outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5">
                <Filter className="w-4 h-4 text-gray-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-gray-700 outline-none"
                >
                  <option value="ALL">Tous les statuts</option>
                  <option value="ABSENCES_ONLY">Toutes les absences</option>
                  <option value="Absent toute la journée">Absent toute la journée</option>
                  <option value="Absent le matin">Absent le matin</option>
                  <option value="Absent l'après-midi">Absent l'après-midi</option>
                  <option value="À l'heure">À l'heure</option>
                  <option value="En retard">En retard</option>
                </select>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Rechercher collaborateur..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg outline-none w-48 sm:w-60 font-medium"
                />
              </div>

              <button
                onClick={() => {
                  fetchAdminDashboard();
                  fetchUnregularizedAbsences();
                  showAlert("success", "Synchronisation des absences et présences effectuée.");
                }}
                className="p-1.5 bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 rounded-lg transition"
                title="Actualiser et synchroniser les présences"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCompanySettingsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition shadow-2xs"
                title="Configurer l'emplacement du siège et le rayon de pointage"
              >
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                Zone & Géofencing
              </button>
            </div>
          </div>

          {/* Tableau de présence */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4 font-bold">Collaborateur</th>
                    <th className="py-3 px-3 font-bold">Département</th>
                    <th className="py-3 px-3 font-bold">Arrivée</th>
                    <th className="py-3 px-3 font-bold">Retard</th>
                    <th className="py-3 px-3 font-bold">Départ</th>
                    <th className="py-3 px-3 font-bold">Géolocalisation</th>
                    <th className="py-3 px-3 font-bold">Durée Nette</th>
                    <th className="py-3 px-3 font-bold">Pauses</th>
                    <th className="py-3 px-3 font-bold">Statut Journée</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadingAdmin ? (
                    <tr>
                      <td colSpan="10" className="py-8 text-center text-gray-400">
                        Chargement des présences...
                      </td>
                    </tr>
                  ) : adminAttendances.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-8 text-center text-gray-400">
                        Aucun enregistrement trouvé pour les critères sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    adminAttendances.map((att) => {
                      const empName = att.employee ? `${att.employee.nom} ${att.employee.prenom}` : att.user?.name;
                      const empMatricule = att.employee?.matricule || "N/A";
                      const dept = att.employee?.departement || "-";
                      const clockIn = att.clockIn?.time ? formatTime(att.clockIn.time) : "--:--";
                      const clockOut = att.clockOut?.time ? formatTime(att.clockOut.time) : "--:--";
                      const lateMin = att.clockIn?.lateMinutes || 0;
                      const workedH = Math.floor((att.workedDurationMinutes || 0) / 60);
                      const workedM = (att.workedDurationMinutes || 0) % 60;
                      const breakM = att.totalBreakMinutes || 0;

                      return (
                        <tr key={att._id} className="hover:bg-gray-50/70 transition-colors">
                          <td className="py-3 px-4 font-semibold text-gray-800">
                            <div>{empName}</div>
                            <span className="text-[10px] text-gray-400 font-normal">{empMatricule}</span>
                          </td>
                          <td className="py-3 px-3 text-gray-600">{dept}</td>
                          <td className="py-3 px-3 font-mono font-medium text-gray-700">
                            {clockIn}
                            {att.clockIn?.status === "À l'heure" && (
                              <span className="ml-1.5 text-[10px] text-emerald-600 font-bold">✓</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {lateMin > 0 ? (
                              <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[11px]">
                                +{lateMin} min
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono font-medium text-gray-700">{clockOut}</td>
                          <td className="py-3 px-3">
                            {(() => {
                              const inLoc = att.clockIn?.location;
                              const outLoc = att.clockOut?.location;
                              const geoStatus = inLoc?.geofenceStatus || outLoc?.geofenceStatus || "NOT_PROVIDED";
                              const dist = inLoc?.distance ?? outLoc?.distance;
                              const hasCoords = Boolean(inLoc?.latitude || inLoc?.lat || outLoc?.latitude || outLoc?.lat);

                              if (!hasCoords) {
                                return <span className="text-gray-300 text-[11px]">-</span>;
                              }

                              return (
                                <button
                                  onClick={() => setMapModal({ open: true, attendance: att })}
                                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full transition shadow-2xs ${
                                    geoStatus === "INSIDE"
                                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                                      : geoStatus === "UNCERTAIN"
                                      ? "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                                      : geoStatus === "OUTSIDE"
                                      ? "bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
                                      : "bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-200"
                                  }`}
                                  title="Cliquer pour afficher la carte interactive"
                                >
                                  <MapPin className="w-3 h-3" />
                                  {geoStatus === "INSIDE" ? `Zone (${dist !== undefined ? dist + "m" : "OK"})` : geoStatus === "OUTSIDE" ? `Hors zone (${dist}m)` : geoStatus === "UNCERTAIN" ? "Incertain" : "Carte"}
                                </button>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3 font-semibold text-gray-800">
                            {att.workedDurationMinutes > 0 ? `${workedH}h ${workedM.toString().padStart(2, "0")}m` : "-"}
                          </td>
                          <td className="py-3 px-3 text-gray-600">
                            {breakM > 0 ? `${breakM} min` : "-"}
                          </td>
                          <td className="py-3 px-3">{getStatusBadge(att.presenceStatus)}</td>
                          <td className="py-3 px-4 text-right">
                            {(() => {
                              if (!isAbsentStatus(att.presenceStatus)) return <span className="text-gray-300">-</span>;
                              const info = getRegularizeInfo(att);
                              if (info.done) {
                                return (
                                  <span
                                    title={info.absence?.commentaire || "Déjà régularisée"}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    Régularisé
                                  </span>
                                );
                              }
                              return (
                                <button
                                  onClick={() => openRegularizeFromAttendance(att)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded transition-colors"
                                >
                                  <AlertCircle className="w-3 h-3" />
                                  Régulariser
                                </button>
                              );
                            })()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2. ONGLET ADMIN : ABSENCES À RÉGULARISER
      ───────────────────────────────────────────────────────────── */}
      {isAdmin && activeTab === "anomalies" && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-800 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Absences à régulariser</p>
              <p className="mt-0.5 text-amber-700">
                Cette liste contient uniquement les absences non régularisées. Une fois la décision RH enregistrée, l'absence quitte cette liste.
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            {loadingUnreg ? (
              <div className="p-8 text-center bg-white rounded-xl border border-gray-200 text-gray-400 text-xs">
                Chargement des absences...
              </div>
            ) : unregularizedAbsences.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-xl border border-gray-200 text-gray-400 text-xs">
                Aucune absence à régulariser. Tout est en ordre !
              </div>
            ) : (
              unregularizedAbsences.map((a) => (
                <div key={a._id} className="bg-white p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-100 text-rose-800">
                        {absenceLabel(a)}
                      </span>
                      <span className="font-bold text-gray-800 text-xs">
                        {a.employee ? `${a.employee.nom || ""} ${a.employee.prenom || ""}` : "Collaborateur"}
                      </span>
                      <span className="text-[10px] text-gray-400">({a.employee?.matricule || "N/A"})</span>
                      {a.employee?.departement && (
                        <span className="text-[10px] text-gray-400">{a.employee.departement}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600">{a.motif || "Aucun motif déclaré."}</p>
                    <p className="text-[10px] text-gray-400">Date : {formatDateFr(a.date)}</p>
                  </div>

                  <button
                    onClick={() => openRegularizeModal(a)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-all shrink-0 shadow-xs"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Régulariser
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          4. ONGLET : BADGEUSE EMPLOYÉ & STATUT DU JOUR (EF-03, 06, 07, 10)
          (réservé aux employés : l'admin n'est pas soumis au pointage)
      ───────────────────────────────────────────────────────────── */}
      {!isAdmin && activeTab === "badgeuse" && (
        <div className="space-y-6">
          {/* Bandeau d'état temps réel de la badgeuse */}
          <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 rounded-2xl p-5 text-white shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                    Badgeuse Numérique Officielle
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-white/10 text-indigo-100 border border-white/20">
                    {windowInfo?.currentPeriodName || "Synchronisation..."}
                  </span>
                </div>
                <h2 className="text-lg font-black tracking-tight text-white">
                  Gestion des Pointages par Demi-Journée
                </h2>
                <p className="text-xs text-indigo-200 max-w-2xl leading-relaxed">
                  Matin (08h30 - 12h30) et Après-midi (14h00 - 18h00) sont évalués indépendamment.
                  En l'absence de pointage avant les limites autorisées, l'absence non justifiée est enregistrée directement.
                </p>
              </div>

              <div className="text-right bg-white/10 backdrop-blur-xs px-4 py-2.5 rounded-xl border border-white/15 shrink-0">
                <span className="text-[10px] font-bold uppercase text-indigo-200">Statut en direct</span>
                <p className="text-sm font-extrabold text-white mt-0.5">
                  {todayAttendance?.presenceStatus || todayAttendance?.currentStatus || "Non pointé"}
                </p>
                <p className="text-[11px] text-emerald-300 font-mono">
                  {currentTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Carte principale de pointage & sessions */}
            <div className="lg:col-span-2 space-y-6">
              {/* Cartes des deux demi-journées indépendantes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Demi-journée Matin */}
                <div className={`p-5 rounded-2xl border transition-all ${
                  todayAttendance?.morning?.clockIn?.time
                    ? "bg-white border-emerald-200 shadow-xs"
                    : todayAttendance?.morning?.status === "Absent"
                    ? "bg-rose-50/40 border-rose-200"
                    : "bg-white border-gray-200 shadow-xs"
                }`}>
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                        <Sun className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-gray-800">Session Matin</h3>
                        <p className="text-[10px] text-gray-400">08h30 – 12h30</p>
                      </div>
                    </div>
                    {getStatusBadge(todayAttendance?.morning?.status || (todayAttendance?.morning?.clockIn?.time ? "Présent" : "Non pointé"))}
                  </div>

                  <div className="space-y-2.5 mt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 font-medium text-[11px]">Arrivée (08h15 - 09h30) :</span>
                      <div className="text-right font-semibold">
                        {todayAttendance?.morning?.clockIn?.time ? (
                          <div className="flex items-center gap-1.5 text-gray-800">
                            <span className="font-mono">{formatTime(todayAttendance.morning.clockIn.time)}</span>
                            {todayAttendance.morning.clockIn.status === "À l'heure" ? (
                              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">À l'heure</span>
                            ) : (
                              <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.2 rounded">
                                +{todayAttendance.morning.clockIn.lateMinutes} min
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 font-mono">--:--</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 font-medium text-[11px]">Départ / Pause déjeuner :</span>
                      <div className="text-right font-semibold">
                        {todayAttendance?.morning?.emergencyExit?.time ? (
                          <div className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                            Départ d'urgence ({formatTime(todayAttendance.morning.emergencyExit.time)})
                          </div>
                        ) : todayAttendance?.morning?.clockOut?.time ? (
                          <span className="font-mono text-gray-700">{formatTime(todayAttendance.morning.clockOut.time)}</span>
                        ) : (
                          <span className="text-gray-400 font-mono">--:--</span>
                        )}
                      </div>
                    </div>

                    {todayAttendance?.morning?.emergencyExit?.reason && (
                      <p className="text-[11px] text-purple-800 bg-purple-50 p-2 rounded-lg border border-purple-100 italic">
                        <strong>Motif urgence :</strong> {todayAttendance.morning.emergencyExit.reason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Demi-journée Après-midi */}
                <div className={`p-5 rounded-2xl border transition-all ${
                  todayAttendance?.afternoon?.clockIn?.time
                    ? "bg-white border-indigo-200 shadow-xs"
                    : todayAttendance?.afternoon?.status === "Absent"
                    ? "bg-rose-50/40 border-rose-200"
                    : "bg-white border-gray-200 shadow-xs"
                }`}>
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                        <Moon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-gray-800">Session Après-midi</h3>
                        <p className="text-[10px] text-gray-400">14h00 – 18h00</p>
                      </div>
                    </div>
                    {getStatusBadge(todayAttendance?.afternoon?.status || (todayAttendance?.afternoon?.clockIn?.time ? "Présent" : "Non pointé"))}
                  </div>

                  <div className="space-y-2.5 mt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 font-medium text-[11px]">Arrivée (13h45 - 15h00) :</span>
                      <div className="text-right font-semibold">
                        {todayAttendance?.afternoon?.clockIn?.time ? (
                          <div className="flex items-center gap-1.5 text-gray-800">
                            <span className="font-mono">{formatTime(todayAttendance.afternoon.clockIn.time)}</span>
                            {todayAttendance.afternoon.clockIn.status === "À l'heure" ? (
                              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">À l'heure</span>
                            ) : (
                              <span className="text-[10px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.2 rounded">
                                +{todayAttendance.afternoon.clockIn.lateMinutes} min
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 font-mono">--:--</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 font-medium text-[11px]">Départ définitif :</span>
                      <div className="text-right font-semibold">
                        {todayAttendance?.afternoon?.emergencyExit?.time ? (
                          <div className="text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                            Départ d'urgence ({formatTime(todayAttendance.afternoon.emergencyExit.time)})
                          </div>
                        ) : todayAttendance?.afternoon?.clockOut?.time ? (
                          <span className="font-mono text-gray-700">{formatTime(todayAttendance.afternoon.clockOut.time)}</span>
                        ) : (
                          <span className="text-gray-400 font-mono">--:--</span>
                        )}
                      </div>
                    </div>

                    {todayAttendance?.afternoon?.emergencyExit?.reason && (
                      <p className="text-[11px] text-purple-800 bg-purple-50 p-2 rounded-lg border border-purple-100 italic">
                        <strong>Motif urgence :</strong> {todayAttendance.afternoon.emergencyExit.reason}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Bilan journalier & synthèse */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                      Synthèse & Bilan de la Journée
                    </h3>
                  </div>
                  {getStatusBadge(todayAttendance?.presenceStatus || "Non pointé")}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Total Retards</span>
                    <p className="text-base font-black text-amber-600 mt-0.5">
                      {((todayAttendance?.morning?.clockIn?.lateMinutes || 0) + (todayAttendance?.afternoon?.clockIn?.lateMinutes || 0))} min
                    </p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Temps Net</span>
                    <p className="text-base font-black text-indigo-600 mt-0.5">
                      {todayAttendance?.workedDurationMinutes > 0
                        ? `${Math.floor(todayAttendance.workedDurationMinutes / 60)}h ${(todayAttendance.workedDurationMinutes % 60).toString().padStart(2, "0")}m`
                        : "--"}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Départ d'urgence</span>
                    <p className="text-xs font-extrabold text-gray-800 mt-1">
                      {todayAttendance?.dailySummary?.hasEmergencyExit ? "Oui (présence OK)" : "Aucun"}
                    </p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Clôture Journée</span>
                    <p className="text-xs font-extrabold text-gray-800 mt-1">
                      {todayAttendance?.dailySummary?.isFinalized ? "Effectuée" : "En cours"}
                    </p>
                  </div>
                </div>

                {todayAttendance?.dailySummary?.summaryText && (
                  <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-xl text-xs text-indigo-900 flex items-start gap-2">
                    <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Bilan automatique :</span> {todayAttendance.dailySummary.summaryText}
                    </div>
                  </div>
                )}
              </div>

              {/* Boutons d'action interactive de pointage */}
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
                <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-2">
                  Commandes de Pointage
                </h3>

                {/* Indicateur de chargement GPS */}
                {locating && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700 flex items-center justify-center gap-2 font-semibold animate-pulse">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                    <span>{geoPrompt || "Géolocalisation en cours..."}</span>
                  </div>
                )}

                {/* Statut GPS du pointage d'aujourd'hui */}
                {todayAttendance?.clockIn?.location?.geofenceStatus && todayAttendance.clockIn.location.geofenceStatus !== "NOT_PROVIDED" && (
                  <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-[11px] flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-gray-600 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-blue-600" />
                      Contrôle GPS arrivée :
                    </span>
                    <span className={`font-bold px-2 py-0.5 rounded ${
                      todayAttendance.clockIn.location.geofenceStatus === "INSIDE"
                        ? "bg-emerald-100 text-emerald-800"
                        : todayAttendance.clockIn.location.geofenceStatus === "UNCERTAIN"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    }`}>
                      {todayAttendance.clockIn.location.geofenceStatus === "INSIDE" && `Dans la zone (${todayAttendance.clockIn.location.distance || 0}m)`}
                      {todayAttendance.clockIn.location.geofenceStatus === "OUTSIDE" && `Hors zone (${todayAttendance.clockIn.location.distance || 0}m)`}
                      {todayAttendance.clockIn.location.geofenceStatus === "UNCERTAIN" && "Position incertaine"}
                    </span>
                  </div>
                )}

                {/* 1. Bouton Arrivée (selon la fenêtre en cours) */}
                {(() => {
                  const arrivalAllowed = windowInfo?.arrival?.allowed;
                  const currentSession = windowInfo?.arrival?.session;
                  const isMorningClocked = Boolean(todayAttendance?.morning?.clockIn?.time);
                  const isAfternoonClocked = Boolean(todayAttendance?.afternoon?.clockIn?.time);

                  if (arrivalAllowed && currentSession === "morning" && !isMorningClocked) {
                    const isLate = windowInfo.arrival.isLate;
                    return (
                      <button
                        onClick={handleClockIn}
                        className={`w-full py-3.5 px-4 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all ${
                          isLate ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        <Fingerprint className="w-4 h-4" />
                        Pointer l'arrivée du matin ({windowInfo.arrival.status} {isLate ? `+${windowInfo.arrival.lateMinutes} min` : "(08h15 - 08h45)"})
                      </button>
                    );
                  }

                  if (arrivalAllowed && currentSession === "afternoon" && !isAfternoonClocked) {
                    const isLate = windowInfo.arrival.isLate;
                    return (
                      <button
                        onClick={handleClockIn}
                        className={`w-full py-3.5 px-4 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all ${
                          isLate ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        <Fingerprint className="w-4 h-4" />
                        Pointer l'arrivée de l'après-midi ({windowInfo.arrival.status} {isLate ? `+${windowInfo.arrival.lateMinutes} min` : "(13h45 - 14h15)"})
                      </button>
                    );
                  }

                  // Hors plage d'arrivée ou déjà pointé
                  if (!arrivalAllowed) {
                    return (
                      <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 flex items-center gap-2">
                        <Lock className="w-4 h-4 text-gray-400 shrink-0" />
                        <span>{windowInfo?.arrival?.message || "Pointage d'arrivée indisponible actuellement."}</span>
                      </div>
                    );
                  }

                  return null;
                })()}

                {/* 2. Boutons de départ normal (Pause déjeuner ou Départ définitif) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Départ pause déjeuner (12h30 - 12h45) */}
                  {windowInfo?.departure?.allowed && (windowInfo.departure.type === "lunch" || windowInfo.departure.type === "lunch_break") &&
                   todayAttendance?.morning?.clockIn?.time && !todayAttendance?.morning?.clockOut?.time && !todayAttendance?.morning?.emergencyExit?.time && (
                    <button
                      onClick={handleClockOut}
                      className="py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs"
                    >
                      <Coffee className="w-4 h-4" />
                      Pointer le départ pause déjeuner (12h30 – 12h45)
                    </button>
                  )}

                  {/* Départ définitif (18h00 - 18h15) */}
                  {windowInfo?.departure?.allowed && windowInfo.departure.type === "final_exit" &&
                   todayAttendance?.afternoon?.clockIn?.time && !todayAttendance?.afternoon?.clockOut?.time && !todayAttendance?.afternoon?.emergencyExit?.time && (
                    <button
                      onClick={handleClockOut}
                      className="py-3 px-4 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs"
                    >
                      <LogOut className="w-4 h-4" />
                      Pointer le départ définitif & Clôturer la journée (18h00 – 18h15)
                    </button>
                  )}
                </div>

                {/* 3. Bouton Départ d'Urgence (Disponible 08h30-12h30 et 14h00-18h00 avec motif si nécessaire) */}
                {(() => {
                  const emergencyAllowed = windowInfo?.emergency?.allowed;
                  const emergencySession = windowInfo?.emergency?.session;
                  const canDoEmergency =
                    emergencyAllowed &&
                    ((emergencySession === "morning" && todayAttendance?.morning?.clockIn?.time && !todayAttendance?.morning?.emergencyExit?.time && !todayAttendance?.morning?.clockOut?.time) ||
                     (emergencySession === "afternoon" && todayAttendance?.afternoon?.clockIn?.time && !todayAttendance?.afternoon?.emergencyExit?.time && !todayAttendance?.afternoon?.clockOut?.time));

                  if (canDoEmergency) {
                    return (
                      <button
                        onClick={() => setEmergencyModal({ open: true, reason: "" })}
                        className="w-full py-3 px-4 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs"
                      >
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        Départ d'urgence ({emergencySession === "morning" ? "Matin : 08h30 – 12h30" : "Après-midi : 14h00 – 18h00"}) — Heure exacte enregistrée (Présence conservée)
                      </button>
                    );
                  }
                  return null;
                })()}

                {/* Pauses intermédiaires (optionnelles) */}
                {todayAttendance?.clockIn?.time && !todayAttendance?.clockOut?.time && (
                  <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-2">
                    {!activeBreak ? (
                      <>
                        <button
                          onClick={() => handleStartBreak("Pause café")}
                          className="px-3 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Coffee className="w-3.5 h-3.5 text-gray-500" />
                          Pause café rapide
                        </button>
                        <button
                          onClick={() => handleStartBreak("Sortie autorisée")}
                          className="px-3 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                        >
                          <ArrowRight className="w-3.5 h-3.5 text-blue-500" />
                          Sortie pro ponctuelle
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handleEndBreak}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Terminer la pause ({activeBreak.type}) & Reprendre
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Panneau latéral : Règles officielles de pointage */}
            <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs h-fit space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                  Règles de Pointage
                </h3>
              </div>

              {/* Matin */}
              <div className="space-y-2">
                <h4 className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Matin (08h30 – 12h30)
                </h4>
                <ul className="text-[11px] text-gray-600 space-y-1.5 pl-2 border-l-2 border-amber-200">
                  <li><strong>Avant 08h15 :</strong> Pointage indisponible</li>
                  <li><strong>08h15 – 08h45 :</strong> Arrivée à l'heure</li>
                  <li><strong>08h45 – 09h30 :</strong> Arrivée en retard (décompté depuis 08h30)</li>
                  <li className="text-rose-700"><strong>Après 09h30 :</strong> Arrivée fermée → <em>Absence non justifiée du matin</em></li>
                  <li><strong>08h30 – 12h30 :</strong> Départ d'urgence possible (motif obligatoire)</li>
                  <li><strong>12h30 – 12h45 :</strong> Départ autorisé pour pause déjeuner</li>
                </ul>
              </div>

              {/* Après-midi */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <h4 className="text-xs font-black text-indigo-800 flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  Après-midi (14h00 – 18h00)
                </h4>
                <ul className="text-[11px] text-gray-600 space-y-1.5 pl-2 border-l-2 border-indigo-200">
                  <li><strong>Avant 13h45 :</strong> Arrivée indisponible</li>
                  <li><strong>13h45 – 14h15 :</strong> Arrivée à l'heure</li>
                  <li><strong>14h15 – 15h00 :</strong> Arrivée en retard (décompté depuis 14h00)</li>
                  <li className="text-rose-700"><strong>Après 15h00 :</strong> Arrivée fermée → <em>Absence non justifiée de l'après-midi</em></li>
                  <li><strong>14h00 – 18h00 :</strong> Départ d'urgence possible (motif obligatoire)</li>
                  <li><strong>18h00 – 18h15 :</strong> Départ définitif autorisé & bilan journée</li>
                  <li><strong>Après 18h15 :</strong> Pointage indisponible</li>
                </ul>
              </div>

              {/* Principe des demi-journées */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 space-y-1">
                <p className="font-bold text-slate-900">Évaluation indépendante :</p>
                <p className="leading-relaxed">
                  Le matin et l'après-midi sont évalués indépendamment. Une absence le matin n'empêche pas d'être présent l'après-midi (et inversement).
                </p>
                <p className="text-purple-700 font-semibold pt-1">
                  ★ Le départ d'urgence conserve la présence de la demi-journée.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. ONGLET : MON HISTORIQUE PERSONNEL (EF-10)
          (réservé aux employés)
      ───────────────────────────────────────────────────────────── */}
      {!isAdmin && activeTab === "history" && (
        <div className="space-y-4">
          {/* KPI Personnels */}
          {myStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                <p className="text-[10px] font-bold text-gray-400 uppercase">Jours pointés</p>
                <p className="text-2xl font-black text-gray-800 mt-1">{myStats.totalDays}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                <p className="text-[10px] font-bold text-emerald-600 uppercase">Taux de ponctualité</p>
                <p className="text-2xl font-black text-emerald-600 mt-1">{myStats.punctualityRate}%</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                <p className="text-[10px] font-bold text-amber-600 uppercase">Retards enregistrés</p>
                <p className="text-2xl font-black text-amber-600 mt-1">{myStats.lateCount}</p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                <p className="text-[10px] font-bold text-indigo-600 uppercase">Total Heures Travaillées</p>
                <p className="text-2xl font-black text-indigo-600 mt-1">{myStats.totalWorkedHours} h</p>
              </div>
            </div>
          )}

          {/* Tableau historique */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4 font-bold">Date</th>
                    <th className="py-3 px-3 font-bold">Arrivée</th>
                    <th className="py-3 px-3 font-bold">Retard</th>
                    <th className="py-3 px-3 font-bold">Départ</th>
                    <th className="py-3 px-3 font-bold">Temps Travail</th>
                    <th className="py-3 px-3 font-bold">Pauses</th>
                    <th className="py-3 px-3 font-bold">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadingHistory ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-gray-400">Chargement de l'historique...</td>
                    </tr>
                  ) : myHistory.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-gray-400">Aucun pointage trouvé.</td>
                    </tr>
                  ) : (
                    myHistory.map((h) => (
                      <tr key={h._id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-4 font-semibold text-gray-800">{formatDateFr(h.date)}</td>
                        <td className="py-3 px-3 font-mono text-gray-700">
                          {h.clockIn?.time ? formatTime(h.clockIn.time) : "--:--"}
                        </td>
                        <td className="py-3 px-3">
                          {h.clockIn?.lateMinutes > 0 ? (
                            <span className="text-amber-700 font-bold">+{h.clockIn.lateMinutes} min</span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-gray-700">
                          {h.clockOut?.time ? formatTime(h.clockOut.time) : "--:--"}
                        </td>
                        <td className="py-3 px-3 font-semibold text-gray-800">
                          {h.workedDurationMinutes > 0 ? `${Math.floor(h.workedDurationMinutes / 60)}h ${(h.workedDurationMinutes % 60).toString().padStart(2, "0")}m` : "-"}
                        </td>
                        <td className="py-3 px-3 text-gray-600">
                          {h.totalBreakMinutes > 0 ? `${h.totalBreakMinutes} min` : "-"}
                        </td>
                        <td className="py-3 px-3">{getStatusBadge(h.presenceStatus)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. ONGLET ADMIN : CONFIGURATION DES HORAIRES (EF-02)
      ───────────────────────────────────────────────────────────── */}
      {isAdmin && activeTab === "settings" && (
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs max-w-2xl">
          <h2 className="text-sm font-bold text-gray-900 mb-1 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            Paramètres Généraux des Horaires & Retards (EF-02)
          </h2>
          <p className="text-xs text-gray-500 mb-6">
            La journée est composée de deux sessions indépendantes. Ces règles pilotent le calcul automatique des retards et des absences non justifiées pour chaque session.
          </p>

          {loadingSchedule ? (
            <div className="py-8 text-center text-gray-400 text-xs">Chargement de la configuration...</div>
          ) : (
            <form onSubmit={handleSaveSchedule} className="space-y-5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Nom de la configuration</label>
                <input
                  type="text"
                  value={scheduleConfig?.name || ""}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                />
              </div>

              {/* Session matin */}
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3">
                <h3 className="text-xs font-black text-amber-800 flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  Session du matin
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Début *</label>
                    <input
                      type="time"
                      required
                      value={cfgMorningStart}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, morningStart: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                    />
                    <span className="text-[10px] text-gray-400">Par défaut : 08:30</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Fin *</label>
                    <input
                      type="time"
                      required
                      value={cfgMorningEnd}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, morningEnd: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                    />
                    <span className="text-[10px] text-gray-400">Par défaut : 12:30</span>
                  </div>
                </div>
              </div>

              {/* Session après-midi */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <h3 className="text-xs font-black text-indigo-800 flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  Session de l'après-midi
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Début *</label>
                    <input
                      type="time"
                      required
                      value={cfgAfternoonStart}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, afternoonStart: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                    />
                    <span className="text-[10px] text-gray-400">Par défaut : 14:00</span>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Fin *</label>
                    <input
                      type="time"
                      required
                      value={cfgAfternoonEnd}
                      onChange={(e) => setScheduleConfig({ ...scheduleConfig, afternoonEnd: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                    />
                    <span className="text-[10px] text-gray-400">Par défaut : 18:00</span>
                  </div>
                </div>
              </div>

              {/* Pause déjeuner (déduite des deux sessions) */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 flex items-center gap-2">
                <Coffee className="w-4 h-4 text-slate-500 shrink-0" />
                <span>
                  Pause déjeuner : <strong>{cfgMorningEnd} – {cfgAfternoonStart}</strong>
                  {" "}({Math.max(0, diffMinutes(cfgMorningEnd, cfgAfternoonStart))} min), déduite automatiquement des deux sessions.
                </span>
              </div>

              {/* Tolérances */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Tolérance de retard (minutes) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={scheduleConfig?.lateGraceMinutes ?? 15}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, lateGraceMinutes: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                  />
                  <span className="text-[10px] text-gray-400">
                    « À l'heure » jusqu'à {addMinutes(cfgMorningStart, cfgGrace)} (matin) / {addMinutes(cfgAfternoonStart, cfgGrace)} (après-midi)
                  </span>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Seuil d'absence non justifiée (minutes) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={scheduleConfig?.absenceThresholdMinutes ?? 60}
                    onChange={(e) => setScheduleConfig({ ...scheduleConfig, absenceThresholdMinutes: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                  />
                  <span className="text-[10px] text-gray-400">
                    Après {addMinutes(cfgMorningStart, cfgAbsence)} (matin) / {addMinutes(cfgAfternoonStart, cfgAbsence)} (après-midi)
                  </span>
                </div>
              </div>

              <div className="max-w-[calc(50%-0.375rem)]">
                <label className="block text-[11px] font-bold text-gray-700 mb-1">Pause intermédiaire maximum (min)</label>
                <input
                  type="number"
                  min="0"
                  value={scheduleConfig?.maxBreakMinutes ?? 90}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, maxBreakMinutes: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none font-medium text-gray-700"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {savingSchedule ? "Enregistrement..." : "Enregistrer la configuration"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODALES D'ACTION
      ───────────────────────────────────────────────────────────── */}

      {/* Modal Régularisation d'une absence (Admin) : même arbitrage que la page Absences */}
      {resolveAbsenceModal.open && resolveAbsenceModal.absence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-5 max-w-2xl w-full shadow-xl space-y-4 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                <h3 className="text-sm font-bold text-gray-900">Zone de décision & arbitrage RH</h3>
              </div>
              <span className="text-[11px] font-medium text-gray-400 italic">Décision opposable au bulletin de paie</span>
            </div>

            {/* Récapitulatif de l'absence */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-100 text-rose-800">
                  {absenceLabel(resolveAbsenceModal.absence)}
                </span>
                <span className="font-bold text-gray-800">
                  {resolveAbsenceModal.absence.employee
                    ? `${resolveAbsenceModal.absence.employee.nom || ""} ${resolveAbsenceModal.absence.employee.prenom || ""}`
                    : "Collaborateur"}
                </span>
                <span className="text-[10px] text-gray-400">({resolveAbsenceModal.absence.employee?.matricule || "N/A"})</span>
              </div>
              <p className="text-gray-600">Date : {formatDateFr(resolveAbsenceModal.absence.date)}</p>
              <p className="text-gray-600 italic">« {resolveAbsenceModal.absence.motif || "Aucun motif déclaré."} »</p>
            </div>

            {/* Mode de régularisation */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-2.5">Mode de régularisation retenu :</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  onClick={() => setRegulationMode("tolerance")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    regulationMode === "tolerance" ? "border-blue-600 bg-blue-50/50 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black text-gray-900">Tolérance exceptionnelle</span>
                    <input type="radio" name="regMode" checked={regulationMode === "tolerance"} onChange={() => setRegulationMode("tolerance")} className="accent-blue-600" />
                  </div>
                  <p className="text-[11px] text-gray-500 leading-tight">Motif transport/santé vérifié sans impact solde</p>
                </div>

                <div
                  onClick={() => setRegulationMode("recuperation")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    regulationMode === "recuperation" ? "border-blue-600 bg-blue-50/50 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black text-gray-900">Récupération d'heures</span>
                    <input type="radio" name="regMode" checked={regulationMode === "recuperation"} onChange={() => setRegulationMode("recuperation")} className="accent-blue-600" />
                  </div>
                  <p className="text-[11px] text-gray-500 leading-tight">Report de l'absence en fin de journée</p>
                </div>

                <div
                  onClick={() => setRegulationMode("retenue")}
                  className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                    regulationMode === "retenue" ? "border-blue-600 bg-blue-50/50 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-black text-gray-900">Retenue sur salaire</span>
                    <input type="radio" name="regMode" checked={regulationMode === "retenue"} onChange={() => setRegulationMode("retenue")} className="accent-blue-600" />
                  </div>
                  <p className="text-[11px] text-gray-500 leading-tight">Imputation sur le traitement de paie du mois</p>
                </div>
              </div>
            </div>

            {/* Note interne & notification */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700">Notification au collaborateur & note interne RH :</label>
                <label className="flex items-center gap-1.5 text-[11px] text-gray-600 font-semibold cursor-pointer">
                  <input type="checkbox" checked={notifyManager} onChange={(e) => setNotifyManager(e.target.checked)} className="rounded accent-blue-600" />
                  <span>Copier le manager direct</span>
                </label>
              </div>
              <textarea
                rows="2"
                value={rhNote}
                onChange={(e) => setRhNote(e.target.value)}
                placeholder="Ex: Justificatif vérifié. Absence régularisée compte tenu des circonstances..."
                className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium text-gray-800 resize-none"
              ></textarea>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2">
              {resolveAbsenceModal.absence?._id && resolveAbsenceModal.absence?.justifiee ? (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleDeleteAbsence}
                  className="px-4 py-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Supprimer cette absence"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Supprimer l'absence</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setResolveAbsenceModal({ open: false, absence: null }); setRhNote(""); }}
                  className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  disabled={actionLoading}
                  onClick={handleResolveAbsence}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Valider et régulariser</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Départ d'urgence (employé) */}
      {!isAdmin && emergencyModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs border border-amber-200">
            <div className="flex items-center gap-2.5 text-amber-700">
              <div className="p-2 rounded-xl bg-amber-50">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900">Départ d'Urgence</h3>
                <p className="text-[11px] text-gray-500">Heure de sortie : {currentTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</p>
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-900 space-y-1">
              <p className="font-bold text-[11px]">Traçabilité & Conservation de présence :</p>
              <p className="text-[11px] leading-relaxed">
                Ce départ est enregistré séparément d'un départ normal avec l'heure exacte.
                Conformément aux règles internes, <strong>votre présence pour cette demi-journée sera conservée</strong> avec la mention <em>« Départ d'urgence »</em>.
              </p>
            </div>

            <form onSubmit={handleEmergencyExit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1">
                  Motif du départ d'urgence (optionnel)
                </label>
                <textarea
                  rows="3"
                  value={emergencyModal.reason}
                  onChange={(e) => setEmergencyModal({ ...emergencyModal, reason: e.target.value })}
                  placeholder="Précisez si nécessaire le motif (médical, impératif familial, urgence professionnelle...)"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none text-gray-800 resize-none font-medium focus:bg-white focus:border-amber-400 transition-colors"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmergencyModal({ open: false, reason: "" })}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingEmergency}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold transition-all shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {submittingEmergency ? "Enregistrement..." : "Confirmer le départ d'urgence"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Paramètres Géofencing Entreprise (Admin) */}
      {isAdmin && companySettingsModalOpen && (
        <CompanyLocationSettingsModal
          isOpen={companySettingsModalOpen}
          onClose={() => setCompanySettingsModalOpen(false)}
          initialSettings={companySettings}
          onSettingsSaved={(newSettings) => setCompanySettings(newSettings)}
          api={api}
        />
      )}

      {/* Modal Carte Interactive de Pointage (Admin) */}
      {isAdmin && mapModal.open && (
        <AttendanceMapModal
          isOpen={mapModal.open}
          onClose={() => setMapModal({ open: false, attendance: null })}
          attendance={mapModal.attendance}
          companySettings={companySettings}
        />
      )}
    </div>
  );
}