import { query } from '~/server/utils/db'
import { decryptCode } from '~/server/utils/commerce-crypto'

export default defineEventHandler(async (event) => {
  requireAdmin(event)

  const rows = await query<any>(`
    SELECT s.id, s.scope_mode, s.book_code, s.title, s.price_cents, s.shop_url,
           s.active_code_id,
           c.code_cipher, c.version, c.redeem_count, c.status AS code_status,
           c.created_at AS code_created_at,
           (SELECT COUNT(*) FROM entitlement e
            WHERE e.sale_item_id = s.id AND e.status = 'active') AS active_entitlements
    FROM sale_item s
    LEFT JOIN access_code c ON c.id = s.active_code_id
    ORDER BY FIELD(s.scope_mode, 'all', 'book'), s.book_code
  `)

  return rows.map(r => ({
    id: Number(r.id),
    scopeMode: r.scope_mode,
    bookCode: r.book_code,
    title: r.title,
    priceCents: Number(r.price_cents),
    shopUrl: r.shop_url,
    activeCodeId: r.active_code_id ? Number(r.active_code_id) : null,
    code: r.code_cipher ? decryptCode(r.code_cipher) : '',
    version: Number(r.version || 0),
    redeemCount: Number(r.redeem_count || 0),
    codeStatus: r.code_status || null,
    codeCreatedAt: r.code_created_at || null,
    activeEntitlements: Number(r.active_entitlements || 0)
  }))
})
