import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import WebSocket from 'ws'

const HOST = 'tts-api.xfyun.cn'
const PATH = '/v2/tts'

function buildAuthUrl(apiKey: string, apiSecret: string) {
  const date = new Date().toUTCString()
  const signatureOrigin = `host: ${HOST}\ndate: ${date}\nGET ${PATH} HTTP/1.1`
  const signature = crypto.createHmac('sha256', apiSecret).update(signatureOrigin).digest('base64')
  const authOrigin = `api_key="${apiKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signature}"`
  const authorization = Buffer.from(authOrigin).toString('base64')
  const qs = new URLSearchParams({ authorization, date, host: HOST })
  return `wss://${HOST}${PATH}?${qs.toString()}`
}

function synthesize(text: string, voice: string): Promise<Buffer> {
  const cfg = useRuntimeConfig().xfyun
  if (!cfg.appid || !cfg.apikey || !cfg.apisecret) {
    return Promise.reject(new Error('XFYUN_NOT_CONFIGURED'))
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    const ws = new WebSocket(buildAuthUrl(cfg.apikey, cfg.apisecret))
    const timer = setTimeout(() => {
      ws.terminate()
      reject(new Error('XFYUN_TIMEOUT'))
    }, 15000)

    ws.on('open', () => {
      ws.send(JSON.stringify({
        common: { app_id: cfg.appid },
        business: {
          aue: 'lame',
          sfl: 1,
          vcn: voice,
          speed: 50,
          volume: 50,
          pitch: 50,
          tte: 'UTF8'
        },
        data: { status: 2, text: Buffer.from(text, 'utf8').toString('base64') }
      }))
    })

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString())
        if (msg.code !== 0) {
          clearTimeout(timer)
          ws.close()
          reject(new Error(`XFYUN_${msg.code}: ${msg.message}`))
          return
        }
        const audio = msg.data?.audio
        if (audio) chunks.push(Buffer.from(audio, 'base64'))
        if (msg.data?.status === 2) {
          clearTimeout(timer)
          ws.close()
          resolve(Buffer.concat(chunks))
        }
      } catch (e: any) {
        clearTimeout(timer)
        ws.close()
        reject(e)
      }
    })

    ws.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
  })
}

function cacheDir() {
  return path.join(process.cwd(), 'storage', 'tts')
}

function cacheKey(text: string, voice: string) {
  return crypto.createHash('md5')
    .update(`${text.toLowerCase().trim()}|${voice}|50|50|50|lame`)
    .digest('hex')
}

export async function getOrCreateTts(text: string, voice: string) {
  const clean = text.trim()
  const key = cacheKey(clean, voice)
  const dir = path.join(cacheDir(), key.slice(0, 2))
  const file = path.join(dir, `${key}.mp3`)

  if (fs.existsSync(file)) {
    return { buffer: fs.readFileSync(file), cached: true }
  }

  const buffer = await synthesize(clean, voice)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(file, buffer)
  return { buffer, cached: false }
}
