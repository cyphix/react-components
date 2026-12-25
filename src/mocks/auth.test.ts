import { AuthClient } from '@/registry/default/lib/auth-client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { makeServer } from './server'

let server: ReturnType<typeof makeServer>
const client = new AuthClient()
beforeEach(() => { server = makeServer({ environment: 'test' }) })
afterEach(() => server.shutdown())

it('serves config, session, and user management through the auth client', async () => {
 expect((await client.getConfig()).passwordLogin).toBe(true)
 expect((await client.me())?.role).toBe('admin')
 const user = await client.adminCreateUser({ username: 'newuser', role: 'user' })
 expect((await client.adminListUsers()).nodes.some(u => u.id === user.id)).toBe(true)
 expect((await client.adminUpdateUser(user.id, { disabled: true })).disabled).toBe(true)
 await client.adminDeleteUser(user.id)
 expect((await client.adminListUsers()).nodes.some(u => u.id === user.id)).toBe(false)
 expect((await client.updateProfile({ email: 'changed@example.com' })).email).toBe('changed@example.com')
})

it('pages through users in username order', async () => {
 await client.adminCreateUser({ username: 'zoe', role: 'user' })
 expect(await client.adminListUsers(2, 2)).toMatchObject({ nodes: [{ username: 'zoe' }], total: 3 })
})

it('handles empty passkeys, failed login, and session changes', async () => {
 await client.deletePasskey(1)
 expect(await client.listPasskeys()).toEqual([])
 await expect(client.login('admin', 'wrong')).rejects.toThrow('Use admin')
 await client.logout()
 expect(await client.me()).toBeNull()
 expect((await client.login('admin', 'DemoPassword123!')).username).toBe('admin')
})

it('blocks protected routes until a user replaces their initial password', async () => {
 const username = 'pending-admin'
 const password = 'InitialPassword123!'
 await client.adminCreateUser({ username, password, role: 'admin' })
 expect((await client.login(username, password)).mustChangePassword).toBe(true)

 for (const [method, path] of [
  ['GET', '/auth/admin/users'],
  ['POST', '/auth/admin/users'],
  ['PATCH', '/auth/me'],
  ['GET', '/auth/passkeys'],
  ['POST', '/auth/passkey/register/begin'],
  ['PUT', '/api/me/avatar'],
  ['GET', '/api/backup/export'],
 ]) {
  const response = await fetch(path, { method })
  expect(response.status, `${method} ${path}`).toBe(403)
  expect(await response.json()).toEqual({ code: 'PASSWORD_CHANGE_REQUIRED' })
 }

 expect((await client.me())?.mustChangePassword).toBe(true)
 expect((await client.getConfig()).passwordLogin).toBe(true)
 await client.logout()
 expect(await client.me()).toBeNull()

 await client.login(username, password)
 await client.changePassword(password, 'ReplacementPassword123!')
 expect((await client.me())?.mustChangePassword).toBe(false)
 expect((await client.adminListUsers()).nodes).toEqual(expect.arrayContaining([expect.objectContaining({ username })]))
 expect((await fetch('/api/backup/export')).status).toBe(200)
})
