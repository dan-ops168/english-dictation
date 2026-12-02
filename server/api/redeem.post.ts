import { getPool } from '~/server/utils/db'
import { getOrCreateSubject } from '~/server/utils/device-auth'
import { hashCode, normalizeCode } from '~/server/utils/commerce-crypto'
import { allowRate } from '~/server/utils/rate-limit'

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (!allowRate(`redeem:${ip}`, 10, 60 * 1000)) {
    throw createError({ statusCode: 429, statusMessage: '尝试过于频繁，请稍后再试' })
  }

  const body = await readBody(event)
  const input = normalizeCode(body?.code)
  if (!input) {
    throw createError({ statusCode: 400, statusMessage: '请输入兑换码' })
  }

  const subject = await getOrCreateSubject(event)
  const codeHash = hashCode(input)
  const ua = (getRequestHeader(event, 'user-agent') || '').slice(0, 255)

  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()

    const [codeRows] = await conn.execute(
      `SELECT c.id, c.status, c.sale_item_id, s.scope_mode, s.book_code, s.title
       FROM access_code c
       JOIN sale_item s ON s.id = c.sale_item_id
       WHERE c.code_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [codeHash]
    )
    const codeRow = (codeRows as any[])[0]
    if (!codeRow) {
      throw createError({ statusCode: 404, statusMessage: '兑换码不存在，请检查后重试' })
    }
    if (codeRow.status !== 'active') {
      throw createError({
        statusCode: 410,
        statusMessage: '该兑换码已失效，请重新下载购买时收到的网盘文件'
      })
    }

    const [existingRows] = await conn.execute(
      'SELECT id, status FROM entitlement WHERE subject_id = ? AND access_code_id = ? LIMIT 1',
      [subject.id, codeRow.id]
    )
    const existing = (existingRows as any[])[0]
    if (existing?.status === 'active') {
      await conn.execute(
        `INSERT INTO usage_log (subject_id, action, sale_item_id, access_code_id, book_code, meta_json, ip, ua)
         VALUES (?, 'redeem', ?, ?, ?, ?, ?, ?)`,
        [subject.id, codeRow.sale_item_id, codeRow.id, codeRow.book_code || null, JSON.stringify({ already: true }), ip, ua]
      )
      await conn.commit()
      return {
        ok: true,
        already: true,
        entitlement: {
          scopeMode: codeRow.scope_mode,
          bookCode: codeRow.book_code,
          title: codeRow.title
        }
      }
    }

    if (existing) {
      await conn.execute(
        `UPDATE entitlement
         SET status = 'active', revoked_at = NULL
         WHERE id = ?`,
        [existing.id]
      )
    } else {
      await conn.execute(
        `INSERT INTO entitlement
           (subject_id, sale_item_id, access_code_id, scope_mode, book_code, status)
         VALUES (?, ?, ?, ?, ?, 'active')`,
        [subject.id, codeRow.sale_item_id, codeRow.id, codeRow.scope_mode, codeRow.book_code]
      )
      await conn.execute(
        'UPDATE access_code SET redeem_count = redeem_count + 1 WHERE id = ?',
        [codeRow.id]
      )
    }

    await conn.execute(
      `INSERT INTO usage_log (subject_id, action, sale_item_id, access_code_id, book_code, meta_json, ip, ua)
       VALUES (?, 'redeem', ?, ?, ?, ?, ?, ?)`,
      [subject.id, codeRow.sale_item_id, codeRow.id, codeRow.book_code || null, null, ip, ua]
    )

    await conn.commit()
    return {
      ok: true,
      already: false,
      entitlement: {
        scopeMode: codeRow.scope_mode,
        bookCode: codeRow.book_code,
        title: codeRow.title
      }
    }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
})
