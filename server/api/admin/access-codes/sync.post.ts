import { getPool } from '~/server/utils/db'
import { createAccessCode } from '~/server/utils/access-code'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()

    await conn.execute(`
      INSERT IGNORE INTO sale_item (scope_mode, book_code, title)
      SELECT 'book', book_code, MAX(book_name)
      FROM textbook_unit
      WHERE status = 1
      GROUP BY book_code
    `)
    await conn.execute(`
      INSERT IGNORE INTO sale_item (scope_mode, book_code, title)
      VALUES ('all', '', '全站永久打印解锁')
    `)

    const [rows] = await conn.execute(`
      SELECT s.id
      FROM sale_item s
      LEFT JOIN access_code c ON c.id = s.active_code_id
      WHERE s.active_code_id IS NULL OR c.status IS NULL OR c.status <> 'active'
      ORDER BY FIELD(s.scope_mode, 'all', 'book'), s.book_code
    `)
    const items = rows as any[]
    let created = 0

    for (const item of items) {
      const [maxRows] = await conn.execute(
        'SELECT COALESCE(MAX(version), 0) AS v FROM access_code WHERE sale_item_id = ?',
        [item.id]
      )
      const version = Number((maxRows as any[])[0]?.v || 0) + 1
      const code = await createAccessCode(conn, Number(item.id), version)
      await conn.execute(
        'UPDATE sale_item SET active_code_id = ? WHERE id = ?',
        [code.id, item.id]
      )
      created++
    }

    await conn.execute(
      `INSERT INTO usage_log (action, meta_json)
       VALUES ('sync', ?)`,
      [JSON.stringify({ created })]
    )

    await conn.commit()
    return { ok: true, created, total: items.length }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
})
