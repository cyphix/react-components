# react-components

A [shadcn](https://ui.shadcn.com/) **GitHub source registry** for custom Cyphix React components, plus a Storybook gallery for developing and previewing them.

Consumers install components with the shadcn CLI directly from this public repo — no build step or hosted registry server required.

## Install a component (consumers)

Prerequisites: a project already set up with shadcn (`components.json`, Tailwind, path aliases).

```bash
# List available items
pnpm dlx shadcn@latest list cyphix/react-components

# Inspect an item before installing
pnpm dlx shadcn@latest view cyphix/react-components/callout

# Add a component
pnpm dlx shadcn@latest add cyphix/react-components/callout

# Preview without writing files
pnpm dlx shadcn@latest add cyphix/react-components/callout --dry-run
```

Pin a branch, tag, or commit with `#ref`:

```bash
pnpm dlx shadcn@latest add cyphix/react-components/callout#main
```

### Published items

| Name | Description |
| --- | --- |
| `callout` | Attention callout with info, success, warning, and destructive variants |
| `infobox` | Fandom-style infobox rendered from a JSON data object: titled sections, label/value rows, tabbed images with contain/cover fit, tabbed section groups, and an optional accent color |
| `side-panel` | Viewport-stable side panel (fixed rail + in-flow gap) that pushes main content beside it when open (provider, inset, trigger, icon tab) |
| `chat-panel` | Side Panel chat shell with shadcn message bubbles, an auto-following transcript, and a composer |
| `collection-view` | Data collection that flips between a TanStack Table v9 data table and a card grid — centered top/bottom pagination with customizable page-size options, column visibility toggles (table), optional toolbar search, client or server-driven sorting/pagination, and grid-only infinite scroll (local or async). Type columns with the exported `CollectionViewColumnDef<T>` |
| `creatable-combobox` | Searchable combobox with grouped options, free-form custom values, and a create-new action |
| `time-input` | Validated 12-hour AM/PM or 24-hour `HH:mm`/`HH:mm:ss` time entry (`TimeInput`) with an optional popup picker, plus `DateTimeInput`, a native date picker paired with it that shares one canonical `YYYY-MM-DDTHH:mm(:ss)` value — for places where native `type="time"`/`datetime-local` pickers show the OS locale's 12-hour clock |
| `sortable` | Drag-and-drop reorderable list built on dnd-kit (pointer + keyboard): `SortableList` owns sensors and calls `onReorder` with the reordered items, `SortableItem` wraps each item, and `SortableHandle` is a `Button` grip that drags its enclosing item. Pass any `@dnd-kit/sortable` strategy (default `rectSortingStrategy`) |
| `file-dropzone` | Keyboard-accessible file picker and drop target with type, byte, and per-selection count limits |
| `upload-progress` | Separate green upload and blue server-processing bars with optional cancel and retry actions |
| `attachment-list` | Attachment rows with optional thumbnails, download links, and remove callbacks |
| `app-shell` | Responsive navigation shell with sidebar, header, and an optional account menu |
| `auth-settings` | Account settings layout and reusable Profile, Security, and Users sections |
| `auth-routes` | TanStack login and settings route wiring, guards, and login page |
| `auth-change-password` | First-login password change page for goauth |
| `backup-settings` | Admin export, validation, and confirmed restore of backup ZIPs |
| `task-runs` | Task run history with trace statuses, progress, collapsible output, and run actions |
| `infinite-sentinel` | Intersection observer marker for loading the next server page |
| `theme` | Persistent light, dark, and system color-mode provider and toggle, with optional visual-theme selection |
| `cyphix-neutral-theme` | Shared neutral Cyphix visual theme, including light and dark semantic tokens and the Geist font |

Vendored shadcn/ui primitives in `src/components/ui/` are used by this app and by custom components during development. They are **not** published by this registry. When a custom component depends on a shadcn primitive, it lists a plain name in `registryDependencies` (e.g. `"button"`), which resolves to the official shadcn registry for consumers.

`CreatableCombobox` accepts an optional `clearable` boolean (default `false`).
When enabled, a **Clear search** button appears for non-empty search text. It
clears only the query, restores the option list, and keeps the popover open with
focus on the search input; the selected value is unchanged.

`CreatableCombobox` also accepts `createOnEnter` (default `false`), an opt-in
Enter-to-create mode with no `Use "..."` row: pressing Enter selects the
highlighted option or an exact (trimmed, case-sensitive) match, and otherwise
commits the trimmed query as a new value without submitting an enclosing form.
Typing, pasting, blur, Tab, Escape, and IME composition never create a value.

Search filters the supplied options locally by default. Pass `onSearchChange`
to use server search: it receives the raw query and `options` is displayed
without local filtering. Optionally pass `searchValue` to control the search
input, and set `loading` to show a loading status instead of the empty message.
Pass `selectedOptions` for labels of selected values that may not be in the
current result set.

Pass `multiple` to use a `string[]` for `value` and receive a `string[]` from
`onValueChange`. Selected options appear as removable chips, and the popup
stays open while selecting. Both modes support `onCreateNew(query)`: the host
can open its create dialog and update the controlled selection after creation.

### Chat Panel

```bash
pnpm dlx shadcn@latest add cyphix/react-components/chat-panel
```

```tsx
import { ChatPanel, type ChatPanelMessage } from "@/components/ui/chat-panel"
import { SidePanelProvider } from "@/components/ui/side-panel"

function Conversation({
  messages,
  sendMessage,
}: {
  messages: ChatPanelMessage[]
  sendMessage: (text: string) => Promise<void>
}) {
  return (
    <SidePanelProvider defaultOpen>
      <ChatPanel title="Assistant" messages={messages} onSend={sendMessage} />
    </SidePanelProvider>
  )
}
```

The transcript opens at the latest message and follows new messages while
you’re at the end. When you scroll back, **Jump to latest message** returns you
to the end. Pass `renderMessage` to render messages yourself, `children` to
replace the transcript content, or `emptyState` to customize an empty
transcript. Each message has a stable `id`, a `role` (`user`, `assistant`, or
`system`), and React `content`. The host owns the conversation and transport.

The composer uses `defaultDraft` for an uncontrolled initial value, or
`draft` and `onDraftChange` for a controlled value. `onSend` receives trimmed
text; the draft clears after success and is kept if the send throws or rejects.
Use `loading` or `disabled` to disable the composer and `placeholder` to
customize its prompt.

### Media UI

```bash
pnpm dlx shadcn@latest add cyphix/react-components/file-dropzone
pnpm dlx shadcn@latest add cyphix/react-components/upload-progress
pnpm dlx shadcn@latest add cyphix/react-components/attachment-list
```

Use `FileDropzone` with `onFilesSelected` to start an upload in your app and
`onFilesRejected` to explain which files were rejected and why. `accept` uses
the native file input syntax (extensions, MIME types, and MIME wildcards).
Single-file selection is the default. Set `multiple` to accept batches and
optionally limit each batch with `maxFiles`. `maxBytes` applies to each file.

Pass transfer progress as `uploadPercent` to the green bar while `uploading`.
Once all bytes have been sent, switch to `processing`: the green bar stays at
100% and the blue bar displays `processingPercent` when the backend reports it.
Omit either percentage if it is unknown; the active bar is then indeterminate.
Set `state="complete"` on success or `state="error"` with an optional
`errorMessage` and `onRetry` on failure. The app supplies progress and owns
any polling or event subscription; the component does not contact the backend.

`AttachmentList` displays files by stable ID. Pass `thumbnailUrl` and
`downloadUrl` where available and `onRemove` when the app allows removal.
These components do not upload or delete files themselves. The app owns
transport, authorization, and server-side file validation.

```tsx
<FileDropzone accept="image/*" maxBytes={5_000_000} onFilesSelected={queueUpload} />
<UploadProgress fileName="photo.jpg" state="uploading" uploadPercent={42} onCancel={cancelUpload} />
<AttachmentList attachments={[{ id: "1", name: "photo.jpg", downloadUrl: "/files/1" }]} />
```

### Shared app blocks and utilities

```bash
pnpm dlx shadcn@latest add cyphix/react-components/app-shell
pnpm dlx shadcn@latest add cyphix/react-components/auth-settings
pnpm dlx shadcn@latest add cyphix/react-components/auth-routes
pnpm dlx shadcn@latest add cyphix/react-components/auth-change-password
pnpm dlx shadcn@latest add cyphix/react-components/backup-settings
pnpm dlx shadcn@latest add cyphix/react-components/task-runs
pnpm dlx shadcn@latest add cyphix/react-components/infinite-sentinel
pnpm dlx shadcn@latest add cyphix/react-components/theme cyphix/react-components/cyphix-neutral-theme
```

#### App shell and theme

`AppShell` runs inside TanStack Router. Pass `appName`, a `homeTo` link (default
`/`), an optional `logo`, `groups` of navigation items (`to`, `label`, optional
`icon`, optional `exact`), and route content as `children`. Filter links for
permissions in the app, and protect the routes independently. `footerItems` takes
the same navigation items and pins them to the sidebar footer, where they stay
visible as icons when the sidebar collapses (for example a Settings link). When
several links match the current path, only the longest is highlighted. Add a
version or other content via `sidebarFooter` (hidden when collapsed), put
controls in `headerActions`, or supply
`sidebar` or `header` to replace the respective default. The optional `account`
object takes `username`, `avatarUrl`, `settingsTo`, and `onSignOut`; the app
owns session handling. Set `defaultOpen` to override the shadcn sidebar cookie.

`theme` installs `ThemeProvider`, `useTheme`, and `ThemeToggle` under `@/lib/theme`.
Wrap the app once. The provider applies the color mode through the root CSS
class and tracks system changes. Set `storageKey` per app and optionally set
`defaultTheme` (defaults to system), `forcedTheme`, or `keyboardShortcut`
(opt-in **D**, ignored in edit fields).

`cyphix-neutral-theme` installs the shared neutral visual tokens. It applies
when no visual theme is selected, and can also be selected explicitly with the
visual theme value `cyphix-neutral-theme`. Pass `visualThemes` to the provider
to enable runtime selection; the provider stores that second preference
independently and applies it as the root `data-theme` attribute. The hook also
exposes `visualTheme`, `resolvedVisualTheme`, `visualThemes`, `setVisualTheme`,
and `forcedVisualTheme` alongside the original color-mode API.

```tsx
const visualThemes = [
  { value: "cyphix-neutral-theme", label: "Neutral" },
] as const;

<ThemeProvider
  storageKey="my-app-color-mode"
  visualThemes={visualThemes}
  defaultVisualTheme="cyphix-neutral-theme"
>
  <AppShell
    appName="My App"
    groups={[{ label: "Workspace", items: [{ to: "/", label: "Dashboard" }] }]}
    headerActions={<ThemeToggle />}
    account={{ username: user.username, settingsTo: "/settings", onSignOut }}
  >
    <Outlet />
  </AppShell>
</ThemeProvider>
```

When more visual themes are published, install their `registry:theme` items and
add one `{ value, label }` entry for each. The color mode (`light`, `dark`, or
`system`) and visual theme remain independent choices in `ThemeToggle`; the
visual-theme section appears once at least two themes are selectable.
Existing apps that used a Zustand JSON record should choose a new storage key
or migrate that preference when integrating.

When replacing existing app-specific visual tokens, remove the old unscoped
`:root` and `.dark` token blocks after installing the registry theme. Otherwise
they remain as base values and any token not overridden by a scoped visual theme
can leak into that theme. When authoring additional themes, only the default
theme should include the `:root:not([data-theme])` fallback selector; other
themes should use explicit `[data-theme="..."]` selectors so installation order
does not change the default theme. Keep `cssVars.theme` mappings identical
across selectable themes and put the actual values in scoped `css` rules;
`@theme` mappings are shared build-time configuration rather than runtime
theme state. Themes that change typography should define `--cyphix-font-sans`
in their scoped rules so `font-sans` and `font-heading` remain runtime-dynamic.

Add the installed Vite plugin so the root color-mode class and browser color
scheme are set before the first paint, even while the app bundle loads. It
injects an inline script into the document head; the provider doesn't render
a script. Replace any previous inline color-mode bootstrap with the plugin.
Pass the same options to the plugin and provider (`storageKey`, `defaultTheme`,
`forcedTheme`, `enableColorScheme`, and `value`, if customized). The defaults
work with `themeInitPlugin()` and `<ThemeProvider>`.

```ts
// vite.config.ts (adjust the relative import to your shadcn lib directory)
import { themeInitPlugin } from "./src/lib/theme-init.ts";

// Add to your existing Vite plugins array:
themeInitPlugin({ storageKey: "my-app-color-mode" })
```

The plugin initializes color mode only. If your app uses selectable visual
themes and also needs `data-theme` before the bundle loads, keep that part of
your HTML bootstrap. Read the same visual-theme key and values as the provider
(use `visualThemeStorageKey` if set, otherwise the color-mode key plus
`-visual-theme`):

```html
<script>
  const visualThemeValues = ["cyphix-neutral-theme"];
  let visualTheme;
  try {
    visualTheme = localStorage.getItem("my-app-color-mode-visual-theme");
  } catch {}
  if (!visualThemeValues.includes(visualTheme)) visualTheme = visualThemeValues[0];
  document.documentElement.dataset.theme = visualTheme;
</script>
```

#### Auth settings and routes

Both blocks build on the `auth-client`, `auth-hooks` and `auth-guards` lib
items (installed with them) and expect the app's TanStack Router and Query
providers. File routes and the
generated route tree stay in the app.

`AuthSettings` wraps the settings outlet and filters admin links using the
current session. It accepts `title`, `description`, `basePath` (default
`/settings`), an optional `authenticationTo` link for the app's OIDC page,
and additional `sections` (`to`, `label`, `icon`, optional `admin`).
Use the section components in the child routes:

- Profile: `<AuthSettingsProfile avatarPath="/api/me/avatar" />` derives the
  current user. It also accepts `avatarBaseUrl` and `accept`.
- Security: `<AuthSettingsSecurity><PasswordCard /></AuthSettingsSecurity>`
  shows passkeys when enabled in the auth config; `showPasskeys` overrides
  that. Supply any app-owned password UI as children.
- Users: `<AuthSettingsUsers adminAvatarPath={adminAvatarPath} />` takes a
  function from user ID to avatar path. It also
  accepts `avatarBaseUrl` and optional extra cards as children. Guard the
  route as well; the component's admin check is not server authorization.

```tsx
// routes/login.tsx
export const Route = createFileRoute("/login")({
  ...createLoginRouteOptions({ fallbackPath: "/dashboard" }),
  component: function LoginRoute() {
    const { redirect } = Route.useSearch();
    return <AuthLoginPage appName="My App" fallbackPath="/dashboard" redirectTo={redirect} />;
  },
});

// routes/_authed/settings.tsx (routes use the same basePath)
export const Route = createFileRoute("/_authed/settings")({
  component: () => <AuthSettings><Outlet /></AuthSettings>,
});
```

`createLoginRouteOptions` supplies search validation and a guest guard; set
the same `loginPath` and `fallbackPath` on `AuthLoginPage` if overridden.
The page accepts the login form's branding props, an optional `banner`, and
an `onSignedIn(user)` callback (e.g. to reset the app's cache before navigation).
`createAuthRouteGuards({ loginPath, profilePath })` supplies `authenticated`
for the protected layout, `settingsIndex` to redirect to Profile, and `admin`
for Users, OIDC, Backup and other restricted routes. The admin guard expects
the QueryClient in the router context. If auth is mounted somewhere other than
`/auth`, pass the same `client` to both route helpers that you use in
`AuthClientContext` for the login form.

Install `auth-change-password` and add its route **outside** the protected
layout. The protected layout and login route send users with
`mustChangePassword` here. This route only renders for a session that still
needs to change its password, and it validates the original destination.
If you override `passwordChangePath`, use the same path in the login page and
all three route helpers.

```tsx
// routes/change-password.tsx
import { createFileRoute } from "@tanstack/react-router";
import { AuthChangePasswordPage } from "@/components/ui/auth-change-password";
import { createPasswordChangeRouteOptions } from "@/components/ui/auth-routes";

export const Route = createFileRoute("/change-password")({
  ...createPasswordChangeRouteOptions({ fallbackPath: "/dashboard" }),
  component: function ChangePasswordRoute() {
    const { redirect } = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
      <AuthChangePasswordPage
        onSuccess={() => void navigate({ href: redirect ?? "/dashboard", replace: true })}
        onSignedOut={() => void navigate({ to: "/login", replace: true })}
      />
    );
  },
});
```

#### Backup settings

Add the block to an admin-guarded route (the server must enforce admin access
on every backup endpoint):

```tsx
export const Route = createFileRoute("/_authed/settings/backup")({
  beforeLoad: createAuthRouteGuards().admin,
  component: () => <BackupSettings onRestored={() => refreshAppData()} />,
});
```

`BackupSettings` fetches `exportUrl` (default `/api/backup/export`) and saves
the ZIP with the server's `Content-Disposition` filename, or `backup.zip` if
none is available. Override `client.exportBackup(url)` to supply a custom
transport returning a `Response`. For large archives, set `streamExport` to
use a native download link to `exportUrl` instead. This skips
`client.exportBackup` and does not buffer a Blob in the app. Serve the URL
with browser-accessible authentication and a `Content-Disposition: attachment`
header to supply the filename. The browser handles download progress and errors.

The block stages multipart `file` at `/api/backup/import`,
polls the resulting job, previews the available manifest, and requires
confirmation before submitting the restore. The preview shows the export time
only when the manifest includes a valid `created_at`. The default client uses
`GET /api/backup/import/:id` and `POST /api/backup/import/:id/apply`.
Use `createBackupImportClient(importUrl)` for another REST base path or pass a
`client` with `stage(file)`, `get(id, signal)`, and `restore(id)` to adapt
GraphQL or app-specific job endpoints to the exported `BackupJob` type.
Set `showUploadProgress` to show a percentage during upload. The built-in
REST client uses XMLHttpRequest for this opt-in; custom clients can report
progress as 0–100 with the optional second argument to
`stage(file, onProgress?)`. The upload status remains indeterminate if the
transport cannot measure its length.

Customize `exportDescription`, `importDescription`, and
`restoreDescription` to explain what the app includes or replaces. Set
`pollInterval` in milliseconds (default 1000). To resume a job after reload,
persist its ID with `onJobChange` and pass it back as `jobId`; leave
`jobId` undefined for local state. To also retain the original ZIP name,
persist `{ id, fileName }` from `onJobStaged` (for example, in
`sessionStorage`) and pass the fields back as `jobId` and `jobFilename`.
The name is shown in the validated backup preview. Use `onJobDiscarded(id)`
to remove both persisted values when the user starts a replacement upload
after the job lookup returned HTTP 404 or 410. Custom clients can signal
this by rejecting `get` with an error carrying the numeric `status`.
`onRestored` runs when a
completed job is observed. App-specific job history, cancellation, and cache
invalidation stay with the app.

#### Task runs

`TaskRuns` displays the run history below its title, **Clear finished** button,
and optional app-specific children. Pass `runs` (an array of `TaskRunItem`),
`loading`, and an `error` message when loading fails. Both apps' GraphQL run
shapes work directly, including Asset Hoarder's optional `dryRun` flag.
The block uses shadcn Trace for status and Code Block for plain-text output.

```tsx
import { TaskRuns } from "@/components/ui/task-runs";

<TaskRuns
  title="Tasks"
  runs={runs.data}
  loading={runs.isLoading}
  error={runs.isError ? "Failed to load task runs." : undefined}
  onRunAction={(id, action) =>
    action === "Remove" ? remove.mutateAsync(id) : cancel.mutateAsync(id)
  }
  onClearFinished={() => clear.mutateAsync()}
>
  <TasksList />
</TaskRuns>
```

**Stop** (running) and **Cancel** (queued) can use the same cancellation
mutation. **Remove** applies to finished runs only. Return the mutation promise
from each callback to disable its button while pending and let the block
display an error if it rejects. The app owns data fetching, polling, cache
invalidation, and authorization. Use `TaskRunCard` with `run` and
`onRunAction` to render a single run without the list header.

#### Infinite sentinel

Place `InfiniteSentinel` after the last rendered page. It calls `onVisible`
when the marker enters the viewport; pass `root` for a nested scroll
container or `rootMargin` to prefetch before the marker is visible.
Disable observation while fetching or after the last page; the app owns
server pagination and can provide a manual Load more action.

```tsx
<InfiniteSentinel
  disabled={!hasNextPage || isFetchingNextPage}
  onVisible={() => void fetchNextPage()}
  rootMargin="200px"
/>
```

## Local development

```bash
pnpm install
pnpm exec playwright install chromium  # once, for Storybook browser tests
pnpm dev          # Storybook at http://localhost:6006/
```

Useful scripts:

| Script | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm storybook` | Storybook dev server on port 6006 |
| `pnpm build` | Typecheck + production Storybook build |
| `pnpm build-storybook` | Production Storybook build only |
| `pnpm typecheck` | TypeScript project references check |
| `pnpm lint` | oxlint |
| `pnpm test` / `pnpm test:run` | Vitest unit tests plus Storybook browser tests (watch / once) |

Stories live next to the published components under `src/registry/**/*.stories.tsx`, grouped as `Cyphix/...`. They render the registry components directly with args/controls, `play` interactions, and a11y checks; shadcn primitives and internal wrappers are not shown. The preview forces dark mode and provides TanStack Query, a memory TanStack Router, Sonner, and the MirageJS mock API.

The in-browser MirageJS mock (`/api/...`) runs in Storybook by default; set `VITE_MOCK_API=false` at build time to disable it. The Docker image leaves it enabled. It will not respond to `curl` against the server URL.

## Docker image

`docker-compose.yml` builds Storybook from this repo and serves the static gallery with the mock API enabled (`VITE_MOCK_API=true`).

The Compose stack requires an existing Docker network named `nginx_bridge` by default. Set `PROXY_NETWORK` to use a different existing network. When Nginx Proxy Manager is attached to the same network, forward to `http://react-components:80`.

```bash
docker compose up -d --build
```

Then open `http://localhost:5173/`. Set `SHOWCASE_PORT` to change the host port. Prebuilt images are also published to `ghcr.io/cyphix/react-components` by `.github/workflows/docker.yml` on `v*` tags.

## Project layout

```text
registry.json                 # Root registry (includes src/registry/registry.json)
.storybook/                   # Storybook config, theme, and test providers
src/
  registry/                   # Published custom components
    registry.json
    <name>/<name>.tsx
    <name>/<name>.stories.tsx  # Direct component stories
    default/ui/               # Published UI imported by other registry items
    default/lib/              # Published library code imported by registry items
  components/ui/              # Vendored shadcn primitives (not published)
  storybook/                  # Shared story fixtures
  mocks/server.ts             # MirageJS mock auth API
```

Stack: Vite, React, TypeScript, Tailwind CSS v4, Storybook, TanStack Router, TanStack Query, TanStack Table, TanStack Form, Zod, MirageJS, Vitest.

## Add a custom component

1. Create `src/registry/<name>/<name>.tsx`. If other items import it, place it under
   `src/registry/default/ui/` (or `default/lib/` for library code), so shadcn
   rewrites imports to the consumer's UI or library alias.
2. Declare it in `src/registry/registry.json` (paths relative to that file). Use plain names in `registryDependencies` for shadcn primitives, and `cyphix/react-components/<name>` for other custom components.
3. Add a Storybook story at `src/registry/<name>/<name>.stories.tsx` with `component`, args/argTypes controls, and `play` interactions where useful.
4. Validate:

```bash
pnpm dlx shadcn@latest registry validate
```

After pushing to GitHub, the item is available as `cyphix/react-components/<name>`.

## License

See [LICENSE](./LICENSE).
