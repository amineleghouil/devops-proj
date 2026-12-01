import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/login";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import Leave from "./pages/Leave";
import ProtectedRoute from "./ProtectedRoute";
import Layout from "./Components/Layout";
import Absences from "./pages/Absences";
import ActivateAccount from "./pages/ActivateAccount";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Suggestions from "./pages/Suggestions";
import Contracts from "./pages/Contracts";
import Documents from "./pages/Documents";
import Settings from "./pages/Settings";
import Positions from "./pages/Positions";
import Departments from "./pages/Departments";
import Attendance from "./pages/Attendance";
import Assistant from "./pages/Assistant";
import { getDefaultPath } from "./auth/session";

function AppRoutes() {
  return (
    <Routes>
      {/* Routes Publiques accessibles directement */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      <Route path="/activate/:token" element={<ActivateAccount />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/attendances" element={<Attendance />} />
          <Route path="/leaves" element={<Leave />} />
          <Route path="/absences" element={<Absences />} />
          <Route path="/suggestions" element={<Suggestions />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/assistant" element={<Assistant />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route element={<Layout />}>
          <Route path="/employees" element={<Employees />} />
          <Route path="/departments" element={<Departments />} />
          <Route path="/positions" element={<Positions />} />
          <Route path="/contracts" element={<Contracts />} />
          <Route path="/documents" element={<Documents />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={getDefaultPath()} replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;

