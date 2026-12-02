import { getPool } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const saleItemId = Number(body?.saleItemId)
  if (!Number.isInteger(saleItemId) || saleItemId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少有效的售卖项' })
  }

  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()

    const [saleRows] = await conn.execute(
      'SELECT id, active_code_id FROM sale_item WHERE id = ? FOR UPDATE',
      [saleItemId]
    )
    const saleItem = (saleRows as any[])[0]
    if (!saleItem) throw createError({ statusCode: 404, statusMessage: '售卖项不存在' })
    if (!saleItem.active_code_id) {
      throw createError({ statusCode: 400, statusMessage: '当前没有生效兑换码' })
    }

    const [codeRows] = await conn.execute(
      'SELECT id FROM access_code WHERE id = ? FOR UPDATE',
      [saleItem.active_code_id]
    )
    const code = (codeRows as any[])[0]
    if (!code) throw createError({ statusCode: 404, statusMessage: '兑换码不存在' })

    await conn.execute(
      `UPDATE access_code
       SET status = 'disabled', disabled_at = NOW()
       WHERE id = ?`,
      [code.id]
    )
    const [revokeResult] = await conn.execute(
      `UPDATE entitlement
       SET status = 'revoked', revoked_at = NOW()
       WHERE access_code_id = ? AND status = 'active'`,
      [code.id]
    )
    const revokedCount = Number((revokeResult as any).affectedRows || 0)

    await conn.execute(
      'UPDATE sale_item SET active_code_id = NULL WHERE id = ?',
      [saleItemId]
    )
    await conn.execute(
      `INSERT INTO usage_log (action, sale_item_id, access_code_id, meta_json)
       VALUES ('disable', ?, ?, ?)`,
      [saleItemId, code.id, JSON.stringify({ revokedCount })]
    )

    await conn.commit()
    return { ok: true, revokedCount }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
})
