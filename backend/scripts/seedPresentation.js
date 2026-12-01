// Synthetic, insert-only data for the presentation database.
require('dotenv').config();
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Position = require('../models/Position');
const Leave = require('../models/Leave');
const Contract = require('../models/Contract');
const Attendance = require('../models/Attendance');

const people = [
  { first: 'Leila', last: 'Ben Salem', email: 'leila.demo@example.test', department: 'Technologie Démo', title: 'Développeuse full-stack', contract: 'CDI' },
  { first: 'Youssef', last: 'Trabelsi', email: 'youssef.demo@example.test', department: 'Technologie Démo', title: 'Ingénieur DevOps', contract: 'CDI' },
  { first: 'Meriem', last: 'Mansour', email: 'meriem.demo@example.test', department: 'Ressources humaines Démo', title: 'Chargée RH', contract: 'CDD' },
  { first: 'Sami', last: 'Gharbi', email: 'sami.demo@example.test', department: 'Finance Démo', title: 'Analyste financier', contract: 'CDI' },
  { first: 'Nour', last: 'Haddad', email: 'nour.demo@example.test', department: 'Finance Démo', title: 'Assistante comptable', contract: 'Stage' },
];
const id = value => new mongoose.Types.ObjectId(crypto.createHash('sha256').update(`gestion-rh-presentation-v1:${value}`).digest('hex').slice(0, 24));
const sameId = (a, b) => String(a) === String(b);
const day = offset => { const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() + offset); return date; };
const atHour = (date, hour, minute = 0) => { const result = new Date(date); result.setUTCHours(hour, minute, 0, 0); return result; };

async function assertNoCollision(Model, filter, expectedId, label) {
  const existing = await Model.findOne(filter).select('_id').lean();
  if (existing && !sameId(existing._id, expectedId)) throw new Error(`Collision for ${label}; existing data was not changed.`);
}
async function insertOnce(Model, data) {
  if (await Model.exists({ _id: data._id })) return false;
  await Model.create(data);
  return true;
}

function isAllowedTarget(connectionString, allowRemote) {
  try {
    const uri = new URL(connectionString);
    const local = uri.protocol === 'mongodb:' && ['mongodb', 'localhost', '127.0.0.1'].includes(uri.hostname);
    const remote = uri.protocol === 'mongodb+srv:' && allowRemote === 'true';
    return uri.pathname === '/gestion_rh' && (local || remote);
  } catch {
    return false;
  }
}

async function seed() {
  const { MONGO_URI, DEMO_EMPLOYEE_PASSWORD } = process.env;
  if (!MONGO_URI || !DEMO_EMPLOYEE_PASSWORD || DEMO_EMPLOYEE_PASSWORD.length < 10) {
    throw new Error('Set MONGO_URI and DEMO_EMPLOYEE_PASSWORD (at least 10 characters).');
  }
  // Remote SRV targets require explicit opt-in and the dedicated database name.
  if (!isAllowedTarget(MONGO_URI, process.env.ALLOW_REMOTE_PRESENTATION_SEED)) {
    throw new Error('Use the local gestion_rh database, or explicitly allow a remote gestion_rh SRV target.');
  }
  await mongoose.connect(MONGO_URI);
  const admin = await User.findOne({ role: 'admin', status: 'active' }).select('_id').lean();
  if (!admin) throw new Error('An active admin is required. Run the existing demo admin seed first.');

  const departments = [...new Set(people.map(person => person.department))];
  for (const name of departments) await assertNoCollision(Department, { name }, id(`department:${name}`), name);
  for (const [index, person] of people.entries()) {
    await assertNoCollision(User, { email: person.email }, id(`user:${person.email}`), person.email);
    await assertNoCollision(Employee, { $or: [{ email: person.email }, { matricule: `PRESENTATION-00${index + 1}` }] }, id(`employee:${person.email}`), person.email);
    await assertNoCollision(Position, { employee: id(`employee:${person.email}`) }, id(`position:${person.email}`), `position for ${person.email}`);
  }
  for (const name of departments) await insertOnce(Department, { _id: id(`department:${name}`), name, description: 'Données fictives de présentation' });
  let created = 0;
  for (const [index, person] of people.entries()) {
    const employee = id(`employee:${person.email}`), user = id(`user:${person.email}`), position = id(`position:${person.email}`);
    const department = id(`department:${person.department}`), matricule = `PRESENTATION-00${index + 1}`;
    await insertOnce(Position, { _id: position, title: person.title, department, employee });
    created += Number(await insertOnce(Employee, { _id: employee, matricule, prenom: person.first, nom: person.last, email: person.email, position, typeContrat: person.contract, dateEmbauche: day(-550 + index * 65), statut: 'Actif' }));
    await insertOnce(User, { _id: user, name: `${person.first} ${person.last}`, email: person.email, password: DEMO_EMPLOYEE_PASSWORD, role: 'employe', status: 'active', employee });
    await insertOnce(Contract, { _id: id(`contract:${person.email}`), employee, collaborateurNom: `${person.first} ${person.last}`, collaborateurEmail: person.email, matricule, poste: person.title, departement: person.department, typeContrat: person.contract, dateDebut: day(-550 + index * 65), statut: 'Actif & Signé', notes: 'Données fictives de présentation' });
    for (const offset of [-2, -1]) {
      const date = day(offset), late = index === 1 && offset === -1;
      await insertOnce(Attendance, { _id: id(`attendance:${person.email}:${offset}`), user, employee, date, clockIn: { time: atHour(date, 8, late ? 50 : 30), status: late ? 'En retard' : "À l'heure", lateMinutes: late ? 20 : 0 }, clockOut: { time: atHour(date, 17) }, currentStatus: 'Terminé' });
    }
  }
  for (const [index, status] of ['En attente', 'Approuvé', 'Refusé'].entries()) {
    const person = people[index], start = day(index === 1 ? 2 : 8 + index * 5), end = new Date(start); end.setUTCDate(end.getUTCDate() + 1);
    await insertOnce(Leave, { _id: id(`leave:${person.email}`), employee: id(`employee:${person.email}`), createdBy: id(`user:${person.email}`), typeConge: 'Congé annuel', dateDebut: start, dateFin: end, nombreJours: 2, motif: 'Exemple de demande de démonstration', statut: status, ...(status === 'En attente' ? {} : { reviewedBy: admin._id, reviewedAt: day(-1), commentaireAdmin: 'Décision fictive' }) });
  }
  console.log(`Presentation seed complete: ${created} employees added; existing records were left unchanged.`);
  console.log(`Demo employee logins: ${people.map(person => person.email).join(', ')}`);
}

if (require.main === module) seed().catch(error => { console.error('Presentation seed failed:', error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
module.exports = { seed, people, id, isAllowedTarget };
