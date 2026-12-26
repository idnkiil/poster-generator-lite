import QRCode from 'qrcode'
import sharp from 'sharp'
import { buildUtmUrl, escapeXml, type PosterInput, type PosterTemplate } from '../../utils/poster'

// 服务端渲染：先用 SVG 拼版（渐变背景 + 文字 + 二维码），再用 sharp 转 PNG。
// 论文完整版是 Sharp+Canvas 合成；简化版用 SVG 描述版式，代码更短、好讲清。

const FONT = '"Noto Sans CJK SC","Hiragino Sans","Yu Gothic",sans-serif'

/** 标题越长字号越小，避免溢出画布（粗略估算：全角字宽约等于字号）。 */
function fitTitleSize(title: string, baseSize: number, width: number): number {
  const maxWidth = width - 160
  const estimated = [...title].length * baseSize
  return estimated <= maxWidth ? baseSize : Math.max(48, Math.floor(baseSize * maxWidth / estimated))
}

export async function renderPosterPng(template: PosterTemplate, input: PosterInput): Promise<Buffer> {
  const utmUrl = buildUtmUrl(input.channelUrl, {
    source: input.utmSource,
    medium: input.utmMedium,
    campaign: input.utmCampaign,
  })
  // 二维码先生成 PNG 的 data URL，再作为 <image> 嵌入 SVG
  const qrDataUrl = await QRCode.toDataURL(utmUrl, { width: 600, margin: 1 })

  const { width, height } = template
  const cx = width / 2
  const titleSize = fitTitleSize(input.title, template.layout.titleSize, width)

  // 所有用户输入进 SVG 前都必须 escapeXml，颜色已在校验层限定为 #RRGGBB
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${input.bgFrom}"/>
      <stop offset="1" stop-color="${input.bgTo}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <circle cx="${width - 80}" cy="120" r="220" fill="#ffffff" opacity="0.12"/>
  <circle cx="60" cy="${height - 180}" r="180" fill="#ffffff" opacity="0.10"/>
  <text x="${cx}" y="300" text-anchor="middle" font-family='${FONT}' font-size="${titleSize}" font-weight="bold" fill="${input.textColor}">${escapeXml(input.title)}</text>
  <text x="${cx}" y="390" text-anchor="middle" font-family='${FONT}' font-size="${template.layout.subtitleSize}" fill="${input.textColor}" opacity="0.92">${escapeXml(input.subtitle)}</text>
  ${input.price ? `<rect x="${cx - 300}" y="470" width="600" height="130" rx="65" fill="${template.accentColor}"/>
  <text x="${cx}" y="558" text-anchor="middle" font-family='${FONT}' font-size="${template.layout.priceSize}" font-weight="bold" fill="#111827">${escapeXml(input.price)}</text>` : ''}
  <rect x="${cx - 190}" y="720" width="380" height="380" rx="28" fill="#ffffff"/>
  <image x="${cx - 165}" y="745" width="330" height="330" href="${qrDataUrl}"/>
  <text x="${cx}" y="1180" text-anchor="middle" font-family='${FONT}' font-size="40" fill="${input.textColor}">扫码了解详情</text>
  <text x="${cx}" y="1250" text-anchor="middle" font-family='${FONT}' font-size="30" fill="${input.textColor}" opacity="0.85">${escapeXml(input.utmSource || 'poster-generator-lite')}</text>
</svg>`

  return sharp(Buffer.from(svg)).png().toBuffer()
}
