require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Department = require('../models/Department');
const Position = require('../models/Position');
const Employee = require('../models/Employee');

async function seed() {
  const { MONGO_URI, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD } = process.env;
  if (!MONGO_URI || !DEMO_ADMIN_EMAIL || !DEMO_ADMIN_PASSWORD || DEMO_ADMIN_PASSWORD.length < 6) {
    throw new Error('Set MONGO_URI, DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD (at least 6 characters).');
  }
  await mongoose.connect(MONGO_URI);
  const email = DEMO_ADMIN_EMAIL.trim().toLowerCase();
  if (!await User.findOne({ email })) {
    await User.create({ name: 'Admin RH', email, password: DEMO_ADMIN_PASSWORD, role: 'admin', status: 'active' });
    console.log(`Created demo admin: ${email}`);
  } else {
    console.log(`Existing user ${email} left unchanged.`);
  }

  const department = await Department.findOneAndUpdate(
    { name: 'Demo Informatique' },
    { $setOnInsert: { name: 'Demo Informatique', description: 'Département de démonstration' } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  const matricule = 'DEMO-001';
  if (!await Employee.findOne({ $or: [{ matricule }, { email: 'employee@example.test' }] })) {
    const employeeId = new mongoose.Types.ObjectId();
    const position = await Position.create({ title: 'Développeur démo', department: department._id, employee: employeeId });
    try {
      await Employee.create({
        _id: employeeId, matricule, nom: 'Exemple', prenom: 'Alex',
        email: 'employee@example.test', dateEmbauche: new Date('2024-01-01'),
        statut: 'Actif', position: position._id,
      });
    } catch (error) {
      await Position.deleteOne({ _id: position._id });
      throw error;
    }
    console.log('Created demo employee and position.');
  } else {
    console.log('Existing demo employee left unchanged.');
  }
  console.log('Demo seed complete.');
}

seed().catch(error => {
  console.error('Demo seed failed:', error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
