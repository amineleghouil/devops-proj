
const jwt = require("jsonwebtoken");
const { generateToken } = require("../../controllers/authController");

describe("Test unitaire - génération JWT", () => {
  beforeAll(() => {
    process.env.JWT_SECRET = "secret-test-jest";
  });

  test("génère un token JWT sous forme de chaîne", () => {
    const user = {
      _id: "671234567890123456789012",
      role: "employee",
      status: "active",
    };

    const token = generateToken(user);

    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(0);
  });

  test("contient l'identifiant, le rôle et le statut attendus", () => {
    const user = {
      _id: "671234567890123456789012",
      role: "employee",
      status: "active",
    };

    const token = generateToken(user);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    expect(decoded.id).toBe(user._id);
    expect(decoded.role).toBe(user.role);
    expect(decoded.status).toBe(user.status);
  });

  test("expire après sept jours", () => {
    const user = {
      _id: "671234567890123456789012",
      role: "admin",
      status: "active",
    };

    const token = generateToken(user);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    expect(decoded.exp - decoded.iat).toBe(7 * 24 * 60 * 60);
  });
});
