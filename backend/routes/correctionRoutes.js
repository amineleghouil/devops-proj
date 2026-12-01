const express = require("express");
const router = express.Router();
const {
  createCorrectionRequest,
  getMyCorrectionRequests,
  getAllCorrectionRequests,
  reviewCorrectionRequest,
} = require("../controllers/correctionController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// Routes Employé
router.post("/", protect, createCorrectionRequest);
router.get("/me", protect, getMyCorrectionRequests);

// Routes Administrateur RH
router.get("/", protect, adminOnly, getAllCorrectionRequests);
router.put("/:id/review", protect, adminOnly, reviewCorrectionRequest);

module.exports = router;
