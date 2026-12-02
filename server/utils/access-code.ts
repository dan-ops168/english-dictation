import type { PoolConnection } from 'mysql2/promise'
import {
  encryptCode,
  generateCode,
  hashCode,
  normalizeCode
} from '~/server/utils/commerce-crypto'

export interface CreatedAccessCode {
  id: number
  code: string
}

export async function createAccessCode(
  conn: PoolConnection,
  saleItemId: number,
  version: number,
  customCode?: string
): Promise<CreatedAccessCode> {
  const custom = customCode ? normalizeCode(customCode) : ''
  if (custom && !/^[A-Z0-9]{8,32}$/.test(custom)) {
    throw createError({ statusCode: 400, statusMessage: '自定义兑换码需为 8-32 位字母或数字' })
  }

  let code = custom || generateCode()
  for (let attempt = 0; attempt < 8; attempt++) {
    const hash = hashCode(code)
    const [rows] = await conn.execute(
      'SELECT id FROM access_code WHERE code_hash = ? LIMIT 1',
      [hash]
    )
    if ((rows as any[]).length) {
      if (custom) {
        throw createError({ statusCode: 409, statusMessage: '该兑换码已存在，请更换' })
      }
      code = generateCode()
      continue
    }

    const [result] = await conn.execute(
      `INSERT INTO access_code
         (sale_item_id, code_hash, code_cipher, version, status)
       VALUES (?, ?, ?, ?, 'active')`,
      [saleItemId, hash, encryptCode(code), version]
    )
    return { id: Number((result as any).insertId), code }
  }

  throw createError({ statusCode: 500, statusMessage: '生成兑换码失败，请重试' })
}
