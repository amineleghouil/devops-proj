const express = require("express");
const router = express.Router();
const {
  getDefaultSchedule,
  getAllSchedules,
  updateDefaultSchedule,
} = require("../controllers/scheduleController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.get("/default", protect, getDefaultSchedule);
router.get("/", protect, adminOnly, getAllSchedules);
router.put("/default", protect, adminOnly, updateDefaultSchedule);

module.exports = router;
