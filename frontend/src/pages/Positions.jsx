import React, { useState, useEffect, useMemo } from "react";
import api from "../api/axios";
import {
  Briefcase,
  Search,
  Plus,
  Edit2,
  Trash2,
  X,
  CheckCircle,
  AlertCircle,
  Building,
  Users,
  Globe,
  UserCheck,
  UserX,
} from "lucide-react";

const EMPTY_FORM = {
  title: "",
  department: "",
  description: "",
  requirements: "",
  minimumSalary: "",
  maximumSalary: "",
  employee: "",
  active: true,
};

const formatAmount = (n) => Number(n || 0).toLocaleString("fr-FR");
const fullName = (e) => `${e.prenom || ""} ${e.nom || ""}`.trim();

const TABS = [
  { id: "open", label: "Ouverts au recrutement" },
  { id: "occupied", label: "Occupés par des employés" },
  { id: "all", label: "Tous les postes" },
];

export default function Positions() {
  const [positions, setPositions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [tab, setTab] = useState("open");
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const notify = (type, text) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 4000);
  };

  const fetchData = async () => {
    try {
      const [posRes, depRes, empRes] = await Promise.all([
        api.get("/positions"),
        api.get("/departments"),
        api.get("/employees").catch(() => ({ data: [] })),
      ]);
      setPositions(Array.isArray(posRes.data) ? posRes.data : []);
      setDepartments(Array.isArray(depRes.data) ? depRes.data : []);
      const emps = Array.isArray(empRes.data) ? empRes.data : empRes.data?.employees || [];
      setEmployees(emps);
      setError(null);
    } catch (err) {
      console.error("Erreur lors du chargement:", err);
      setError("Erreur lors du chargement des données.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openModal = (position = null) => {
    setCurrent(position);
    setFormData(
      position
        ? {
            title: position.title || "",
            department: position.department?._id || "",
            description: position.description || "",
            requirements: (position.requirements || []).join(", "),
            minimumSalary: position.minimumSalary || "",
            maximumSalary: position.maximumSalary || "",
            employee: position.employee?._id || position.employee || "",
            active: position.active !== false,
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
    setFormError("");

    if (!formData.title.trim() || !formData.department) {
      setFormError("L'intitulé et le département sont obligatoires.");
      return;
    }
    const min = Number(formData.minimumSalary) || 0;
    const max = Number(formData.maximumSalary) || 0;
    if (min < 0 || max < 0) {
      setFormError("Les salaires doivent être des nombres positifs.");
      return;
    }
    if (max > 0 && max < min) {
      setFormError("Le salaire maximum doit être supérieur ou égal au salaire minimum.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        minimumSalary: min,
        maximumSalary: max,
        employee: formData.employee || null,
        status: formData.employee ? "OCCUPIED" : "OPEN",
      };

      const res = current
        ? await api.put(`/positions/${current._id}`, payload)
        : await api.post("/positions", payload);

      notify("success", res.data?.message || "Poste enregistré avec succès.");
      closeModal();
      fetchData();
    } catch (err) {
      setFormError(err.response?.data?.message || "Une erreur est survenue lors de l'enregistrement.");
    } finally {
      setSubmitting(false);
    }
  };

  // Libérer le poste occupé (il redevient OPEN pour le recrutement)
  const handleRelease = async (position) => {
    try {
      const res = await api.put(`/positions/${position._id}/release`);
      notify("success", res.data?.message || "Poste libéré. Il est désormais ouvert au recrutement.");
      fetchData();
    } catch (err) {
      notify("danger", err.response?.data?.message || "Erreur lors de la libération du poste.");
    }
  };

  const handleDelete = async () => {
    try {
      const res = await api.delete(`/positions/${current._id}`);
      notify("success", res.data?.message || "Poste supprimé.");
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
    return positions.filter((p) => {
      const isOccupied = p.status === "OCCUPIED" || Boolean(p.employee);
      const matchesTab =
        tab === "all" || (tab === "open" ? !isOccupied : isOccupied);
      const matchesSearch =
        !term ||
        (p.title || "").toLowerCase().includes(term) ||
        (p.department?.name || "").toLowerCase().includes(term);
      const matchesDep = departmentFilter === "all" || p.department?._id === departmentFilter;
      return matchesTab && matchesSearch && matchesDep;
    });
  }, [positions, tab, searchTerm, departmentFilter]);

  const stats = useMemo(() => {
    const open = positions.filter((p) => p.status === "OPEN" || (!p.employee && p.isOpen));
    const occupied = positions.filter((p) => p.status === "OCCUPIED" || Boolean(p.employee));
    return {
      total: positions.length,
      open: open.length,
      places: open.length,
      occupied: occupied.length,
      employees: occupied.length,
    };
  }, [positions]);

  const tabCount = { open: stats.open, occupied: stats.occupied, all: stats.total };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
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

  const emptyText =
    positions.length === 0
      ? "Aucun poste enregistré. Cliquez sur « Nouveau poste » pour en créer un."
      : tab === "open"
      ? "Aucun poste n'est ouvert au recrutement pour ces critères."
      : tab === "occupied"
      ? "Aucun poste n'est occupé par un employé pour ces critères."
      : "Aucun poste ne correspond à vos critères.";

  return (
    <div className="p-8 space-y-6 bg-[#F8FAFC] min-h-screen">
      {notice && (
        <div
          role="status"
          className={`fixed top-6 right-6 z-50 max-w-sm px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {notice.text}
        </div>
      )}

      {/* En-tête */}
      <div className="flex justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Postes</h1>
        
        </div>
        <button
          onClick={() => openModal()}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-colors shrink-0"
        >
          <Plus size={16} />
          Nouveau poste
        </button>
      </div>

      {/* Cartes statistiques */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
            <Briefcase size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Postes définis</p>
            <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Globe size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Ouverts au recrutement</p>
            <p className="text-2xl font-bold text-slate-900">{stats.open}</p>
            <p className="text-[11px] text-slate-400">Postes vacants (OPEN)</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
            <UserCheck size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Postes occupés</p>
            <p className="text-2xl font-bold text-slate-900">{stats.occupied}</p>
            <p className="text-[11px] text-slate-400">Pourvus (OCCUPIED)</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center text-purple-600">
            <Users size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Collaborateurs affectés</p>
            <p className="text-2xl font-bold text-slate-900">{stats.employees}</p>
          </div>
        </div>
      </div>

      {/* Onglets + filtres */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === t.id ? "bg-blue-600 text-white shadow-sm" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
              }`}
            >
              {t.label} ({tabCount[t.id]})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Rechercher un poste ou un département..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className={`${inputCls} w-56`}
          >
            <option value="all">Tous les départements</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cartes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((p) => {
          const hasSalary = (p.minimumSalary || 0) > 0 || (p.maximumSalary || 0) > 0;
          const isOccupied = p.status === "OCCUPIED" || Boolean(p.employee);
          const occupant = p.employee;

          return (
            <div
              key={p._id}
              className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start gap-4">
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900">{p.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-[10px] font-bold rounded-full flex items-center gap-1">
                        <Building size={10} />
                        {p.department?.name || "Sans département"}
                      </span>
                      {isOccupied ? (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-full">
                          Occupé
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-full">
                          Ouvert au recrutement
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openModal(p)}
                      aria-label={`Modifier ${p.title}`}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => {
                        setCurrent(p);
                        setIsDeleteOpen(true);
                      }}
                      aria-label={`Supprimer ${p.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <p className="text-sm text-slate-600 line-clamp-2">{p.description || "Aucune description."}</p>

                  {(p.requirements || []).length > 0 && (
                    <div>
                      <div className="text-[11px] text-slate-500 font-medium mb-1.5">Compétences recherchées</div>
                      <div className="flex flex-wrap gap-1.5">
                        {p.requirements.map((r, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs text-slate-500 mb-1 font-medium">Salaire indicatif</div>
                    <div className="flex items-center gap-2 font-mono text-sm font-bold text-slate-900 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      {hasSalary ? (
                        <>
                          <span>{formatAmount(p.minimumSalary)} Dinars</span>
                          <span className="text-slate-400">-</span>
                          <span>{formatAmount(p.maximumSalary)} Dinars</span>
                        </>
                      ) : (
                        <span className="text-slate-400 font-medium text-xs">Non communiqué</span>
                      )}
                    </div>
                  </div>

                  {isOccupied && occupant && (
                    <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 space-y-1">
                      <span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider block">
                        Employé titulaire
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          {fullName(occupant)} {occupant.matricule && `(${occupant.matricule})`}
                        </span>
                        <span className="text-[11px] text-slate-500">{occupant.email}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Bouton d'action libérer / affecter */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/30 flex items-center justify-between">
                {isOccupied ? (
                  <button
                    onClick={() => handleRelease(p)}
                    className="w-full py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <UserX size={14} />
                    <span>Libérer le poste (rendre ouvert)</span>
                  </button>
                ) : (
                  <button
                    onClick={() => openModal(p)}
                    className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <UserCheck size={14} />
                    <span>Affecter un employé</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center text-slate-500 text-sm">{emptyText}</div>
        )}
      </div>

      {/* Modal formulaire */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-bold text-slate-900">{current ? "Modifier le poste" : "Nouveau poste"}</h3>
              <button onClick={closeModal} aria-label="Fermer" className="text-slate-400 hover:text-slate-600 p-1">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle size={16} />
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Intitulé du poste *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className={inputCls}
                  placeholder="Ex : Développeur Fullstack"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Département *</label>
                <select
                  required
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Sélectionner un département</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Affectation d'un employé au poste */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Affectation du collaborateur (Unicité 1-pour-1)
                </label>
                <p className="text-[11px] text-slate-500">
                  Si aucun collaborateur n'est choisi, le poste aura le statut <strong>OPEN</strong> (ouvert au recrutement).
                  Si un collaborateur est affecté, le statut devient <strong>OCCUPIED</strong>.
                </p>
                <select
                  value={formData.employee}
                  onChange={(e) => setFormData({ ...formData, employee: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Aucun collaborateur — Poste ouvert au recrutement (OPEN)</option>
                  {employees.map((emp) => {
                    const isAlreadyAssigned = emp.position && (!current || String(emp.position) !== String(current._id));
                    return (
                      <option
                        key={emp._id}
                        value={emp._id}
                        disabled={isAlreadyAssigned}
                      >
                        {emp.matricule ? `${emp.matricule} – ` : ""}
                        {fullName(emp)} {isAlreadyAssigned ? "(Déjà affecté à un autre poste)" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description du poste</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className={inputCls}
                  placeholder="Missions, responsabilités, contexte..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Compétences requises</label>
                <input
                  type="text"
                  value={formData.requirements}
                  onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                  className={inputCls}
                  placeholder="React, Node.js, MongoDB (séparées par des virgules)"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Salaire minimum (Dinars)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.minimumSalary}
                    onChange={(e) => setFormData({ ...formData, minimumSalary: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Salaire maximum (Dinars)</label>
                  <input
                    type="number"
                    min={formData.minimumSalary || 0}
                    value={formData.maximumSalary}
                    onChange={(e) => setFormData({ ...formData, maximumSalary: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span className="text-xs font-medium text-slate-700">Poste actif dans l'organisation</span>
              </label>

              <div className="pt-2 flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 text-slate-500 font-bold text-xs hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-sm transition-colors"
                >
                  {submitting ? "Enregistrement..." : current ? "Enregistrer les modifications" : "Créer le poste"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation de suppression */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-600 mx-auto mb-4">
              <AlertCircle size={24} />
            </div>
            <h3 className="font-bold text-slate-900 mb-2">Supprimer ce poste ?</h3>
            <p className="text-sm text-slate-500 mb-6">
              <span className="font-bold text-slate-700">{current?.title}</span> sera supprimé définitivement. Un
              poste occupé par un collaborateur ne peut pas être supprimé : libérez-le d'abord.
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
