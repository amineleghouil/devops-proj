const Department = require("../models/Department");
const Position = require("../models/Position");
const Employee = require("../models/Employee");
const User = require("../models/User");

const MANAGER_ADMIN_FIELDS = "matricule nom prenom email name role";
const MANAGER_PUBLIC_FIELDS = "nom prenom name";

// Champs autorisés uniquement
const sanitize = (b) => {
  const data = {};
  if (b.name !== undefined) data.name = String(b.name).trim();
  if (b.description !== undefined) data.description = String(b.description).trim();
  if (b.active !== undefined) data.active = Boolean(b.active);
  if (b.manager !== undefined) data.manager = b.manager || null;
  if (b.site !== undefined) data.site = String(b.site).trim();
  if (b.budgetAlloue !== undefined) data.budgetAlloue = String(b.budgetAlloue).trim();
  return data;
};

// Vérifie si le responsable existe (soit un employé, soit un utilisateur admin)
const managerExists = async (id) => {
  if (!id) return { exists: true, model: null };
  const isEmployee = await Employee.exists({ _id: id });
  if (isEmployee) return { exists: true, model: "Employee" };
  const isAdminUser = await User.exists({ _id: id, role: "admin" });
  if (isAdminUser) return { exists: true, model: "User" };
  return { exists: false, model: null };
};

// Vérifie si le responsable est un administrateur
// Un employé régulier ne peut diriger qu'un seul département et doit y occuper un poste.
// Un administrateur peut diriger plusieurs départements sans obligation d'y occuper un poste ni d'être employé.
const isManagerAdmin = async (managerId) => {
  if (!managerId) return false;

  // 1. L'ID est directement un compte utilisateur admin
  const userDirect = await User.findOne({ _id: managerId, role: "admin" });
  if (userDirect) return true;

  // 2. L'ID est un employé dont le compte utilisateur lié est admin
  const emp = await Employee.findById(managerId);
  if (emp) {
    const linkedUser = await User.findOne({
      $or: [{ employee: emp._id }, { email: emp.email.toLowerCase() }],
    });
    if (linkedUser && linkedUser.role === "admin") return true;
  }

  return false;
};

// Vérifie si un collaborateur occupe un poste rattaché au département spécifié
const hasPositionInDepartment = async (employeeId, departmentId, departmentName) => {
  if (!employeeId) return false;
  const emp = await Employee.findById(employeeId).populate("position");
  if (!emp || !emp.position) return false;

  const posDeptId = String(emp.position.department?._id || emp.position.department);
  if (departmentId && posDeptId === String(departmentId)) {
    return true;
  }
  if (departmentName && emp.departement?.toLowerCase() === departmentName.toLowerCase()) {
    return true;
  }
  return false;
};

// Calcul des statistiques par département
const computeStats = async () => {
  const [positions, counts] = await Promise.all([
    Position.find().select("department status isOpen active employee").lean(),
    Employee.aggregate([
      { $match: { position: { $ne: null } } },
      { $group: { _id: "$position", count: { $sum: 1 } } },
    ]),
  ]);

  const byPosition = new Map(counts.map((c) => [String(c._id), c.count]));
  const stats = new Map();

  for (const p of positions) {
    const key = String(p.department);
    const s = stats.get(key) || {
      effectif: 0,
      postesCount: 0,
      postesOuverts: 0,
      postesOccupes: 0,
    };
    s.postesCount += 1;
    s.effectif += byPosition.get(String(p._id)) || (p.employee ? 1 : 0);

    const isPosOpen = p.status === "OPEN" || (!p.employee && p.isOpen);
    if (isPosOpen && p.active !== false) {
      s.postesOuverts += 1;
    } else {
      s.postesOccupes += 1;
    }
    stats.set(key, s);
  }

  return stats;
};

const EMPTY_STATS = {
  effectif: 0,
  postesCount: 0,
  postesOuverts: 0,
  postesOccupes: 0,
};

const formatManager = (d) => {
  if (!d.manager) return null;
  const m = d.manager;
  const isUser = d.managerModel === "User" || m.role === "admin";
  return {
    _id: m._id,
    nom: m.nom || m.name || "",
    prenom: m.prenom || "",
    name: m.name || `${m.prenom || ""} ${m.nom || ""}`.trim(),
    email: m.email || "",
    matricule: m.matricule || null,
    role: m.role || (isUser ? "admin" : "employe"),
    isUser,
  };
};

const formatPublicManager = (d) => {
  if (!d.manager) return null;
  const m = d.manager;
  return {
    _id: m._id,
    nom: m.nom || m.name || "",
    prenom: m.prenom || "",
    name: m.name || `${m.prenom || ""} ${m.nom || ""}`.trim(),
  };
};

// Consultation des départements (Public pour visiteurs + vue enrichie pour admins)
const getDepartments = async (req, res) => {
  try {
    const isAdmin = req.user && req.user.role === "admin";
    const filter = isAdmin ? {} : { active: true };
    const populateFields = isAdmin ? MANAGER_ADMIN_FIELDS : MANAGER_PUBLIC_FIELDS;

    const [departments, stats] = await Promise.all([
      Department.find(filter)
        .populate("manager", populateFields)
        .sort({ name: 1 })
        .lean(),
      computeStats(),
    ]);

    const result = departments.map((d) => {
      const depStats = stats.get(String(d._id)) || EMPTY_STATS;
      if (isAdmin) {
        return {
          ...d,
          manager: formatManager(d),
          ...depStats,
        };
      }
      return {
        _id: d._id,
        name: d.name,
        description: d.description,
        site: d.site,
        active: d.active,
        manager: formatPublicManager(d),
        ...depStats,
      };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Route publique explicite (pour rétrocompatibilité)
const getPublicDepartments = async (req, res) => {
  return getDepartments(req, res);
};

// Création d'un département (Admin uniquement)
const createDepartment = async (req, res) => {
  try {
    const data = sanitize(req.body);
    if (!data.name) {
      return res.status(400).json({ message: "Le nom du département est obligatoire." });
    }

    if (await Department.exists({ name: data.name })) {
      return res.status(409).json({ message: "Ce département existe déjà." });
    }

    if (data.manager) {
      const check = await managerExists(data.manager);
      if (!check.exists) {
        return res.status(400).json({ message: "Le responsable choisi n'existe pas." });
      }
      data.managerModel = check.model;

      // Règle : Distinguer chef employé vs chef administrateur
      const isAdminManager = await isManagerAdmin(data.manager);
      if (!isAdminManager) {
        // 1. Un employé standard ne peut diriger qu'un seul département
        const existingDept = await Department.findOne({ manager: data.manager });
        if (existingDept) {
          return res.status(400).json({
            message: `Cet employé est déjà chef du département "${existingDept.name}". Un employé standard ne peut diriger qu'un seul département à la fois (seul un administrateur peut diriger plusieurs départements).`,
          });
        }

        // 2. Règle : Les chefs départements choisis doivent avoir une position dans ce département ou être admin
        const inDept = await hasPositionInDepartment(data.manager, null, data.name);
        if (!inDept) {
          return res.status(400).json({
            message: "Désignation refusée : le chef de département doit obligatoirement occuper un poste au sein de ce département (ou être administrateur).",
          });
        }
      }
    } else {
      data.manager = null;
      data.managerModel = "Employee";
    }

    const department = await Department.create(data);
    res.status(201).json({ message: "Département créé avec succès", department });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Modification d'un département (Admin uniquement)
const updateDepartment = async (req, res) => {
  try {
    const data = sanitize(req.body);
    if (data.name !== undefined && !data.name) {
      return res.status(400).json({ message: "Le nom du département est obligatoire." });
    }

    if (data.name) {
      const duplicate = await Department.exists({
        name: data.name,
        _id: { $ne: req.params.id },
      });
      if (duplicate) {
        return res.status(409).json({ message: "Ce département existe déjà." });
      }
    }

    if (data.manager) {
      const check = await managerExists(data.manager);
      if (!check.exists) {
        return res.status(400).json({ message: "Le responsable choisi n'existe pas." });
      }
      data.managerModel = check.model;

      // Règle : Distinguer chef employé vs chef administrateur
      const isAdminManager = await isManagerAdmin(data.manager);
      if (!isAdminManager) {
        // 1. Un employé standard ne peut diriger qu'un seul département
        const existingDept = await Department.findOne({
          manager: data.manager,
          _id: { $ne: req.params.id },
        });
        if (existingDept) {
          return res.status(400).json({
            message: `Cet employé est déjà chef du département "${existingDept.name}". Un employé standard ne peut diriger qu'un seul département à la fois (seul un administrateur peut diriger plusieurs départements).`,
          });
        }

        // 2. Règle : Les chefs départements choisis doivent avoir une position dans ce département ou être admin
        const inDept = await hasPositionInDepartment(data.manager, req.params.id, data.name);
        if (!inDept) {
          return res.status(400).json({
            message: "Désignation refusée : le chef de département doit obligatoirement occuper un poste au sein de ce département (ou être administrateur).",
          });
        }
      }
    } else if (data.manager === null || data.manager === "") {
      data.manager = null;
      data.managerModel = "Employee";
    }

    const department = await Department.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!department) {
      return res.status(404).json({ message: "Département introuvable." });
    }

    res.json({ message: "Département modifié avec succès", department });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Suppression d'un département (Admin uniquement)
const deleteDepartment = async (req, res) => {
  try {
    const postesCount = await Position.countDocuments({ department: req.params.id });
    if (postesCount > 0) {
      return res.status(409).json({
        message: `Suppression impossible : ${postesCount} poste(s) sont rattachés à ce département. Veuillez d'abord supprimer ou réaffecter ces postes.`,
      });
    }

    const department = await Department.findByIdAndDelete(req.params.id);
    if (!department) {
      return res.status(404).json({ message: "Département introuvable." });
    }

    res.json({ message: "Département supprimé avec succès." });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
  getDepartments,
  getPublicDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  isManagerAdmin,
  hasPositionInDepartment,
};
