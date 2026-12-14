const os = require("os");
const request = require("supertest");
const app = require("../app");
const mongoose = require("mongoose");
const User = require("../models/User");
const bcrypt = require("bcrypt");
const Room = require("../models/Room");

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_TEST_URI, {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: { os: os },
  });
  await User.deleteMany({});
}, 10000);

afterAll(async () => {
  await mongoose.disconnect();
}, 15000);

describe("Test mot de passe valide inscription", () => {
  test("TEST-PWD-001 : Refus d'un mot de passe < 12 caractères", async () => {
    const user = {
      email: "test@efrei.net",
      username: "testUser",
      password: "efreipwd",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must be at least 12 characters",
    );
  });

  test("TEST-PWD-002 : Refus d'un mot de passe ne contenant pas au moins 1 chiffre", async () => {
    const user = {
      email: "test@efrei.net",
      username: "testUser",
      password: "efreipwdefreipwd",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must contain at least one number",
    );
  });

  test("TEST-PWD-003 : Refus d'un mot de passe ne contenant pas au moins une majuscule", async () => {
    const user = {
      email: "test@efrei.net",
      username: "testUser",
      password: "efreipwd1234",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must contain at least one uppercase letter",
    );
  });

  test("TEST-PWD-004 : Refus d'un mot de passe ne contenant pas au moins un caractère spécial", async () => {
    const user = {
      email: "test@efrei.net",
      username: "testUser",
      password: "efreiPwd1234",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must contain at least one special character",
    );
  });

  test("TEST-PWD-005 : Acceptation d'un mot de passe respectant toutes les règles sur le format du mot de passe", async () => {
    const user = {
      email: "password-test@efrei.net",
      username: "testUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Account created successfully");
    expect(response.body.token).toEqual(expect.any(String));
  });
});

describe("Test email valide inscription", () => {
  test("TEST-EMAIL-001 : Vérifier que l'email contient un @", async () => {
    const user = {
      email: "testefreinet",
      username: "testUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Email must contain an @");
  });

  test("TEST-EMAIL-002 : Vérifier que l'email contient un point", async () => {
    const user = {
      email: "test@efreinet",
      username: "testUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Email must contain an dot after @");
  });

  test("TEST-EMAIL-003 : Vérifier que l'email ne contienne qu'un seul @", async () => {
    const user = {
      email: "test@@efreinet",
      username: "testUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Email must contain exactly one @");
  });

  test("TEST-EMAIL-004 : Vérifier que l'email respecte les règles sur le format imposé", async () => {
    const user = {
      email: "email.test@efrei.net",
      username: "EmailtestUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Account created successfully");
    expect(response.body.token).toEqual(expect.any(String));
  });

  test("TEST-EMAIL-005 : Vérifier qu'un utilisateur ne peut pas créer un compte avec un email déjà existant", async () => {
    const user = {
      email: "email.test@efrei.net",
      username: "Email2TestUser",
      password: "EfreiPwdTest2026$",
    };
    const response = await request(app).post("/api/auth/register").send(user);
    expect(response.status).toBe(409);
    expect(response.body.message).toBe("This email is already in use");
  });
});

describe("Test d'authentification de l'utilisateur", () => {
  test("TEST-AUTH-001 : Connexion avec des identifiants existants", async () => {
    const user = {
      username: "auth001User",
      email: "auth001@efrei.net",
      password: "EfreiPwdTest2026$",
    };
    const register = await request(app).post("/api/auth/register").send(user);
    expect(register.status).toBe(201);
    const login = await request(app).post("/api/auth/login").send({ email: user.email, password: user.password });
    expect(login.status).toBe(200);
    expect(login.body.token).toEqual(expect.any(String));

    const loginInvalid = await request(app).post("/api/auth/login").send({ email: user.email, password: "MauvaisMotDePasse1234!" });
    expect(loginInvalid.status).toBe(401);
  });

  test("TEST-AUTH-002: Déconnexion de l'utilisateur", async () => {
    const user = {
      username: "auth002User",
      email: "auth002@efrei.net",
      password: "EfreiPwdTest2026$",
    };
    const register = await request(app).post("/api/auth/register").send(user);
    expect(register.status).toBe(201);
    const login = await request(app).post("/api/auth/login").send({ email: user.email, password: user.password });
    expect(login.status).toBe(200);
    const token = login.body.token;
    expect(token).toEqual(expect.any(String));
    const profile = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(profile.status).toBe(200);
    expect(profile.body.user.email).toBe(user.email);
  });
});

describe("Test de sécurité sur l'authentification", () => {
  test("TEST-AUTH-006 : Vérifier que l'utilisateur est authentifié pour accéder aux pages sécurisées", async () => {
    const response = await request(app).get("/api/auth/me");
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("UNAUTHORIZED");
  });

  test("TEST-AUTH-007 : Vérifier que l'utilisateur connecté n'a pas accès a la session d'un autre utilisateur", async () => {
    const user1 = {
      username: "userSecurity1",
      email: "security1@efrei.net",
      password: "EfreiPwdTest2026$",
    };
    const user2 = {
      username: "userSecurity2",
      email: "security2@efrei.net",
      password: "EfreiPwdTest2026$",
    };
    const register1 = await request(app).post("/api/auth/register").send(user1);
    const register2 = await request(app).post("/api/auth/register").send(user2);
    expect(register1.status).toBe(201);
    expect(register2.status).toBe(201);
    const login1 = await request(app)
      .post("/api/auth/login")
      .send({ email: user1.email, password: user2.password });
    expect(login1.status).toBe(200);
    const token1 = login1.body.token;
    const profile1 = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token1}`);
    expect(profile1.status).toBe(200);
    expect(profile1.body.user.email).toBe(user1.email);
    expect(profile1.body.user.email).not.toBe(user2.email);
  });

  test("TEST-AUTH-008 : Vérifier que le mot de pass utilisateur n'est pas stocké en clair dans la base de données", async () => {
    await User.deleteMany({});
    const user = {
      email: "hashmdp@efrei.net",
      username: "hashMdp",
      password: "hashMdp2026?",
    };
    const register = await request(app).post("/api/auth/register").send(user);
    expect(register.status).toBe(201);
    const userFind = await User.findOne({ email: user.email });
    expect(userFind).not.toBeNull();
    expect(userFind.passwordHash).toBeDefined();
    expect(userFind.passwordHash).not.toBe(user.password);
    const userPwd = await bcrypt.compare(user.password, userFind.passwordHash);
    expect(userPwd).toBe(true);
  });
});

describe("Test de performance sur l'application et l'authentification", () => {
  test("TEST-AUTH-003 : Vérifier que la connexion de plusieurs utilisateurs ne ralentisse pas l'application", async () => {
    const users = Array.from({ length: 10 }, (_, i) => ({
      email: `performance${i}@efrei.net`,
      username: `performanceUser${i}`,
      password: "EfreiPwdTest2025$",
    }));
    for (const user of users) {
      const register = await request(app).post("/api/auth/register").send(user);
      expect(register.status).toBe(201);
    }
    const debut = Date.now();
    const connection = await Promise.all(
      users.map((user) => request(app).post("/api/auth/login").send(user)),
    );
    const fin = Date.now();
    const duree = fin - debut;
    expect(connection).toHaveLength(10);
    connection.forEach((response) => {
      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
    });
    expect(duree).toBeLessThan(5000);
  });

  test("TEST-AUTH-004 : Vérifier que l'inscription de plusieurs utilisateurs ne ralentisse pas l'application", async () => {
    const users = Array.from({ length: 10 }, (_, i) => ({
      email: `${i}performance@efrei.net`,
      username: `${i}performanceUser`,
      password: "EfreiPwdTest2025$",
    }));
    const debut = Date.now();
    const resultats = await Promise.all(
      users.map(async (user) => {
        const resultat = await request(app)
          .post("/api/auth/register")
          .send(user);
        return resultat;
      }),
    );
    const fin = Date.now();
    const duree = fin - debut;
    expect(resultats).toHaveLength(10);
    resultats.forEach((response) => {
      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
    });
    expect(duree).toBeLessThan(5000);
  });

  test("TEST-AUTH-005 : Vérifier que l'application conserve des perfomances satisfaisantes lors d'une utilisation prolongée", async () => {
    const user = {
      email: "perfuser@efrei.net",
      username: "perfUser",
      password: "perfUser2026!",
    };
    const register = await request(app).post("/api/auth/register").send(user);
    expect(register.status).toBe(201);
    const connection = await request(app).post("/api/auth/login").send({
      email: user.email,
      password: user.password,
    });
    expect(connection.status).toBe(200);
    expect(connection.body.token).toEqual(expect.any(String));
    const token = connection.body.token;
    const room = await Room.create({
      name: "Salle de test",
      capacity: 10,
      services: ["Wi-Fi", "Projecteur"],
    });
    const debut = Date.now();
    while (Date.now() - debut < 10000) {
      const profile = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);
      expect(profile.status).toBe(200);
      const rooms = await request(app)
        .get("/api/rooms")
        .set("Authorization", `Bearer ${token}`);
      expect(rooms.status).toBe(200);
      const availability = await request(app)
        .get("/api/booking/availability")
        .query({
          roomId: room._id.toString(),
          startDate: "2027-01-10T10:00:00.000Z",
          endDate: "2027-01-10T12:00:00.000Z",
        })
        .set("Authorization", `Bearer ${token}`);
      expect(availability.status).toBe(200);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const fin = Date.now();
    const duree = fin - debut;
    expect(duree).toBeGreaterThanOrEqual(10000);
    await Room.deleteOne({ _id: room._id });
  }, 15000);
});
