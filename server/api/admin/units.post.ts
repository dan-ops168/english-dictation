import { queryOne } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const b = await readBody(event)

  const bookCode = String(b.bookCode || '').trim()
  const unitKey = String(b.unitKey || '').trim()
  if (!bookCode || !unitKey) {
    throw createError({ statusCode: 400, statusMessage: 'bookCode 和 unitKey 必填' })
  }
  if (!/^[a-zA-Z0-9_-]{1,16}$/.test(unitKey)) {
    throw createError({ statusCode: 400, statusMessage: 'unitKey 只能包含字母、数字、下划线、短横线' })
  }

  const existing = await queryOne<any>(
    'SELECT * FROM textbook_unit WHERE book_code = ? LIMIT 1', [bookCode]
  )

  const edition = String(b.edition ?? existing?.edition ?? '')
  const m = bookCode.match(/-(\d{4})$/)
  const editionYear = Number(b.editionYear ?? (m ? m[1] : existing?.edition_year ?? 0)) || 0

  const hasVerified = typeof b.verified === 'boolean' || b.verified === 0 || b.verified === 1
  const verifiedVal: number | null = hasVerified ? (b.verified ? 1 : 0) : null
  // INSERT 时默认未核对；UPDATE 时 null 表示不修改
  const verifiedForInsert = verifiedVal ?? 0
  const verifiedAtForInsert = verifiedVal === 1 ? new Date() : null

  await queryOne<any>(`
    INSERT INTO textbook_unit
      (book_code, version_code, version_name, version_short, grade, semester,
       edition, edition_year, book_name, unit_key, unit_title, unit_desc, unit_sort, status, verified, verified_at, source_batch)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE
      version_code=VALUES(version_code), version_name=VALUES(version_name),
      version_short=VALUES(version_short), grade=VALUES(grade), semester=VALUES(semester),
      edition=VALUES(edition), edition_year=VALUES(edition_year), book_name=VALUES(book_name),
      unit_title=VALUES(unit_title), unit_desc=VALUES(unit_desc), unit_sort=VALUES(unit_sort),
      status=VALUES(status),
      verified=CASE WHEN ? IS NULL THEN verified ELSE ? END,
      verified_at=CASE
        WHEN ? IS NULL THEN verified_at
        WHEN ? = 1 THEN IFNULL(verified_at, NOW())
        ELSE NULL
      END,
      source_batch=VALUES(source_batch), updated_at=NOW()
  `, [
    bookCode,
    String(b.versionCode ?? existing?.version_code ?? ''),
    String(b.versionName ?? existing?.version_name ?? ''),
    String(b.versionShort ?? existing?.version_short ?? ''),
    Number(b.grade ?? existing?.grade ?? 0),
    Number(b.semester ?? existing?.semester ?? 2),
    edition,
    editionYear,
    String(b.bookName ?? existing?.book_name ?? ''),
    unitKey,
    String(b.unitTitle ?? ''),
    String(b.unitDesc ?? ''),
    Number(b.unitSort ?? 0),
    Number(b.status ?? 1),
    verifiedForInsert,
    verifiedAtForInsert,
    'manual',
    // ON DUPLICATE KEY UPDATE params for verified logic
    verifiedVal,
    verifiedVal,
    verifiedVal,
    verifiedVal
  ])

  const row = await queryOne<any>(
    'SELECT id FROM textbook_unit WHERE book_code = ? AND unit_key = ?', [bookCode, unitKey]
  )
  return { ok: true, id: Number(row.id) }
})
