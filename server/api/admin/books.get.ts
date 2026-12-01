import { query } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const rows = await query<any>(`
    SELECT book_code,
           MAX(book_name)      AS book_name,
           MAX(version_code)   AS version_code,
           MAX(version_name)   AS version_name,
           MAX(version_short)  AS version_short,
           MAX(grade)          AS grade,
           MAX(semester)       AS semester,
           MAX(edition)        AS edition,
           MAX(edition_year)   AS edition_year,
           COUNT(*)            AS unit_count,
           SUM(status = 1)     AS active_units
    FROM textbook_unit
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
    unitCount: Number(r.unit_count),
    activeUnits: Number(r.active_units)
  }))
})
