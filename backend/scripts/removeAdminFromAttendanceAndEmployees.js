require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Department = require("../models/Department");
const Attendance = require("../models/Attendance");
const Pointage = require("../models/Pointage");
const Absence = require("../models/Absence");
const CorrectionRequest = require("../models/CorrectionRequest");

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connecté à MongoDB");

    // 1. Récupérer l'administrateur
    const admin = await User.findOne({ role: "admin" });
    if (!admin) {
      console.log("Aucun administrateur trouvé.");
      return;
    }
    console.log(`Admin trouvé: ${admin.name} (${admin.email}) ID: ${admin._id}`);

    const adminEmployeeId = admin.employee;

    // 2. Nettoyer les présences / pointages / absences de l'admin
    const userOrEmpFilter = adminEmployeeId
      ? { $or: [{ user: admin._id }, { employee: adminEmployeeId }] }
      : { user: admin._id };

    const delAtt = await Attendance.deleteMany(userOrEmpFilter);
    console.log(`Suppression de ${delAtt.deletedCount} fiches Attendance pour l'admin.`);

    const delPointage = await Pointage.deleteMany({ user: admin._id });
    console.log(`Suppression de ${delPointage.deletedCount} fiches Pointage pour l'admin.`);

    const delAbs = await Absence.deleteMany(userOrEmpFilter);
    console.log(`Suppression de ${delAbs.deletedCount} fiches Absence pour l'admin.`);

    const delCorr = await CorrectionRequest.deleteMany(userOrEmpFilter);
    console.log(`Suppression de ${delCorr.deletedCount} demandes de correction pour l'admin.`);

    // 3. Supprimer la fiche employé de l'admin s'il en a une
    if (adminEmployeeId) {
      const delEmp = await Employee.findByIdAndDelete(adminEmployeeId);
      console.log(`Fiche Employé supprimée pour l'admin:`, delEmp ? delEmp.matricule : "non trouvée");
    }

    // Supprimer aussi tout employé résiduel avec l'email de l'admin
    const delEmpByEmail = await Employee.deleteMany({ email: admin.email.toLowerCase() });
    if (delEmpByEmail.deletedCount > 0) {
      console.log(`Suppression de ${delEmpByEmail.deletedCount} employé(s) avec l'email admin.`);
    }

    // 4. Mettre à jour le compte User de l'admin pour qu'il n'ait plus de référence employé
    admin.employee = null;
    await admin.save();
    console.log(`Compte utilisateur admin mis à jour (employee: null).`);

    // 5. Affecter l'admin comme Chef de Département pour "RH & Talents"
    const rhDept = await Department.findOne({
      name: { $regex: /RH.*Talents/i },
    });

    if (rhDept) {
      rhDept.manager = admin._id;
      rhDept.managerModel = "User";
      rhDept.managerNom = admin.name;
      rhDept.managerEmail = admin.email;
      rhDept.managerTitre = "Chef de Département RH & Talents";
      await rhDept.save();
      console.log(`Département "${rhDept.name}" mis à jour avec le chef Admin RH (${admin.name}).`);
    } else {
      console.log("Département 'RH & Talents' non trouvé.");
    }

    console.log("Migration terminée avec succès.");
  } catch (error) {
    console.error("Erreur migration:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Déconnecté de MongoDB");
  }
}

migrate();
