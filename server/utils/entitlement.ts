import { query } from '~/server/utils/db'

export interface ActiveEntitlement {
  id: number
  scopeMode: 'book' | 'all'
  bookCode: string
  title: string
  createdAt: string
}

export async function getActiveEntitlements(subjectId: number): Promise<ActiveEntitlement[]> {
  const rows = await query<any>(`
    SELECT e.id, e.scope_mode, e.book_code, e.created_at, s.title
    FROM entitlement e
    JOIN access_code c ON c.id = e.access_code_id AND c.status = 'active'
    JOIN sale_item s ON s.id = e.sale_item_id
    WHERE e.subject_id = ? AND e.status = 'active'
    ORDER BY FIELD(e.scope_mode, 'all', 'book'), e.id DESC
  `, [subjectId])

  return rows.map(r => ({
    id: Number(r.id),
    scopeMode: r.scope_mode,
    bookCode: r.book_code,
    title: r.title,
    createdAt: r.created_at
  }))
}

export async function hasPrintAccess(subjectId: number, bookCode: string): Promise<boolean> {
  const row = await query<any>(`
    SELECT 1
    FROM entitlement e
    JOIN access_code c ON c.id = e.access_code_id AND c.status = 'active'
    WHERE e.subject_id = ?
      AND e.status = 'active'
      AND (e.scope_mode = 'all' OR (e.scope_mode = 'book' AND e.book_code = ?))
    LIMIT 1
  `, [subjectId, bookCode])
  return row.length > 0
}

export async function countRevokedEntitlements(subjectId: number): Promise<number> {
  const rows = await query<any>(
    'SELECT COUNT(*) AS n FROM entitlement WHERE subject_id = ? AND status = ?',
    [subjectId, 'revoked']
  )
  return Number(rows[0]?.n || 0)
}
