import { query, queryOne } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const q = getQuery(event)
  const bookCode = String(q.bookCode || '').trim()
  if (!bookCode) throw createError({ statusCode: 400, statusMessage: '缺少 bookCode' })

  const book = await queryOne<any>(`
    SELECT book_code, version_code, version_name, version_short, grade, semester,
           edition, edition_year, book_name, MAX(status) AS book_status
    FROM textbook_unit WHERE book_code = ? GROUP BY book_code
  `, [bookCode])

  const units = await query<any>(`
    SELECT u.id, u.unit_key, u.unit_title, u.unit_desc, u.unit_sort, u.status,
           u.verified, u.verified_at,
           (SELECT COUNT(*) FROM word_entry w WHERE w.unit_id = u.id) AS word_count
    FROM textbook_unit u
    WHERE u.book_code = ?
    ORDER BY u.unit_sort, u.unit_key
  `, [bookCode])

  return {
    book: book ? {
      bookCode: book.book_code,
      versionCode: book.version_code,
      versionName: book.version_name,
      versionShort: book.version_short,
      grade: Number(book.grade),
      semester: Number(book.semester),
      edition: book.edition,
      editionYear: Number(book.edition_year),
      bookName: book.book_name
    } : null,
    units: units.map(u => ({
      id: Number(u.id),
      unitKey: u.unit_key,
      unitTitle: u.unit_title,
      unitDesc: u.unit_desc,
      unitSort: Number(u.unit_sort),
      status: Number(u.status),
      verified: Number(u.verified) === 1,
      verifiedAt: u.verified_at ? String(u.verified_at) : '',
      wordCount: Number(u.word_count)
    }))
  }
})
