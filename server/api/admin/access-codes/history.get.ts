import { query } from '~/server/utils/db'
import { decryptCode } from '~/server/utils/commerce-crypto'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const q = getQuery(event)
  const saleItemId = Number(q.saleItemId)
  if (!Number.isInteger(saleItemId) || saleItemId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少有效的售卖项' })
  }

  const rows = await query<any>(`
    SELECT id, code_cipher, version, status, redeem_count, created_at, disabled_at
    FROM access_code
    WHERE sale_item_id = ?
    ORDER BY version DESC, id DESC
  `, [saleItemId])

  return rows.map(r => ({
    id: Number(r.id),
    code: decryptCode(r.code_cipher),
    version: Number(r.version),
    status: r.status,
    redeemCount: Number(r.redeem_count),
    createdAt: r.created_at,
    disabledAt: r.disabled_at
  }))
})
