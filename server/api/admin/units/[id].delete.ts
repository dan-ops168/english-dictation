import { query } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: '无效的单元 id' })
  }
  await query('DELETE FROM textbook_unit WHERE id = ?', [id])
  return { ok: true }
})
