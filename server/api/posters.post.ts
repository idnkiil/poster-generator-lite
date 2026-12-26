import { buildUtmUrl, findTemplate, validatePosterInput, type PosterInput } from '../../utils/poster'
import { appendRecord } from '../utils/records'
import { renderPosterPng } from '../utils/render'

// POST /api/posters —— 校验 → 渲染 PNG → 存记录 → 返回 PNG 下载
export default defineEventHandler(async (event) => {
  const body = await readBody<Partial<PosterInput>>(event).catch(() => null)
  if (!body) {
    throw createError({ statusCode: 400, statusMessage: '请求体不是合法 JSON' })
  }

  const error = validatePosterInput(body)
  if (error) {
    throw createError({ statusCode: 400, statusMessage: error })
  }
  const input = body as PosterInput
  const template = findTemplate(input.templateId)!

  const png = await renderPosterPng(template, input)

  await appendRecord({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    templateId: input.templateId,
    title: input.title,
    channelUrl: buildUtmUrl(input.channelUrl, {
      source: input.utmSource,
      medium: input.utmMedium,
      campaign: input.utmCampaign,
    }),
  })

  setResponseHeaders(event, {
    'Content-Type': 'image/png',
    'Content-Disposition': 'attachment; filename="poster.png"',
  })
  return png
})
