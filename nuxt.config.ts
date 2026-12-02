export default defineNuxtConfig({
  telemetry: false,
  devtools: { enabled: false },
  compatibilityDate: '2024-04-03',
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: '英语听写',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' },
        { name: 'description', content: '中小学英语单词听写：选教材、生成单词表、在线听写。' }
      ]
    }
  },
  runtimeConfig: {
    db: {
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'english_dictation'
    },
    adminPassword: process.env.ADMIN_PASSWORD || '',
    appSecret: process.env.APP_SECRET || '',
    xfyun: {
      appid: process.env.XFYUN_APPID || '',
      apikey: process.env.XFYUN_APIKEY || '',
      apisecret: process.env.XFYUN_APISECRET || '',
      voice: process.env.XFYUN_VOICE || 'x4_lingxiaoxuan'
    }
  }
})
