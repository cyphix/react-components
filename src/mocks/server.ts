import { createServer, Response } from 'miragejs'
import type { AnyRegistry } from 'miragejs/-types'
import type { Middleware } from 'miragejs/server'

const backupArchive = 'UEsDBBQAAAAAAAAAIQDa0dOODgAAAA4AAAALAAAAYmFja3VwLmpzb257InJlY29yZHMiOltdfVBLAQIUAxQAAAAAAAAAIQDa0dOODgAAAA4AAAALAAAAAAAAAAAAAACAAQAAAABiYWNrdXAuanNvblBLBQYAAAAAAQABADkAAAA3AAAAAAA='

export function makeServer({ environment = 'development' } = {}) {
  const server = createServer({
    environment,
    routes() {
      const initialUser = { id: 1, username: 'admin', email: 'admin@example.com', role: 'admin', disabled: false, hasPassword: true, mustChangePassword: false, passkeyCount: 1, oidcLinked: false, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
      let users = [{ ...initialUser }, { ...initialUser, id: 2, username: 'alice', email: 'alice@example.com', role: 'user' }]
      let session: typeof initialUser | null = { ...initialUser }
      const demoPassword = 'DemoPassword123!'
      const passwords = new Map([[1, demoPassword], [2, demoPassword]])
      let passkeys = [{ id: 1, name: 'Laptop', createdAt: initialUser.createdAt, lastUsedAt: null }]
      let nextId = 3
      const missing = () => new Response(404, {}, { message: 'User not found' })
      this.get('/auth/config', () => ({ passwordLogin: true, passkeys: true, oidcMode: 'disabled', oidcProviders: [], devAutoLogin: false }))
      this.get('/auth/me', () => session ?? new Response(401, {}, { message: 'Not signed in' }))
      this.post('/auth/login', (_schema, request) => {
        const input = JSON.parse(request.requestBody)
        const user = users.find(user => user.username === input.identifier || user.email === input.identifier)
        if (!user || !passwords.has(user.id) || input.password !== passwords.get(user.id)) return new Response(401, {}, { message: 'Use admin / DemoPassword123!' })
        session = { ...user }
        return user
      })
      this.post('/auth/logout', () => { session = null; return new Response(204) })
      const changePassword = (user: typeof initialUser | null, body: string) => {
        if (!user) return new Response(401, {}, { message: 'Not signed in' })
        const { currentPassword, newPassword } = JSON.parse(body)
        if (user.hasPassword && currentPassword !== passwords.get(user.id)) return new Response(401, {}, { message: 'Current password is incorrect' })
        if (newPassword === currentPassword) return new Response(400, {}, { message: 'New password must differ from current password' })
        const updates = { hasPassword: true, mustChangePassword: false }
        passwords.set(user.id, newPassword)
        Object.assign(user, updates)
        const stored = users.find(candidate => candidate.id === user.id)
        if (stored) Object.assign(stored, updates)
        return new Response(204)
      }
      this.post('/auth/password', (_schema, request) => changePassword(session, request.requestBody))

      const firstLoginPath = '/storybook/first-login/auth'
      let firstLoginSession: typeof initialUser | null = null
      this.post(`${firstLoginPath}/login`, () => {
        firstLoginSession = { ...initialUser, id: 0, username: 'first-login', role: 'user', mustChangePassword: true }
        passwords.set(firstLoginSession.id, demoPassword)
        return firstLoginSession
      })
      this.get(`${firstLoginPath}/me`, () => firstLoginSession ?? new Response(401, {}, { message: 'Not signed in' }))
      this.post(`${firstLoginPath}/password`, (_schema, request) => changePassword(firstLoginSession, request.requestBody))
      this.post(`${firstLoginPath}/logout`, () => { firstLoginSession = null; return new Response(204) })

      // Browser credential ceremonies require a real relying party.
      const passkeyNotAvailable = () => new Response(400, {}, { message: 'Passkey ceremonies require a real goauth server.' })
      for (const stage of ['begin', 'finish']) {
        this.post(`/auth/passkey/login/${stage}`, passkeyNotAvailable)
      }

      const requirePasswordChanged: Middleware<AnyRegistry> = (_schema, _request, next) => session?.mustChangePassword
        ? new Response(403, {}, { code: 'PASSWORD_CHANGE_REQUIRED' })
        : next!()
      // Mirage's middleware declaration uses the DOM Response instead of its own route response type.
      this.middleware = [requirePasswordChanged] as unknown as typeof this.middleware

      this.patch('/auth/me', (_schema, request) => {
        if (!session) return new Response(401, {}, { message: 'Not signed in' })
        Object.assign(session, JSON.parse(request.requestBody), { updatedAt: new Date().toISOString() })
        return session
      })
      this.get('/auth/admin/users', (_schema, request) => {
        const page = Number(request.queryParams?.page ?? 1)
        const pageSize = Number(request.queryParams?.pageSize ?? 25)
        const sorted = [...users].sort((a, b) => a.username.localeCompare(b.username))
        return { nodes: sorted.slice((page - 1) * pageSize, page * pageSize), total: sorted.length }
      })
      this.post('/auth/admin/users', (_schema, request) => {
        const input = JSON.parse(request.requestBody)
        if (users.some(user => user.username === input.username)) return new Response(409, {}, { message: 'Username already exists' })
        const user = { ...initialUser, id: nextId++, username: input.username, email: input.email || null, role: input.role || 'user', hasPassword: !!input.password, mustChangePassword: !!input.password, passkeyCount: 0 }
        if (input.password) passwords.set(user.id, input.password)
        users.push(user)
        return user
      })
      this.patch('/auth/admin/users/:id', (_schema, request) => {
        const user = users.find(user => user.id === Number(request.params.id))
        if (!user) return missing()
        const { password, ...input } = JSON.parse(request.requestBody)
        if (password) passwords.set(user.id, password)
        Object.assign(user, input, { updatedAt: new Date().toISOString() }, password ? { hasPassword: true } : {})
        return user
      })
      this.delete('/auth/admin/users/:id', (_schema, request) => {
        passwords.delete(Number(request.params.id))
        users = users.filter(user => user.id !== Number(request.params.id))
        return new Response(204)
      })
      this.get('/auth/passkeys', () => passkeys)
      this.delete('/auth/passkeys/:id', (_schema, request) => {
        passkeys = passkeys.filter(key => key.id !== Number(request.params.id))
        return new Response(204)
      })
      for (const stage of ['begin', 'finish']) {
        this.post(`/auth/passkey/register/${stage}`, passkeyNotAvailable)
      }
      let hasAvatar = false
      const avatar = () => hasAvatar
        ? new Response(200, { 'Content-Type': 'image/svg+xml' }, '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="teal"/><text x="12" y="42" fill="white" font-size="28">AD</text></svg>')
        : new Response(404)
      this.get('/api/me/avatar', avatar)
      this.get('/api/admin/users/:id/avatar', avatar)
      this.get('/admin/users/:id/avatar', avatar)
      this.put('/api/me/avatar', () => { hasAvatar = true; if (session) session.updatedAt = new Date().toISOString(); return new Response(204) })
      this.delete('/api/me/avatar', () => { hasAvatar = false; if (session) session.updatedAt = new Date().toISOString(); return new Response(204) })
      const backupJobs = new Map<string, { status: string; reads: number; legacy: boolean }>()
      let nextBackupId = 1
      this.get('/api/backup/export', () => new Response(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="storybook-backup.zip"',
        'Content-Length': String(atob(backupArchive).length),
        'X-Mirage-Body-Encoding': 'base64',
      }, backupArchive))
      this.post('/api/backup/import', (_schema, request) => {
        const id = String(nextBackupId++)
        backupJobs.set(id, { status: 'validating', reads: 0, legacy: request.queryParams.version === '1' })
        return { id }
      })
      this.get('/api/backup/import/:id', (_schema, request) => {
        const id = request.params.id
        const job = backupJobs.get(id)
        if (!job) return new Response(404, {}, { message: 'Backup not found' })
        if (job.reads++ > 0) {
          if (job.status === 'validating') job.status = 'ready'
          if (job.status === 'restoring') job.status = 'complete'
        }
        return {
          id, status: job.status,
          manifest: job.legacy
            ? { version: 1, counts: { records: 12 } }
            : { version: 2, created_at: '2026-01-01T00:00:00Z', counts: { records: 12 } },
        }
      })
      this.post('/api/backup/import/:id/apply', (_schema, request) => {
        const job = backupJobs.get(request.params.id)
        if (!job || job.status !== 'ready') return new Response(409, {}, { message: 'Backup is not ready' })
        job.status = 'restoring'
        job.reads = 0
        return new Response(204)
      })
      this.namespace = 'api'
      // Small delay so loading states are observable in stories.
      this.timing = 400
    },
  })

  // Pretender's fake XHR only accepts string bodies.
  const fetch = globalThis.fetch
  const shutdown = server.shutdown.bind(server)
  globalThis.fetch = async (input, init) => {
    const response = await fetch(input, init)
    if (response.headers.get('X-Mirage-Body-Encoding') !== 'base64') return response

    const headers = new Headers(response.headers)
    headers.delete('X-Mirage-Body-Encoding')
    const bytes = Uint8Array.from(atob(await response.text()), (character) => character.charCodeAt(0))
    const blob = new Blob([bytes], { type: headers.get('Content-Type') ?? '' })
    return new globalThis.Response(blob, { status: response.status, headers })
  }
  server.shutdown = () => {
    globalThis.fetch = fetch
    shutdown()
  }
  return server
}
