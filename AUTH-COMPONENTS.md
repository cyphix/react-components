# Account settings registry items

Install with `pnpm dlx shadcn@latest add cyphix/react-components/<name>`.
The `auth-*` items talk to a [goauth](https://github.com/cyphix/goauth)
backend through three lib items that `shadcn add` installs with them into the
app's `lib/`:

- `auth-client` (`@/lib/auth-client`): framework-agnostic typed client for the
  goauth REST endpoints (`AuthClient`, `AuthApiError`, `defaultAuthClient`,
  `nativeWebAuthn`) and its types (`AuthUser`, `AuthConfig`, `Passkey`, ...).
- `auth-hooks` (`@/lib/auth-hooks`): TanStack Query hooks (`useMe`, `useLogin`,
  `usePasskeys`, `useAdminUsers`, OIDC admin hooks, ...), `authQueryKeys`,
  `meQueryOptions` and `AuthClientContext`.
- `auth-guards` (`@/lib/auth-guards`): TanStack Router `requireAuthBeforeLoad`
  (dev auto-login and required-OIDC aware) and `requireGuestBeforeLoad`.

Mount a TanStack Query QueryClientProvider; optionally supply a custom
AuthClient through AuthClientContext. Mount a Sonner Toaster for notifications.
SettingsNav needs a TanStack Router provider.

### Passkeys and `@simplewebauthn/browser`

goauth runs the WebAuthn server side; the browser has to do the middle step of
each ceremony. `AuthClient.passkeyLogin()` / `passkeyRegister(name)` (used by
LoginForm and PasskeysCard) do this:

1. `POST /auth/passkey/{login|register}/begin` returns `{ publicKey }`, the
   WebAuthn options as JSON (base64url challenge, credential ids, user id).
   goauth keeps the challenge in the session.
2. The adapter decodes the options to ArrayBuffers, calls
   `navigator.credentials.get()` (login) or `.create()` (register), and
   encodes the resulting credential back to JSON.
3. The credential JSON goes to `POST .../finish` (`?name=` labels a new
   passkey), where goauth verifies it against the stored challenge.

The default adapter, `nativeWebAuthn`, uses the browser's built-in
`PublicKeyCredential.parseRequestOptionsFromJSON` /
`parseCreationOptionsFromJSON` and `credential.toJSON()`, so no dependency is
needed in current browsers. For older browsers without those helpers, or for
its normalized `WebAuthnError` messages, use
[`@simplewebauthn/browser`](https://simplewebauthn.dev/docs/packages/browser):
its `startAuthentication` / `startRegistration` take `{ optionsJSON }` and
return the JSON goauth's finish endpoints expect, matching the
`WebAuthnAdapter` shape:

```ts
// pnpm add @simplewebauthn/browser
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { AuthClient } from "@/lib/auth-client";

export const authClient = new AuthClient("/auth", {
  webauthn: { startAuthentication, startRegistration },
});
// <AuthClientContext value={authClient}> for the hooks and blocks, and
// requireAuthBeforeLoad({ client: authClient }) / createAuthRouteGuards({ client: authClient }) for routes.
```

| Item / export | Props |
| --- | --- |
| settings-nav / SettingsNav | `sections: {to: string; label: string; icon: LucideIcon; admin?: boolean}[]`, `isAdmin?: boolean` (false) |
| settings-layout / SettingsLayout | `title`, `description`, `nav`, `children` (ReactNode) |
| auth-admin-guard / requireAdminBeforeLoad | `{context: {queryClient}, location: {href}, redirectTo?: string, loginTo?: string, client?: AuthClient}`; non-admins go to /settings/profile, missing/401 sessions to /login with `?redirect=` (auth-guards convention); other errors propagate to the route error boundary. Defaults to defaultAuthClient. |
| auth-login-form / LoginForm | `appName: string`, optional `logo`, `title`, `description` (ReactNode), `onSuccess(user)`, `next` ("/"), `className` |
| auth-profile-card / ProfileCard | `user: AuthUser`, `avatarPath?: string` (/api/me/avatar), `avatarBaseUrl?: string`, `accept?: string` (image/png,image/jpeg,image/gif,image/webp) |
| auth-passkeys-card / PasskeysCard | No props; uses AuthClientContext |
| auth-users-card / UsersCard | Optional `adminAvatarPath: (id: number) => string` (defaults to /api/admin/users/:id/avatar), `avatarBaseUrl?: string` |

The users item includes CreateUserDialog, EditUserDialog, PasswordDialog and
password validation. Its dialogs use the same auth client as the card.
Profile and users each include the same shared auth-account library file.
Its avatarUrl, adminAvatarUrl, useUploadAvatar and useDeleteAvatar accept
overridden paths; for Worldbuilder pass `id => "/admin/users/" + id + "/avatar"`
to UsersCard's adminAvatarPath.

ProfileCard's `accept` configures the avatar file picker. Apps whose server supports
other formats can pass `accept="image/*"` or an explicit list such as
`accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/tiff"`.
This is a picker hint; the server must still validate uploaded files.

For a separate API origin or deployment prefix, pass your app's configured base
as `avatarBaseUrl` to both cards. The URL helpers accept it as their third argument;
the mutation hooks accept it after `path` and `loginPath`. Absolute avatar paths
are not prefixed. The auth client only exposes an auth `basePath`, not an API
base, so the registry does not infer API routes or read environment variables.
Both avatar mutations invalidate session and admin-user queries.
EditUserDialog accepts `isSelf?: boolean`; UsersCard supplies it to prevent
self-demotion/disable and omits those fields from self-update payloads.

The development showcases use stateful Mirage endpoints. Demo password login is
`admin / DemoPassword123!`. Passkey lists and deletion work in the mock;
registration/login ceremonies deliberately return an explanatory error because
WebAuthn needs a real relying-party server. OIDC is disabled in the mock.
The guard and navigation filtering are presentation/routing aids, not a replacement
for server-side authorization.
