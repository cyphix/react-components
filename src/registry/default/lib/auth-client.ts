/**
 * Typed, framework-agnostic client for the goauth REST endpoints
 * (https://github.com/cyphix/goauth). It has no React dependency; the
 * `auth-hooks` and `auth-guards` items build on it.
 *
 * Passkeys (WebAuthn) — what connects the browser to goauth:
 *
 * 1. `POST {basePath}/passkey/{login|register}/begin` returns
 *    `{ publicKey: <options JSON> }` (the WebAuthn options with base64url
 *    challenge and credential ids) and stores the challenge in the session.
 * 2. The browser decodes those options into ArrayBuffers and runs the
 *    ceremony: `navigator.credentials.get()` to sign in, `.create()` to
 *    register a new passkey.
 * 3. The resulting credential is re-encoded as JSON (base64url fields) and
 *    posted to `.../finish` (`?name=` labels a new passkey), where goauth
 *    verifies it against the stored challenge.
 *
 * Step 2 is the only browser-protocol work. By default it uses the
 * browser's native JSON helpers (`PublicKeyCredential.parse*OptionsFromJSON`
 * and `credential.toJSON()`). For older browsers or richer error messages,
 * pass `@simplewebauthn/browser` as the adapter — its functions match the
 * `WebAuthnAdapter` shape:
 *
 *   import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
 *   const client = new AuthClient("/auth", {
 *     webauthn: { startAuthentication, startRegistration },
 *   });
 *
 * Provide that client through `AuthClientContext` (auth-hooks) and the
 * `client` option of the guards so every block uses it.
 */

export type Role = "user" | "admin";

export type OidcMode = "disabled" | "optional" | "required";

export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  role: Role;
  disabled: boolean;
  hasPassword: boolean;
  mustChangePassword?: boolean;
  passkeyCount: number;
  oidcLinked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserPage {
  nodes: AuthUser[];
  /** Number of users across all pages. */
  total: number;
}

export interface OidcProviderPublic {
  id: number;
  name: string;
}

export interface AuthConfig {
  passwordLogin: boolean;
  passkeys: boolean;
  oidcMode: OidcMode;
  oidcProviders: OidcProviderPublic[];
  devAutoLogin: boolean;
}

export interface Passkey {
  id: number;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface OidcProviderAdmin {
  id: number;
  name: string;
  issuerUrl: string;
  clientId: string;
  hasClientSecret: boolean;
  scopes: string;
  autoProvision: boolean;
  enabled: boolean;
  createdAt: string;
}

export interface OidcProviderInput {
  name?: string;
  issuerUrl?: string;
  clientId?: string;
  clientSecret?: string;
  scopes?: string;
  autoProvision?: boolean;
  enabled?: boolean;
}

export interface AuthSettings {
  oidcMode: OidcMode;
}

export interface CreateUserInput {
  username: string;
  password?: string;
  email?: string;
  role?: Role;
}

export interface UpdateUserInput {
  username?: string;
  email?: string;
  role?: Role;
  disabled?: boolean;
  password?: string;
}

export interface UpdateProfileInput {
  username?: string;
  email?: string;
}


export class AuthApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
  }
}

/** Ceiling on a single request so a wedged endpoint errors out instead of
 * leaving callers (e.g. the login page) pending forever. */
const REQUEST_TIMEOUT_MS = 30_000;

// AbortSignal.timeout rejects with a TimeoutError DOMException on the fetch
// itself, but browsers may reject a stalled response body read with AbortError
// instead. The timeout signal is the only abort source here, so treat both
// names as the request timing out.
function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  try {
    const response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      let message = response.statusText || `request failed (${response.status})`;
      try {
        const payload = (await response.json()) as { message?: string };
        if (payload.message) {
          message = payload.message;
        }
      } catch (error) {
        if (isTimeoutError(error)) {
          throw error;
        }
        // non-JSON error body
      }
      throw new AuthApiError(response.status, message);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new AuthApiError(
        0,
        `request to ${path} timed out after ${REQUEST_TIMEOUT_MS / 1000}s`
      );
    }
    throw error;
  }
}

/**
 * Runs the browser half of a WebAuthn ceremony: takes the options JSON from
 * goauth's `begin` endpoint and returns the credential JSON for `finish`.
 * `@simplewebauthn/browser`'s `startAuthentication` / `startRegistration`
 * satisfy this shape.
 */
export interface WebAuthnAdapter {
  startAuthentication(args: {
    optionsJSON: PublicKeyCredentialRequestOptionsJSON;
  }): Promise<unknown>;
  startRegistration(args: {
    optionsJSON: PublicKeyCredentialCreationOptionsJSON;
  }): Promise<unknown>;
}

export interface AuthClientOptions {
  /** WebAuthn ceremony implementation. Default: `nativeWebAuthn`. */
  webauthn?: WebAuthnAdapter;
}

/** WebAuthn adapter built on the browser's native JSON helpers. */
export const nativeWebAuthn: WebAuthnAdapter = {
  async startAuthentication({ optionsJSON }) {
    assertWebAuthnSupport();
    const credential = (await navigator.credentials.get({
      publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(optionsJSON),
    })) as PublicKeyCredential | null;
    if (!credential) {
      throw new AuthApiError(400, "passkey login was cancelled");
    }
    return credential.toJSON();
  },
  async startRegistration({ optionsJSON }) {
    assertWebAuthnSupport();
    const credential = (await navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(optionsJSON),
    })) as PublicKeyCredential | null;
    if (!credential) {
      throw new AuthApiError(400, "passkey registration was cancelled");
    }
    return credential.toJSON();
  },
};

/**
 * Typed client for the goauth REST endpoints. `basePath` must match the Echo
 * group goauth is mounted at (default "/auth").
 */
export class AuthClient {
  readonly basePath: string;
  readonly webauthn: WebAuthnAdapter;

  constructor(basePath = "/auth", options: AuthClientOptions = {}) {
    this.basePath = basePath.replace(/\/$/, "");
    this.webauthn = options.webauthn ?? nativeWebAuthn;
  }

  getConfig(): Promise<AuthConfig> {
    return request("GET", `${this.basePath}/config`);
  }

  login(identifier: string, password: string): Promise<AuthUser> {
    return request("POST", `${this.basePath}/login`, { identifier, password });
  }

  logout(): Promise<void> {
    return request("POST", `${this.basePath}/logout`);
  }

  /** Returns the logged-in user or null when unauthenticated. */
  async me(): Promise<AuthUser | null> {
    try {
      return await request<AuthUser>("GET", `${this.basePath}/me`);
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        return null;
      }
      throw error;
    }
  }

  changePassword(currentPassword: string, newPassword: string): Promise<void> {
    return request("POST", `${this.basePath}/password`, {
      currentPassword,
      newPassword,
    });
  }

  updateProfile(input: UpdateProfileInput): Promise<AuthUser> {
    return request("PATCH", `${this.basePath}/me`, input);
  }

  devLogin(): Promise<AuthUser> {
    return request("POST", `${this.basePath}/dev/login`);
  }

  /** URL that starts the OIDC redirect flow for a provider. */
  oidcStartUrl(providerId: number, next?: string): string {
    const url = `${this.basePath}/oidc/${providerId}/start`;
    return next ? `${url}?next=${encodeURIComponent(next)}` : url;
  }

  // --- Passkeys ---

  /** Fails before `begin` so an unsupported browser leaves no pending challenge. */
  private assertNativeSupport(): void {
    if (this.webauthn === nativeWebAuthn) assertWebAuthnSupport();
  }

  async passkeyLogin(): Promise<AuthUser> {
    this.assertNativeSupport();
    const options = await request<{
      publicKey: PublicKeyCredentialRequestOptionsJSON;
    }>("POST", `${this.basePath}/passkey/login/begin`);
    const credential = await this.webauthn.startAuthentication({
      optionsJSON: options.publicKey,
    });
    return request("POST", `${this.basePath}/passkey/login/finish`, credential);
  }

  async passkeyRegister(name: string): Promise<Passkey> {
    this.assertNativeSupport();
    const options = await request<{
      publicKey: PublicKeyCredentialCreationOptionsJSON;
    }>("POST", `${this.basePath}/passkey/register/begin`);
    const credential = await this.webauthn.startRegistration({
      optionsJSON: options.publicKey,
    });
    return request(
      "POST",
      `${this.basePath}/passkey/register/finish?name=${encodeURIComponent(name)}`,
      credential
    );
  }

  listPasskeys(): Promise<Passkey[]> {
    return request("GET", `${this.basePath}/passkeys`);
  }

  deletePasskey(id: number): Promise<void> {
    return request("DELETE", `${this.basePath}/passkeys/${id}`);
  }

  // --- Admin ---

  /** Returns one page of users ordered by username. `page` starts at 1; `pageSize` is at most 100. */
  adminListUsers(page = 1, pageSize = 25): Promise<AuthUserPage> {
    return request("GET", `${this.basePath}/admin/users?page=${page}&pageSize=${pageSize}`);
  }

  adminCreateUser(input: CreateUserInput): Promise<AuthUser> {
    return request("POST", `${this.basePath}/admin/users`, input);
  }

  adminUpdateUser(id: number, input: UpdateUserInput): Promise<AuthUser> {
    return request("PATCH", `${this.basePath}/admin/users/${id}`, input);
  }

  adminDeleteUser(id: number): Promise<void> {
    return request("DELETE", `${this.basePath}/admin/users/${id}`);
  }

  adminListOidcProviders(): Promise<OidcProviderAdmin[]> {
    return request("GET", `${this.basePath}/admin/oidc`);
  }

  adminCreateOidcProvider(input: OidcProviderInput): Promise<OidcProviderAdmin> {
    return request("POST", `${this.basePath}/admin/oidc`, input);
  }

  adminUpdateOidcProvider(
    id: number,
    input: OidcProviderInput
  ): Promise<OidcProviderAdmin> {
    return request("PATCH", `${this.basePath}/admin/oidc/${id}`, input);
  }

  adminDeleteOidcProvider(id: number): Promise<void> {
    return request("DELETE", `${this.basePath}/admin/oidc/${id}`);
  }

  adminGetSettings(): Promise<AuthSettings> {
    return request("GET", `${this.basePath}/admin/settings`);
  }

  adminUpdateSettings(settings: AuthSettings): Promise<AuthSettings> {
    return request("PUT", `${this.basePath}/admin/settings`, settings);
  }
}

function assertWebAuthnSupport(): void {
  if (
    typeof PublicKeyCredential === "undefined" ||
    typeof PublicKeyCredential.parseCreationOptionsFromJSON !== "function"
  ) {
    throw new AuthApiError(400, "this browser does not support passkeys");
  }
}

/** Default client instance mounted at /auth. */
export const defaultAuthClient = new AuthClient();
