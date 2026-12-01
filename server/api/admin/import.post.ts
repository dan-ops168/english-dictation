import { getPool } from '~/server/utils/db'
import { parseCsv, normalizeRows, type ImportRow, type ImportError } from '~/server/utils/csv'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)

  const rawRows = body?.text
    ? parseCsv(String(body.text))
    : Array.isArray(body?.rows) ? body.rows : []

  const batch = String(body?.batch || `imp-${Date.now()}`)
  const dryRun = !!body?.dryRun

  const { rows, errors } = normalizeRows(rawRows)

  if (!rows.length) {
    throw createError({ statusCode: 400, statusMessage: '没有可导入的数据行' })
  }

  if (dryRun) {
    return {
      ok: errors.length === 0,
      total: rows.length,
      errors: errors.slice(0, 100),
      preview: rows.slice(0, 20)
    }
  }

  if (errors.length) {
    return { ok: false, total: rows.length, errors: errors.slice(0, 200), report: null }
  }

  const conn = await getPool().getConnection()
  try {
    const bookCodes = [...new Set(rows.map(r => r.bookCode))]
    const defaults = new Map<string, any>()
    for (const bc of bookCodes) {
      const [rs] = await conn.execute(
        `SELECT version_code, version_name, version_short, grade, semester, edition, edition_year, book_name
         FROM textbook_unit WHERE book_code = ? LIMIT 1`, [bc]
      )
      defaults.set(bc, (rs as any[])[0] || null)
    }

    const unitRows = new Map<string, ImportRow>()
    for (const r of rows) {
      const key = `${r.bookCode}\u0000${r.unitKey}`
      const prev = unitRows.get(key)
      if (!prev) {
        unitRows.set(key, { ...r })
        continue
      }
      prev.versionCode ||= r.versionCode
      prev.versionName ||= r.versionName
      prev.versionShort ||= r.versionShort
      prev.grade ||= r.grade
      prev.semester ||= r.semester
      prev.edition ||= r.edition
      prev.editionYear ||= r.editionYear
      prev.bookName ||= r.bookName
      prev.unitTitle ||= r.unitTitle
      prev.unitDesc ||= r.unitDesc
      prev.unitSort ||= r.unitSort
    }

    const validation: ImportError[] = []
    for (const [key, r] of unitRows) {
      const [rs] = await conn.execute(
        'SELECT id FROM textbook_unit WHERE book_code = ? AND unit_key = ?', [r.bookCode, r.unitKey]
      )
      const exists = (rs as any[])[0]
      if (!exists) {
        const d = defaults.get(r.bookCode)
        const vc = r.versionCode || d?.version_code
        const g = r.grade || d?.grade
        const bn = r.bookName || d?.book_name
        if (!vc || !g || !bn) {
          validation.push({ row: 0, message: `新单元 ${r.bookCode}/${r.unitKey} 缺少版本、年级或书名` })
        }
      }
    }
    if (validation.length) {
      conn.release()
      return { ok: false, total: rows.length, errors: validation, report: null }
    }

    await conn.beginTransaction()

    const unitIds = new Map<string, number>()
    for (const [key, r] of unitRows) {
      const d = defaults.get(r.bookCode)
      const m = r.bookCode.match(/-(\d{4})$/)
      const editionYear = r.editionYear || (m ? Number(m[1]) : 0) || Number(d?.edition_year || 0)
      const versionCode = r.versionCode || d?.version_code || ''
      const versionName = r.versionName || d?.version_name || ''
      const versionShort = r.versionShort || d?.version_short || ''
      const grade = r.grade || Number(d?.grade || 0)
      const semester = r.semester || Number(d?.semester || 2)
      const bookName = r.bookName || d?.book_name || ''
      const edition = r.edition || d?.edition || ''

      await conn.execute(`
        INSERT INTO textbook_unit
          (book_code, version_code, version_name, version_short, grade, semester,
           edition, edition_year, book_name, unit_key, unit_title, unit_desc, unit_sort, status, source_batch)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)
        ON DUPLICATE KEY UPDATE
          version_code=VALUES(version_code), version_name=VALUES(version_name),
          version_short=VALUES(version_short), grade=VALUES(grade), semester=VALUES(semester),
          edition=VALUES(edition), edition_year=VALUES(edition_year), book_name=VALUES(book_name),
          unit_title=VALUES(unit_title), unit_desc=VALUES(unit_desc), unit_sort=VALUES(unit_sort),
          source_batch=VALUES(source_batch), updated_at=NOW()
      `, [
        r.bookCode, versionCode, versionName, versionShort, grade, semester,
        edition, editionYear, bookName, r.unitKey, r.unitTitle, r.unitDesc, r.unitSort, batch
      ])

      const [idRs] = await conn.execute(
        'SELECT id FROM textbook_unit WHERE book_code = ? AND unit_key = ?', [r.bookCode, r.unitKey]
      )
      unitIds.set(key, Number((idRs as any[])[0].id))
    }

    const seqBase = new Map<string, number>()
    const seqCounter = new Map<string, number>()
    for (const [key, unitId] of unitIds) {
      const [rs] = await conn.execute(
        'SELECT COALESCE(MAX(seq),0) AS m FROM word_entry WHERE unit_id = ?', [unitId]
      )
      seqBase.set(key, Number((rs as any[])[0].m))
      seqCounter.set(key, Number((rs as any[])[0].m))
    }

    let inserted = 0
    let updated = 0
    let skipped = 0

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const key = `${r.bookCode}\u0000${r.unitKey}`
      const unitId = unitIds.get(key)!
      let seq = r.seq
      if (!seq) {
        const c = (seqCounter.get(key) || 0) + 1
        seqCounter.set(key, c)
        seq = c
      } else {
        seqCounter.set(key, Math.max(seqCounter.get(key) || 0, seq))
      }
      const sourceId = r.sourceId || `imp_${batch}_${i + 1}`

      const [res] = await conn.execute(`
        INSERT INTO word_entry
          (unit_id, source_id, word_type, english, chinese, phonetic, pos, audio_key, star, seq, source_batch)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE
          word_type=VALUES(word_type), english=VALUES(english), chinese=VALUES(chinese),
          phonetic=VALUES(phonetic), pos=VALUES(pos), audio_key=VALUES(audio_key),
          star=VALUES(star), seq=VALUES(seq), source_batch=VALUES(source_batch), updated_at=NOW()
      `, [
        unitId, sourceId, r.wordType, r.english, r.chinese, r.phonetic, r.pos,
        r.audioKey, r.star ? 1 : 0, seq, batch
      ])

      const affected = Number((res as any).affectedRows || 0)
      if (affected === 1) inserted++
      else if (affected === 2) updated++
      else skipped++
    }

    await conn.commit()

    return {
      ok: true,
      total: rows.length,
      errors: [],
      report: {
        batch,
        books: bookCodes.length,
        units: unitIds.size,
        inserted,
        updated,
        skipped
      }
    }
  } catch (e: any) {
    try { await conn.rollback() } catch {}
    throw createError({ statusCode: 500, statusMessage: `导入失败：${e?.message || e}` })
  } finally {
    try { conn.release() } catch {}
  }
})
