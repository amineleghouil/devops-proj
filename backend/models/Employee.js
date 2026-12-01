const mongoose = require("mongoose");
// Enregistrés ici pour que la synchronisation poste/département fonctionne
require("./Department");
const Position = require("./Position");

const employeeSchema = new mongoose.Schema(
  {
    matricule: {
      type: String,
      required: [true, "Le matricule est obligatoire"],
      unique: true,
      trim: true,
      uppercase: true,
    },

    nom: { type: String, required: true, trim: true },
    prenom: { type: String, required: true, trim: true },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    telephone: { type: String, default: "", trim: true },
    adresse: { type: String, default: "", trim: true },

    // Source de vérité : un employé ne peut occuper qu'un seul poste à la fois
    position: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Position",
      default: null,
      unique: true,
      sparse: true,
    },

    // Copies en texte pour affichage et compatibilité
    poste: { type: String, default: "", trim: true },
    departement: { type: String, default: "", trim: true },

    typeContrat: {
      type: String,
      enum: ["CDI", "CDD", "Stage", "Freelance"],
      default: "CDI",
    },
    dateEmbauche: { type: Date, required: true },
    salaire: { type: Number, min: 0, default: 0 },
    statut: {
      type: String,
      enum: ["Actif", "Inactif", "En congé"],
      default: "Inactif",
    },
  },
  { timestamps: true }
);

// À chaque affectation (ou retrait) de poste, on recopie l'intitulé et le département.
employeeSchema.pre("save", async function () {
  if (!this.isModified("position")) return;

  if (!this.position) {
    this.poste = "";
    this.departement = "";
    return;
  }

  const pos = await Position.findById(this.position).populate("department", "name");
  if (!pos) throw new Error("Le poste choisi n'existe pas");

  this.poste = pos.title;
  this.departement = pos.department?.name || "";
});

module.exports = mongoose.model("Employee", employeeSchema);
