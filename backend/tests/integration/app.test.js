
require("dotenv").config();
const jwt = require("jsonwebtoken");

const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../../app");

beforeAll(async () => {
  // MongoDB driver workaround for Jest environments without dynamic imports (NODE-7832).
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 4000, runtimeAdapters: { os: require("node:os") } });
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe("Tests d'intégration - API Gestion RH", () => {
  test("GET / doit retourner un message de confirmation", async () => {
    const response = await request(app).get("/");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      message: "API Gestion RH MERN fonctionne",
    });
  });

  test("POST /api/auth/login doit refuser les champs manquants", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Email et mot de passe obligatoires"
    );
  });

  test("POST /api/auth/login doit refuser un utilisateur inexistant", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "utilisateur.inexistant.test@example.com",
        password: "MotDePasseTest123!",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe(
      "Email ou mot de passe incorrect"
    );
  });

  
  test("GET /api/auth/profile doit refuser une requête sans token", async () => {
    const response = await request(app).get("/api/auth/profile");

    expect(response.status).toBe(401);
  });


  
  test("GET /api/auth/profile doit refuser un token associé à un utilisateur inexistant", async () => {
    const token = jwt.sign(
      { id: "671234567890123456789012" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" }
    );

    const response = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Utilisateur introuvable");
  });

  
  test("POST /api/employees doit refuser la création sans token", async () => {
    const response = await request(app)
      .post("/api/employees")
      .send({
        name: "Employé Test",
        email: "employe.test@example.com",
      });

    expect(response.status).toBe(401);
  });



});
