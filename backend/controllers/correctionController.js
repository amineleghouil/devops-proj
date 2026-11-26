const CorrectionRequest = require("../models/CorrectionRequest");
const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");
const AuditLog = require("../models/AuditLog");
const { normalizeDate } = require("../utils/attendanceService");

// @desc    Créer une demande de régularisation (Employé)
// @route   POST /api/corrections
// @access  Private
exports.createCorrectionRequest = async (req, res) => {
  try {
    const { date, type, requestedClockIn, requestedClockOut, reason } = req.body;

    if (!date || !type || !reason) {
      return res.status(400).json({
        message: "La date, le type d'anomalie et le motif sont obligatoires.",
      });
    }

    const targetDate = normalizeDate(new Date(date));

    // Trouver le pointage existant s'il y en a un
    const attendance = await Attendance.findOne({
      user: req.user._id,
      date: targetDate,
    });

    const request = await CorrectionRequest.create({
      user: req.user._id,
      employee: req.user.employee || null,
      date: targetDate,
      attendance: attendance ? attendance._id : null,
      type,
      requestedClockIn: requestedClockIn ? new Date(requestedClockIn) : null,
      requestedClockOut: requestedClockOut ? new Date(requestedClockOut) : null,
      reason,
      status: "En attente",
    });

    res.status(201).json({
      message: "Demande de régularisation envoyée aux RH avec succès.",
      request,
    });
  } catch (error) {
    console.error("Erreur createCorrectionRequest:", error);
    res.status(500).json({ message: "Erreur serveur lors de la création de la demande." });
  }
};

// @desc    Obtenir mes demandes de régularisation (Employé)
// @route   GET /api/corrections/me
// @access  Private
exports.getMyCorrectionRequests = async (req, res) => {
  try {
    const requests = await CorrectionRequest.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate("adminReview.reviewedBy", "name email");

    res.status(200).json(requests);
  } catch (error) {
    console.error("Erreur getMyCorrectionRequests:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Obtenir toutes les demandes de régularisation (Admin RH)
// @route   GET /api/corrections
// @access  Private (Admin)
exports.getAllCorrectionRequests = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== "ALL") {
      filter.status = status;
    }

    const requests = await CorrectionRequest.find(filter)
      .populate("user", "name email role")
      .populate("employee", "nom prenom matricule departement")
      .populate("adminReview.reviewedBy", "name")
      .sort({ createdAt: -1 });

    res.status(200).json(requests);
  } catch (error) {
    console.error("Erreur getAllCorrectionRequests:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Traiter une demande de régularisation (Admin RH: Approuver / Refuser)
// @route   PUT /api/corrections/:id/review
// @access  Private (Admin)
exports.reviewCorrectionRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, decisionComment } = req.body;

    if (!["Approuvée", "Refusée"].includes(status)) {
      return res.status(400).json({ message: "Statut invalide. Utilisez 'Approuvée' ou 'Refusée'." });
    }

    const request = await CorrectionRequest.findById(id).populate("user");
    if (!request) {
      return res.status(404).json({ message: "Demande introuvable." });
    }

    if (request.status !== "En attente") {
      return res.status(400).json({ message: "Cette demande a déjà été traitée." });
    }

    request.status = status;
    request.adminReview = {
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
      decisionComment: decisionComment || "",
    };

    await request.save();

    // Si approuvée, répercuter sur la fiche Attendance (EF-13)
    if (status === "Approuvée") {
      let attendance = await Attendance.findOne({
        user: request.user._id,
        date: request.date,
      });

      if (!attendance) {
        attendance = new Attendance({
          user: request.user._id,
          employee: request.employee || null,
          date: request.date,
          clockIn: {
            time: request.requestedClockIn || null,
            status: "À l'heure",
            lateMinutes: 0,
          },
          clockOut: {
            time: request.requestedClockOut || null,
          },
          presenceStatus: "Régularisé",
          currentStatus: "Terminé",
          isRegularized: true,
          regularizationDetails: {
            requestId: request._id,
            reason: request.reason,
            approvedAt: new Date(),
            approvedBy: req.user._id,
          },
        });
      } else {
        if (request.requestedClockIn) {
          attendance.clockIn.time = request.requestedClockIn;
        }
        if (request.requestedClockOut) {
          attendance.clockOut.time = request.requestedClockOut;
        }
        attendance.presenceStatus = "Régularisé";
        attendance.isRegularized = true;
        attendance.regularizationDetails = {
          requestId: request._id,
          reason: request.reason,
          approvedAt: new Date(),
          approvedBy: req.user._id,
        };
      }

      attendance.recalculateDurations();
      await attendance.save();

      // Synchronisation avec le module Absence
      const Absence = require("../models/Absence");
      const targetEmpId = request.employee || attendance.employee;
      if (targetEmpId) {
        const dayStart = new Date(request.date);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(request.date);
        dayEnd.setHours(23, 59, 59, 999);

        await Absence.updateMany(
          { employee: targetEmpId, date: { $gte: dayStart, $lte: dayEnd } },
          {
            $set: {
              justifiee: true,
              commentaire: `[Régularisation approuvée] ${request.reason} (RH: ${decisionComment || "Validé"})`,
            },
          }
        );
      }

      // Audit Log
      await AuditLog.create({
        action: "REGULARISATION_APPROUVEE",
        performedBy: req.user._id,
        targetUser: request.user._id,
        targetAttendance: attendance._id,
        source: "ADMIN_PANEL",
        newValue: {
          requestId: request._id,
          type: request.type,
          requestedClockIn: request.requestedClockIn,
          requestedClockOut: request.requestedClockOut,
        },
        reason: `Régularisation approuvée : ${request.reason} (Commentaire RH: ${decisionComment || "Aucun"})`,
      });
    } else {
      // Audit Log en cas de rejet
      await AuditLog.create({
        action: "REGULARISATION_REFUSEE",
        performedBy: req.user._id,
        targetUser: request.user._id,
        source: "ADMIN_PANEL",
        newValue: { requestId: request._id, status: "Refusée" },
        reason: `Régularisation refusée : ${decisionComment || "Sans motif"}`,
      });
    }

    res.status(200).json({
      message: `Demande ${status.toLowerCase()} avec succès.`,
      request,
    });
  } catch (error) {
    console.error("Erreur reviewCorrectionRequest:", error);
    res.status(500).json({ message: "Erreur serveur lors du traitement de la demande." });
  }
};
