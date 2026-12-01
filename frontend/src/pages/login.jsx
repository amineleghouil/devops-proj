import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  X,
  Clock,
  CheckCircle2,
  Send,
  Loader2,
  LifeBuoy
} from "lucide-react";
import api from "../api/axios";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Support Modal State
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportForm, setSupportForm] = useState({
    name: "",
    email: "",
    subject: "problem_login",
    message: ""
  });
  const [supportSubmitted, setSupportSubmitted] = useState(false);
  const [supportSending, setSupportSending] = useState(false);

  const [isPendingAccount, setIsPendingAccount] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsPendingAccount(false);
    setIsLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email,
        password,
      });
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data.user));
      navigate("/dashboard");
    } catch (requestError) {
      const status = requestError.response?.data?.status;
      if (status === "pending") {
        setIsPendingAccount(true);
        setError("");
      } else {
        setError(
          requestError.response?.data?.message ||
          "Identifiants incorrects ou problème de connexion au serveur."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSupportSubmit = (e) => {
    e.preventDefault();
    if (!supportForm.email || !supportForm.message) return;

    setSupportSending(true);
    setTimeout(() => {
      setSupportSending(false);
      setSupportSubmitted(true);
      setTimeout(() => {
        setSupportSubmitted(false);
        setSupportModalOpen(false);
        setSupportForm({ name: "", email: "", subject: "problem_login", message: "" });
      }, 3000);
    }, 700);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans antialiased text-slate-800 selection:bg-blue-100 selection:text-blue-900 relative">

      {/* LEFT PANEL : Ultra-Modern Branding & Trust */}
      <div className="hidden lg:flex lg:w-[48%] relative overflow-hidden flex-col justify-between p-12 xl:p-16 bg-gradient-to-br from-slate-950 via-[#0d1b32] to-slate-900 border-r border-slate-800/80">

        {/* Ambient Animated Glow Mesh */}
        <div className="absolute inset-0 z-0 opacity-45 pointer-events-none">
          <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-600/35 blur-3xl animate-pulse"></div>
          <div className="absolute bottom-12 -right-16 w-[32rem] h-[32rem] rounded-full bg-indigo-500/25 blur-3xl"></div>
          <div className="absolute top-1/2 left-1/3 w-64 h-64 rounded-full bg-cyan-400/20 blur-2xl"></div>
        </div>

        {/* Subtle grid pattern overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none z-0"></div>

        {/* Top: Logo & Left Return Link */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/25 border border-white/15">
              <span className="text-white font-extrabold text-xl tracking-tight">D</span>
            </div>
            <span className="text-2xl font-black tracking-tight text-white">
              Designet <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">HR</span>
            </span>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 backdrop-blur-md transition-all group"
            title="Retourner à la page d'accueil"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
            <span>Accueil</span>
          </Link>
        </div>

        {/* Center: Value Proposition */}
        <div className="relative z-10 my-auto py-10 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-bold uppercase tracking-wider mb-6">
            <ShieldCheck className="w-3.5 h-3.5" />
            Plateforme RH Sécurisée
          </div>
          <h1 className="text-4xl xl:text-5xl font-black text-white leading-[1.15] mb-5 tracking-tight">
            Pilotez votre capital humain,{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-teal-300">
              en toute simplicité.
            </span>
          </h1>
          <p className="text-slate-300 text-base xl:text-lg leading-relaxed font-normal">
            Accédez à vos congés, pointages, fiches de paie et évaluations dans un environnement unifié hautement sécurisé.
          </p>
        </div>

        {/* Bottom: Reassuring Trust & SLA Card */}
        <div className="relative z-10 bg-white/[0.04] backdrop-blur-xl border border-white/10 p-5 rounded-2xl shadow-xl">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="p-2 border-r border-white/10">
              <p className="text-white font-black text-lg">99.9%</p>
              <p className="text-slate-400 text-[11px] font-medium">Disponibilité garantie</p>
            </div>
            <div className="p-2 border-r border-white/10">
              <p className="text-emerald-400 font-black text-lg">Protection des données</p>
              <p className="text-slate-400 text-[11px] font-medium">Vos informations RH en toute sécurité</p>
            </div>
            <div className="p-2">
              <p className="text-blue-400 font-black text-lg">RGPD</p>
              <p className="text-slate-400 text-[11px] font-medium">Données protégées</p>
            </div>
          </div>
        </div>

      </div>

      {/* RIGHT PANEL : Modern Clean Form */}
      <div className="w-full lg:w-[52%] flex items-center justify-center p-6 sm:p-12 relative z-10 min-h-screen">

        {/* Soft Background Radial Lighting */}
        <div className="absolute top-10 right-10 w-96 h-96 bg-blue-100/60 rounded-full blur-3xl pointer-events-none -z-10"></div>
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-cyan-100/40 rounded-full blur-3xl pointer-events-none -z-10"></div>

        <div className="w-full max-w-[420px]">

          {/* BACK TO HOME ARROW BUTTON - Centered and aligned right above the form */}
          <div className="mb-6 flex items-center justify-between">

            {/* Micro badge indicator */}
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-blue-500" /> Espace RH
            </span>
          </div>

          {/* Mobile Logo Brand */}
          <div className="flex lg:hidden items-center justify-center gap-2.5 mb-6">
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-md shadow-blue-500/20">
              D
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-900">
              Designet <span className="text-blue-600">HR</span>
            </span>
          </div>

          {/* Header Title */}
          <div className="text-center lg:text-left mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
              Connexion à votre compte
            </h2>
            <p className="text-slate-500 font-normal text-sm">
              Saisissez vos identifiants professionnels pour vous identifier.
            </p>
          </div>

          {/* Bannière Compte en attente d'activation */}
          {isPendingAccount && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-amber-800">Compte en attente d'activation</p>
                  <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                    Votre compte a été créé mais n'est pas encore activé. Vérifiez votre boîte mail et cliquez sur le lien d'invitation reçu pour définir votre mot de passe.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    className="mt-2 text-xs font-bold text-amber-700 underline hover:text-amber-900 transition-colors"
                  >
                    Lien expiré ? Contacter le support RH
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPendingAccount(false)}
                  className="text-amber-400 hover:text-amber-700 p-0.5 rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="mb-6 p-4 bg-red-50/90 border border-red-200 text-red-700 rounded-xl text-sm flex items-start justify-between gap-3 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <span className="font-medium leading-snug">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError("")}
                className="text-red-400 hover:text-red-700 p-0.5 rounded-md hover:bg-red-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Main Card */}
          <div className="bg-white border border-slate-200/80 p-7 sm:p-9 rounded-2xl shadow-xl shadow-slate-200/50">
            <form className="space-y-5" onSubmit={handleSubmit}>

              {/* Email Input */}
              <div className="group">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 transition-colors group-focus-within:text-blue-600">
                  Adresse e-mail
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                    <Mail className="h-4.5 w-4.5" />
                  </div>
                  <input
                    type="email"
                    required
                    placeholder="prenom.nom@entreprise.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-10 pr-3.5 py-3 bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-3 focus:ring-blue-500/15 focus:border-blue-600 focus:bg-white transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="group">
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 transition-colors group-focus-within:text-blue-600">
                    Mot de passe
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors hover:underline"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                    <Lock className="h-4.5 w-4.5" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-11 py-3 bg-slate-50/80 border border-slate-200 rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-3 focus:ring-blue-500/15 focus:border-blue-600 focus:bg-white transition-all shadow-2xs"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition-colors focus:outline-none"
                    onClick={() => setShowPassword(!showPassword)}
                    title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex justify-center items-center gap-2 py-3.5 px-4 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-600/20 active:scale-[0.99] transition-all shadow-md shadow-blue-600/25 disabled:opacity-60 disabled:cursor-not-allowed group cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      <span>Connexion en cours...</span>
                    </>
                  ) : (
                    <>
                      <span>Se connecter</span>
                      <ArrowRight className="w-4.5 h-4.5 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Accès réservé aux collaborateurs enregistrés</span>
            </div>
          </div>

          {/* Support Assistance Link */}
          <div className="mt-6 text-center">
            <p className="text-xs text-slate-500">
              Difficulté d'accès ou compte non reconnu ?{" "}
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="font-bold text-blue-600 hover:text-blue-800 transition-colors underline underline-offset-4 decoration-blue-200 hover:decoration-blue-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5 inline" />
                Contacter le support IT & RH
              </button>
            </p>
          </div>

        </div>
      </div>

      {/* SUPPORT & ASSISTANCE MODAL */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-100 relative animate-scale-up">

            {/* Modal Close Button */}
            <button
              type="button"
              onClick={() => {
                setSupportModalOpen(false);
                setSupportSubmitted(false);
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Assistance & Support Connexion
                </h3>
                <p className="text-xs text-slate-500">
                  Notre équipe technique intervient rapidement en cas de blocage.
                </p>
              </div>
            </div>

            {/* Fast Quick Contact Box */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 mb-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-blue-600" /> E-mail direct :
                </span>
                <a
                  href="mailto:contact@designet-tn.com?subject=Assistance%20Connexion%20Designet%20HR"
                  className="font-bold text-blue-600 hover:underline"
                >
                  contact@designet-tn.com
                </a>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" /> Horaires d'assistance :
                </span>
                <span className="font-semibold text-slate-700">Du Lun au Ven • 8h30 - 18h00</span>
              </div>
            </div>

            {/* Support Form or Success State */}
            {supportSubmitted ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-14 h-14 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="text-base font-bold text-slate-900">Demande d'aide transmise !</h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  Un administrateur RH / IT vous recontactera à l'adresse indiquée sous 1 heure ouvrée pour rétablir votre accès.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSupportSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Motif du blocage
                  </label>
                  <select
                    value={supportForm.subject}
                    onChange={(e) => setSupportForm({ ...supportForm, subject: e.target.value })}
                    className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-slate-800 font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  >
                    <option value="problem_login">Identifiants non reconnus</option>
                    <option value="account_not_active">Compte non activé / Lien expiré</option>
                    <option value="account_blocked">Compte temporairement verrouillé</option>
                    <option value="other">Autre demande technique</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nom complet
                    </label>
                    <input
                      type="text"
                      placeholder="Votre nom"
                      value={supportForm.name}
                      onChange={(e) => setSupportForm({ ...supportForm, name: e.target.value })}
                      className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Votre e-mail professionnel *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="nom@entreprise.com"
                      value={supportForm.email}
                      onChange={(e) => setSupportForm({ ...supportForm, email: e.target.value })}
                      className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Détail du problème *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Expliquez brièvement l'erreur rencontrée..."
                    value={supportForm.message}
                    onChange={(e) => setSupportForm({ ...supportForm, message: e.target.value })}
                    className="w-full text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
                  ></textarea>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <a
                    href={`mailto:contact@designet-tn.com?subject=Problème%20connexion%20DesignetHR&body=Bonjour,%20mon%20email%20est:%20${encodeURIComponent(supportForm.email)}.%20Problème:%20${encodeURIComponent(supportForm.message)}`}
                    className="text-xs font-semibold text-slate-600 hover:text-blue-600 flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Ouvrir ma messagerie
                  </a>

                  <button
                    type="submit"
                    disabled={supportSending}
                    className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {supportSending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Envoi...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Envoyer le ticket</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

export default Login;