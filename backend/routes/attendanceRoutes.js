const express = require("express");
const router = express.Router();
const {
  clockIn,
  clockOut,
  emergencyExit,
  getWindowStatus,
  startBreak,
  endBreak,
  getTodayAttendance,
  getMyHistory,
  getAllAttendances,
  getDashboardStats,
  resolveAnomaly,
  adminCorrectAttendance,
  exportAttendancesCsv,
  getAttendanceById,
} = require("../controllers/attendanceController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// Routes Employé / Utilisateur connecté
router.post("/clock-in", protect, clockIn);
router.post("/clock-out", protect, clockOut);
router.post("/emergency-exit", protect, emergencyExit);
router.get("/window-status", protect, getWindowStatus);
router.post("/break/start", protect, startBreak);
router.post("/break/end", protect, endBreak);
router.get("/me/today", protect, getTodayAttendance);
router.get("/me/history", protect, getMyHistory);

// Routes Administrateur RH
router.get("/dashboard-stats", protect, adminOnly, getDashboardStats);
router.get("/export/csv", protect, adminOnly, exportAttendancesCsv);
router.get("/", protect, adminOnly, getAllAttendances);
router.get("/:id", protect, getAttendanceById);
router.put("/:attendanceId/anomalies/:anomalyId/resolve", protect, adminOnly, resolveAnomaly);
router.put("/:id/admin-correct", protect, adminOnly, adminCorrectAttendance);

module.exports = router;
