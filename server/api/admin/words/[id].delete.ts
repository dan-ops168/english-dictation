import { query } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: '无效的词条 id' })
  }
  await query('DELETE FROM word_entry WHERE id = ?', [id])
  return { ok: true }
})
