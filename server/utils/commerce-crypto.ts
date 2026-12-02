import crypto from 'node:crypto'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const AES_SALT = 'english-dictation-commerce-v1'

let cachedKey: { secret: string; key: Buffer } | null = null

function appSecret(): string {
  const secret = String(useRuntimeConfig().appSecret || '')
  if (secret.length < 24) {
    throw createError({
      statusCode: 500,
      statusMessage: 'APP_SECRET 未配置或长度不足 24 位'
    })
  }
  return secret
}

function aesKey(): Buffer {
  const secret = appSecret()
  if (cachedKey?.secret === secret) return cachedKey.key
  const key = crypto.scryptSync(secret, AES_SALT, 32)
  cachedKey = { secret, key }
  return key
}

export function normalizeCode(code: unknown): string {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function hashCode(code: unknown): string {
  return crypto.createHmac('sha256', appSecret()).update(normalizeCode(code)).digest('hex')
}

export function generateCode(): string {
  const bytes = crypto.randomBytes(12)
  const raw = Array.from(bytes, b => CODE_ALPHABET[b & 31]).join('')
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`
}

export function encryptCode(code: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey(), iv)
  const data = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [iv.toString('base64'), tag.toString('base64'), data.toString('base64')].join('.')
}

export function decryptCode(payload: string): string {
  try {
    const [ivText, tagText, dataText] = String(payload || '').split('.')
    if (!ivText || !tagText || !dataText) throw new Error('invalid payload')
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey(), Buffer.from(ivText, 'base64'))
    decipher.setAuthTag(Buffer.from(tagText, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(dataText, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    throw createError({ statusCode: 500, statusMessage: '兑换码解密失败，请检查 APP_SECRET' })
  }
}

export function generateDeviceToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashDeviceToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function shortDeviceId(id: number | string): string {
  return Number(id).toString(36).toUpperCase().padStart(6, '0').slice(-6)
}

export function todayText(): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date()).map(p => [p.type, p.value])
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}
