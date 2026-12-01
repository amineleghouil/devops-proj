const express = require("express");
const {
  getDepartments,
  getPublicDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} = require("../controllers/departmentController");

const { protect, adminOnly, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// Règle 5 : Consultation accessible à tous (visiteurs, utilisateurs connectés, admins)
// GET /api/departments/public (alias explicite)
router.get("/public", getPublicDepartments);

// GET /api/departments (avec optionalAuth : vue publique si visiteur, vue complète si admin)
router.get("/", optionalAuth, getDepartments);

// Opérations d'administration protégées par authentification et rôle administrateur côté backend
router.post("/", protect, adminOnly, createDepartment);
router.put("/:id", protect, adminOnly, updateDepartment);
router.delete("/:id", protect, adminOnly, deleteDepartment);

module.exports = router;
