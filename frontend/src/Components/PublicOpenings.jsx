import React, { useState, useEffect } from "react";
import { Building2, Briefcase, Mail, CheckCircle2 } from "lucide-react";
import api from "../api/axios";

const CONTACT_EMAIL = "contact@designet-tn.com";
const formatAmount = (n) => Number(n || 0).toLocaleString("fr-FR");

// Sections publiques de la page d'accueil : départements + offres de recrutement.
// À placer dans Home.jsx entre la section « Espaces & Rôles » et le footer :
//   <PublicOpenings />
export default function PublicOpenings() {
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.allSettled([api.get("/departments/public"), api.get("/positions/public")]).then(
      ([dep, pos]) => {
        if (dep.status === "fulfilled" && Array.isArray(dep.value.data)) setDepartments(dep.value.data);
        if (pos.status === "fulfilled" && Array.isArray(pos.value.data)) setPositions(pos.value.data);
        setFailed(dep.status === "rejected" && pos.status === "rejected");
        setLoading(false);
      }
    );
  }, []);

  if (loading) return null;
  if (failed) return null; // la page d'accueil reste utilisable si l'API est indisponible

  return (
    <>
      {/* Départements */}
      <section id="departements" className="py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800/80 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Nos départements
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm font-medium">
              Les services qui font vivre l'entreprise au quotidien.
            </p>
          </div>

          {departments.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Aucun département à afficher pour le moment.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {departments.map((d) => (
                <div
                  key={d._id}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white">{d.name}</h3>
                      {d.manager && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Responsable : {d.manager.prenom} {d.manager.nom}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mt-4 line-clamp-3">
                    {d.description || "Présentation du service à venir."}
                  </p>
                  {d.postesOuverts > 0 && (
                    <p className="mt-4 inline-block text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                      {d.postesOuverts} poste{d.postesOuverts > 1 ? "s" : ""} ouvert{d.postesOuverts > 1 ? "s" : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Offres de recrutement */}
      <section id="recrutement" className="py-24 bg-slate-50 dark:bg-slate-950 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Postes ouverts au recrutement
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm font-medium">
              Rejoignez l'équipe : voici les postes que nous cherchons à pourvoir.
            </p>
          </div>

          {positions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Aucune offre n'est ouverte actuellement. Revenez bientôt ou écrivez-nous à {CONTACT_EMAIL}.
            </p>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {positions.map((p) => {
                const hasSalary = (p.minimumSalary || 0) > 0 || (p.maximumSalary || 0) > 0;
                const subject = encodeURIComponent(`Candidature : ${p.title}`);
                return (
                  <article
                    key={p._id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col gap-4"
                  >
                    <header className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{p.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5" />
                          {p.department?.name || "Département à préciser"}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        {p.openings} place{p.openings > 1 ? "s" : ""}
                      </span>
                    </header>

                    {p.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{p.description}</p>
                    )}

                    {(p.requirements || []).length > 0 && (
                      <ul className="space-y-1.5">
                        {p.requirements.map((r, i) => (
                          <li key={i} className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    )}

                    <footer className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {hasSalary
                          ? `${formatAmount(p.minimumSalary)} – ${formatAmount(p.maximumSalary)} Dinars`
                          : "Salaire non communiqué"}
                      </span>
                      <a
                        href={`mailto:${CONTACT_EMAIL}?subject=${subject}`}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Postuler par e-mail
                      </a>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}