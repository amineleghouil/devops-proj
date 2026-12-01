const mongoose = require("mongoose");
const absenceSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  type: {
    type: String,
    enum: ["Absence", "Retard", "Départ anticipé", "Départ d'urgence", "Télétravail"],
    default: "Absence"
  },
  demiJournee: {
    type: String,
    enum: ["Matin", "Après-midi", "Journée entière"],
    default: "Journée entière"
  },
  motif: {
    type: String,
    trim: true,
    default: ""
  },
  justifiee: {
    type: Boolean,
    default: false
  },
  heureArrivee: {
    type: String,
    default: ""
  },
  heureDepart: {
    type: String,
    default: ""
  },
  retardMinutes: {
    type: Number,
    min: 0,
    default: 0
  },
  commentaire: {
    type: String,
    default: ""
  },
  justificatifUrl: {
    type: String,
    default: ""
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  // Décision RH : mode de régularisation + notification employé
  decisionRH: {
    mode: { type: String, default: "" },
    note: { type: String, default: "" },
    decidePar: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    decideAt: { type: Date },
    notifieEmploye: { type: Boolean, default: false },
    notifieAt: { type: Date }
  }
}, { timestamps: true });
module.exports = mongoose.model("Absence", absenceSchema);