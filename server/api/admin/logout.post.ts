export default defineEventHandler((event) => {
  deleteCookie(event, 'ed_admin', { path: '/' })
  return { ok: true }
})
