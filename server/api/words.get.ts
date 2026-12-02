import { fetchWords } from '~/server/utils/word-query'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  return await fetchWords({
    book: String(q.book || ''),
    units: String(q.units || ''),
    ids: String(q.ids || ''),
    seed: String(q.seed || 'default'),
    order: String(q.order || 'random')
  })
})
