import { query, queryOne } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const q = getQuery(event)
  const unitId = Number(q.unitId)
  if (!Number.isInteger(unitId) || unitId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少 unitId' })
  }
  const kw = String(q.q || '').trim()

  const unit = await queryOne<any>(`
    SELECT id, book_code, version_short, grade, semester, book_name,
           unit_key, unit_title, unit_desc, unit_sort, status
    FROM textbook_unit WHERE id = ?
  `, [unitId])
  if (!unit) throw createError({ statusCode: 404, statusMessage: '单元不存在' })

  const params: any[] = [unitId]
  let where = 'unit_id = ?'
  if (kw) {
    where += ' AND (english LIKE ? OR chinese LIKE ?)'
    params.push(`%${kw}%`, `%${kw}%`)
  }

  const words = await query<any>(`
    SELECT id, source_id, word_type, english, chinese, phonetic, pos, audio_key, star, seq
    FROM word_entry WHERE ${where}
    ORDER BY seq, id
  `, params)

  return {
    unit: {
      id: Number(unit.id),
      bookCode: unit.book_code,
      versionShort: unit.version_short,
      grade: Number(unit.grade),
      semester: Number(unit.semester),
      bookName: unit.book_name,
      unitKey: unit.unit_key,
      unitTitle: unit.unit_title,
      unitDesc: unit.unit_desc,
      unitSort: Number(unit.unit_sort),
      status: Number(unit.status)
    },
    words: words.map(w => ({
      id: Number(w.id),
      sourceId: w.source_id,
      wordType: Number(w.word_type),
      english: w.english,
      chinese: w.chinese,
      phonetic: w.phonetic,
      pos: w.pos,
      audioKey: w.audio_key,
      star: Number(w.star),
      seq: Number(w.seq)
    }))
  }
})
