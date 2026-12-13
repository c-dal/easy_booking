const os = require("os");
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../app");
const Booking = require("../models/Booking");
const Room = require("../models/Room");
const User = require("../models/User");
const { generateToken } = require("../utils/jwt");

let user1;
let user2;
let room;
let booking1;
let booking2;
let token;

async function cleanFixtures() {
    await Booking.deleteMany({});
    await Room.deleteMany({ name: "Salle TEST-HISTORY" });
    await User.deleteMany({});
}

async function createManyBookings(count) {
    // On construit une réservation par jour de 10h à 11h UTC
    const bookings = Array.from({ length: count }, (_, index) => ({
        user_id: user1._id,
        room_id: room._id,
        start_date: new Date(Date.UTC(2027, 0, index + 1, 10)),
        end_date: new Date(Date.UTC(2027, 0, index + 1, 11)),
        status: "Confirmée",
    }));

    return Booking.insertMany(bookings);
}

beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_TEST_URI, {
        serverSelectionTimeoutMS: 5000,
        runtimeAdapters: { os },
    });
}, 10000);

beforeEach(async () => {
    await cleanFixtures();
    [user1, user2] = await User.create([
        {
            username: "testUser1",
            email: "testUser1@email.com",
            passwordHash: "test-password-hash",
        },
        {
            username: "testUser2",
            email: "testUser2@email.com",
            passwordHash: "test-password-hash",
        },
    ]);
    token = generateToken(user1);
    room = await Room.create({
        name: "Salle TEST-HISTORY",
        capacity: 8,
        services: ["Projecteur"],
    });

    const bookingDate = new Date("2026-12-01T10:00:00.000Z");
    [booking1, booking2] = await Booking.create([
        {
            user_id: user1._id,
            room_id: room._id,
            start_date: bookingDate,
            end_date: new Date("2026-12-01T11:00:00.000Z"),
            status: "Confirmée",
        },
        {
            user_id: user2._id,
            room_id: room._id,
            start_date: new Date("2026-12-02T10:00:00.000Z"),
            end_date: new Date("2026-12-02T11:00:00.000Z"),
            status: "Confirmée",
        },
    ]);
});

afterEach(cleanFixtures);

afterAll(async () => {
    await mongoose.disconnect();
}, 15000);

describe("Consultation de l'historique des réservations", () => {
    test("TEST-HST-001 : Accès à l'historique d'un utilisateur", async () => {
        const response = await request(app)
            .get(`/api/history`)
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
    });

    test("TEST-HST-002 : Accès à l'historique d'un autre utilisateur", async () => {
        // On essaie de forcer l'identification avec un userId qui ne devrait pas 
        // être pris en compte, seule l'authentification compte.
        const response = await request(app)
            .get("/api/history")
            .query({ userId: user2._id.toString() })
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        const bookingIds = response.body.map(({ _id }) => _id);
        expect(bookingIds).toContain(booking1._id.toString());
        expect(bookingIds).not.toContain(booking2._id.toString());
    });

    test("TEST-HST-003 : Accès à l'historique sans être connecté", async () => {
        const response = await request(app)
            .get(`/api/history`);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHORIZED");
    });

    test("TEST-HST-004 : Accès simultané à la liste des réservations", async () => {
        const responses = await Promise.all([
            request(app)
                .get(`/api/history`)
                .set("Authorization", `Bearer ${token}`),
            request(app)
                .get(`/api/history`)
                .set("Authorization", `Bearer ${generateToken(user2)}`),
        ]);

        expect(responses[0].status).toBe(200);
        expect(responses[1].status).toBe(200);
    });

    test("TEST-HST-005 : Accès aux détails d'une réservation", async () => {
        const response = await request(app)
            .get(`/api/history`)
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);

        // On vérifie que le tableau renvoyé contient bien les informations prévues
        expect(response.body).toHaveLength(1);
        expect(response.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    _id: booking1._id.toString(),
                    start_date: booking1.start_date.toISOString(),
                    end_date: booking1.end_date.toISOString(),
                    status: "Confirmée",
                    room_id: expect.objectContaining({
                        _id: room._id.toString(),
                        name: "Salle TEST-HISTORY",
                        capacity: 8,
                        services: ["Projecteur"],
                    }),
                }),
            ]),
        );
    });
});

describe("Annulation d'une réservation", () => {
    test("TEST-HST-006 : Annule une réservation de l'utilisateur sans la supprimer de l'historique", async () => {
        const response = await request(app)
            .delete(`/api/history/${booking1._id}`)
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("Annulée");

        const historyResponse = await request(app)
            .get("/api/history")
            .set("Authorization", `Bearer ${token}`);

        const bookingInHistory = historyResponse.body.find(
            ({ _id }) => _id === booking1._id.toString(),
        );

        // On vérifie que la réservation apparait toujours dans l'historique avec le bon statut
        expect(bookingInHistory).toBeDefined();
        expect(bookingInHistory.status).toBe("Annulée");
    });

    test("TEST-HST-007 : Annulation en simultané de réservations", async () => {
        const responses = await Promise.all([
            request(app)
                .delete(`/api/history/${booking1._id}`)
                .set("Authorization", `Bearer ${token}`),
            request(app)
                .delete(`/api/history/${booking2._id}`)
                .set("Authorization", `Bearer ${generateToken(user2)}`),
        ]);

        expect(responses[0].status).toBe(200);
        expect(responses[0].body.status).toBe("Annulée");

        expect(responses[1].status).toBe(200);
        expect(responses[1].body.status).toBe("Annulée");
    });

    test("TEST-HST-008 : Empêche l'annulation de la réservation d'un autre utilisateur", async () => {
        const response = await request(app)
            .delete(`/api/history/${booking2._id}`)
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe("NOT_FOUND");

        const historyResponse = await request(app)
            .get("/api/history")
            .set("Authorization", `Bearer ${token}`);

        const bookingInHistory = historyResponse.body.find(
            ({ _id }) => _id === booking2._id.toString(),
        );

        expect(bookingInHistory).toBeUndefined();
    });

    test("TEST-HST-009 : Refuse l'annulation sans authentification", async () => {
        const response = await request(app).delete(`/api/history`);

        expect(response.status).toBe(401);
        expect(response.body.code).toBe("UNAUTHORIZED");
    });

    test("TEST-HST-010 : Disponibilité d'une réservation annulée", async () => {
        const startDate = "2027-06-10T10:00:00.000Z";
        const endDate = "2027-06-10T11:00:00.000Z";
        const futureBooking = await Booking.create({
            user_id: user1._id,
            room_id: room._id,
            start_date: new Date(startDate),
            end_date: new Date(endDate),
            status: "Confirmée",
        });

        // On vérifie que la réservation qui vient d'être faite n'est plus disponible
        const unavailableResponse = await request(app)
            .get("/api/booking/availability")
            .set("Authorization", `Bearer ${token}`)
            .query({
                roomId: room._id.toString(),
                startDate,
                endDate,
            });

        expect(unavailableResponse.status).toBe(409);

        // On annule la réservation
        const cancellationResponse = await request(app)
            .delete(`/api/history/${futureBooking._id}`)
            .set("Authorization", `Bearer ${token}`);
        expect(cancellationResponse.status).toBe(200);
        expect(cancellationResponse.body.status).toBe("Annulée");

        // On vérifie que la salle peut à nouveau être réservée sur le même créneau
        const availableResponse = await request(app)
            .get("/api/booking/availability")
            .set("Authorization", `Bearer ${token}`)
            .query({
                roomId: room._id.toString(),
                startDate,
                endDate,
            });

        expect(availableResponse.status).toBe(200);
        expect(availableResponse.body.available).toBe(true);
    });

});

describe("Consultation de l'historique avec un grand volume de réservations", () => {
    test("TEST-HST-011 : Historique chargé", async () => {
        await createManyBookings(500);
        const startedAt = Date.now();

        const response = await request(app)
            .get("/api/history")
            .set("Authorization", `Bearer ${token}`);

        const elapsed = Date.now() - startedAt;

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(501);
        expect(elapsed).toBeLessThan(2000);
    });
});

describe("Actions globales sur un historique chargé", () => {
    test("TEST-HST-012 : Faire des actions lorsque l'historique est chargé", async () => {
        const bookings = await createManyBookings(500);
        const bookingToCancel = bookings[250];
        const startedAt = Date.now();

        // On essaie d'annuler une réservation
        const cancellationResponse = await request(app)
            .delete(`/api/history/${bookingToCancel._id}`)
            .set("Authorization", `Bearer ${token}`);

        const elapsed = Date.now() - startedAt;
        const historyResponse = await request(app)
            .get("/api/history")
            .set("Authorization", `Bearer ${token}`);

        expect(cancellationResponse.status).toBe(200);
        expect(cancellationResponse.body.status).toBe("Annulée");
        expect(elapsed).toBeLessThan(2000);
        expect(historyResponse.status).toBe(200);
        expect(historyResponse.body).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    _id: bookingToCancel._id.toString(),
                    status: "Annulée",
                }),
            ]),
        );
    });
});
