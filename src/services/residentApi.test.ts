import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dispatchEmergencyAlert,
  getAlertMessages,
  saveAlertMessages,
  type AlertMessages,
} from "./residentApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("dispatchEmergencyAlert", () => {
  it("starts SMS and call requests independently and preserves the successful channel", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/alerts/sms")) {
        throw new Error("Rota SMS indisponível");
      }

      return {
        ok: true,
        json: async () => ({ totalContacts: 5, accepted: 4 }),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await dispatchEmergencyAlert("token", "SOS");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(
      expect.arrayContaining([
        expect.stringContaining("/api/alerts/sms"),
        expect.stringContaining("/api/alerts/call"),
      ]),
    );
    expect(result).toEqual({
      totalContacts: 5,
      smsAccepted: 0,
      callsAccepted: 4,
      smsError: "Rota SMS indisponível",
    });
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
