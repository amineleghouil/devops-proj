import { Navigate, Outlet } from "react-router-dom";
import { getSession } from "./auth/session";

export default function GuestRoute() {
  const { isAuthenticated } = getSession();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
