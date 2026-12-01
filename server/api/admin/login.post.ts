export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const password = String(body?.password || '')
  const expected = String(useRuntimeConfig().adminPassword || '')

  if (!expected || password !== expected) {
    throw createError({ statusCode: 401, statusMessage: '口令错误' })
  }

  setCookie(event, 'ed_admin', adminToken(), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7
  })

  return { ok: true }
})
