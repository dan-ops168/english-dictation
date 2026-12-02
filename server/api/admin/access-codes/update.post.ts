import { execute } from '~/server/utils/db'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = await readBody(event)
  const saleItemId = Number(body?.saleItemId)
  if (!Number.isInteger(saleItemId) || saleItemId <= 0) {
    throw createError({ statusCode: 400, statusMessage: '缺少有效的售卖项' })
  }

  const priceCents = Number(body?.priceCents || 0)
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    throw createError({ statusCode: 400, statusMessage: '价格格式不正确' })
  }
  const shopUrl = String(body?.shopUrl || '').trim().slice(0, 255)

  await execute(
    'UPDATE sale_item SET price_cents = ?, shop_url = ? WHERE id = ?',
    [priceCents, shopUrl, saleItemId]
  )
  return { ok: true }
})
