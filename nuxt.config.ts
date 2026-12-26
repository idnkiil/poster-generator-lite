// Nuxt 3 配置：前后端一体，页面在 pages/，接口在 server/api/（Nitro）。
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  app: {
    head: { title: '海报生成系统（简化重建版）' },
  },
})
