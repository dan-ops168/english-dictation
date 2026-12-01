export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const text = String(q.text || '').trim()
  if (!text) throw createError({ statusCode: 400, statusMessage: '缺少 text' })
  if (text.length > 200) throw createError({ statusCode: 400, statusMessage: 'text 过长' })

  const cfg = useRuntimeConfig().xfyun
  const voice = String(q.voice || cfg.voice || 'x4_lingxiaoxuan')

  if (!cfg.appid || !cfg.apikey || !cfg.apisecret) {
    throw createError({ statusCode: 503, statusMessage: 'TTS 未配置，前端将使用浏览器朗读' })
  }

  try {
    const { buffer, cached } = await getOrCreateTts(text, voice)
    setHeader(event, 'Content-Type', 'audio/mpeg')
    setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
    setHeader(event, 'X-TTS-Cache', cached ? 'HIT' : 'MISS')
    return buffer
  } catch (e: any) {
    throw createError({ statusCode: 502, statusMessage: `TTS 合成失败：${e?.message || e}` })
  }
})
