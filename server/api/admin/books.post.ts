import { query } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const b = await readBody(event)
  const bookCode = String(b.bookCode || '').trim()
  if (!bookCode) throw createError({ statusCode: 400, statusMessage: '缺少 bookCode' })

  const m = bookCode.match(/-(\d{4})$/)
  const editionYear = Number(b.editionYear || (m ? m[1] : 0)) || 0

  const r = await query<any>(`
    UPDATE textbook_unit
    SET version_code=?, version_name=?, version_short=?, grade=?, semester=?,
        edition=?, edition_year=?, book_name=?, updated_at=NOW()
    WHERE book_code=?
  `, [
    String(b.versionCode || ''),
    String(b.versionName || ''),
    String(b.versionShort || ''),
    Number(b.grade || 0),
    Number(b.semester || 2),
    String(b.edition || ''),
    editionYear,
    String(b.bookName || ''),
    bookCode
  ])

  return { ok: true, affected: Number(r?.affectedRows || 0) }
})
