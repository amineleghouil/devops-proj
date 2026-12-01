const Employee = require("../models/Employee");
const Position = require("../models/Position");
const Department = require("../models/Department");
const User = require("../models/User");
const { sendAccountInvitationEmail } = require("../utils/emailService");

const getEmployees = async (req, res) => {
  try {
    const { search = "", departement = "", statut = "" } = req.query;
    const filter = {};

    // Si le compte est de rôle employé, il ne peut voir que sa propre fiche
    if (req.user && req.user.role === "employe") {
      if (!req.user.employee) {
        return res.status(200).json([]);
      }
      filter._id = req.user.employee;
    }

    if (search) {
      filter.$or = [
        { nom: { $regex: search, $options: "i" } },
        { prenom: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { matricule: { $regex: search, $options: "i" } },
      ];
    }
    if (departement) filter.departement = departement;
    if (statut) filter.statut = statut;

    // Règle formelle : Ne jamais inclure les administrateurs dans la liste des collaborateurs
    const adminUsers = await User.find({ role: "admin" }).select("email employee");
    const adminEmails = adminUsers.map((a) => a.email.toLowerCase());
    const adminEmpIds = adminUsers.filter((a) => a.employee).map((a) => a.employee);
    filter.email = { ...(filter.email ? { $eq: filter.email } : {}), $nin: adminEmails };
    if (adminEmpIds.length > 0) {
      filter._id = { ...(filter._id ? { $eq: filter._id } : {}), $nin: adminEmpIds };
    }

    const employees = await Employee.find(filter)
      .populate("position", "title department status")
      .sort({ createdAt: -1 });

    // Récupération des comptes utilisateurs associés
    const employeeIds = employees.map((e) => e._id);
    const userAccounts = await User.find({
      employee: { $in: employeeIds },
    }).select("_id email role status employee createdAt");

    const userMap = {};
    userAccounts.forEach((u) => {
      if (u.employee) userMap[u.employee.toString()] = u;
    });

    const employeesWithUser = employees.map((emp) => {
      const empObj = emp.toObject();
      empObj.userAccount = userMap[emp._id.toString()] || null;
      return empObj;
    });

    res.status(200).json(employeesWithUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getEmployeeById = async (req, res) => {
  try {
    // Si l'utilisateur est un employé, vérification d'accès à son propre dossier
    if (req.user && req.user.role === "employe") {
      if (!req.user.employee || req.user.employee.toString() !== req.params.id) {
        return res.status(403).json({
          message: "Accès refusé. Vous ne pouvez consulter que votre propre dossier.",
        });
      }
    }

    const employee = await Employee.findById(req.params.id).populate("position");
    if (!employee) {
      return res.status(404).json({ message: "Employé introuvable" });
    }
    const userAccount = await User.findOne({ employee: employee._id }).select(
      "_id email role status createdAt"
    );
    const empObj = employee.toObject();
    empObj.userAccount = userAccount;
    res.status(200).json(empObj);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createEmployee = async (req, res) => {
  try {
    const {
      matricule,
      nom,
      prenom,
      email,
      telephone,
      adresse,
      position: positionId,
      poste,
      departement,
      typeContrat,
      dateEmbauche,
      salaire,
      statut,
      sendInvitation = true,
      role = "employe",
    } = req.body;

    // Règle formelle : Ne pas ajouter l'admin en tant que collaborateur
    if (role === "admin") {
      return res.status(400).json({
        message: "Impossible d'ajouter un administrateur en tant qu'employé/collaborateur. L'administrateur supervise le système et peut diriger un département sans être employé.",
      });
    }

    const adminUser = await User.findOne({
      email: email?.toLowerCase(),
      role: "admin",
    });
    if (adminUser) {
      return res.status(400).json({
        message: "Impossible d'ajouter un administrateur en tant que collaborateur. Cette adresse e-mail appartient déjà au compte Administrateur.",
      });
    }

    const existing = await Employee.findOne({
      $or: [
        { email: email?.toLowerCase() },
        { matricule: matricule?.toUpperCase() },
      ],
    });

    if (existing) {
      return res.status(409).json({
        message: "L'email ou le matricule existe déjà",
      });
    }

    let resolvedPoste = poste || "";
    let resolvedDept = departement || "";
    let assignedPos = null;

    if (positionId) {
      assignedPos = await Position.findById(positionId).populate("department");
      if (!assignedPos) {
        return res.status(400).json({ message: "Le poste choisi n'existe pas." });
      }
      if (assignedPos.employee || assignedPos.status === "OCCUPIED") {
        return res.status(409).json({
          message: "Ce poste est déjà occupé par un autre employé. Un poste ne peut accueillir qu'un seul employé.",
        });
      }
      resolvedPoste = assignedPos.title;
      resolvedDept = assignedPos.department?.name || "";
    }

    const employee = await Employee.create({
      matricule,
      nom,
      prenom,
      email,
      telephone,
      adresse,
      position: positionId || null,
      poste: resolvedPoste,
      departement: resolvedDept,
      typeContrat,
      dateEmbauche,
      salaire,
      statut: statut || "Actif",
    });

    // Mettre à jour le poste pour le marquer OCCUPIED et lui lier l'employé
    if (assignedPos) {
      assignedPos.employee = employee._id;
      assignedPos.status = "OCCUPIED";
      assignedPos.isOpen = false;
      assignedPos.openings = 0;
      await assignedPos.save();
    }

    let createdUser = null;
    let activationUrl = null;

    const shouldSendInvitation = sendInvitation === true || sendInvitation === "true";
    if (shouldSendInvitation) {
      let user = await User.findOne({
        $or: [
          { email: employee.email.toLowerCase() },
          { employee: employee._id },
        ],
      });

      if (!user) {
        user = new User({
          name: `${employee.prenom} ${employee.nom}`,
          email: employee.email.toLowerCase(),
          role: role || "employe",
          status: "pending",
          employee: employee._id,
        });
      } else {
        user.employee = employee._id;
        user.name = `${employee.prenom} ${employee.nom}`;
        if (role) user.role = role;
      }

      if (user.status !== "active") {
        user.status = "pending";
        const rawToken = user.createActivationToken();
        await user.save();

        const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
        activationUrl = `${clientUrl}/activate/${rawToken}`;

        const emailResult = await sendAccountInvitationEmail({
          to: user.email,
          name: user.name,
          activationUrl,
          expiresHours: 48,
        });

        createdUser = {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        };

        return res.status(201).json({
          message: "Collaborateur ajouté avec succès. Une invitation sécurisée a été transmise à son adresse e-mail.",
          employee,
          userAccount: createdUser,
          isRealEmailSent: emailResult.isRealEmailSent,
        });
      } else {
        await user.save();
        createdUser = {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
        };
      }
    }

    res.status(201).json({
      message: "Employé ajouté avec succès.",
      employee,
      userAccount: createdUser,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Conflit d'unicité : un employé ne peut occuper qu'un seul poste.",
      });
    }
    res.status(400).json({ message: error.message });
  }
};

const updateEmployee = async (req, res) => {
  try {
    const currentEmp = await Employee.findById(req.params.id);
    if (!currentEmp) {
      return res.status(404).json({ message: "Employé introuvable" });
    }

    if (currentEmp) {
      if (req.body.email) {
        const adminUser = await User.findOne({
          email: req.body.email.toLowerCase(),
          role: "admin",
        });
        if (adminUser) {
          return res.status(400).json({
            message: "Impossible d'affecter l'adresse email d'un administrateur à un collaborateur.",
          });
        }
      }
    }

    const duplicate = await Employee.findOne({
      _id: { $ne: req.params.id },
      $or: [
        { email: req.body.email?.toLowerCase() },
        { matricule: req.body.matricule?.toUpperCase() },
      ],
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Email ou matricule déjà utilisé",
      });
    }

    const oldPosId = currentEmp.position ? String(currentEmp.position) : null;
    let newPosId = oldPosId;

    if (req.body.position !== undefined) {
      newPosId = req.body.position ? String(req.body.position) : null;

      if (newPosId && newPosId !== oldPosId) {
        const targetPos = await Position.findById(newPosId).populate("department");
        if (!targetPos) {
          return res.status(400).json({ message: "Le poste choisi n'existe pas." });
        }
        if (targetPos.employee && String(targetPos.employee) !== String(currentEmp._id)) {
          return res.status(409).json({
            message: "Ce poste est déjà occupé par un autre employé.",
          });
        }
        req.body.poste = targetPos.title;
        req.body.departement = targetPos.department?.name || "";
      } else if (!newPosId && oldPosId) {
        req.body.poste = "";
        req.body.departement = "";
      }
    }

    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    // Synchronisation de la libération de l'ancien poste si changé
    if (oldPosId && oldPosId !== newPosId) {
      await Position.findByIdAndUpdate(oldPosId, {
        employee: null,
        status: "OPEN",
        isOpen: true,
        openings: 1,
      });
    }

    // Synchronisation de l'affectation du nouveau poste
    if (newPosId && newPosId !== oldPosId) {
      await Position.findByIdAndUpdate(newPosId, {
        employee: employee._id,
        status: "OCCUPIED",
        isOpen: false,
        openings: 0,
      });
    }

    // Règle Métier : Départ / Désactivation logique (statut = "Inactif")
    // Conserve le document Employee et tout son historique (pointages, absences, évaluations),
    // mais libère le poste qu'il occupait (qui redevient OPEN) et retire sa fonction de chef de département (qui passe à Sans chef).
    if (req.body.statut === "Inactif") {
      // 1. Libérer le poste (conservé et rouvert au recrutement)
      if (employee.position) {
        await Position.findByIdAndUpdate(employee.position, {
          employee: null,
          status: "OPEN",
          isOpen: true,
          openings: 1,
        });
        employee.position = null;
        employee.poste = "";
        await employee.save();
      }

      // 2. Libérer la fonction de chef de département (le département est conservé et passe à "Sans chef")
      await Department.updateMany(
        { manager: employee._id },
        { $set: { manager: null } }
      );
    }

    // Synchronisation avec le compte utilisateur rattaché
    const linkedUser = await User.findOne({ employee: employee._id });
    if (linkedUser) {
      if (req.body.email && req.body.email.toLowerCase() !== linkedUser.email) {
        linkedUser.email = req.body.email.toLowerCase();
      }
      if (req.body.nom || req.body.prenom) {
        linkedUser.name = `${employee.prenom} ${employee.nom}`;
      }

      if (req.body.statut === "Inactif" && linkedUser.status === "active") {
        linkedUser.status = "suspended";
      }

      await linkedUser.save();
    }

    res.status(200).json({
      message: "Employé modifié avec succès",
      employee,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Conflit d'unicité : un employé ne peut occuper qu'un seul poste.",
      });
    }
    res.status(400).json({ message: error.message });
  }
};

const deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findByIdAndDelete(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: "Employé introuvable" });
    }

    // Scénario 1 & 3 : Libérer tout poste occupé par cet employé (le poste est CONSERVÉ et redevient OPEN)
    await Position.updateMany(
      { employee: employee._id },
      { $set: { employee: null, status: "OPEN", isOpen: true, openings: 1 } }
    );

    // Scénario 2 & 3 : Libérer la fonction de chef de département (le département est CONSERVÉ et passe à "Sans chef")
    await Department.updateMany(
      { manager: employee._id },
      { $set: { manager: null } }
    );

    // Suppression du compte utilisateur d'accès lié
    await User.deleteMany({ employee: employee._id });

    res.status(200).json({
      message: "Employé supprimé avec succès. Le poste a été libéré (ouvert au recrutement) et le département conservé.",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
