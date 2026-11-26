const Position = require("../models/Position");
const Department = require("../models/Department");
const Employee = require("../models/Employee");

const toList = (v) =>
  (Array.isArray(v) ? v : String(v || "").split(","))
    .map((s) => String(s).trim())
    .filter(Boolean);

// Filtrage des champs modifiables
const sanitize = (b) => {
  const data = {};
  if (b.title !== undefined) data.title = String(b.title).trim();
  if (b.department !== undefined) data.department = b.department;
  if (b.description !== undefined) data.description = String(b.description).trim();
  if (b.requirements !== undefined) data.requirements = toList(b.requirements);
  if (b.minimumSalary !== undefined) data.minimumSalary = Math.max(0, Number(b.minimumSalary) || 0);
  if (b.maximumSalary !== undefined) data.maximumSalary = Math.max(0, Number(b.maximumSalary) || 0);
  if (b.active !== undefined) data.active = Boolean(b.active);
  if (b.employee !== undefined) data.employee = b.employee || null;
  if (b.status !== undefined) {
    if (["OPEN", "OCCUPIED"].includes(b.status)) {
      data.status = b.status;
    }
  }
  return data;
};

// Validation des règles métier
const validate = async (p) => {
  if (!p.title) return "L'intitulé du poste est obligatoire.";
  if (!p.department || !(await Department.exists({ _id: p.department }))) {
    return "Le département choisi n'existe pas.";
  }
  if (p.minimumSalary < 0 || p.maximumSalary < 0) {
    return "Les salaires doivent être positifs.";
  }
  if (p.maximumSalary > 0 && p.maximumSalary < p.minimumSalary) {
    return "Le salaire maximum doit être supérieur ou égal au salaire minimum.";
  }
  return null;
};

// Champs autorisés pour les employés selon la visibilité publique vs admin
const EMPLOYEE_PUBLIC_FIELDS = "nom prenom";
const EMPLOYEE_ADMIN_FIELDS = "matricule nom prenom email telephone statut";

// GET /api/positions
// Supporte: ?status=OPEN | ?status=OCCUPIED | ?department=ID | ?search=...
// Visiteurs : informations publiques autorisées uniquement
// Administrateurs : vue complète avec gestion des affectations
const getPositions = async (req, res) => {
  try {
    const isAdmin = req.user && req.user.role === "admin";
    const { status, department, search } = req.query;

    const query = {};
    if (!isAdmin) {
      query.active = true;
    }

    if (status && ["OPEN", "OCCUPIED"].includes(status.toUpperCase())) {
      query.status = status.toUpperCase();
    }

    if (department && department !== "all") {
      query.department = department;
    }

    if (search) {
      query.title = { $regex: search.trim(), $options: "i" };
    }

    const employeeFields = isAdmin ? EMPLOYEE_ADMIN_FIELDS : EMPLOYEE_PUBLIC_FIELDS;

    const positions = await Position.find(query)
      .populate("department", "name")
      .populate("employee", employeeFields)
      .sort({ createdAt: -1 })
      .lean();

    // Rétrocompatibilité et formatage unifié
    const result = positions.map((p) => {
      const isOccupied = p.status === "OCCUPIED" || Boolean(p.employee);
      const employeesList = p.employee ? [p.employee] : [];

      if (!isAdmin) {
        return {
          _id: p._id,
          title: p.title,
          department: p.department,
          description: p.description,
          requirements: p.requirements,
          minimumSalary: p.minimumSalary,
          maximumSalary: p.maximumSalary,
          status: p.status,
          isOpen: !isOccupied,
          openings: isOccupied ? 0 : 1,
          employee: p.employee
            ? {
                _id: p.employee._id,
                nom: p.employee.nom,
                prenom: p.employee.prenom,
              }
            : null,
          employees: p.employee
            ? [
                {
                  _id: p.employee._id,
                  nom: p.employee.nom,
                  prenom: p.employee.prenom,
                },
              ]
            : [],
          employeesCount: isOccupied ? 1 : 0,
          createdAt: p.createdAt,
        };
      }

      // Vue complète pour l'administrateur
      return {
        ...p,
        employees: employeesList,
        employeesCount: employeesList.length,
        isOpen: !isOccupied,
        openings: isOccupied ? 0 : 1,
      };
    });

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/positions/public (ouvert aux visiteurs)
const getPublicOpenPositions = async (req, res) => {
  req.query.status = "OPEN";
  return getPositions(req, res);
};

// POST /api/positions (Admin uniquement)
const createPosition = async (req, res) => {
  try {
    const data = sanitize(req.body);
    const draft = {
      minimumSalary: 0,
      maximumSalary: 0,
      status: "OPEN",
      employee: null,
      active: true,
      ...data,
    };

    const problem = await validate(draft);
    if (problem) return res.status(400).json({ message: problem });

    // Si un employé est désigné dès la création
    if (draft.employee) {
      const emp = await Employee.findById(draft.employee);
      if (!emp) return res.status(400).json({ message: "L'employé choisi n'existe pas." });

      // Vérifier que l'employé n'occupe pas déjà un autre poste
      const existingPos = await Position.findOne({ employee: draft.employee });
      if (existingPos) {
        return res.status(409).json({
          message: `Cet employé occupe déjà le poste "${existingPos.title}". Un employé ne peut occuper qu'un seul poste à la fois.`,
        });
      }

      draft.status = "OCCUPIED";
      draft.isOpen = false;
      draft.openings = 0;
    } else {
      draft.status = "OPEN";
      draft.isOpen = true;
      draft.openings = 1;
    }

    const position = await Position.create(draft);

    // Mettre à jour la référence sur l'employé si affecté
    if (draft.employee) {
      await Employee.findByIdAndUpdate(draft.employee, {
        position: position._id,
      });
      // Déclencher le hook save pour mettre à jour poste et departement
      const empToSave = await Employee.findById(draft.employee);
      if (empToSave) await empToSave.save();
    }

    const populated = await Position.findById(position._id)
      .populate("department", "name")
      .populate("employee", EMPLOYEE_ADMIN_FIELDS);

    res.status(201).json({ message: "Poste créé avec succès", position: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Conflit d'unicité : un employé ne peut occuper qu'un seul poste.",
      });
    }
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/positions/:id (Admin uniquement)
const updatePosition = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) return res.status(404).json({ message: "Poste introuvable." });

    const data = sanitize(req.body);
    const oldEmployeeId = position.employee ? String(position.employee) : null;
    let newEmployeeId = data.employee !== undefined ? (data.employee ? String(data.employee) : null) : oldEmployeeId;

    // Si status est explicitement envoyé comme "OPEN", on libère l'employé
    if (data.status === "OPEN") {
      newEmployeeId = null;
    }

    // Gestion de la modification d'affectation
    if (newEmployeeId && newEmployeeId !== oldEmployeeId) {
      const emp = await Employee.findById(newEmployeeId);
      if (!emp) return res.status(400).json({ message: "L'employé choisi n'existe pas." });

      // Vérifier que l'employé n'occupe pas déjà un autre poste
      const otherPos = await Position.findOne({
        employee: newEmployeeId,
        _id: { $ne: position._id },
      });
      if (otherPos) {
        return res.status(409).json({
          message: `Cet employé occupe déjà le poste "${otherPos.title}". Veuillez d'abord le libérer de son poste actuel.`,
        });
      }
    }

    // Mise à jour des propriétés de la position
    position.set(data);
    position.employee = newEmployeeId || null;
    if (newEmployeeId) {
      position.status = "OCCUPIED";
      position.isOpen = false;
      position.openings = 0;
    } else {
      position.status = "OPEN";
      position.isOpen = true;
      position.openings = 1;
    }

    const problem = await validate(position);
    if (problem) return res.status(400).json({ message: problem });

    await position.save();

    // Synchronisation bidirectionnelle avec le modèle Employee :
    // 1. Si un ancien employé a été libéré
    if (oldEmployeeId && oldEmployeeId !== newEmployeeId) {
      const oldEmp = await Employee.findById(oldEmployeeId);
      if (oldEmp && String(oldEmp.position) === String(position._id)) {
        oldEmp.position = null;
        oldEmp.poste = "";
        oldEmp.departement = "";
        await oldEmp.save();
      }
    }

    // 2. Si un nouvel employé est affecté
    if (newEmployeeId) {
      const newEmp = await Employee.findById(newEmployeeId);
      if (newEmp) {
        newEmp.position = position._id;
        await newEmp.save();
      }
    }

    const populated = await Position.findById(position._id)
      .populate("department", "name")
      .populate("employee", EMPLOYEE_ADMIN_FIELDS);

    res.json({ message: "Poste modifié avec succès", position: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Conflit d'unicité : un employé ne peut occuper qu'un seul poste.",
      });
    }
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/positions/:id/assign (Admin uniquement)
// Affecte un employé ou libère le poste
const assignEmployee = async (req, res) => {
  try {
    const { employeeId } = req.body;
    req.body = { employee: employeeId || null };
    return updatePosition(req, res);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// PUT /api/positions/:id/release (Admin uniquement)
// Libère un poste occupé pour le rendre ouvert au recrutement
const releasePosition = async (req, res) => {
  try {
    req.body = { employee: null, status: "OPEN" };
    return updatePosition(req, res);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// DELETE /api/positions/:id (Admin uniquement)
const deletePosition = async (req, res) => {
  try {
    const position = await Position.findById(req.params.id);
    if (!position) return res.status(404).json({ message: "Poste introuvable." });

    // Règle 6 : Empêcher la suppression d'un poste lorsqu'elle compromet des affectations existantes
    const hasEmployee = position.employee || position.status === "OCCUPIED";
    const employeeCount = await Employee.countDocuments({ position: req.params.id });

    if (hasEmployee || employeeCount > 0) {
      return res.status(409).json({
        message: "Suppression impossible : ce poste est actuellement occupé par un employé. Veuillez d'abord libérer le poste avant de le supprimer.",
      });
    }

    await Position.findByIdAndDelete(req.params.id);
    res.json({ message: "Poste supprimé avec succès." });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
  getPositions,
  getPublicOpenPositions,
  createPosition,
  updatePosition,
  assignEmployee,
  releasePosition,
  deletePosition,
};
