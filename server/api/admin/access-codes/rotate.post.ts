import { getPool } from '~/server/utils/db'
import { createAccessCode } from '~/server/utils/access-code'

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
      'SELECT id, title, active_code_id FROM sale_item WHERE id = ? FOR UPDATE',
      [saleItemId]
    )
    const saleItem = (saleRows as any[])[0]
    if (!saleItem) throw createError({ statusCode: 404, statusMessage: '售卖项不存在' })

    let oldCode: any = null
    if (saleItem.active_code_id) {
      const [oldRows] = await conn.execute(
        'SELECT id, version, status FROM access_code WHERE id = ? FOR UPDATE',
        [saleItem.active_code_id]
      )
      oldCode = (oldRows as any[])[0] || null
    }

    const [maxRows] = await conn.execute(
      'SELECT COALESCE(MAX(version), 0) AS v FROM access_code WHERE sale_item_id = ?',
      [saleItemId]
    )
    const version = Number((maxRows as any[])[0]?.v || 0) + 1
    const created = await createAccessCode(
      conn,
      saleItemId,
      version,
      body?.customCode ? String(body.customCode) : undefined
    )

    await conn.execute(
      'UPDATE sale_item SET active_code_id = ? WHERE id = ?',
      [created.id, saleItemId]
    )

    let revokedCount = 0
    if (oldCode) {
      await conn.execute(
        `UPDATE access_code
         SET status = 'disabled', disabled_at = NOW()
         WHERE id = ?`,
        [oldCode.id]
      )
      const [revokeResult] = await conn.execute(
        `UPDATE entitlement
         SET status = 'revoked', revoked_at = NOW()
         WHERE access_code_id = ? AND status = 'active'`,
        [oldCode.id]
      )
      revokedCount = Number((revokeResult as any).affectedRows || 0)
    }

    await conn.execute(
      `INSERT INTO usage_log (action, sale_item_id, access_code_id, meta_json)
       VALUES ('rotate', ?, ?, ?)`,
      [saleItemId, created.id, JSON.stringify({ version, revokedCount })]
    )

    await conn.commit()
    return { ok: true, code: created.code, version, revokedCount, saleItemId }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
})
