import { query } from '~/server/utils/db'

export interface WordQueryInput {
  book: string
  units?: string
  ids?: string
  seed?: string
  order?: string
}

interface WordRow {
  id: number | string
  english: string
  chinese: string
  phonetic: string
  pos: string
  word_type: number
  audio_key: string
  seq: number
  unit_key: string
  unit_title: string
  unit_desc: string
  unit_sort: number
}

export async function fetchWords(input: WordQueryInput) {
  const book = String(input.book || '').trim()
  if (!book) throw createError({ statusCode: 400, statusMessage: '缺少书籍编码 book' })

  const units = String(input.units || '').trim()
  const ids = String(input.ids || '').trim()
  const seed = String(input.seed || 'default')
  const order = String(input.order || 'random')

  const params: any[] = [book]
  let unitFilter = ''

  if (units) {
    const list = units.split(',').map(s => s.trim()).filter(Boolean)
    if (list.length) {
      unitFilter = ' AND FIND_IN_SET(u.unit_key, ?)'
      params.push(list.join(','))
    }
  }

  if (ids) {
    const idList = ids.split(',').map(s => Number(s.trim())).filter(n => Number.isInteger(n) && n > 0)
    if (!idList.length) return []
    unitFilter += ` AND w.id IN (${idList.map(() => '?').join(',')})`
    params.push(...idList)
  }

  const orderSql = order === 'book'
    ? 'ORDER BY u.unit_sort, w.seq'
    : 'ORDER BY MD5(CONCAT(?, \':\', w.id))'

  if (order !== 'book') params.push(seed)

  const rows = await query<WordRow>(`
    SELECT w.id, w.english, w.chinese, w.phonetic, w.pos,
           w.word_type, w.audio_key, w.seq,
           u.unit_key, u.unit_title, u.unit_desc, u.unit_sort
    FROM word_entry w
    JOIN textbook_unit u ON u.id = w.unit_id
    WHERE u.book_code = ? AND u.status = 1${unitFilter}
    ${orderSql}
  `, params)

  return rows.map(r => ({
    id: Number(r.id),
    english: r.english,
    chinese: r.chinese,
    phonetic: r.phonetic,
    pos: r.pos,
    wordType: Number(r.word_type),
    audioKey: r.audio_key,
    seq: Number(r.seq),
    unitKey: r.unit_key,
    unitTitle: r.unit_title,
    unitDesc: r.unit_desc,
    unitSort: Number(r.unit_sort)
  }))
}
