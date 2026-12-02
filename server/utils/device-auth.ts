import { execute, queryOne } from '~/server/utils/db'
import {
  generateDeviceToken,
  hashDeviceToken
} from '~/server/utils/commerce-crypto'

const COOKIE_NAME = 'ed_device'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export interface DeviceSubject {
  id: number
  tokenHash: string
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE
  }
}

export async function getSubject(event: any): Promise<DeviceSubject | null> {
  const token = getCookie(event, COOKIE_NAME)
  if (!token) return null

  const tokenHash = hashDeviceToken(token)
  const row = await queryOne<any>(
    'SELECT id, token_hash, status FROM app_subject WHERE token_hash = ? LIMIT 1',
    [tokenHash]
  )

  if (!row || Number(row.status) !== 1) {
    deleteCookie(event, COOKIE_NAME, { path: '/' })
    return null
  }

  await execute(
    `UPDATE app_subject
     SET last_seen_at = NOW()
     WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL 1 HOUR)`,
    [row.id]
  )

  return { id: Number(row.id), tokenHash: row.token_hash }
}

export async function getOrCreateSubject(event: any): Promise<DeviceSubject> {
  const existing = await getSubject(event)
  if (existing) return existing

  const token = generateDeviceToken()
  const tokenHash = hashDeviceToken(token)
  const result = await execute(
    'INSERT INTO app_subject (token_hash, last_seen_at) VALUES (?, NOW())',
    [tokenHash]
  )

  setCookie(event, COOKIE_NAME, token, cookieOptions())
  return { id: Number(result.insertId), tokenHash }
}
