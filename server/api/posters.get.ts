import { readRecords } from '../utils/records'

// GET /api/posters —— 返回最近 50 条生成记录（新到旧）
export default defineEventHandler(async () => {
  const records = await readRecords()
  return { records: records.slice(-50).reverse() }
})
