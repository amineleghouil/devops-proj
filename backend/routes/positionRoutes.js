const express = require("express");
const {
  getPositions,
  getPublicOpenPositions,
  createPosition,
  updatePosition,
  assignEmployee,
  releasePosition,
  deletePosition,
} = require("../controllers/positionController");

const { protect, adminOnly, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// Règle 5 : Consultation publique des postes (ouverts et occupés selon informations autorisées)
// GET /api/positions/public (alias pour postes ouverts)
router.get("/public", getPublicOpenPositions);

// GET /api/positions (supporte ?status=OPEN et ?status=OCCUPIED)
router.get("/", optionalAuth, getPositions);

// Opérations de gestion réservées exclusivement à l'administrateur
router.post("/", protect, adminOnly, createPosition);
router.put("/:id", protect, adminOnly, updatePosition);
router.put("/:id/assign", protect, adminOnly, assignEmployee);
router.put("/:id/release", protect, adminOnly, releasePosition);
router.delete("/:id", protect, adminOnly, deletePosition);

module.exports = router;
