import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

// 生成记录存本地 JSON 文件（论文完整版对应 Posters 表）。
// 简化版不引入数据库：单机演示足够，文件不存在时自动创建。

export interface PosterRecord {
  id: string
  createdAt: string
  templateId: string
  title: string
  channelUrl: string
}

const FILE = join(process.cwd(), 'data', 'posters.json')

export async function readRecords(): Promise<PosterRecord[]> {
  try {
    const raw = await readFile(FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  }
  catch {
    return [] // 文件不存在或损坏时按空记录处理，不让接口挂掉
  }
}

export async function appendRecord(record: PosterRecord): Promise<void> {
  const records = await readRecords()
  records.push(record)
  await mkdir(dirname(FILE), { recursive: true })
  await writeFile(FILE, JSON.stringify(records, null, 2), 'utf-8')
}
