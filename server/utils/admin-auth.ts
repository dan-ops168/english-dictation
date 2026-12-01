import crypto from 'node:crypto'

export function adminToken(): string {
  const password = String(useRuntimeConfig().adminPassword || '')
  return crypto.createHash('sha256').update(`${password}|english-dictation-admin`).digest('hex')
}

export function isAdminAuthed(event: any): boolean {
  return getCookie(event, 'ed_admin') === adminToken()
}

export function requireAdmin(event: any) {
  if (!isAdminAuthed(event)) {
    throw createError({ statusCode: 401, statusMessage: '未登录后台' })
  }
}
