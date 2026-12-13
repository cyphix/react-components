import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { afterEach, expect, it, vi } from "vitest";
import { AuthClient, type WebAuthnAdapter } from "@/registry/default/lib/auth-client";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => vi.unstubAllGlobals());

it("accepts @simplewebauthn/browser as the WebAuthn adapter", () => {
  const client = new AuthClient("/auth", {
    webauthn: { startAuthentication, startRegistration },
  });
  expect(client.webauthn.startAuthentication).toBe(startAuthentication);
});

it("runs passkey ceremonies through the adapter between begin and finish", async () => {
  const requestOptions = { challenge: "c2lnbg", allowCredentials: [] };
  const creationOptions = { challenge: "cmVn", rp: { name: "App" } };
  const fetchMock = vi.fn(async (path: string) => {
    if (path.endsWith("/login/begin")) return jsonResponse({ publicKey: requestOptions });
    if (path.endsWith("/register/begin")) return jsonResponse({ publicKey: creationOptions });
    if (path.endsWith("/login/finish")) return jsonResponse({ id: 1, username: "admin" });
    return jsonResponse({ id: 7, name: "Laptop" });
  });
  vi.stubGlobal("fetch", fetchMock);
  const webauthn: WebAuthnAdapter = {
    startAuthentication: vi.fn(async () => ({ id: "assertion" })),
    startRegistration: vi.fn(async () => ({ id: "attestation" })),
  };
  const client = new AuthClient("/auth/", { webauthn });

  await expect(client.passkeyLogin()).resolves.toMatchObject({ username: "admin" });
  expect(webauthn.startAuthentication).toHaveBeenCalledWith({ optionsJSON: requestOptions });
  expect(fetchMock).toHaveBeenCalledWith(
    "/auth/passkey/login/finish",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ id: "assertion" }) }),
  );

  await expect(client.passkeyRegister("My Laptop")).resolves.toMatchObject({ id: 7 });
  expect(webauthn.startRegistration).toHaveBeenCalledWith({ optionsJSON: creationOptions });
  expect(fetchMock).toHaveBeenLastCalledWith(
    "/auth/passkey/register/finish?name=My%20Laptop",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ id: "attestation" }) }),
  );
});

it("rejects unsupported browsers before starting a native ceremony", async () => {
  const fetchMock = vi.fn(async () => jsonResponse({ publicKey: { challenge: "x" } }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("PublicKeyCredential", undefined);
  const client = new AuthClient();
  await expect(client.passkeyLogin()).rejects.toThrow("this browser does not support passkeys");
  await expect(client.passkeyRegister("Laptop")).rejects.toThrow(
    "this browser does not support passkeys",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});
