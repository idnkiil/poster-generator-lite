import { TEMPLATES } from '../../utils/poster'

// GET /api/templates —— 返回预设模板列表
export default defineEventHandler(() => {
  return { templates: TEMPLATES }
})
