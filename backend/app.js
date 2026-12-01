const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

// Import des routes
const authRoutes = require("./routes/authRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const absenceRoutes = require("./routes/absenceRoutes");
const pointageRoutes = require("./routes/pointageRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const userRoutes = require("./routes/userRoutes");
const positionRoutes = require("./routes/positionRoutes");
const contractRoutes = require("./routes/contractRoutes");
const documentRoutes = require("./routes/documentRoutes");
const suggestionRoutes = require("./routes/suggestionRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const correctionRoutes = require("./routes/correctionRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const companySettingsRoutes = require("./routes/companySettingsRoutes");
const assistantRoutes = require("./routes/assistantRoutes");

const app = express();

// Middlewares globaux
app.use(cors());
app.use(express.json());

// Route d'accueil
app.get("/", (req, res) => {
  res.json({ message: "API Gestion RH MERN fonctionne" });
});

// Routes API
app.get("/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});

app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/absences", absenceRoutes);
app.use("/api/pointage", pointageRoutes);
app.use("/api/attendances", attendanceRoutes);
app.use("/api/corrections", correctionRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/company-settings", companySettingsRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/users", userRoutes);
app.use("/api/positions", positionRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/suggestions", suggestionRoutes);

module.exports = app;
