const mongoose = require("mongoose");
require("dotenv").config({ path: "./backend/.env" });

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const AuditLog = require("../models/AuditLog");
  const Absence = require("../models/Absence");
  const Attendance = require("../models/Attendance");
  const Employee = require("../models/Employee");
  const User = require("../models/User");
  const WorkSchedule = require("../models/WorkSchedule");

  console.log("=== DEFAULT SCHEDULE ===");
  const def = await WorkSchedule.findOne({ isDefault: true });
  console.log("workingDays:", def?.workingDays);

  console.log("=== USERS & EMPLOYEES ===");
  const users = await User.find({});
  users.forEach((u) => console.log(u._id, u.name, u.email, u.role, "empId:", u.employee));

  console.log("=== LOGS AFTER 20:00 ===");
  const logs = await AuditLog.find({ createdAt: { $gte: new Date("2026-11-14T20:00:00.000Z") } });
  logs.forEach((l) => console.log(l.createdAt.toISOString(), l.action, l.reason, l.performedBy));

  console.log("=== ATTENDANCES ON 2026-11-13T23:00:00.000Z ===");
  const atts = await Attendance.find({ date: new Date("2026-11-13T23:00:00.000Z") }).populate("employee");
  atts.forEach((a) => console.log(a.employee?.nom, a.presenceStatus, a.createdAt));

  console.log("=== ABSENCES ON 2026-11-13T23:00:00.000Z ===");
  const abs = await Absence.find({ date: new Date("2026-11-13T23:00:00.000Z") }).populate("employee");
  abs.forEach((a) => console.log(a.employee?.nom, a.type, a.demiJournee, a.motif, a.createdAt));

  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
