const buckets = new Map<string, number[]>()

export function allowRate(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const list = (buckets.get(key) || []).filter(t => now - t < windowMs)
  if (list.length >= limit) {
    buckets.set(key, list)
    return false
  }
  list.push(now)
  buckets.set(key, list)

  if (buckets.size > 3000) {
    for (const [k, v] of buckets) {
      if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k)
    }
  }
  return true
}
