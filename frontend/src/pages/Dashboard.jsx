import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Users, CalendarX, Award,
  UserPlus, CheckSquare, FilePlus, MoreHorizontal, Calendar, ArrowRight,
  Phone, Mail, Bell, Clock, Laptop, CheckCircle2, AlertTriangle, RefreshCw
} from "lucide-react";
import api from "../api/axios";

function Dashboard() {
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const navigate = useNavigate();

  const fetchDashboardData = async (dateParam = selectedDate) => {
    try {
      const [profileRes, statsRes] = await Promise.all([
        api.get("/auth/me").catch((err) => {
          console.error("Erreur chargement profil:", err);
          return { data: null };
        }),
        api.get("/dashboard/stats", { params: { date: dateParam } }).catch((err) => {
          console.error("Erreur chargement stats:", err);
          return { data: null };
        }),
      ]);

      if (profileRes?.data) setProfile(profileRes.data);
      if (statsRes?.data) setStats(statsRes.data);
    } catch (err) {
      console.error("Erreur générale Dashboard:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(selectedDate);
  }, [selectedDate]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardData(selectedDate);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-700"></div>
      </div>
    );
  }

  // Calculs dynamiques pour les jauges
  // La badgeuse ouvre officiellement à 08h15. Avant 08h15, la journée n'a pas encore commencé.
  const now = new Date();
  const minsNow = now.getHours() * 60 + now.getMinutes();
  const isSelectedToday = selectedDate === getTodayStr();
  const isSelectedPast = selectedDate < getTodayStr();
  const workdayStartedFrontend = isSelectedPast ? true : isSelectedToday ? minsNow >= 8 * 60 + 15 : false;
  const presenceRate = stats?.cards?.presenceRate ?? 0;
  const onSiteCount = stats?.cards?.onSiteCount ?? 0;
  const teleworkCount = stats?.cards?.teleworkToday ?? 0;
  const totalOnWork = onSiteCount + teleworkCount;
  const onSitePercent = totalOnWork > 0 ? Math.round((onSiteCount / totalOnWork) * 100) : 0;
  const teleworkPercent = totalOnWork > 0 ? 100 - onSitePercent : 0;

  // Motifs d'absence du mois pour le graphique Donut
  const donutItems = stats?.motifsAbsence?.items || [
    { name: "Congés payés & RTT", count: 0, percent: 45, color: "#2563eb" },
    { name: "Maladie & Santé", count: 0, percent: 30, color: "#0d9488" },
    { name: "Raisons personnelles", count: 0, percent: 15, color: "#8b5cf6" },
    { name: "Absences non justifiées", count: 0, percent: 10, color: "#dc2626" },
  ];

  const isEmployee = stats?.isEmployee || profile?.role === "employe";
  // Session presence flags from API (defaults to false)
  const presentMorning = stats?.cards?.presentMorning ?? false;
  const presentAfternoon = stats?.cards?.presentAfternoon ?? false;
  const absentMorning = stats?.cards?.absentMorning ?? false;
  const absentAfternoon = stats?.cards?.absentAfternoon ?? false;
  const fullDayAbsence = stats?.cards?.fullDayAbsence ?? false;

  const formatTime = (dateStr) => {
    if (!dateStr) return "--:--";
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? "--:--" : d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? "-" : d.toLocaleDateString("fr-FR");
  };

  // Extrait la décision RH d'une absence (champ structuré ou, à défaut, préfixe du commentaire)
  const getRhDecision = (abs) => {
    if (!abs?.justifiee) return null;
    const match = (abs.commentaire || "").match(/^\[Décision RH:\s*([^\]]+)\]\s*(.*)$/);
    const mode = abs.decisionRH?.mode || match?.[1] || null;
    const note = abs.decisionRH?.note ?? match?.[2] ?? "";
    if (!mode) return null;
    return { mode, note };
  };

  const decisionsForEmployee = (stats?.myRecentAbsences || [])
    .map((abs) => ({ abs, decision: getRhDecision(abs) }))
    .filter((x) => x.decision);

  // =========================================================================
  // VUE TABLEAU DE BORD COLLABORATEUR (EMPLOYÉ)
  // =========================================================================
  if (isEmployee) {
    const rawStatus = stats?.cards?.currentStatus || "Non pointé";

    // ── Statut affiché : libellé précis selon matin/après-midi ──────────────
    let currentStatus;
    let isFullAbsence = false; // absent toute la journée  → rouge vif
    let isPartialAbsence = false; // absent une demi-journée seulement → ambre

    if (absentMorning && absentAfternoon) {
      currentStatus = "Absent toute la journée";
      isFullAbsence = true;
    } else if (absentMorning && !absentAfternoon) {
      currentStatus = "Absent ce matin";
      isPartialAbsence = true;
    } else if (absentAfternoon && !absentMorning) {
      currentStatus = "Absent cet après-midi";
      isPartialAbsence = true;
    } else if (rawStatus === "Absence") {
      // Fallback : le backend a renvoyé "Absence" sans détail demi-journée
      currentStatus = "Absent aujourd'hui";
      isFullAbsence = true;
    } else {
      currentStatus = rawStatus;
    }

    return (
      <div className="space-y-6 max-w-[1500px]">
        {/* HEADER COLLABORATEUR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                Espace Collaborateur
              </span>
            </div>
            <h1 className="page-title text-3xl font-bold text-stone-900">
              Bonjour, {profile?.name || "Collaborateur"} 👋
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Bienvenue sur votre espace personnel. Retrouvez ici le suivi de vos présences, pointages et congés.
            </p>
          </div>

        </div>

        {/* 4 CARTES KPI PERSONNELLES */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* CARTE 1 : MON STATUT AUJOURD'HUI */}
          <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between relative overflow-hidden transition-all duration-500 ${isFullAbsence
              ? "bg-gradient-to-br from-red-50 via-red-50/60 to-white border-red-300 ring-1 ring-red-300/60"
              : isPartialAbsence
                ? "bg-gradient-to-br from-amber-50 via-amber-50/40 to-white border-amber-300 ring-1 ring-amber-200/60"
                : "bg-white border-slate-200/60"
            }`}>
            {/* Lueur animée selon le type d'absence */}
            {isFullAbsence && (
              <div className="absolute -top-6 -right-6 w-24 h-24 bg-red-400/20 rounded-full blur-2xl animate-pulse pointer-events-none" />
            )}
            {isPartialAbsence && (
              <div className="absolute -top-6 -right-6 w-20 h-20 bg-amber-400/20 rounded-full blur-2xl animate-pulse pointer-events-none" />
            )}

            {/* En-tête */}
            <div className="flex items-center justify-between mb-2 relative z-10">
              <h3 className="text-sm font-bold text-slate-800">Mon statut<br />aujourd'hui</h3>
              <div className={`p-2 rounded-xl ${isFullAbsence ? "bg-red-100 text-red-600"
                  : isPartialAbsence ? "bg-amber-100 text-amber-600"
                    : "bg-blue-50 text-blue-600"
                }`}>
                {(isFullAbsence || isPartialAbsence)
                  ? <AlertTriangle className="w-5 h-5" />
                  : <Clock className="w-5 h-5" />}
              </div>
            </div>

            {/* Statut principal */}
            <div className="mb-3 relative z-10">
              <span className={`text-xl font-extrabold block truncate ${isFullAbsence ? "text-red-700"
                  : isPartialAbsence ? "text-amber-700"
                    : "text-slate-900"
                }`}>
                {(isFullAbsence || isPartialAbsence) ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isFullAbsence ? "bg-red-500" : "bg-amber-400"}`} />
                      <span className={`relative inline-flex rounded-full h-2 w-2 ${isFullAbsence ? "bg-red-600" : "bg-amber-500"}`} />
                    </span>
                    {currentStatus}
                  </span>
                ) : currentStatus}
              </span>
              <p className="text-xs text-slate-500 mt-1">
                {stats?.cards?.clockInTime
                  ? `Pointé à ${formatTime(stats.cards.clockInTime)}`
                  : (isFullAbsence || isPartialAbsence)
                    ? "Aucun pointage enregistré"
                    : "Pas encore pointé ce matin"}
              </p>
            </div>

            {/* Indicateurs Matin / Après-midi */}
            <div className="grid grid-cols-2 gap-2 mb-3 relative z-10">
              <div className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold ${presentMorning
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : absentMorning
                    ? "bg-red-50 text-red-600 border border-red-200"
                    : "bg-slate-100 text-slate-400 border border-slate-200"
                }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${presentMorning ? "bg-emerald-500" : absentMorning ? "bg-red-500 animate-pulse" : "bg-slate-300"
                  }`} />
                Matin
                <span className="ml-auto">
                  {presentMorning ? "✓" : absentMorning ? "✗" : "–"}
                </span>
              </div>
              <div className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold ${presentAfternoon
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : absentAfternoon
                    ? "bg-red-50 text-red-600 border border-red-200"
                    : "bg-slate-100 text-slate-400 border border-slate-200"
                }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${presentAfternoon ? "bg-emerald-500" : absentAfternoon ? "bg-red-500 animate-pulse" : "bg-slate-300"
                  }`} />
                Après-midi
                <span className="ml-auto">
                  {presentAfternoon ? "✓" : absentAfternoon ? "✗" : "–"}
                </span>
              </div>
            </div>

            {/* Bandeau bas */}
            <div className="relative z-10">
              {workdayStartedFrontend ? (
                <div className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Suivi de présence synchronisé
                </div>
              ) : (
                <div className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> Badgeuse disponible dès 08h15
                </div>
              )}
            </div>
          </div>

          {/* CARTE 2 : MES CONGÉS EN ATTENTE */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-800">Congés en attente<br />de validation</h3>
              <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                <CalendarX className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-extrabold text-slate-900">
                {stats?.cards?.pendingLeaves ?? 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">demande(s)</span>
            </div>
            <Link
              to="/leaves"
              className="text-xs font-bold text-blue-600 hover:underline flex items-center justify-between"
            >
              <span>Suivre mes demandes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* CARTE 3 : MES CONGÉS VALIDÉS */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-800">Congés validés<br />par les RH</h3>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                <CheckSquare className="w-5 h-5" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-extrabold text-slate-900">
                {stats?.cards?.approvedLeaves ?? 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">approuvé(s)</span>
            </div>
            <Link
              to="/leaves"
              className="text-xs font-bold text-emerald-600 hover:underline flex items-center justify-between"
            >
              <span>Poser un nouveau congé</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* CARTE 4 : MON BILAN DU MOIS */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-800">Mon bilan présence<br />ce mois</h3>
              <div className="p-2 bg-slate-100 text-slate-600 rounded-xl">
                <Laptop className="w-5 h-5" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center mb-3">
              <div className="bg-slate-50 p-1.5 rounded-lg">
                <span className="block text-sm font-bold text-slate-800">{stats?.cards?.delaysThisMonth ?? 0}</span>
                <span className="text-[9px] uppercase font-bold text-slate-400">Retards</span>
              </div>
              <div className="bg-slate-50 p-1.5 rounded-lg">
                <span className="block text-sm font-bold text-slate-800">{stats?.cards?.absencesThisMonth ?? 0}</span>
                <span className="text-[9px] uppercase font-bold text-slate-400">Absences</span>
              </div>
              <div className="bg-slate-50 p-1.5 rounded-lg">
                <span className="block text-sm font-bold text-emerald-600">{stats?.cards?.teleworkThisMonth ?? 0}</span>
                <span className="text-[9px] uppercase font-bold text-slate-400">Télétravail</span>
              </div>
            </div>
            <Link
              to="/absences"
              className="text-xs font-bold text-slate-700 hover:text-blue-600 hover:underline flex items-center justify-between"
            >
              <span>Voir mes signalements</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* DÉCISIONS RH TRANSMISES À L'EMPLOYÉ */}
        {decisionsForEmployee.length > 0 && (
          <div className="bg-white p-6 rounded-2xl border border-blue-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Décisions RH sur vos signalements</h3>
                <p className="text-xs text-slate-500">Décisions prises par le service RH pour chacune de vos absences</p>
              </div>
            </div>

            <div className="space-y-3">
              {decisionsForEmployee.map(({ abs, decision }, idx) => (
                <div key={abs._id || idx} className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {abs.type === "Retard"
                        ? `Retard de ${abs.retardMinutes || 0} min`
                        : abs.type}{" "}
                      du {formatDate(abs.date)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Régularisée
                    </span>
                  </div>
                  <p className="text-slate-700">
                    <span className="font-bold">Décision RH :</span> {decision.mode}
                  </p>
                  {decision.note && (
                    <p className="text-slate-600 italic">« {decision.note} »</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CONTENU PRINCIPAL COLLABORATEUR : 2 COLONNES */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* COLONNE GAUCHE (2/3) : MES DERNIÈRES DEMANDES DE CONGÉ */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Mes Demandes de Congé Récentes</h3>
                <p className="text-xs text-slate-500 mt-0.5">Historique de vos congés soumis et leur état de traitement</p>
              </div>
              <Link
                to="/leaves"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline"
              >
                <span>Nouvelle demande</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {stats?.myRecentLeaves && stats.myRecentLeaves.length > 0 ? (
              <div className="data-stack">
                {stats.myRecentLeaves.map((leave, idx) => (
                  <div key={idx} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9D2C3] bg-[#F3EFE6]/60 px-4 py-3 text-xs">
                    <div>
                      <p className="font-bold text-[#14221F]">{leave.typeConge}</p>
                      <p className="text-stone-500 mt-0.5">
                        {formatDate(leave.dateDebut)} → {formatDate(leave.dateFin)} · {leave.nombreJours} jour(s)
                      </p>
                    </div>
                    {leave.statut === "Approuvé" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Approuvé
                      </span>
                    )}
                    {leave.statut === "En attente" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                        <Clock className="w-3 h-3" /> En attente
                      </span>
                    )}
                    {leave.statut === "Refusé" && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 px-2.5 py-0.5 rounded-full border border-red-200">
                        <AlertTriangle className="w-3 h-3" /> Refusé
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
                <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">Aucune demande de congé récente</p>
                <p className="text-[11px] text-slate-400 mt-1">Vous n'avez pas encore déposé de demande.</p>
                <Link
                  to="/leaves"
                  className="mt-3 inline-block px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
                >
                  Poser une demande
                </Link>
              </div>
            )}
          </div>

          {/* COLONNE DROITE (1/3) : RACCOURCIS & DERNIERS SIGNALEMENTS */}
          <div className="space-y-6">
            {/* DERNIERS SIGNALEMENTS */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Mes Signalements Récents</h3>
                <Link to="/absences" className="text-xs font-bold text-blue-600 hover:underline">
                  Voir tout
                </Link>
              </div>

              {stats?.myRecentAbsences && stats.myRecentAbsences.length > 0 ? (
                <div className="space-y-3">
                  {stats.myRecentAbsences.map((abs, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{abs.type}</span>
                        <span className="text-[10px] text-slate-400">{formatDate(abs.date)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 truncate max-w-[140px]">{abs.motif || "Sans motif"}</span>
                        {abs.justifiee ? (
                          <span className="text-emerald-600 font-bold">Régularisée</span>
                        ) : (
                          <span className="text-amber-600 font-bold">À régulariser</span>
                        )}
                      </div>
                      {getRhDecision(abs) && (
                        <p className="text-[11px] text-blue-700 font-semibold pt-1 border-t border-slate-100">
                          Décision RH : {getRhDecision(abs).mode}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-slate-400 text-xs">
                  Aucun retard ou absence enregistré ce mois.
                </div>
              )}
            </div>

            {/* RACCOURCIS RAPIDES */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-slate-900 mb-2">Actions Rapides</h3>
              <Link
                to="/leaves"
                className="w-full p-3 bg-blue-50/60 hover:bg-blue-100/60 border border-blue-100 rounded-xl flex items-center justify-between text-xs font-bold text-blue-900 transition-all"
              >
                <span>Faire une demande de congé</span>
                <ArrowRight className="w-4 h-4 text-blue-600" />
              </Link>
              <Link
                to="/absences"
                className="w-full p-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl flex items-center justify-between text-xs font-bold text-slate-700 transition-all"
              >
                <span>Consulter mes justificatifs</span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VUE TABLEAU DE BORD ADMINISTRATEUR (VUE GLOBALE ENTREPRISE RH)
  // =========================================================================
  return (
    <div className="space-y-6 max-w-[1500px]">
      {/* HEADER AVEC TITRE ET BOUTON RAFRAÎCHIR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-title text-3xl font-bold text-stone-900">
            Bonjour, {profile?.name || "Administrateur"} 👋
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isSelectedToday
              ? "Voici un aperçu en temps réel de l'activité RH et de la présence aujourd'hui."
              : `Voici l'activité RH et les indicateurs de présence pour le ${new Date(selectedDate).toLocaleDateString("fr-FR")}.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) => {
                const today = new Date().toISOString().split("T")[0];
                const val = e.target.value;
                setSelectedDate(val > today ? today : val);
              }}
              title="Sélectionner la journée à consulter"
              className="bg-transparent text-xs font-semibold text-slate-700 outline-none cursor-pointer"
              
            />
          </div>
        </div>
      </div>

      {/* ROW 1: KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* CARTE 1 : TAUX DE PRÉSENCE */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-800">Taux de présence<br />aujourd'hui</h3>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          {!workdayStartedFrontend ? (
            <div className="mb-4">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-400">0%</span>
                <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  Avant 08h15
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" /> Journée non encore commencée
              </p>
            </div>
          ) : (
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-extrabold text-slate-900">{presenceRate}%</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${presenceRate >= 90
                ? "text-emerald-600 bg-emerald-50"
                : minsNow < 8 * 60 + 45
                  ? "text-blue-600 bg-blue-50"
                  : "text-amber-600 bg-amber-50"
                }`}>
                {presenceRate >= 90
                  ? "↑ Optimal"
                  : minsNow < 8 * 60 + 45
                    ? "Arrivées en cours"
                    : "↓ Bas"}
              </span>
            </div>
          )}
          <div className="w-full bg-slate-100 rounded-full h-1.5 mb-3 flex overflow-hidden">
            <div className="bg-blue-600 h-1.5 rounded-l-full transition-all duration-500" style={{ width: `${onSitePercent}%` }} title={`Sur site : ${onSiteCount}`}></div>
            <div className="bg-blue-900 h-1.5 rounded-r-full transition-all duration-500" style={{ width: `${teleworkPercent}%` }} title={`Télétravail : ${teleworkCount}`}></div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span><strong className="text-slate-800">{onSiteCount}</strong> sur site</span>
            <span><strong className="text-slate-800">{teleworkCount}</strong> télétravail</span>
          </div>
        </div>

        {/* CARTE 2 : RETARDS MATIN & APRÈS‑MIDI */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col space-y-4">
          <h3 className="text-sm font-bold text-slate-800 mb-2">Retards signalés</h3>
          <div className="grid grid-cols-2 gap-4">
            {/* Matin */}
            <div className="flex flex-col items-center">
              <span className="text-xs text-slate-500">Matin</span>
              <span className="text-2xl font-extrabold text-slate-900">{stats?.cards?.delaysMorning ?? 0}</span>
              <span className="text-xs text-slate-500">{(stats?.cards?.delaysMorning ?? 0) > 1 ? "collaborateurs" : "collaborateur"}</span>
            </div>
            {/* Après‑midi */}
            <div className="flex flex-col items-center">
              <span className="text-xs text-slate-500">Après‑midi</span>
              <span className="text-2xl font-extrabold text-slate-900">{stats?.cards?.delaysAfternoon ?? 0}</span>
              <span className="text-xs text-slate-500">{(stats?.cards?.delaysAfternoon ?? 0) > 1 ? "collaborateurs" : "collaborateur"}</span>
            </div>
          </div>
          <Link to="/absences" className="text-blue-600 font-medium hover:underline self-start">Voir détails</Link>
        </div>

        {/* CARTE 3 : ABSENCES DU JOUR AVEC ANIMATION D'AVERTISSEMENT ATTIRANTE */}
        <div className={`p-5 rounded-2xl border transition-all duration-500 flex flex-col justify-between relative overflow-hidden ${(stats?.cards?.unjustifiedToday || 0) > 0
          ? "bg-gradient-to-br from-red-50/90 via-red-50/40 to-white border-red-300 shadow-lg shadow-red-500/10 ring-2 ring-red-400/50"
          : (stats?.cards?.absencesToday || 0) > 0
            ? "bg-gradient-to-br from-amber-50/60 to-white border-amber-200 shadow-sm"
            : "bg-white border-slate-200/60 shadow-sm"
          }`}>
          {/* Lueur d'avertissement animée en arrière-plan */}
          {(stats?.cards?.unjustifiedToday || 0) > 0 && (
            <div className="absolute -top-10 -right-10 w-28 h-28 bg-red-400/20 rounded-full blur-xl animate-pulse pointer-events-none"></div>
          )}

          <div className="flex items-center justify-between mb-2 relative z-10">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-800">Absences du<br />jour</h3>
            </div>
            {(stats?.cards?.unjustifiedToday || 0) > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-red-700 bg-red-100/90 px-3 py-1 rounded-full border border-red-300 shadow-sm animate-bounce">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
                </span>
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 animate-pulse" />
                {stats.cards.unjustifiedToday} alerte{stats.cards.unjustifiedToday > 1 ? "s" : ""}
              </span>
            ) : (stats?.cards?.absencesToday || 0) > 0 ? (
              <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                {stats.cards.absencesToday} signalée{stats.cards.absencesToday > 1 ? "s" : ""}
              </span>
            ) : (
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
                À jour
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mb-4 relative z-10">
            <span className={`text-3xl font-extrabold ${(stats?.cards?.unjustifiedToday || 0) > 0 ? "text-red-700" : "text-slate-900"
              }`}>
              {stats?.cards?.absencesToday ?? 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">total au registre</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center relative z-10">
            <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100">
              <span className="block text-sm font-bold text-slate-800">
                {stats?.cards?.congesToday ?? 0}
              </span>
              <span className="block text-[9px] font-bold text-slate-400 uppercase">Congés</span>
            </div>
            <div className="bg-slate-50 rounded-lg py-1.5 border border-slate-100">
              <span className="block text-sm font-bold text-slate-800">
                {stats?.cards?.maladieToday ?? 0}
              </span>
              <span className="block text-[9px] font-bold text-slate-400 uppercase">Maladie</span>
            </div>
            <div className={`rounded-lg py-1.5 transition-all ${(stats?.cards?.unjustifiedToday || 0) > 0
              ? "bg-red-100/90 border border-red-300 shadow-sm animate-pulse"
              : "bg-slate-50 border border-slate-100"
              }`}>
              <span className={`block text-sm font-black ${(stats?.cards?.unjustifiedToday || 0) > 0 ? "text-red-700" : "text-slate-800"
                }`}>
                {stats?.cards?.unjustifiedToday ?? 0}
              </span>
              <span className={`block text-[9px] font-extrabold uppercase ${(stats?.cards?.unjustifiedToday || 0) > 0 ? "text-red-600" : "text-slate-400"
                }`}>
                Injustifiées
              </span>
            </div>
          </div>
        </div>

        {/* CARTE 4 : DEMANDES EN ATTENTE */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-800">Demandes en attente</h3>
            <div className="p-2 bg-blue-600 text-white rounded-xl">
              <CheckSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mb-6">
            <span className="text-3xl font-extrabold text-slate-900">
              {stats?.cards?.pendingLeaves ?? 0}
            </span>
            <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
              Congés à valider
            </span>
          </div>
          <Link
            to="/leaves"
            className="flex items-center justify-between text-xs text-slate-500 font-medium hover:text-blue-600 transition-colors"
          >
            <span>
              {stats?.cards?.pendingLeaves ?? 0} demande{(stats?.cards?.pendingLeaves || 0) > 1 ? "s" : ""} en attente
            </span>
            <ArrowRight className="w-4 h-4 text-blue-600" />
          </Link>
        </div>
      </div>

      {/* ROW 2: Ponctualité & Assiduité par Département & Absences Non Justifiées */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* PAR DÉPARTEMENT (CORRIGÉ & ALIGNÉ AVEC CIBLE 95%) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">Ponctualité & Assiduité par Département</h3>
              <p className="text-xs text-slate-500 mt-0.5">Suivi journalier de l'assiduité effective et de la ponctualité par pôle</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium shrink-0">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Assiduité
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-500"></span> Ponctualité
              </span>
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className="w-3 h-0 border-t-2 border-dashed border-red-500"></span> Cible (95%)
              </span>
            </div>
          </div>

          <div className="space-y-4 pt-1 max-h-[520px] overflow-y-auto pr-1">
            {stats?.employeesByDepartment && stats.employeesByDepartment.length > 0 ? (
              stats.employeesByDepartment.map((dept, i) => {
                const assid = dept.rate ?? 100;
                const ponct = dept.tauxPonctualite ?? 100;
                const isAssidOk = assid >= 95;
                const isPonctOk = ponct >= 95;

                return (
                  <div key={i} className="p-3.5 bg-slate-50/80 border border-slate-200/60 rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{dept.name}</span>
                        <span className="text-[11px] text-slate-400 font-medium">({dept.count})</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {dept.retard > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                            <Clock className="w-3 h-3 text-amber-600" />
                            {dept.retard} retard{dept.retard > 1 ? "s" : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            0 retard
                          </span>
                        )}
                        {dept.absences > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                            {dept.absences} abs.
                          </span>
                        )}
                        <span className={`text-[11px] font-black px-2 py-0.5 rounded-md ${isAssidOk ? "text-blue-700 bg-blue-50 border border-blue-200" : "text-amber-800 bg-amber-50 border border-amber-200"
                          }`} title="Taux d'assiduité">
                          Assid. {assid}%
                        </span>
                        <span className={`text-[11px] font-black px-2 py-0.5 rounded-md ${isPonctOk ? "text-teal-700 bg-teal-50 border border-teal-200" : "text-amber-800 bg-amber-50 border border-amber-200"
                          }`} title="Taux de ponctualité">
                          Ponct. {ponct}%
                        </span>
                      </div>
                    </div>

                    {/* Jauges comparatives avec cible 95% */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* Barre Assiduité */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                          <span>Assiduité (% présences)</span>
                          <span className="text-blue-700">{assid}%</span>
                        </div>
                        <div className="relative w-full bg-slate-200/90 h-3 rounded-full overflow-hidden flex items-center">
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all duration-700"
                            style={{ width: `${Math.min(100, Math.max(0, assid))}%` }}
                          ></div>
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
                            style={{ left: "95%" }}
                            title="Cible minimale : 95%"
                          ></div>
                        </div>
                      </div>

                      {/* Barre Ponctualité */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                          <span>Ponctualité (% arrivées à l'heure)</span>
                          <span className="text-teal-700">{ponct}%</span>
                        </div>
                        <div className="relative w-full bg-slate-200/90 h-3 rounded-full overflow-hidden flex items-center">
                          <div
                            className="h-full bg-teal-600 rounded-full transition-all duration-700"
                            style={{ width: `${Math.min(100, Math.max(0, ponct))}%` }}
                          ></div>
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
                            style={{ left: "95%" }}
                            title="Cible minimale : 95%"
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Aucun collaborateur ou département enregistré pour le moment.
              </div>
            )}

            {/* Repères d'étalonnage avec cible à 95% clairement positionnée */}
            <div className="relative w-full text-[10px] font-bold text-slate-400 pt-2 border-t border-slate-100">
              <div className="flex justify-between px-1">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
              <div className="absolute top-2 text-[10px] text-red-600 font-extrabold -translate-x-1/2 flex items-center gap-0.5" style={{ left: "95%" }}>
                <span>▲</span> Cible 95%
              </div>
            </div>
          </div>
        </div>

        {/* ABSENCES NON JUSTIFIÉES (AVEC ANIMATION D'AVERTISSEMENT ATTIRANTE) */}
        <div className={`p-6 rounded-2xl border transition-all flex flex-col justify-between ${(stats?.unjustifiedAbsencesList?.length || 0) > 0
          ? "bg-white border-red-300 shadow-xl shadow-red-500/10 ring-2 ring-red-400/40"
          : "bg-white border-slate-200/60 shadow-sm"
          }`
        }>
          <div>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-red-100 text-red-600 rounded-xl relative">
                  <Bell className="w-5 h-5" />
                  {(stats?.unjustifiedAbsencesList?.length || 0) > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-600"></span>
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-tight">Absences Non<br />Justifiées</h3>
                </div>
              </div>
              {(stats?.unjustifiedAbsencesList?.length || 0) > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-red-700 bg-red-100 border border-red-300 px-3 py-1 rounded-full animate-bounce shadow-xs">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                  {stats.unjustifiedAbsencesList.length} urgence{stats.unjustifiedAbsencesList.length > 1 ? "s" : ""}
                </span>
              ) : (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
                  Aucune alerte
                </span>
              )}
            </div>

            {/* BANNIÈRE D'AVERTISSEMENT ATTIRANTE EN CAS D'ABSENCES */}
            {(stats?.unjustifiedAbsencesList?.length || 0) > 0 && (
              <div className="mb-4 p-3.5 bg-gradient-to-r from-red-600 via-red-500 to-red-600 text-white rounded-xl flex items-center gap-3 shadow-md shadow-red-500/20 animate-pulse">
                <div className="p-1.5 bg-white/20 rounded-lg shrink-0">
                  <AlertTriangle className="w-4 h-4 text-white" />
                </div>
                <div className="text-xs">
                  <p className="font-extrabold uppercase tracking-wide text-[10px] text-red-100">Avertissement RH</p>
                  <p className="font-bold text-[11px] leading-tight">
                    {stats.unjustifiedAbsencesList.length} collaborateur(s) sans justificatif. Relance requise.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3 mb-6">
              {stats?.unjustifiedAbsencesList && stats.unjustifiedAbsencesList.length > 0 ? (
                stats.unjustifiedAbsencesList.map((abs, idx) => {
                  const emp = abs.employee;
                  const initials = emp ? `${emp.prenom?.[0] || ""}${emp.nom?.[0] || ""}`.toUpperCase() : "??";

                  // Libellé strict : si absent matin + après-midi -> "Absence toute la journée"
                  const isFullDay = abs.type?.toLowerCase().includes("toute la journée") || abs.motif?.toLowerCase().includes("toute la journée");
                  const isMorningOnly = abs.type?.toLowerCase().includes("matin") || abs.motif?.toLowerCase().includes("matin");
                  const isAfternoonOnly = abs.type?.toLowerCase().includes("après-midi") || abs.motif?.toLowerCase().includes("après-midi");

                  const label = isFullDay
                    ? "Absence toute la journée"
                    : isMorningOnly
                      ? "Absence le matin"
                      : isAfternoonOnly
                        ? "Absence l'après-midi"
                        : abs.type || "Absence non justifiée";

                  return (
                    <div key={idx} className="flex items-center justify-between p-3 border border-red-100 rounded-xl bg-red-50/30 hover:bg-red-50/60 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <div className="w-10 h-10 bg-red-100 text-red-700 rounded-full flex items-center justify-center font-bold text-sm shadow-xs">
                            {initials}
                          </div>
                          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600"></span>
                          </span>
                        </div>
                        <div className="max-w-[130px] sm:max-w-none">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {emp ? `${emp.prenom} ${emp.nom}` : "Collaborateur"}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-black text-red-700 bg-red-100 px-1.5 py-0.2 rounded">
                              {label}
                            </span>
                            <span className="text-[10px] text-slate-400 truncate">
                              • {emp?.departement || "Opérations"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {emp?.telephone && (
                          <a
                            href={`tel:${emp.telephone}`}
                            className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-600 hover:border-blue-300 transition-colors shadow-xs"
                            title={`Appeler ${emp.telephone}`}
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                        {emp?.email && (
                          <a
                            href={`mailto:${emp.email}`}
                            className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-400 hover:text-blue-600 hover:border-blue-300 transition-colors shadow-xs"
                            title={`Envoyer un email à ${emp.email}`}
                          >
                            <Mail className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center p-6 bg-slate-50/60 rounded-xl border border-dashed border-slate-200 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mb-2" />
                  <p className="text-xs font-bold text-slate-700">Aucune alerte en attente</p>
                  <p className="text-[11px] text-slate-400 mt-1">Tous les absents sont justifiés aujourd'hui.</p>
                </div>
              )}
            </div>
          </div>

          <Link
            to="/absences"
            className="block w-[90px] text-center ml-auto py-2.5 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-800 transition-all shadow-sm"
          >
            Détails
          </Link>
        </div>
      </div>

      {/* ROW 3: Derniers Incidents du Jour, Motifs d'Absence, Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

        {/* DERNIERS INCIDENTS */}
        <div className="xl:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900">Derniers Incidents du Jour</h3>
                <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">En direct</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Journal des anomalies et signalements récents</p>
            </div>
            <Link to="/absences" className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
              Voir tout l'historique <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="data-stack">
            {stats?.recentIncidents && stats.recentIncidents.length > 0 ? (
              stats.recentIncidents.map((inc, i) => {
                const emp = inc.employee;
                const initials = emp ? `${emp.prenom?.[0] || ""}${emp.nom?.[0] || ""}`.toUpperCase() : "??";
                return (
                  <article key={i} className="rounded-2xl border border-[#D9D2C3] bg-[#F3EFE6]/50 p-3 flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-3 min-w-[180px]">
                      <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-xs font-bold text-teal-800">
                        {initials}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 text-xs">
                          {emp ? `${emp.prenom} ${emp.nom}` : "Inconnu"}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {emp?.matricule || "N/A"} · {emp?.departement || "Non défini"}
                        </p>
                      </div>
                    </div>
                    {inc.type === "Retard" ? (
                      <div className="flex items-center gap-1.5 text-amber-600 font-bold text-xs">
                        <CalendarX className="w-4 h-4 text-amber-500" />
                        <span>Retard (+{inc.retardMinutes || 0} min)</span>
                      </div>
                    ) : inc.type === "Départ anticipé" ? (
                      <div className="flex items-center gap-1.5 text-blue-600 font-bold text-xs">
                        <ArrowRight className="w-4 h-4 text-blue-500" />
                        <span>Départ ant. ({inc.heureDepart || "—"})</span>
                      </div>
                    ) : inc.type === "Télétravail" ? (
                      <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-xs">
                        <Laptop className="w-4 h-4 text-emerald-500" />
                        <span>Télétravail</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-red-600 font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 text-red-600" />
                        <span>{inc.type}</span>
                      </div>
                    )}
                    <p className="text-xs text-slate-600 flex-1 min-w-[140px] truncate" title={inc.motif}>
                      {inc.motif || <span className="italic text-slate-400">Aucun motif transmis</span>}
                    </p>
                    {inc.justifiee ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-100">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span> Justifié
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-50 text-red-600 border border-red-100">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span> Non régularisé
                      </span>
                    )}
                  </article>
                );
              })
            ) : (
              <p className="py-8 text-center text-slate-400 text-xs">
                Aucun incident ou absence enregistré pour le moment.
              </p>
            )}
          </div>
        </div>

        {/* MOTIFS D'ABSENCE & ACTIONS RAPIDES */}
        <div className="flex flex-col gap-6">

          {/* MOTIFS D'ABSENCE DU MOIS */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Motifs d'Absence du Mois</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Répartition mensuelle des congés, arrêts et retards</p>
              </div>
              <div className="text-right leading-tight">
                <span className="block text-[10px] font-bold text-slate-800 capitalize">
                  {new Date().toLocaleString("fr-FR", { month: "long" })}
                </span>
                <span className="block text-[10px] text-slate-500">
                  {new Date().getFullYear()}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-5 mt-4">
              <div className="relative w-28 h-28 flex-shrink-0 my-1">
                <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                  <circle cx="18" cy="18" r="15.9155" fill="transparent" stroke="#f1f5f9" strokeWidth="4"></circle>
                  {(() => {
                    let accumulated = 0;
                    return donutItems.map((item, idx) => {
                      const strokeDasharray = `${item.percent} ${100 - item.percent}`;
                      const strokeDashoffset = 100 - accumulated + 25;
                      accumulated += item.percent;
                      return (
                        <circle
                          key={idx}
                          cx="18"
                          cy="18"
                          r="15.9155"
                          fill="transparent"
                          stroke={item.color}
                          strokeWidth="4"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          className="transition-all duration-700 hover:opacity-80"
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-extrabold text-slate-900">
                    {stats?.motifsAbsence?.totalDays ?? 0}
                  </span>
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Événements</span>
                </div>
              </div>

              <div className="space-y-3 text-xs w-full">
                {donutItems.map((item, idx) => {
                  const isUnjustified = item.name.toLowerCase().includes("non justifiée") || item.name.toLowerCase().includes("injustifiée");
                  const hasCount = item.count !== undefined && item.count > 0;

                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }}></span>
                          <span className={`truncate font-medium text-xs ${isUnjustified && hasCount ? "text-red-700 font-bold" : "text-slate-700"}`} title={item.name}>
                            {item.name}
                          </span>
                          {isUnjustified && hasCount && (
                            <span className="text-[9px] font-black bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full border border-red-200 shrink-0 animate-pulse">
                              Alerte
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {hasCount && (
                            <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">{item.count} j/év.</span>
                          )}
                          <span className="font-bold text-slate-900 w-8 text-right">{item.percent}%</span>
                        </div>
                      </div>
                      {/* Mini barre d'avancement pour visualiser la part de chaque motif */}
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(2, item.percent))}%`, backgroundColor: item.color }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ACTIONS & RACCOURCIS */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm flex-1">
            <h3 className="text-base font-bold text-slate-900 mb-4">Actions & Raccourcis RH</h3>
            <div className="space-y-3">
              <Link
                to="/leaves"
                className="w-full p-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl flex items-center gap-3 transition-all text-left group"
              >
                <div className="p-2 bg-white text-blue-600 rounded-lg shadow-sm border border-slate-100 group-hover:scale-105 transition-transform">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-slate-900">Demandes de congés</p>
                  <p className="text-[10px] text-slate-500">
                    {stats?.cards?.pendingLeaves || 0} demande{(stats?.cards?.pendingLeaves || 0) > 1 ? "s" : ""} en attente d'approbation
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
              </Link>

              <Link
                to="/absences"
                className="w-full p-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-xl flex items-center gap-3 transition-all text-left group"
              >
                <div className="p-2 bg-white text-blue-600 rounded-lg shadow-sm border border-slate-100 group-hover:scale-105 transition-transform">
                  <FilePlus className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-slate-900">Registre des absences & retards</p>
                  <p className="text-[10px] text-slate-500">Bilan absentéisme, retards et justificatifs</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
              </Link>

              <Link
                to="/employees"
                className="w-full p-3 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-xl flex items-center gap-3 transition-all text-left group"
              >
                <div className="p-2 bg-white text-blue-600 rounded-lg shadow-sm border border-blue-100 group-hover:scale-105 transition-transform">
                  <Users className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-blue-900">Gestion des collaborateurs</p>
                  <p className="text-[10px] text-blue-600/80">
                    {stats?.cards?.totalEmployees || 0} collaborateur{(stats?.cards?.totalEmployees || 0) > 1 ? "s" : ""} dans l'annuaire
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-400 group-hover:text-blue-600 transition-colors" />
              </Link>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}

export default Dashboard;