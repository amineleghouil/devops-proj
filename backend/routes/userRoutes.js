const express = require("express");
const {
  getUsers,
  inviteEmployeeUser,
  resendInvitation,
  toggleUserStatus,
  deleteUser,
} = require("../controllers/userController");

const { protect, adminOnly } = require("../middleware/authMiddleware");
const User = require("../models/User");

const router = express.Router();

router.get("/", protect, adminOnly, getUsers);
router.post("/invite", protect, adminOnly, inviteEmployeeUser);
router.post("/employee", protect, adminOnly, inviteEmployeeUser); // compatibilité
router.post("/:id/resend-invite", protect, adminOnly, resendInvitation);
router.patch("/:id/status", protect, adminOnly, toggleUserStatus);
router.delete("/:id", protect, adminOnly, deleteUser);

// Notifications internes (décisions RH) pour l'employé connecté
router.get("/me/notifications", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("notifications");
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
    const sorted = (user.notifications || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(sorted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Marquer une notification comme lue
router.patch("/me/notifications/:notifId/lu", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "Utilisateur introuvable" });
    const notif = user.notifications.id(req.params.notifId);
    if (!notif) return res.status(404).json({ message: "Notification introuvable" });
    notif.lu = true;
    await user.save();
    res.json({ message: "Notification marquée comme lue" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;