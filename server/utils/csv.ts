export function parseCsv(text: string): Record<string, string>[] {
  const firstLine = text.split(/\r?\n/, 1)[0] || ''
  const delim = firstLine.includes('\t') ? '\t' : ','

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ }
        else inQuotes = false
      } else field += c
    } else if (c === '"') {
      inQuotes = true
    } else if (c === delim) {
      row.push(field); field = ''
    } else if (c === '\n') {
      row.push(field); field = ''; rows.push(row); row = []
    } else if (c !== '\r') {
      field += c
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row) }

  const clean = rows
    .map(r => r.map(x => x.replace(/^\uFEFF/, '').trim()))
    .filter(r => r.some(c => c !== ''))

  if (!clean.length) return []
  const headers = clean[0]
  return clean.slice(1).map((r) => {
    const o: Record<string, string> = {}
    headers.forEach((h, i) => { o[h] = r[i] ?? '' })
    return o
  })
}

const ALIASES: Record<string, string[]> = {
  bookCode: ['book_code', 'bookCode', 'book_id', '书籍编码', '书ID', '书编码'],
  versionCode: ['version_code', 'versionCode', 'version_id', '版本编码'],
  versionName: ['version_name', 'versionName', '出版社', '版本全称'],
  versionShort: ['version_short', 'versionShort', '版本简称', '版本'],
  grade: ['grade', '年级'],
  semester: ['semester', '学期'],
  edition: ['edition', '版次'],
  editionYear: ['edition_year', 'editionYear', '版次年份'],
  bookName: ['book_name', 'bookName', '书名'],
  unitKey: ['unit_key', 'unitKey', 'unit', '单元编码', '单元'],
  unitTitle: ['unit_title', 'unitTitle', '单元标题'],
  unitDesc: ['unit_desc', 'unitDesc', '单元中文', '单元描述'],
  unitSort: ['unit_sort', 'unitSort', '单元排序'],
  sourceId: ['source_id', 'sourceId', '原始id', '原始ID'],
  wordType: ['word_type', 'wordType', '类型'],
  english: ['english', '英文', '单词'],
  chinese: ['chinese', '中文', '释义'],
  phonetic: ['phonetic', '音标'],
  pos: ['pos', '词性'],
  audioKey: ['audio_key', 'audioKey', '音频key'],
  star: ['star', '重点'],
  seq: ['seq', '序号', '单词序号']
}

export interface ImportRow {
  bookCode: string
  versionCode: string
  versionName: string
  versionShort: string
  grade: number
  semester: number
  edition: string
  editionYear: number
  bookName: string
  unitKey: string
  unitTitle: string
  unitDesc: string
  unitSort: number
  sourceId: string
  wordType: number
  english: string
  chinese: string
  phonetic: string
  pos: string
  audioKey: string
  star: number
  seq: number
}

export interface ImportError { row: number; message: string }

function pick(raw: Record<string, string>, key: keyof typeof ALIASES): string {
  for (const a of ALIASES[key]) {
    if (raw[a] !== undefined && String(raw[a]).trim() !== '') return String(raw[a]).trim()
  }
  return ''
}

function toInt(v: string, fallback = 0): number {
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? n : fallback
}

function toWordType(v: string): number {
  const s = v.toLowerCase()
  if (s === '2' || s.includes('短语') || s.includes('phrase')) return 2
  if (s === '3' || s.includes('句') || s.includes('sentence')) return 3
  return 1
}

export function normalizeRows(rawRows: Record<string, string>[]): { rows: ImportRow[]; errors: ImportError[] } {
  const rows: ImportRow[] = []
  const errors: ImportError[] = []

  rawRows.forEach((raw, idx) => {
    const rowNo = idx + 2
    const r: ImportRow = {
      bookCode: pick(raw, 'bookCode'),
      versionCode: pick(raw, 'versionCode'),
      versionName: pick(raw, 'versionName'),
      versionShort: pick(raw, 'versionShort'),
      grade: toInt(pick(raw, 'grade')),
      semester: toInt(pick(raw, 'semester'), 2),
      edition: pick(raw, 'edition'),
      editionYear: toInt(pick(raw, 'editionYear')),
      bookName: pick(raw, 'bookName'),
      unitKey: pick(raw, 'unitKey'),
      unitTitle: pick(raw, 'unitTitle'),
      unitDesc: pick(raw, 'unitDesc'),
      unitSort: toInt(pick(raw, 'unitSort')),
      sourceId: pick(raw, 'sourceId'),
      wordType: toWordType(pick(raw, 'wordType')),
      english: pick(raw, 'english'),
      chinese: pick(raw, 'chinese'),
      phonetic: pick(raw, 'phonetic'),
      pos: pick(raw, 'pos'),
      audioKey: pick(raw, 'audioKey'),
      star: toInt(pick(raw, 'star')),
      seq: toInt(pick(raw, 'seq'))
    }

    if (!r.bookCode) errors.push({ row: rowNo, message: '缺少 book_code' })
    if (!r.unitKey) errors.push({ row: rowNo, message: '缺少 unit_key' })
    if (!r.english) errors.push({ row: rowNo, message: '缺少 english' })
    if (!r.chinese) errors.push({ row: rowNo, message: '缺少 chinese' })

    rows.push(r)
  })

  return { rows, errors }
}
