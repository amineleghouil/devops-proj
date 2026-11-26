const mongoose = require("mongoose");

// Modèle unique Position :
// - status: "OPEN" : poste vacant et ouvert au recrutement (sans employé affecté)
// - status: "OCCUPIED" : poste pourvu et occupé par un employé (un seul employé par poste)
// Le statut reste strictement cohérent avec la présence ou l'absence d'un employé.
const positionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "L'intitulé est obligatoire"],
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Le département est obligatoire"],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    // Compétences recherchées (affichées aux candidats et visiteurs)
    requirements: {
      type: [String],
      default: [],
    },
    // Salaire indicatif (optionnel, 0 = non communiqué)
    minimumSalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    maximumSalary: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Statut : OPEN ou OCCUPIED
    status: {
      type: String,
      enum: ["OPEN", "OCCUPIED"],
      default: "OPEN",
      index: true,
    },

    // Employé affecté au poste (null si poste ouvert/vacant)
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },

    // Compatibilité descendante pour l'affichage
    isOpen: {
      type: Boolean,
      default: true,
    },
    openings: {
      type: Number,
      default: 1,
      min: 0,
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Contrainte d'intégrité : un employé ne peut occuper qu'un seul poste à la fois
positionSchema.index({ employee: 1 }, { unique: true, sparse: true });

// Cohérence automatique entre employee et status
positionSchema.pre("save", function () {
  if (this.employee) {
    this.status = "OCCUPIED";
    this.isOpen = false;
    this.openings = 0;
  } else {
    this.status = "OPEN";
    this.isOpen = true;
    this.openings = 1;
  }
});

module.exports = mongoose.model("Position", positionSchema);
