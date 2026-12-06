import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dispatchEmergencyAlert,
  getAccompanimentShare,
  getAlertMessages,
  getResidentAlertBalance,
  saveAlertMessages,
  setResidentAlertBalance,
  startAccompaniment,
  type AlertMessages,
} from "./residentApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dispatchEmergencyAlert", () => {
  it("dispatches SMS, calls and WhatsApp together through the alert endpoint", async () => {
    const fetchMock = vi.fn(
      async () =>
        ({
          ok: true,
          json: async () => ({
            totalContacts: 5,
            smsAccepted: 4,
            callsAccepted: 3,
            whatsappAccepted: 5,
          }),
        }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await dispatchEmergencyAlert("token", "SOS");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/alerts/dispatch"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer token" }),
      }),
    );
    expect(result).toEqual({
      totalContacts: 5,
      smsAccepted: 4,
      callsAccepted: 3,
      whatsappAccepted: 5,
    });
  });
});

describe("accompanied journeys", () => {
  it("starts a journey with the selected contacts and initial GPS coordinates", async () => {
    const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString();
    const fetchMock = vi.fn(
      async () =>
        ({
          ok: true,
          json: async () => ({
            id: "trip-id",
            shareToken: "secret-share-token",
            shareUrl: "https://example.test/acompanhar/secret-share-token",
            destination: "Casa",
            expiresAt,
            totalContacts: 2,
            smsAccepted: 2,
            whatsappAccepted: 1,
          }),
        }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      startAccompaniment("resident-token", {
        destination: "Casa",
        contactIds: [4, 8],
        expiresAt,
        latitude: -8.8383,
        longitude: 13.2344,
      }),
    ).resolves.toMatchObject({ id: "trip-id", totalContacts: 2, whatsappAccepted: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/escorts"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer resident-token" }),
        body: JSON.stringify({
          destination: "Casa",
          contactIds: [4, 8],
          expiresAt,
          latitude: -8.8383,
          longitude: 13.2344,
        }),
      }),
    );
  });

  it("loads the current journey location through a private, uncached share link", async () => {
    const expiresAt = new Date(Date.now() + 60 * 60_000).toISOString();
    const fetchMock = vi.fn(
      async () =>
        ({
          ok: true,
          json: async () => ({
            residentName: "Francisco",
            destination: "Casa",
            status: "active",
            expiresAt,
            dangerAlerted: false,
            latitude: -8.8383,
            longitude: 13.2344,
            locationUpdatedAt: expiresAt,
          }),
        }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAccompanimentShare("private-token")).resolves.toMatchObject({
      residentName: "Francisco",
      latitude: -8.8383,
      status: "active",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/escorts/share/private-token"),
      { cache: "no-store" },
    );
  });
});

describe("resident alert balance", () => {
  it("loads the current balance and lets administrators set individual channel quantities", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) =>
        ({
          ok: true,
          json: async () =>
            init?.method === "PUT"
              ? { saldo: { sms: 12, whatsapp: 8, calls: 4 } }
              : { saldo: { sms: 3, whatsapp: 2, calls: 1 } },
        }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getResidentAlertBalance("resident-token")).resolves.toEqual({
      sms: 3,
      whatsapp: 2,
      calls: 1,
    });
    await expect(
      setResidentAlertBalance("admin-token", 17, { sms: 12, whatsapp: 8, calls: 4 }),
    ).resolves.toEqual({ sms: 12, whatsapp: 8, calls: 4 });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/api/alerts/balance"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer resident-token" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/api/admin/residents/17/balance"),
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({ Authorization: "Bearer admin-token" }),
        body: JSON.stringify({ sms: 12, whatsapp: 8, calls: 4 }),
      }),
    );
  });
});

describe("admin alert messages", () => {
  it("loads and saves all alert templates through admin-only endpoints", async () => {
    const messages: AlertMessages = {
      sos: "SOS personalizado",
      acidente: "Acidente personalizado",
      saude: "Saúde personalizada",
      ajuda: "Ajuda personalizada",
    };
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => ({
      ok: true,
      json: async () =>
        init?.method === "PUT" ? { mensagem: "Guardado" } : { mensagens: messages },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAlertMessages("admin-token")).resolves.toEqual(messages);
    await saveAlertMessages("admin-token", messages);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/api/admin/alert-messages"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer admin-token" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/api/admin/alert-messages"),
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ mensagens: messages }),
      }),
    );
  });
});
