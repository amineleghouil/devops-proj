import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  Users,
  Briefcase,
  Megaphone,
  Plus,
  Search,
  Mail,
  Edit2,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../api/axios";

const EMPTY_FORM = { name: "", description: "", manager: "", active: true };

// Classes complètes (Tailwind ne génère pas les classes construites dynamiquement)
const TONES = {
  blue: "bg-blue-50 text-blue-600",
  indigo: "bg-indigo-50 text-indigo-600",
  purple: "bg-purple-50 text-purple-600",
  rose: "bg-rose-50 text-rose-600",
};

const fullName = (e) => (e ? `${e.prenom || ""} ${e.nom || ""}`.trim() : "");
const initials = (e) =>
  fullName(e)
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "—";

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("effectif-desc");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text }

  const notify = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const fetchData = async () => {
    try {
      const [depRes, empRes] = await Promise.all([
        api.get("/departments"),
        // La liste des employés sert uniquement à choisir un responsable
        api.get("/employees").catch(() => ({ data: [] })),
      ]);
      setDepartments(Array.isArray(depRes.data) ? depRes.data : []);
      const emps = Array.isArray(empRes.data) ? empRes.data : empRes.data?.employees || [];
      setEmployees(emps);
      setError(null);
    } catch (err) {
      console.error("Erreur chargement départements:", err);
      setError("Impossible de charger les départements.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openModal = (dept = null) => {
    setCurrent(dept);
    setFormData(
      dept
        ? {
            name: dept.name || "",
            description: dept.description || "",
            manager: dept.manager?._id || "",
            active: dept.active !== false,
          }
        : EMPTY_FORM
    );
    setFormError("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setCurrent(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError("Le nom du département est obligatoire.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const payload = { ...formData, name: formData.name.trim(), manager: formData.manager || null };
      const res = current
        ? await api.put(`/departments/${current._id}`, payload)
        : await api.post("/departments", payload);
      notify("success", res.data?.message || "Enregistré.");
      closeModal();
      fetchData();
    } catch (err) {
      setFormError(err.response?.data?.message || "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await api.delete(`/departments/${current._id}`);
      notify("success", res.data?.message || "Département supprimé.");
      fetchData();
    } catch (err) {
      notify("danger", err.response?.data?.message || "Erreur lors de la suppression.");
    } finally {
      setIsDeleteOpen(false);
      setCurrent(null);
    }
  };

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = departments.filter((d) => {
      const matchesSearch =
        !term ||
        d.name?.toLowerCase().includes(term) ||
        d.description?.toLowerCase().includes(term) ||
        fullName(d.manager).toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "all" || (statusFilter === "active" ? d.active !== false : d.active === false);
      return matchesSearch && matchesStatus;
    });
    if (sortBy === "effectif-desc") list.sort((a, b) => (b.effectif || 0) - (a.effectif || 0));
    else if (sortBy === "effectif-asc") list.sort((a, b) => (a.effectif || 0) - (b.effectif || 0));
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [departments, searchTerm, statusFilter, sortBy]);

  // Toutes les statistiques viennent de l'API (postes + employés réels)
  const stats = useMemo(
    () => ({
      departements: departments.length,
      effectif: departments.reduce((s, d) => s + (d.effectif || 0), 0),
      postes: departments.reduce((s, d) => s + (d.postesCount || 0), 0),
      postesOuverts: departments.reduce((s, d) => s + (d.postesOuverts || 0), 0),
      places: departments.reduce((s, d) => s + (d.placesOuvertes || 0), 0),
    }),
    [departments]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2">
        <AlertCircle size={20} />
        {error}
      </div>
    );
  }

  const inputCls =
    "w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 outline-none";

  return (
    <div className="space-y-6 max-w-[1550px] mx-auto pb-12">
      {/* Notification */}
      {notice && (
        <div
          role="status"
          className={`fixed top-6 right-6 z-50 max-w-sm px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {notice.text}
        </div>
      )}

      {/* En-tête */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Départements</h1>
          <p className="text-xs text-slate-500 font-medium mt-1 max-w-2xl">
            Les services de l'entreprise. Chaque poste est rattaché à un département ; l'effectif
            est déduit des employés affectés à ces postes.
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-500/20"
        >
          <Plus className="w-4 h-4" />
          Nouveau département
        </button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Départements", value: stats.departements, icon: Building2, tone: "blue" },
          { label: "Employés affectés", value: stats.effectif, icon: Users, tone: "indigo" },
          { label: "Postes définis", value: stats.postes, icon: Briefcase, tone: "purple" },
          {
            label: "Postes ouverts au recrutement",
            value: stats.postesOuverts,
            hint: `${stats.places} place${stats.places > 1 ? "s" : ""} à pourvoir`,
            icon: Megaphone,
            tone: "rose",
          },
        ].map(({ label, value, hint, icon: Icon, tone }) => (
          <div
            key={label}
            className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-sm flex items-start justify-between"
          >
            <div>
              <span className="text-xs font-semibold text-slate-500">{label}</span>
              <p className="text-2xl font-black text-slate-900 mt-2">{value}</p>
              {hint && <p className="text-[11px] text-slate-400 font-medium mt-1">{hint}</p>}
            </div>
            <div className={`w-10 h-10 rounded-xl ${TONES[tone]} flex items-center justify-center shrink-0`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/70 shadow-sm flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher un département ou un responsable..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${inputCls} pl-10`}
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} w-44`}>
          <option value="all">Tous les statuts</option>
          <option value="active">Actifs</option>
          <option value="inactive">Inactifs</option>
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={`${inputCls} w-52`}>
          <option value="effectif-desc">Effectif décroissant</option>
          <option value="effectif-asc">Effectif croissant</option>
          <option value="name">Nom alphabétique</option>
        </select>
      </div>

      {/* Liste */}
      {filtered.length === 0 ? (
        <div className="p-16 text-center bg-white rounded-2xl border border-slate-200/60 shadow-sm">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">
            {departments.length === 0 ? "Aucun département enregistré" : "Aucun département ne correspond à votre recherche"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {departments.length === 0
              ? "Cliquez sur « Nouveau département » pour créer le premier service."
              : "Modifiez vos filtres pour élargir les résultats."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dept) => {
            const inactive = dept.active === false;
            return (
              <div
                key={dept._id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-slate-900 leading-tight truncate">{dept.name}</h3>
                        <span
                          className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            inactive
                              ? "bg-slate-100 text-slate-500 border-slate-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {inactive ? "Inactif" : "Actif"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => openModal(dept)}
                        aria-label={`Modifier ${dept.name}`}
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setCurrent(dept);
                          setIsDeleteOpen(true);
                        }}
                        aria-label={`Supprimer ${dept.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 mb-4 min-h-[2rem]">
                    {dept.description || "Aucune description."}
                  </p>

                  {/* Responsable */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50/80 border border-slate-100 mb-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-800 text-white text-xs font-black flex items-center justify-center shrink-0">
                        {initials(dept.manager)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 leading-tight truncate">
                          {fullName(dept.manager) || "Admin rh"}
                        </h4>
                        {dept.manager?.matricule && (
                          <p className="text-[10px] text-slate-400">Matricule {dept.manager.matricule}</p>
                        )}
                      </div>
                    </div>
                    {dept.manager?.email && (
                      <a
                        href={`mailto:${dept.manager.email}`}
                        title="Envoyer un e-mail"
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white transition-colors"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Indicateurs calculés */}
                <div className="grid grid-cols-3 gap-2 text-center pt-3 border-t border-slate-100">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block">Employés</span>
                    <span className="text-base font-black text-slate-900">{dept.effectif ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block">Postes</span>
                    <span className="text-base font-black text-slate-900">{dept.postesCount ?? 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold text-slate-400 block">Ouverts</span>
                    <span className="text-base font-black text-rose-600">{dept.postesOuverts ?? 0}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal création / modification */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-base font-bold text-slate-900">
                {current ? "Modifier le département" : "Nouveau département"}
              </h3>
              <button onClick={closeModal} aria-label="Fermer" className="p-1 text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-50 text-red-600 rounded-xl flex items-center gap-2">
                  <AlertCircle size={16} />
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex : Informatique"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Missions du service..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Responsable du département</label>
                <p className="text-[11px] text-slate-500 mb-2 leading-relaxed">
                  <strong>Règle :</strong> Le chef de département doit obligatoirement avoir une position dans ce département (ou être administrateur).
                </p>
                <select
                  value={formData.manager}
                  onChange={(e) => setFormData({ ...formData, manager: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Aucun responsable désigné</option>
                  {employees.map((emp) => {
                    const isAdmin = emp.userAccount?.role === "admin";
                    const existingDept = departments.find(
                      (d) => d.manager?._id === emp._id && (!current || d._id !== current._id)
                    );
                    const isBusy = !isAdmin && existingDept;

                    // Vérification de la présence d'une position dans ce département
                    const currentDeptId = current ? String(current._id) : "";
                    const currentDeptName = (current?.name || formData.name || "").trim().toLowerCase();
                    const empPosDeptId = String(emp.position?.department?._id || emp.position?.department || "");
                    const empDeptName = (emp.departement || "").trim().toLowerCase();

                    const hasPosInDept =
                      emp.position &&
                      ((currentDeptId && empPosDeptId === currentDeptId) ||
                        (currentDeptName && empDeptName === currentDeptName));

                    const notInDept = !isAdmin && !hasPosInDept;
                    const isDisabled = Boolean(isBusy || notInDept);

                    let suffix = "";
                    if (isAdmin) {
                      suffix = " ★ Admin (Tous départements autorisés)";
                    } else if (isBusy) {
                      suffix = ` (Déjà chef de : ${existingDept.name})`;
                    } else if (notInDept) {
                      suffix = emp.position
                        ? ` (Poste hors de ce département : ${emp.departement || "Autre"})`
                        : " (Aucun poste affecté)";
                    }

                    return (
                      <option key={emp._id} value={emp._id} disabled={isDisabled}>
                        {emp.matricule ? `${emp.matricule} – ` : ""}
                        {fullName(emp)}
                        {suffix}
                      </option>
                    );
                  })}
                </select>
              </div>

              <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                Département actif (affiché sur la page d'accueil publique)
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 text-slate-500 font-bold hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-sm transition-colors"
                >
                  {submitting ? "Enregistrement..." : current ? "Enregistrer les modifications" : "Créer le département"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation de suppression */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl text-center">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-600 mx-auto mb-4">
              <AlertCircle size={24} />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">Supprimer ce département ?</h3>
            <p className="text-sm text-slate-500 mb-6">
              <span className="font-bold text-slate-700">{current?.name}</span> sera supprimé définitivement. Un
              département qui contient encore des postes ne peut pas être supprimé.
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  setIsDeleteOpen(false);
                  setCurrent(null);
                }}
                className="px-4 py-2.5 text-slate-600 font-bold text-xs hover:bg-slate-100 rounded-xl transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}