const mongoose = require("mongoose");
// Enregistrés pour que le populate via refPath fonctionne quel que soit l'ordre de chargement
require("./User");
require("./Employee");

// Un département = un service de l'entreprise (Informatique, RH, Finance...).
// L'effectif, le nombre de postes et les postes ouverts ne sont PAS stockés :
// ils sont calculés à partir des postes et des employés (voir le contrôleur).
const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Le nom est obligatoire"],
      unique: true,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ""
    },
    // Responsable (optionnel) : un employé ou un compte administrateur
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "managerModel",
      default: null
    },
    managerModel: {
      type: String,
      enum: ["Employee", "User"],
      default: "Employee"
    },
    managerNom: {
      type: String,
      default: ""
    },
    managerTitre: {
      type: String,
      default: ""
    },
    managerEmail: {
      type: String,
      default: ""
    },
    site: {
      type: String,
      default: ""
    },
    budgetAlloue: {
      type: String,
      default: ""
    },
    active: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Department", departmentSchema);
