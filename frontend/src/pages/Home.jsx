import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  Users, 
  Calendar,
  Clock,
  FileText, 
  TrendingUp, 
  ShieldCheck, 
  ArrowRight,
  CheckCircle2, 
  Building2, 
  Mail, 
  MapPin, 
  Phone,
  Sun,
  Moon,
  Sparkles,
  Briefcase,
  Award,
  MessageSquare,
  Lock,
  Send,
  Menu,
  X,
  Layers,
  Search,
  CheckCircle,
  Globe,
  Tag,
  ChevronRight,
  AlertCircle
} from 'lucide-react';
import api from '../api/axios';

const formatAmount = (n) => Number(n || 0).toLocaleString('fr-FR');

export default function Home() {
  // Theme state synchronized with localStorage
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('app_theme') || 'light';
  });

  // Mobile menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Active feature category filter
  const [activeTab, setActiveTab] = useState('all');

  // Contact form state
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    department: 'general',
    message: ''
  });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // State pour les départements et les postes publics
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loadingOrg, setLoadingOrg] = useState(true);
  const [orgError, setOrgError] = useState(null);

  // Onglet actif pour l'organisation publique : 'open' | 'departments' | 'occupied'
  const [activeOrgTab, setActiveOrgTab] = useState('open');
  const [orgSearch, setOrgSearch] = useState('');
  const [orgDeptFilter, setOrgDeptFilter] = useState('all');

  // Sync theme with document class and localStorage
  useEffect(() => {
    localStorage.setItem('app_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Chargement des données publiques depuis les routes backend autorisées à tous
  // GET /api/departments & GET /api/positions
  useEffect(() => {
    const fetchOrgData = async () => {
      setLoadingOrg(true);
      try {
        const [depRes, posRes] = await Promise.all([
          api.get('/departments').catch(() => ({ data: [] })),
          api.get('/positions').catch(() => ({ data: [] })),
        ]);
        setDepartments(Array.isArray(depRes.data) ? depRes.data : []);
        setPositions(Array.isArray(posRes.data) ? posRes.data : []);
        setOrgError(null);
      } catch (err) {
        console.error("Erreur chargement données publiques:", err);
        setOrgError("Impossible de charger les postes et départements.");
      } finally {
        setLoadingOrg(false);
      }
    };
    fetchOrgData();
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.message) return;
    setContactSubmitted(true);
    setContactForm({ name: '', email: '', department: 'general', message: '' });
    setTimeout(() => {
      setContactSubmitted(false);
    }, 6000);
  };

  // Modules & Features List
  const features = [
    {
      id: 'employees',
      category: 'personnel',
      title: 'Annuaire & Profils Salariés',
      description: 'Centralisez l’ensemble des profils collaborateurs. Consultez les informations professionnelles, postes, départements et organigrammes dans un espace unifié.',
      icon: Users,
      badge: 'Personnel',
      color: 'blue',
      highlights: ['Trombinoscope d’entreprise', 'Fiches collaborateurs exhaustives', 'Organigramme interactif']
    },
    {
      id: 'leaves',
      category: 'temps',
      title: 'Gestion des Congés & Absences',
      description: 'Facilitez les demandes de congés payés, RTT et absences exceptionnelles. Suivi en temps réel des soldes avec circuit d’approbation managériale automatisé.',
      icon: Calendar,
      badge: 'Temps & Présence',
      color: 'emerald',
      highlights: ['Demandes dématérialisées', 'Validation hiérarchique en 1 clic', 'Planning d’équipe partagé']
    },
    {
      id: 'attendance',
      category: 'temps',
      title: 'Pointage & Suivi du Temps',
      description: 'Enregistrez avec précision les arrivées, départs et heures travaillées. Système de badgeage virtuel moderne pour le présentiel comme le télétravail.',
      icon: Clock,
      badge: 'Temps & Présence',
      color: 'purple',
      highlights: ['Pointage horodaté sécurisé', 'Calcul automatique des heures', 'Rapports hebdomadaires']
    },
    {
      id: 'departments',
      category: 'structure',
      title: 'Départements & Pôles Métiers',
      description: 'Organisez l’entreprise par pôles, directions et postes. Ajustez la structure d’équipe et affectez les responsabilités de manière limpide.',
      icon: Building2,
      badge: 'Organisation',
      color: 'indigo',
      highlights: ['Cartographie des postes', 'Gestion hiérarchique', 'Répartition des effectifs']
    },
    {
      id: 'contracts',
      category: 'documents',
      title: 'Contrats & Avenants Juridiques',
      description: 'Suivez le cycle de vie contractuel de chaque salarié : CDI, CDD, conventions de stage, périodes d’essai et renouvellements automatisés.',
      icon: FileText,
      badge: 'Juridique & RH',
      color: 'amber',
      highlights: ['Alertes fins de contrats', 'Suivi des périodes d’essai', 'Historique des avenants']
    },
    {
      id: 'documents',
      category: 'documents',
      title: 'Coffre-fort Électronique & Documents',
      description: 'Distribuez et archivez en toute sécurité les fiches de paie, attestations d’emploi, certificats de travail et documents administratifs confidentiels.',
      icon: FileText,
      badge: 'Documents RH',
      color: 'cyan',
      highlights: ['Stockage chiffré sécurisé', 'Téléchargement instantané', 'Zéro papier']
    },
    {
      id: 'evaluations',
      category: 'performance',
      title: 'Évaluations & Entretiens Annuels',
      description: 'Structurez les campagnes d’évaluations des compétences, fixez les objectifs individuels et suivez l’évolution professionnelle de vos talents.',
      icon: Award,
      badge: 'Talents & Carrières',
      color: 'rose',
      highlights: ['Grilles d’objectifs SMART', 'Entretiens individuels guidés', 'Synthèses de performance']
    },
    {
      id: 'suggestions',
      category: 'collaboration',
      title: 'Boîte à Idées & Retours Collaborateurs',
      description: 'Stimulez l’engagement et l’innovation interne grâce à un espace collaboratif dédié aux propositions et retours d’expérience des équipes.',
      icon: MessageSquare,
      badge: 'Qualité de Vie',
      color: 'teal',
      highlights: ['Vote collaboratif sur les idées', 'Feedback transparent', 'Amélioration continue']
    }
  ];

  // Calculs statistiques pour les postes
  const openPositions = useMemo(() => {
    return positions.filter(p => p.status === 'OPEN' || (!p.employee && p.isOpen));
  }, [positions]);

  const occupiedPositions = useMemo(() => {
    return positions.filter(p => p.status === 'OCCUPIED' || Boolean(p.employee));
  }, [positions]);

  // Filtrage des éléments selon l'onglet et les filtres
  const filteredPositions = useMemo(() => {
    const term = orgSearch.trim().toLowerCase();
    const targetList = activeOrgTab === 'open' ? openPositions : occupiedPositions;

    return targetList.filter(p => {
      const matchesSearch = !term ||
        (p.title || '').toLowerCase().includes(term) ||
        (p.department?.name || '').toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term) ||
        (p.requirements || []).some(r => r.toLowerCase().includes(term));
      const matchesDept = orgDeptFilter === 'all' || p.department?._id === orgDeptFilter;
      return matchesSearch && matchesDept;
    });
  }, [openPositions, occupiedPositions, activeOrgTab, orgSearch, orgDeptFilter]);

  const filteredDepartments = useMemo(() => {
    const term = orgSearch.trim().toLowerCase();
    return departments.filter(d => {
      const matchesSearch = !term ||
        (d.name || '').toLowerCase().includes(term) ||
        (d.description || '').toLowerCase().includes(term) ||
        (`${d.manager?.prenom || ''} ${d.manager?.nom || ''}`).toLowerCase().includes(term);
      const matchesDept = orgDeptFilter === 'all' || d._id === orgDeptFilter;
      return matchesSearch && matchesDept;
    });
  }, [departments, orgSearch, orgDeptFilter]);

  const filteredFeatures = activeTab === 'all' 
    ? features 
    : features.filter(f => f.category === activeTab);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300 font-sans selection:bg-blue-500 selection:text-white">
      
      {/* ── HEADER NAVIGATION ───────────────────────────────────── */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-slate-900/80 border-b border-slate-200/80 dark:border-slate-800/80 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Logo & Platform Name */}
          <Link to="/" className="flex items-center gap-3.5 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 group-hover:scale-105 group-hover:shadow-blue-500/40 transition-all duration-300">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                Designet <span className="text-blue-600 dark:text-blue-400">RH</span>
              </span>
              <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 dark:text-slate-500 -mt-1">
                Portail Ressources Humaines
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Accueil
            </button>
            <button
              onClick={() => scrollToSection('organisation')}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all flex items-center gap-1.5"
            >
              <span>Départements & Postes</span>
            </button>
            <button
              onClick={() => scrollToSection('fonctionnalites')}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Fonctionnalités
            </button>
            <button
              onClick={() => scrollToSection('espaces')}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Espaces & Rôles
            </button>
            <button
              onClick={() => scrollToSection('contact')}
              className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all"
            >
              Contact
            </button>
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              aria-label="Basculer le mode clair ou sombre"
              title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-400 transition-all flex items-center justify-center shadow-xs"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 animate-spin-once" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {/* Login Link */}
            <Link
              to="/login"
              className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 active:scale-95 transition-all flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Connexion</span>
            </Link>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-6 py-6 space-y-3 animate-fade-in">
            <button
              onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); setMobileMenuOpen(false); }}
              className="w-full text-left py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400"
            >
              Accueil
            </button>
            <button
              onClick={() => scrollToSection('organisation')}
              className="w-full text-left py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-between"
            >
              <span>Départements & Recrutement</span>
              <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                Accès libre
              </span>
            </button>
            <button
              onClick={() => scrollToSection('fonctionnalites')}
              className="w-full text-left py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-between"
            >
              <span>Fonctionnalités globales</span>
              <span className="text-[10px] bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 rounded-full">
                8 Modules
              </span>
            </button>
            <button
              onClick={() => scrollToSection('espaces')}
              className="w-full text-left py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400"
            >
              Espaces Collaborateur & RH
            </button>
            <button
              onClick={() => scrollToSection('contact')}
              className="w-full text-left py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400"
            >
              Contact & Support RH
            </button>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mode d'affichage</span>
              <button
                onClick={toggleTheme}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-2 text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
                {theme === 'dark' ? 'Mode Clair' : 'Mode Sombre'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ── HERO SECTION ────────────────────────────────────────── */}
      <section className="relative pt-12 pb-24 md:pt-20 md:pb-32 overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-gradient-to-b from-blue-500/10 via-indigo-500/5 to-transparent blur-3xl pointer-events-none -z-10 dark:from-blue-600/15 dark:via-indigo-600/10"></div>
        <div className="absolute top-1/4 right-5 w-72 h-72 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none -z-10"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 text-xs font-bold tracking-wide shadow-xs">
                <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Portail Interne Sécurisé • Conforme RGPD</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-4xl sm:text-5xl lg:text-5xl xl:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.12]">
                La gestion RH de notre entreprise,{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500">
                  unifiée et accessible.
                </span>
              </h1>

              {/* Subtitle */}
              <p className="text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto lg:mx-0 font-medium leading-relaxed">
                Connectez tous les collaborateurs, supervisez les carrières, gérez les présences et automatisez les processus RH dans une interface claire, fluide et intuitive.
              </p>

              {/* CTAs */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                <Link
                  to="/login"
                  className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-extrabold text-sm uppercase tracking-wider shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/35 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-2.5"
                >
                  <Lock className="w-4 h-4" />
                  <span>Accéder à mon espace</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  onClick={() => scrollToSection('organisation')}
                  className="w-full sm:w-auto px-7 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl font-bold text-sm tracking-wide shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Postes & Recrutement</span>
                  <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {openPositions.length}
                  </span>
                </button>
              </div>

              {/* Guarantees / Highlights */}
              <div className="pt-4 grid grid-cols-3 gap-3 border-t border-slate-200/70 dark:border-slate-800/70 text-left max-w-xl mx-auto lg:mx-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>100% Dématérialisé</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>Données Chiffrées</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Temps Réel</span>
                </div>
              </div>

            </div>

            {/* Right Image Showcase */}
            <div className="lg:col-span-6 relative flex justify-center">
              <div className="relative w-full max-w-xl lg:max-w-none group">
                <div className="absolute -inset-2.5 bg-gradient-to-tr from-blue-600/25 via-indigo-500/20 to-cyan-400/25 rounded-[2.5rem] blur-2xl opacity-70 group-hover:opacity-100 transition duration-700 -z-10"></div>
                
                <div className="relative rounded-3xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-900/10 dark:shadow-black/40">
                  <img 
                    src="/equipe.webp" 
                    alt="Équipe et collaborateurs de l'entreprise" 
                    className="w-full h-[360px] sm:h-[420px] lg:h-[460px] object-cover object-center transform group-hover:scale-[1.02] transition-transform duration-700 ease-out"
                    loading="eager"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none"></div>

                  <div className="absolute top-4 right-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/40 dark:border-slate-700/60 shadow-lg flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[11px] font-bold text-slate-900 dark:text-white tracking-wide">
                      Équipe Connectée • RH Unifiées
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── SECTION ORGANISATION & RECRUTEMENT PUBLIQUE ──────────────── */}
      <section id="organisation" className="py-24 bg-white dark:bg-slate-900/80 border-t border-slate-200/80 dark:border-slate-800/80 relative transition-colors scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* En-tête de section */}
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider border border-emerald-200 dark:border-emerald-900">
              <Globe className="w-3.5 h-3.5" />
              <span>Transparence & Structure • Accès Public Libre</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Nos Départements & Opportunités de Recrutement
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base font-medium">
              Consultez librement les départements de notre entreprise, les postes actuellement ouverts au recrutement et la cartographie des postes pourvus.
            </p>
          </div>

          {/* Navigation par Onglets Principaux */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 w-full sm:w-auto shadow-inner" role="tablist">
              <button
                role="tab"
                aria-selected={activeOrgTab === 'open'}
                onClick={() => setActiveOrgTab('open')}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  activeOrgTab === 'open'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Postes ouverts</span>
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${activeOrgTab === 'open' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                  {openPositions.length}
                </span>
              </button>

              <button
                role="tab"
                aria-selected={activeOrgTab === 'departments'}
                onClick={() => setActiveOrgTab('departments')}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  activeOrgTab === 'departments'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Départements</span>
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${activeOrgTab === 'departments' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                  {departments.length}
                </span>
              </button>

              <button
                role="tab"
                aria-selected={activeOrgTab === 'occupied'}
                onClick={() => setActiveOrgTab('occupied')}
                className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  activeOrgTab === 'occupied'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Postes occupés</span>
                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${activeOrgTab === 'occupied' ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                  {occupiedPositions.length}
                </span>
              </button>
            </div>

            {/* Barre de Recherche et Filtre par Département */}
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Rechercher..."
                  value={orgSearch}
                  onChange={(e) => setOrgSearch(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <select
                value={orgDeptFilter}
                onChange={(e) => setOrgDeptFilter(e.target.value)}
                className="py-2 px-3 rounded-xl text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-colors"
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

          {/* Affichage des états de chargement / erreur */}
          {loadingOrg ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Chargement des postes & départements...</p>
            </div>
          ) : orgError ? (
            <div className="p-6 bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-center">
              <p className="text-sm font-semibold">{orgError}</p>
            </div>
          ) : (
            <>
              {/* VUE 1 : POSTES OUVERTS AU RECRUTEMENT */}
              {activeOrgTab === 'open' && (
                <div className="space-y-6">
                  {filteredPositions.length === 0 ? (
                    <div className="py-16 text-center bg-slate-50 dark:bg-slate-950/60 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8">
                      <Briefcase className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                      <h4 className="font-bold text-slate-700 dark:text-slate-300">Aucun poste ouvert pour le moment</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                        Toutes nos opportunités sont actuellement pourvues ou correspondent à d'autres filtres.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredPositions.map((pos) => {
                        const hasSalary = (pos.minimumSalary || 0) > 0 || (pos.maximumSalary || 0) > 0;
                        return (
                          <div
                            key={pos._id}
                            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md hover:border-blue-400 dark:hover:border-blue-500/50 transition-all flex flex-col justify-between group"
                          >
                            <div className="space-y-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 inline-block mb-2">
                                    {pos.department?.name || "Département non précisé"}
                                  </span>
                                  <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                    {pos.title}
                                  </h3>
                                </div>
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                                  Ouvert
                                </span>
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                                {pos.description || "Rejoignez notre équipe dans ce rôle stratégique pour accompagner nos projets d'entreprise."}
                              </p>

                              {(pos.requirements || []).length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Compétences clés :
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {pos.requirements.map((req, idx) => (
                                      <span
                                        key={idx}
                                        className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700"
                                      >
                                        {req}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                              <div>
                                <span className="block text-[10px] font-medium text-slate-400">Rémunération proposée</span>
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-200">
                                  {hasSalary 
                                    ? `${formatAmount(pos.minimumSalary)} - ${formatAmount(pos.maximumSalary)} Dinars`
                                    : "Selon profil"
                                  }
                                </span>
                              </div>

                              <button
                                onClick={() => {
                                  setContactForm(prev => ({
                                    ...prev,
                                    department: pos.department?._id || 'general',
                                    message: `Bonjour, je souhaite postuler au poste de "${pos.title}" au sein du département ${pos.department?.name || ''}.`
                                  }));
                                  scrollToSection('contact');
                                }}
                                className="px-3.5 py-1.5 bg-slate-900 hover:bg-blue-600 dark:bg-slate-800 dark:hover:bg-blue-600 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                              >
                                <span>Postuler</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* VUE 2 : DÉPARTEMENTS DE L'ENTREPRISE */}
              {activeOrgTab === 'departments' && (
                <div className="space-y-6">
                  {filteredDepartments.length === 0 ? (
                    <div className="py-16 text-center bg-slate-50 dark:bg-slate-950/60 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8">
                      <Building2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                      <h4 className="font-bold text-slate-700 dark:text-slate-300">Aucun département trouvé</h4>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      {filteredDepartments.map((dept) => {
                        const managerName = dept.manager 
                          ? `${dept.manager.prenom || ''} ${dept.manager.nom || ''}`.trim()
                          : "Non désigné";

                        return (
                          <div
                            key={dept._id}
                            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-all flex flex-col justify-between"
                          >
                            <div className="space-y-4">
                              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-sm">
                                <Building2 className="w-5 h-5" />
                              </div>

                              <div>
                                <h3 className="font-bold text-lg text-slate-900 dark:text-white leading-tight">
                                  {dept.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-3">
                                  {dept.description || "Pôle d'activité et d'expertise au sein de notre organisation."}
                                </p>
                              </div>

                              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                  Responsable du pôle
                                </span>
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                                  <span>{managerName}</span>
                                </span>
                              </div>
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                              <div className="text-[11px] font-semibold text-slate-500">
                                <span>{dept.postesCount || 0} poste(s)</span>
                                {dept.postesOuverts > 0 && (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold ml-1.5">
                                    • {dept.postesOuverts} ouvert(s)
                                  </span>
                                )}
                              </div>

                              <button
                                onClick={() => {
                                  setOrgDeptFilter(dept._id);
                                  setActiveOrgTab('open');
                                }}
                                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                              >
                                <span>Voir offres</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* VUE 3 : POSTES OCCUPÉS (INFORMATIONS PUBLIQUES AUTORISÉES) */}
              {activeOrgTab === 'occupied' && (
                <div className="space-y-6">
                  {filteredPositions.length === 0 ? (
                    <div className="py-16 text-center bg-slate-50 dark:bg-slate-950/60 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8">
                      <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                      <h4 className="font-bold text-slate-700 dark:text-slate-300">Aucun poste pourvu répertorié</h4>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredPositions.map((pos) => {
                        const occupant = pos.employee;
                        const occupantName = occupant ? `${occupant.prenom || ''} ${occupant.nom || ''}`.trim() : "Titulaire en poste";

                        return (
                          <div
                            key={pos._id}
                            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {pos.department?.name || "Département"}
                                </span>
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                  Poste Occupé
                                </span>
                              </div>

                              <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                                {pos.title}
                              </h3>

                              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-slate-800 dark:bg-slate-700 text-white text-xs font-black flex items-center justify-center shrink-0">
                                  {occupantName.slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Titulaire actuel</span>
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate block">
                                    {occupantName}
                                  </span>
                                </div>
                              </div>

                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                                {pos.description || "Fonction active assurant la continuité des activités du pôle."}
                              </p>
                            </div>

                            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                              <span className="flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Affectation certifiée RH</span>
                              </span>
                              <span>Informations publiques</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Note sur les règles d'accès & sécurité */}
          <div className="mt-12 p-5 bg-blue-50/70 dark:bg-blue-950/40 rounded-2xl border border-blue-200/80 dark:border-blue-900 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-blue-900 dark:text-blue-200">
                  Règles d'accès : Consultation publique & Gestion protégée
                </h4>
                <p className="text-[11px] text-blue-700 dark:text-blue-300">
                  La création, modification, suppression des départements et des postes, ainsi que l'affectation des employés, sont protégées côté serveur et réservées à l'administrateur.
                </p>
              </div>
            </div>

            <Link
              to="/login"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shrink-0 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <span>Espace Gestion Admin</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

        </div>
      </section>

      {/* ── GLOBAL FEATURES SECTION ────────────────────────────────── */}
      <section id="fonctionnalites" className="py-24 bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800/80 relative transition-colors scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase tracking-wider border border-blue-200/80 dark:border-blue-900">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fonctionnalités Globales de la Plateforme</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Tout le Système d'Information RH dans un seul outil
            </h2>
            <p className="text-slate-600 dark:text-slate-300 text-base font-medium">
              Chaque module a été méticuleusement conçu pour supprimer la redondance administrative et optimiser le quotidien des équipes RH et des salariés.
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-12">
            {[
              { id: 'all', label: 'Tous les modules' },
              { id: 'personnel', label: 'Salariés & Profils' },
              { id: 'temps', label: 'Temps & Absences' },
              { id: 'structure', label: 'Organisation & Postes' },
              { id: 'documents', label: 'Documents & Contrats' },
              { id: 'performance', label: 'Carrière & Talents' },
              { id: 'collaboration', label: 'Boîte à idées' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
                  activeTab === cat.id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700/60'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredFeatures.map(item => {
              const IconComponent = item.icon;
              return (
                <div
                  key={item.id}
                  className="group bg-slate-50 dark:bg-slate-950/60 rounded-3xl p-7 border border-slate-200/90 dark:border-slate-800/90 hover:border-blue-500/50 dark:hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-500/5 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    {/* Icon + Badge */}
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-xs">
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {item.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium mb-6">
                      {item.description}
                    </p>
                  </div>

                  {/* Feature Checklist */}
                  <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800/70 space-y-2">
                    {item.highlights.map((highlight, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span>{highlight}</span>
                      </div>
                    ))}
                  </div>

                </div>
              );
            })}
          </div>

          {/* Bottom Banner callout */}
          <div className="mt-14 rounded-3xl p-8 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-xl shadow-blue-500/20 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <h3 className="text-xl font-bold">Prêt à transformer la gestion RH de votre structure ?</h3>
              <p className="text-xs text-blue-100 font-medium max-w-xl">
                Accédez à votre espace sécurisé avec vos identifiants ou contactez le service administratif.
              </p>
            </div>
            <Link
              to="/login"
              className="px-6 py-3.5 bg-white text-blue-700 hover:bg-blue-50 rounded-xl font-bold text-xs uppercase tracking-wider shadow-md shrink-0 transition-transform active:scale-95 flex items-center gap-2"
            >
              <span>Se connecter au portail</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </section>

      {/* ── ESPACES & RÔLES SECTION ─────────────────────────────────── */}
      <section id="espaces" className="py-24 bg-slate-50 dark:bg-slate-950 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">
              Deux Expériences Personnalisées
            </span>
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              Un portail pensé pour chaque rôle
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm font-medium">
              Une interface intuitive qui s'adapte selon vos privilèges au sein de l'entreprise.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            
            {/* Espace Collaborateur */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-4">
                  <Users className="w-3.5 h-3.5" />
                  <span>Espace Collaborateur</span>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                  Autonomie & Simplicité au quotidien
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium mb-6">
                  Chaque salarié dispose d'une vue transparente sur son dossier professionnel, ses congés et son activité.
                </p>

                <ul className="space-y-3">
                  {[
                    'Consulter sa fiche personnelle, son contrat et son poste',
                    'Pointer ses entrées et départs en un clic',
                    'Soumettre des demandes de congés et suivre leur validation',
                    'Accéder à ses fiches de paie et documents administratifs',
                    'Partager des propositions dans la boîte à idées interne'
                  ].map((benefit, i) => (
                    <li key={i} className="flex items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <div className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/login"
                  className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Connexion Collaborateur</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Espace Administrateur RH */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-sm flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold mb-4">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Direction & Administrateurs RH</span>
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">
                  Supervision globale & Pilotage stratégique
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium mb-6">
                  Outils d'administration avancés pour orchestrer le capital humain, l'organisation et le droit du travail.
                </p>

                <ul className="space-y-3">
                  {[
                    'Pilotage complet des effectifs et création des collaborateurs',
                    'Gestion de la structure hiérarchique, postes et départements',
                    'Validation des demandes de congés et régularisation des absences',
                    'Génération des bilans de présence et rapports mensuels',
                    'Organisation des campagnes d’évaluations annuelles'
                  ].map((benefit, i) => (
                    <li key={i} className="flex items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                      <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
                <Link
                  to="/login"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-md shadow-blue-500/20"
                >
                  <span>Connexion Direction RH</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ── FOOTER & CONTACT RH ────────────────────────────────────── */}
      <footer id="contact" className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pt-20 pb-12 transition-colors scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-16 border-b border-slate-200 dark:border-slate-800">
            
            {/* Colonne Gauche : Identité & Infos */}
            <div className="lg:col-span-5 space-y-6">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-black">
                  <Building2 className="w-5 h-5" />
                </div>
                <span className="text-xl font-black text-slate-900 dark:text-white">
                  Designet <span className="text-blue-600">RH</span>
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-medium max-w-sm">
                La plateforme interne de gestion des Ressources Humaines de notre entreprise. Pour toute question administrative ou technique, contactez directement l'équipe RH.
              </p>

              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400 font-medium">
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Siège Social : Rue de la Révolution, 8080 Menzel Temime, Tunisie</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                  <a href="mailto:rh@designet.tn" className="hover:underline text-slate-800 dark:text-slate-200">
                    rh@designet.tn
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>+216 71 000 000 (Standard RH)</span>
                </div>
              </div>
            </div>

            {/* Colonne Droite : Formulaire de Contact */}
            <div className="lg:col-span-7 bg-slate-50 dark:bg-slate-950 p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                Formulaire de Contact / Candidature
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 font-medium">
                Envoyez un message direct à la direction des Ressources Humaines.
              </p>

              {contactSubmitted ? (
                <div className="p-6 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-center space-y-2 animate-fade-in">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">Message transmis avec succès</h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    L'équipe RH traitera votre demande dans les plus brefs délais.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Nom complet *
                      </label>
                      <input
                        type="text"
                        required
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        placeholder="Ex : Ahmed Ben Ali"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                        Adresse E-mail *
                      </label>
                      <input
                        type="email"
                        required
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        placeholder="Ex : ahmed@exemple.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      Département ou Objet
                    </label>
                    <select
                      value={contactForm.department}
                      onChange={(e) => setContactForm({ ...contactForm, department: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium transition-colors"
                    >
                      <option value="general">Service Général RH</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>
                          Pôle {d.name}
                        </option>
                      ))}
                      <option value="recrutement">Candidature Spontanée / Recrutement</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                      Message *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      placeholder="Indiquez ici votre demande, votre question ou votre profil..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium transition-colors"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto px-7 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 active:scale-95 transition-all"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Transmettre mon message</span>
                  </button>
                </form>
              )}
            </div>

          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-xs font-medium text-slate-500 dark:text-slate-400">
            <p>© {new Date().getFullYear()} Designet RH. Tous droits réservés.</p>
            <div className="flex items-center gap-6">
              <Link to="/login" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Espace Connexion
              </Link>
              <button onClick={() => scrollToSection('organisation')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Départements & Recrutement
              </button>
              <button onClick={() => scrollToSection('fonctionnalites')} className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                Modules
              </button>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
