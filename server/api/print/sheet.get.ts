import { execute } from '~/server/utils/db'
import { getSubject } from '~/server/utils/device-auth'
import { hasPrintAccess } from '~/server/utils/entitlement'
import { fetchWords } from '~/server/utils/word-query'
import { shortDeviceId, todayText } from '~/server/utils/commerce-crypto'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const book = String(q.book || '').trim()
  if (!book) throw createError({ statusCode: 400, statusMessage: '缺少书籍编码 book' })

  const subject = await getSubject(event)
  if (!subject || !(await hasPrintAccess(subject.id, book))) {
    throw createError({
      statusCode: 402,
      statusMessage: '本册打印版尚未解锁',
      data: { locked: true, code: 'PRINT_LOCKED', bookCode: book }
    })
  }

  const words = await fetchWords({
    book,
    units: String(q.units || ''),
    ids: String(q.ids || ''),
    seed: String(q.seed || 'default'),
    order: String(q.order || 'random')
  })

  try {
    await execute(
      `INSERT INTO usage_log (subject_id, action, book_code, ip, ua)
       VALUES (?, 'print', ?, ?, ?)`,
      [
        subject.id,
        book,
        getRequestIP(event, { xForwardedFor: true }) || null,
        (getRequestHeader(event, 'user-agent') || '').slice(0, 255) || null
      ]
    )
  } catch {
    // 日志失败不影响打印
  }

  return {
    words,
    watermark: {
      device: shortDeviceId(subject.id),
      date: todayText()
    }
  }
})
