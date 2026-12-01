// Authentication middleware to protect routes and check for admin access
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Accès refusé. Token manquant.",
      });
    }
    const token = authorization.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "Utilisateur introuvable" });
    }

    // Vérification du statut du compte — un compte pending ou suspendu ne peut pas accéder
    if (user.status === "pending") {
      return res.status(403).json({
        message: "Votre compte est en attente d'activation. Veuillez vérifier votre boîte mail.",
        status: "pending",
      });
    }
    if (user.status === "suspended") {
      return res.status(403).json({
        message: "Votre compte a été suspendu. Veuillez contacter l'administration RH.",
        status: "suspended",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Token invalide ou expiré",
    });
  }
};

const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      message: "Accès réservé à l'administrateur",
    });
  }
  next();
};

// Middleware d'authentification optionnelle :
// Si un token valide est fourni, req.user est injecté (permettant d'adapter la réponse pour les admins).
// Si aucun token n'est fourni ou s'il est invalide, la requête continue sans erreur pour les visiteurs publics.
const optionalAuth = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    if (authorization && authorization.startsWith("Bearer ")) {
      const token = authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");
      if (user && user.status === "active") {
        req.user = user;
      }
    }
  } catch (error) {
    req.user = null;
  }
  next();
};

module.exports = { protect, adminOnly, optionalAuth };
