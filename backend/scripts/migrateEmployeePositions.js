// Migration unique : relie les employés existants (poste / departement en texte)
// aux documents Department et Position.
//
// Usage :  MONGO_URI="mongodb://..." node scripts/migrateEmployeePositions.js
// Ajoutez --dry pour simuler sans rien écrire.
//
// - Un département manquant est créé (actif, sans responsable).
// - Un poste manquant est créé (NON ouvert au recrutement).
// - Les employés sont modifiés avec updateOne : aucune autre donnée n'est touchée.

const mongoose = require("mongoose");
const Department = require("../models/Department");
const Position = require("../models/Position");
const Employee = require("../models/Employee");

const DRY = process.argv.includes("--dry");
const norm = (s) => String(s || "").trim();

(async () => {
  if (!process.env.MONGO_URI) {
    console.error("Définissez la variable MONGO_URI.");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);

  const employees = await Employee.find({
    $or: [{ position: null }, { position: { $exists: false } }],
    poste: { $ne: "" },
    departement: { $ne: "" },
  }).lean();

  console.log(`${employees.length} employé(s) à relier${DRY ? " (simulation)" : ""}.`);

  const depCache = new Map();
  const posCache = new Map();
  let linked = 0;
  let createdDeps = 0;
  let createdPos = 0;

  for (const emp of employees) {
    const depName = norm(emp.departement);
    const title = norm(emp.poste);
    if (!depName || !title) continue;

    // Département (insensible à la casse)
    let dep = depCache.get(depName.toLowerCase());
    if (!dep) {
      dep = await Department.findOne({
        name: new RegExp(`^${depName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (!dep) {
        createdDeps++;
        dep = DRY ? { _id: new mongoose.Types.ObjectId(), name: depName } : await Department.create({ name: depName });
      }
      depCache.set(depName.toLowerCase(), dep);
    }

    // Poste dans ce département
    const posKey = `${dep._id}|${title.toLowerCase()}`;
    let pos = posCache.get(posKey);
    if (!pos) {
      pos = await Position.findOne({
        department: dep._id,
        title: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (!pos) {
        createdPos++;
        pos = DRY
          ? { _id: new mongoose.Types.ObjectId() }
          : await Position.create({ title, department: dep._id, isOpen: false, openings: 0 });
      }
      posCache.set(posKey, pos);
    }

    if (!DRY) await Employee.updateOne({ _id: emp._id }, { $set: { position: pos._id } });
    linked++;
  }

  console.log(`Employés reliés : ${linked}`);
  console.log(`Départements créés : ${createdDeps}`);
  console.log(`Postes créés : ${createdPos}`);

  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});