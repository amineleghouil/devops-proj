const WorkSchedule = require("../models/WorkSchedule");
const Department = require("../models/Department");
const Employee = require("../models/Employee");
const AuditLog = require("../models/AuditLog");

// @desc    Obtenir l'horaire par défaut de l'entreprise
// @route   GET /api/schedules/default
// @access  Private
exports.getDefaultSchedule = async (req, res) => {
  try {
    const schedule = await WorkSchedule.getDefaultSchedule();
    res.status(200).json(schedule);
  } catch (error) {
    console.error("Erreur getDefaultSchedule:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Obtenir tous les horaires configurés
// @route   GET /api/schedules
// @access  Private (Admin)
exports.getAllSchedules = async (req, res) => {
  try {
    const schedules = await WorkSchedule.find()
      .populate("department", "name")
      .populate("employee", "nom prenom matricule");
    res.status(200).json(schedules);
  } catch (error) {
    console.error("Erreur getAllSchedules:", error);
    res.status(500).json({ message: "Erreur serveur." });
  }
};

// @desc    Mettre à jour l'horaire par défaut
// @route   PUT /api/schedules/default
// @access  Private (Admin)
exports.updateDefaultSchedule = async (req, res) => {
  try {
    const {
      name,
      startTime,
      endTime,
      lateGraceMinutes,
      absenceThresholdMinutes,
      workingDays,
      defaultBreakMinutes,
      maxBreakMinutes,
      description,
    } = req.body;

    let schedule = await WorkSchedule.findOne({ isDefault: true });
    if (!schedule) {
      schedule = new WorkSchedule({ isDefault: true });
    }

    const previousValue = schedule.toObject();

    if (name) schedule.name = name;
    if (startTime) schedule.startTime = startTime;
    if (endTime) schedule.endTime = endTime;
    if (lateGraceMinutes !== undefined) schedule.lateGraceMinutes = Number(lateGraceMinutes);
    if (absenceThresholdMinutes !== undefined) schedule.absenceThresholdMinutes = Number(absenceThresholdMinutes);
    if (workingDays) schedule.workingDays = workingDays;
    if (defaultBreakMinutes !== undefined) schedule.defaultBreakMinutes = Number(defaultBreakMinutes);
    if (maxBreakMinutes !== undefined) schedule.maxBreakMinutes = Number(maxBreakMinutes);
    if (description !== undefined) schedule.description = description;

    await schedule.save();

    // Audit Log
    await AuditLog.create({
      action: "HORAIRE_ENTREPRISE_MODIFIE",
      performedBy: req.user._id,
      source: "ADMIN_PANEL",
      previousValue,
      newValue: schedule.toObject(),
      reason: "Modification de la configuration des horaires de travail de l'entreprise",
    });

    res.status(200).json({
      message: "Configuration des horaires mise à jour avec succès.",
      schedule,
    });
  } catch (error) {
    console.error("Erreur updateDefaultSchedule:", error);
    res.status(500).json({ message: "Erreur serveur lors de la mise à jour des horaires." });
  }
};
