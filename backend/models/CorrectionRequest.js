const mongoose = require("mongoose");

const correctionRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    date: {
      type: Date,
      required: true,
    },
    attendance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attendance",
      default: null,
    },
    type: {
      type: String,
      enum: [
        "Oubli arrivée",
        "Oubli départ",
        "Oubli pause",
        "Correction horaire",
        "Absence justifiée",
        "Autre",
      ],
      required: true,
    },
    requestedClockIn: {
      type: Date,
      default: null,
    },
    requestedClockOut: {
      type: Date,
      default: null,
    },
    reason: {
      type: String,
      required: [true, "Le motif de la demande est obligatoire"],
      trim: true,
    },
    status: {
      type: String,
      enum: ["En attente", "Approuvée", "Refusée"],
      default: "En attente",
      index: true,
    },
    adminReview: {
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      reviewedAt: {
        type: Date,
        default: null,
      },
      decisionComment: {
        type: String,
        default: "",
        trim: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("CorrectionRequest", correctionRequestSchema);
