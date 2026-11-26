const express = require("express");
const router = express.Router();
const {
  getCompanySettings,
  updateCompanySettings,
} = require("../controllers/companySettingsController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.get("/", protect, getCompanySettings);
router.put("/", protect, adminOnly, updateCompanySettings);

module.exports = router;
