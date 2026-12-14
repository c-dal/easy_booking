import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getRooms } from "../services/bookingService";
import Rooms from "../pages/Rooms";

vi.mock("../services/bookingService", () => ({
  getRooms: vi.fn(),
}));

const rooms = [
  { _id: "a", name: "Salle A", capacity: 4, services: ["Projecteur", "Microphone"] },
  { _id: "b", name: "Salle B", capacity: 8, services: ["Projecteur"] },
  { _id: "c", name: "Salle C", capacity: 8, services: ["Visioconférence"] },
];

describe("Filtres de chambres", () => {
  beforeEach(() => {
    getRooms.mockResolvedValue({ rooms });
  });

  afterEach(() => {
    cleanup();
  });

  test("TEST-ITF-001 : Vérifier que les chambres s'affichent selon un critère de capacité", async () => {
    render(
      <MemoryRouter>
        <Rooms />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Capacité" }), {
      target: { value: "8" },
    });

    expect(screen.queryByRole("heading", { name: "Salle A" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();
  });

  test("TEST-ITF-002 : Vérifier que les chambres s'affichent selon un critère de service", async () => {
    render(
      <MemoryRouter>
        <Rooms />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Équipements" }), {
      target: { value: "Projecteur" },
    });

    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Salle C" })).toBeNull();
  });

  test("TEST-ITF-003 : Vérifier que les chambres s'affichent selon plusieurs critères", async () => {
    render(
      <MemoryRouter>
        <Rooms />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Équipements" }), {
      target: { value: "Projecteur" },
    });

    fireEvent.change(screen.getByRole("combobox", { name: "Capacité" }), {
      target: { value: "4" },
    });

    expect(screen.getByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Salle B" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Salle C" })).toBeNull();
  });

  test("TEST-ITF-004 : Vérifier que les filtres peuvent être réinitialisés", async () => {
    render(
      <MemoryRouter>
        <Rooms />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();

    fireEvent.change(screen.getByRole("combobox", { name: "Équipements" }), {
      target: { value: "Projecteur" },
    });

    expect(screen.getByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Salle C" })).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: "Équipements" }), {
      target: { value: "tous" },
    });

    expect(screen.getByRole("heading", { name: "Salle A" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle B" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Salle C" })).toBeTruthy();
  });
});
