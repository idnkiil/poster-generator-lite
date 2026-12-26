<script setup lang="ts">
import QRCode from 'qrcode'
import { buildUtmUrl, isHttpUrl, type PosterInput, type PosterTemplate } from '../utils/poster'

// 页面数据流：GET /api/templates 拉模板 → 表单编辑 → CSS 实时预览
// → POST /api/posters 服务端渲染 PNG → 下载 + 刷新历史记录

interface PosterRecord { id: string, createdAt: string, templateId: string, title: string, channelUrl: string }

const { data: templateData } = await useFetch<{ templates: PosterTemplate[] }>('/api/templates')
const templates = computed(() => templateData.value?.templates ?? [])

const form = reactive<PosterInput>({
  templateId: 'sale-blue',
  title: '夏日大促',
  subtitle: '全场五折 · 限时三天',
  price: '¥99 起',
  bgFrom: '#1d4ed8',
  bgTo: '#7c3aed',
  textColor: '#ffffff',
  channelUrl: 'https://example.com/sale',
  utmSource: 'wechat',
  utmMedium: 'poster',
  utmCampaign: 'summer',
})

const selected = computed(() => templates.value.find(t => t.id === form.templateId))

// 切换模板时把模板的默认颜色带进表单（之后仍可手动改）
watch(selected, (t) => {
  if (!t) return
  form.bgFrom = t.bgFrom
  form.bgTo = t.bgTo
  form.textColor = t.textColor
})

// 二维码预览：渠道 URL 合法时在浏览器端生成，和服务端用同一个 buildUtmUrl
const qrPreview = ref('')
watchEffect(async () => {
  if (!isHttpUrl(form.channelUrl)) {
    qrPreview.value = ''
    return
  }
  const url = buildUtmUrl(form.channelUrl, { source: form.utmSource, medium: form.utmMedium, campaign: form.utmCampaign })
  qrPreview.value = await QRCode.toDataURL(url, { width: 330, margin: 1 }).catch(() => '')
})

const records = ref<PosterRecord[]>([])
async function loadRecords() {
  const data = await $fetch<{ records: PosterRecord[] }>('/api/posters').catch(() => ({ records: [] }))
  records.value = data.records
}
onMounted(loadRecords)

const generating = ref(false)
const errorMessage = ref('')
const resultUrl = ref('')

async function generate() {
  generating.value = true
  errorMessage.value = ''
  try {
    const blob = await $fetch<Blob>('/api/posters', { method: 'POST', body: { ...form }, responseType: 'blob' })
    if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
    resultUrl.value = URL.createObjectURL(blob)
    // 触发浏览器下载 PNG
    const a = document.createElement('a')
    a.href = resultUrl.value
    a.download = 'poster.png'
    a.click()
    await loadRecords()
  }
  catch (e: any) {
    // 服务端 400 的中文错误信息在 statusMessage 里
    errorMessage.value = e?.data?.statusMessage || e?.statusMessage || '生成失败，请检查输入'
  }
  finally {
    generating.value = false
  }
}
</script>

<template>
  <main class="page">
    <h1>海报生成系统（简化重建版）</h1>
    <p class="sub">选模板 → 改文案和渠道参数 → 生成带追踪二维码的 PNG 海报</p>

    <div class="layout">
      <!-- 左：编辑表单 -->
      <section class="panel">
        <label>模板
          <select v-model="form.templateId">
            <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}（{{ t.width }}×{{ t.height }}）</option>
          </select>
        </label>
        <label>标题（≤30字）<input v-model="form.title" maxlength="30"></label>
        <label>副标题（≤50字）<input v-model="form.subtitle" maxlength="50"></label>
        <label>价格 / 日期（≤24字）<input v-model="form.price" maxlength="24"></label>
        <div class="row">
          <label>背景起始色<input v-model="form.bgFrom" type="color"></label>
          <label>背景结束色<input v-model="form.bgTo" type="color"></label>
          <label>文字色<input v-model="form.textColor" type="color"></label>
        </div>
        <label>渠道 URL<input v-model="form.channelUrl" placeholder="https://example.com/sale"></label>
        <div class="row">
          <label>utm_source<input v-model="form.utmSource" maxlength="50"></label>
          <label>utm_medium<input v-model="form.utmMedium" maxlength="50"></label>
          <label>utm_campaign<input v-model="form.utmCampaign" maxlength="50"></label>
        </div>
        <button :disabled="generating" @click="generate">
          {{ generating ? '生成中…' : '生成并下载 PNG' }}
        </button>
        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
      </section>

      <!-- 右：实时预览（CSS 按 1080×1350 等比缩放） -->
      <section class="preview-wrap">
        <div
          class="poster"
          :style="{ background: `linear-gradient(135deg, ${form.bgFrom}, ${form.bgTo})`, color: form.textColor }"
        >
          <div class="p-title">{{ form.title }}</div>
          <div class="p-subtitle">{{ form.subtitle }}</div>
          <div v-if="form.price" class="p-price" :style="{ background: selected?.accentColor }">{{ form.price }}</div>
          <div class="p-qr">
            <img v-if="qrPreview" :src="qrPreview" alt="渠道二维码预览">
            <span v-else>URL 不合法</span>
          </div>
          <div class="p-caption">扫码了解详情</div>
          <div class="p-source">{{ form.utmSource || 'poster-generator-lite' }}</div>
        </div>
        <p v-if="resultUrl" class="hint">已生成，PNG 已开始下载。<a :href="resultUrl" download="poster.png">没下载到？点这里</a></p>
      </section>
    </div>

    <!-- 历史记录 -->
    <section class="panel">
      <h2>最近生成记录</h2>
      <p v-if="!records.length" class="hint">暂无记录，生成第一张后会显示在这里。</p>
      <table v-else>
        <thead><tr><th>时间</th><th>模板</th><th>标题</th><th>渠道 URL（含 UTM）</th></tr></thead>
        <tbody>
          <tr v-for="r in records" :key="r.id">
            <td>{{ new Date(r.createdAt).toLocaleString() }}</td>
            <td>{{ r.templateId }}</td>
            <td>{{ r.title }}</td>
            <td class="url">{{ r.channelUrl }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </main>
</template>

<style scoped>
.page { max-width: 1100px; margin: 0 auto; padding: 24px; font-family: system-ui, sans-serif; }
.sub { color: #666; }
.layout { display: grid; grid-template-columns: 1fr 360px; gap: 24px; align-items: start; }
@media (max-width: 800px) { .layout { grid-template-columns: 1fr; } }
.panel { border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; margin-bottom: 24px; display: flex; flex-direction: column; gap: 12px; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
input, select { padding: 8px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 15px; }
input[type="color"] { padding: 2px; height: 38px; }
.row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
button { padding: 12px; border: 0; border-radius: 8px; background: #1d4ed8; color: #fff; font-size: 16px; cursor: pointer; }
button:disabled { opacity: .6; }
.error { color: #dc2626; }
.hint { color: #666; font-size: 14px; }
.poster { aspect-ratio: 1080 / 1350; border-radius: 16px; padding: 36px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; }
.p-title { font-size: 34px; font-weight: 700; margin-top: 28px; word-break: break-all; }
.p-subtitle { font-size: 17px; opacity: .92; margin-top: 12px; }
.p-price { margin-top: 24px; padding: 10px 36px; border-radius: 999px; color: #111827; font-size: 26px; font-weight: 700; }
.p-qr { margin-top: 36px; background: #fff; border-radius: 12px; width: 140px; height: 140px; display: grid; place-items: center; color: #999; font-size: 13px; }
.p-qr img { width: 124px; height: 124px; }
.p-caption { margin-top: 16px; font-size: 16px; }
.p-source { margin-top: 6px; font-size: 13px; opacity: .85; }
table { border-collapse: collapse; width: 100%; font-size: 14px; }
th, td { border-bottom: 1px solid #eee; padding: 8px; text-align: left; }
.url { word-break: break-all; color: #555; }
</style>
