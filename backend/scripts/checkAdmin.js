require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Pointage = require("../models/Pointage");
const Attendance = require("../models/Attendance");
const Absence = require("../models/Absence");
const Department = require("../models/Department");

async function check() {
  await mongoose.connect(process.env.MONGO_URI);
  const admin = await User.findOne({ role: "admin" });
  console.log("Admin:", admin ? { _id: admin._id, email: admin.email, employee: admin.employee } : null);

  if (admin) {
    const pts = await Pointage.find({ user: admin._id });
    console.log("Pointages count:", pts.length);

    const attQuery = admin.employee
      ? { $or: [{ user: admin._id }, { employee: admin.employee }] }
      : { user: admin._id };
    const atts = await Attendance.find(attQuery);
    console.log("Attendances count:", atts.length);

    const absQuery = admin.employee
      ? { $or: [{ user: admin._id }, { employee: admin.employee }] }
      : { user: admin._id };
    const abs = await Absence.find(absQuery);
    console.log("Absences count:", abs.length);

    if (admin.employee) {
      const emp = await Employee.findById(admin.employee);
      console.log("Admin employee doc:", emp);
    }
  }

  const rhDept = await Department.findOne({ name: /RH.*Talents/i });
  console.log("RH & Talents Dept:", rhDept);

  await mongoose.disconnect();
}

check().catch(console.error);
