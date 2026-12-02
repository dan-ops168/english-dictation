import { query } from '~/server/utils/db'
import { decryptCode } from '~/server/utils/commerce-crypto'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const rows = await query<any>(`
    SELECT s.id, s.scope_mode, s.book_code, s.title, s.price_cents,
           c.code_cipher, c.version, c.redeem_count
    FROM sale_item s
    JOIN access_code c ON c.id = s.active_code_id AND c.status = 'active'
    ORDER BY FIELD(s.scope_mode, 'all', 'book'), s.book_code
  `)

  const items = rows.map(r => ({
    saleItemId: Number(r.id),
    scopeMode: r.scope_mode,
    bookCode: r.book_code,
    title: r.title,
    priceCents: Number(r.price_cents),
    code: decryptCode(r.code_cipher),
    version: Number(r.version),
    redeemCount: Number(r.redeem_count)
  }))

  const requestUrl = getRequestURL(event)
  const forwardedProto = getHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim()
  const forwardedHost = getHeader(event, 'x-forwarded-host')?.split(',')[0]?.trim()
  const origin = (process.env.SITE_URL
    || `${forwardedProto || requestUrl.protocol.replace(':', '')}://${forwardedHost || requestUrl.host}`
  ).replace(/\/+$/, '')

  const text = items.map(item => [
    `【${item.title}】`,
    `兑换码：${item.code}`,
    `使用地址：${origin}/redeem`,
    '提示：本码不限设备；如提示失效，请重新下载购买时收到的网盘文件。'
  ].join('\n')).join('\n\n')

  return { ok: true, items, text }
})
