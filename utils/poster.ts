// 纯函数集合：不依赖 Nuxt / 网络 / 文件系统，方便用 vitest 单独测试。
// 前端预览和服务端生成共用同一套校验与 UTM 拼接逻辑，避免两边不一致。

export interface PosterTemplate {
  id: string
  name: string
  width: number
  height: number
  bgFrom: string
  bgTo: string
  textColor: string
  accentColor: string
  layout: { titleSize: number, subtitleSize: number, priceSize: number }
}

export interface PosterInput {
  templateId: string
  title: string
  subtitle: string
  price: string
  bgFrom: string
  bgTo: string
  textColor: string
  channelUrl: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
}

/** 4 个预设模板：JSON 定义，论文里对应 Templates 表的一行记录。 */
export const TEMPLATES: PosterTemplate[] = [
  {
    id: 'sale-blue',
    name: '促销蓝紫',
    width: 1080,
    height: 1350,
    bgFrom: '#1d4ed8',
    bgTo: '#7c3aed',
    textColor: '#ffffff',
    accentColor: '#fbbf24',
    layout: { titleSize: 96, subtitleSize: 46, priceSize: 72 },
  },
  {
    id: 'fresh-green',
    name: '清新绿',
    width: 1080,
    height: 1350,
    bgFrom: '#047857',
    bgTo: '#34d399',
    textColor: '#ffffff',
    accentColor: '#fef3c7',
    layout: { titleSize: 88, subtitleSize: 44, priceSize: 68 },
  },
  {
    id: 'warm-orange',
    name: '暖橙活动',
    width: 1080,
    height: 1350,
    bgFrom: '#ea580c',
    bgTo: '#f59e0b',
    textColor: '#ffffff',
    accentColor: '#7c2d12',
    layout: { titleSize: 92, subtitleSize: 46, priceSize: 72 },
  },
  {
  id: 'sakura-pink',
  name: '樱花粉',
  width: 1080,
  height: 1350,
  bgFrom: '#be185d',
  bgTo: '#f9a8d4',
  textColor: '#ffffff',
  accentColor: '#fff1f2',
  layout: { titleSize: 92, subtitleSize: 46, priceSize: 72 },
},
]

export function findTemplate(id: string): PosterTemplate | undefined {
  return TEMPLATES.find(t => t.id === id)
}

/** SVG 文本转义：用户输入直接拼进 SVG 前必须转义，防止破坏结构/注入标签。 */
export function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/** 颜色只接受 #RRGGBB，避免把任意字符串塞进 SVG 的 fill 属性。 */
export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

/** 渠道 URL 只接受 http/https，挡住 javascript: 等危险协议。 */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  }
  catch {
    return false
  }
}

/**
 * 拼接带 UTM 追踪参数的渠道 URL。
 * 空参数不写入；URL 已有同名参数时覆盖为新值。
 */
export function buildUtmUrl(
  channelUrl: string,
  utm: { source?: string, medium?: string, campaign?: string },
): string {
  const url = new URL(channelUrl)
  const pairs: Array<[string, string | undefined]> = [
    ['utm_source', utm.source],
    ['utm_medium', utm.medium],
    ['utm_campaign', utm.campaign],
  ]
  for (const [key, value] of pairs) {
    const v = value?.trim()
    if (v) url.searchParams.set(key, v)
  }
  return url.toString()
}

const LIMITS = { title: 30, subtitle: 50, price: 24, utm: 50 } as const

/**
 * 校验生成请求。合法返回 null，非法返回中文错误信息（接口层转成 400）。
 */
export function validatePosterInput(input: Partial<PosterInput>): string | null {
  if (!input.templateId || !findTemplate(input.templateId)) return '模板不存在'
  if (!input.title?.trim()) return '标题不能为空'
  if (input.title.length > LIMITS.title) return `标题不能超过 ${LIMITS.title} 个字符`
  if ((input.subtitle?.length ?? 0) > LIMITS.subtitle) return `副标题不能超过 ${LIMITS.subtitle} 个字符`
  if ((input.price?.length ?? 0) > LIMITS.price) return `价格/日期不能超过 ${LIMITS.price} 个字符`
  for (const [label, value] of [['背景起始色', input.bgFrom], ['背景结束色', input.bgTo], ['文字色', input.textColor]] as const) {
    if (!value || !isHexColor(value)) return `${label}必须是 #RRGGBB 格式`
  }
  if (!input.channelUrl || !isHttpUrl(input.channelUrl)) return '渠道 URL 必须是 http/https 开头的合法网址'
  for (const [label, value] of [['utm_source', input.utmSource], ['utm_medium', input.utmMedium], ['utm_campaign', input.utmCampaign]] as const) {
    if ((value?.length ?? 0) > LIMITS.utm) return `${label} 不能超过 ${LIMITS.utm} 个字符`
  }
  return null
}
