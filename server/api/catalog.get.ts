import { query } from '~/server/utils/db'

interface BookRow {
  book_code: string
  book_name: string
  version_code: string
  version_name: string
  version_short: string
  grade: number
  semester: number
  edition: string
  edition_year: number
  unit_count: number
}

export default defineEventHandler(async () => {
  const rows = await query<BookRow>(`
    SELECT book_code,
           MAX(book_name)      AS book_name,
           MAX(version_code)   AS version_code,
           MAX(version_name)   AS version_name,
           MAX(version_short)  AS version_short,
           MAX(grade)          AS grade,
           MAX(semester)       AS semester,
           MAX(edition)        AS edition,
           MAX(edition_year)   AS edition_year,
           COUNT(*)            AS unit_count
    FROM textbook_unit
    WHERE status = 1
    GROUP BY book_code
    ORDER BY version_code, grade, semester, edition_year DESC, book_code
  `)

  return rows.map(r => ({
    bookCode: r.book_code,
    bookName: r.book_name,
    versionCode: r.version_code,
    versionName: r.version_name,
    versionShort: r.version_short,
    grade: Number(r.grade),
    semester: Number(r.semester),
    edition: r.edition,
    editionYear: Number(r.edition_year),
    unitCount: Number(r.unit_count)
  }))
})
