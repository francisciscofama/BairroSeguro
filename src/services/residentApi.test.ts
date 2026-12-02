import { afterEach, describe, expect, it, vi } from "vitest";

import { dispatchEmergencyAlert } from "./residentApi";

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
