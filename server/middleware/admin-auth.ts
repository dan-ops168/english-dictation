export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  const isAdminPage = path === '/admin' || path.startsWith('/admin/')
  const isAdminApi = path.startsWith('/api/admin/')
  if (!isAdminPage && !isAdminApi) return

  if (path === '/admin/login' || path === '/api/admin/login') return

  if (isAdminAuthed(event)) return

  if (isAdminApi) {
    throw createError({ statusCode: 401, statusMessage: '未登录后台' })
  }
  return sendRedirect(event, '/admin/login')
})
