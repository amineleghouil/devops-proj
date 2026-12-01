import { useEffect, useState } from "react";
import { useNavigate, Outlet } from "react-router-dom";
import api from "../api/axios";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout() {
  const [profile, setProfile]       = useState(null);
  const [loading, setLoading]       = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const r = await api.get("/auth/profile");
        setProfile(r.data);
        localStorage.setItem("user", JSON.stringify(r.data));
      } catch (err) {
        console.error("Erreur de chargement du profil", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--canvas)" }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
               style={{ borderColor: "var(--primary)", borderTopColor: "transparent" }} />
          <p className="text-sm font-semibold text-gray-500">Chargement de Designet HR…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--canvas)" }}>
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={profile}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar
          profile={profile}
          onLogout={handleLogout}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-5 sm:p-7">
          <Outlet context={{ profile }} />
        </main>
      </div>
    </div>
  );
}