import { query } from '~/server/utils/db'

interface UnitRow {
  id: number | string
  unit_key: string
  unit_title: string
  unit_desc: string
  unit_sort: number
  word_count: number
}

export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code')
  if (!code) throw createError({ statusCode: 400, statusMessage: '缺少书籍编码' })

  const rows = await query<UnitRow>(`
    SELECT u.id, u.unit_key, u.unit_title, u.unit_desc, u.unit_sort,
           COUNT(w.id) AS word_count
    FROM textbook_unit u
    LEFT JOIN word_entry w ON w.unit_id = u.id
    WHERE u.book_code = ? AND u.status = 1
    GROUP BY u.id
    ORDER BY u.unit_sort, u.unit_key
  `, [code])

  return rows.map(r => ({
    id: Number(r.id),
    unitKey: r.unit_key,
    unitTitle: r.unit_title,
    unitDesc: r.unit_desc,
    unitSort: Number(r.unit_sort),
    wordCount: Number(r.word_count)
  }))
})
