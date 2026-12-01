import crypto from 'node:crypto'
import { query, queryOne } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const b = await readBody(event)

  const english = String(b.english || '').trim()
  const chinese = String(b.chinese || '').trim()
  if (!english || !chinese) {
    throw createError({ statusCode: 400, statusMessage: '英文和中文必填' })
  }

  const wordType = Number(b.wordType ?? 1) || 1
  const phonetic = String(b.phonetic ?? '')
  const pos = String(b.pos ?? '')
  const audioKey = String(b.audioKey ?? '')
  const star = Number(b.star ?? 0) ? 1 : 0
  let seq = Number(b.seq ?? 0)

  if (b.id) {
    await query(`
      UPDATE word_entry
      SET english=?, chinese=?, phonetic=?, pos=?, word_type=?, audio_key=?, star=?, seq=?,
          source_batch='manual', updated_at=NOW()
      WHERE id=?
    `, [english, chinese, phonetic, pos, wordType, audioKey, star, seq, Number(b.id)])
    return { ok: true, id: Number(b.id) }
  }

  const unitId = Number(b.unitId)
  if (!Number.isInteger(unitId) || unitId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少 unitId' })
  }
  const unit = await queryOne<any>('SELECT unit_key FROM textbook_unit WHERE id = ?', [unitId])
  if (!unit) throw createError({ statusCode: 404, statusMessage: '单元不存在' })

  if (!seq) {
    const row = await queryOne<any>('SELECT COALESCE(MAX(seq),0) AS m FROM word_entry WHERE unit_id = ?', [unitId])
    seq = Number(row.m) + 1
  }

  let sourceId = String(b.sourceId || '').trim()
  if (!sourceId) {
    sourceId = `${unit.unit_key}_m${crypto.randomBytes(3).toString('hex')}`
  }

  const r = await queryOne<any>(`
    INSERT INTO word_entry
      (unit_id, source_id, word_type, english, chinese, phonetic, pos, audio_key, star, seq, source_batch)
    VALUES (?,?,?,?,?,?,?,?,?,?,'manual')
    ON DUPLICATE KEY UPDATE
      english=VALUES(english), chinese=VALUES(chinese), phonetic=VALUES(phonetic), pos=VALUES(pos),
      word_type=VALUES(word_type), audio_key=VALUES(audio_key), star=VALUES(star), seq=VALUES(seq),
      source_batch='manual', updated_at=NOW()
  `, [unitId, sourceId, wordType, english, chinese, phonetic, pos, audioKey, star, seq])

  let id = Number(r?.insertId || 0)
  if (!id) {
    const row = await queryOne<any>(
      'SELECT id FROM word_entry WHERE unit_id = ? AND source_id = ?', [unitId, sourceId]
    )
    id = Number(row?.id || 0)
  }
  return { ok: true, id, sourceId }
})
