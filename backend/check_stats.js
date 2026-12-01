const mongoose = require('mongoose');
require('dotenv').config({ path: 'c:/Users/Amin/Desktop/gestion-rh-mern/backend/.env' });

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const Employee = require('./models/Employee');
  const Attendance = require('./models/Attendance');
  const Absence = require('./models/Absence');
  const Leave = require('./models/Leave');
  const User = require('./models/User');
  
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [monthAttendances, monthAbsences] = await Promise.all([
    Attendance.find({ date: { $gte: startOfMonth, $lt: startOfNextMonth } }).populate('employee').lean(),
    Absence.find({ date: { $gte: startOfMonth, $lt: startOfNextMonth } }).populate('employee').lean(),
  ]);

  console.log('Month attendances:', monthAttendances.length);
  monthAttendances.forEach(a => console.log('  Att:', a.user, a.employee?._id, a.employee?.nom, a.presenceStatus, a.clockIn?.status, a.date));

  console.log('Month absences:', monthAbsences.length);
  monthAbsences.forEach(a => console.log('  Abs:', a.employee?._id, a.employee?.nom, a.type, a.demiJournee, a.motif, a.date));

  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
