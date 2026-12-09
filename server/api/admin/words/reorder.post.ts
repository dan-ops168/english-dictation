import { getPool, queryOne } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const b = await readBody(event)

  const unitId = Number(b.unitId)
  if (!Number.isInteger(unitId) || unitId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少 unitId' })
  }

  const orderedIds = Array.isArray(b.orderedIds) ? b.orderedIds.map((v: any) => Number(v)) : []
  if (!orderedIds.length || orderedIds.some((id: number) => !Number.isInteger(id) || id <= 0)) {
    throw createError({ statusCode: 400, statusMessage: 'orderedIds 无效' })
  }
  const unique = new Set(orderedIds)
  if (unique.size !== orderedIds.length) {
    throw createError({ statusCode: 400, statusMessage: 'orderedIds 包含重复项' })
  }

  const unit = await queryOne<any>('SELECT id FROM textbook_unit WHERE id = ?', [unitId])
  if (!unit) throw createError({ statusCode: 404, statusMessage: '单元不存在' })

  // 只更新属于该单元的词条，按传入顺序重排 seq（从 1 开始）
  const cases: string[] = []
  const params: any[] = []
  orderedIds.forEach((id: number, idx: number) => {
    cases.push('WHEN ? THEN ?')
    params.push(id, idx + 1)
  })
  params.push(unitId, ...orderedIds)

  const sql = `
    UPDATE word_entry
    SET seq = CASE id ${cases.join(' ')} ELSE seq END,
        updated_at = NOW()
    WHERE unit_id = ? AND id IN (${orderedIds.map(() => '?').join(',')})
  `
  const [result] = await getPool().query(sql, params)
  const affected = Number((result as any)?.affectedRows || 0)

  return { ok: true, affected }
})
