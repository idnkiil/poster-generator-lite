# 海报生成系统（简化重建版）

仓库：https://github.com/idnkiil/poster-generator-lite

> 仓库简介建议（日语）：卒業制作の簡易再構築版：Nuxt 3 + Node.js によるポスター生成システム

这是本人毕业设计《基于 NodeJS 和 Nuxt3 海报生成系统设计与实现》的**简化重建版**。原毕设代码已丢失，依据毕业论文的系统设计重新实现了一个小而完整的版本，目的是能逐行讲清、能现场演示、能继续复习。功能范围刻意收窄，不追求和论文完整版一模一样。

## 功能

1. **模板列表**：3 个预设模板（JSON 定义名称、尺寸 1080×1350、渐变背景色、文字色、布局字号）
2. **编辑与实时预览**：改标题、副标题、价格/日期、背景渐变色、文字色；填渠道 URL 和 UTM 参数（source / medium / campaign），右侧等比预览海报和二维码
3. **服务端生成 PNG**：服务端用 SVG 拼版（渐变背景 + 文字 + 二维码图片）→ sharp 转成 1080×1350 PNG 下载；生成记录追加存到 `data/posters.json`
4. **历史记录**：页面下方展示最近生成记录（时间、模板、标题、带 UTM 的渠道 URL）

输入校验：文案长度上限、颜色必须是 `#RRGGBB`、URL 必须是 http/https、拼进 SVG 的文本做 XML 转义防注入；非法输入返回 400 和中文错误信息。

## 与论文完整版的差异

| 项目 | 论文完整版 | 本重建版 | 为什么砍 |
|---|---|---|---|
| 架构 | Nuxt3 前端 + Express 后端，前后端分离 | Nuxt 3 全栈一体（页面 + `server/api` Nitro 接口） | 单机演示部署简单，一个 `npm run dev` 全起来；接口设计思路不变 |
| 编辑器 | Fabric.js 拖拽编辑器、图层、版本管理 | 表单编辑 + CSS 实时预览 | 拖拽编辑器代码量大、难逐行讲清；表单版保留了「模板 + 数据绑定」的核心 |
| 数据库 | MySQL + Redis（+论文提到 MongoDB）、Prisma | 模板写死 JSON，记录存本地 `data/posters.json` | 演示不需要多用户和并发；数据结构和论文的 Templates / Posters 表对应 |
| 批量生成 | Bull + Redis 任务队列、CSV 批量 | 只做单张同步生成 | 队列是为高并发准备的，单张生成用不上 |
| 用户系统 | 注册登录、RBAC 权限、JWT | 无登录 | 个人演示项目，没有多用户需求 |
| 图像合成 | Sharp + Canvas 按层级绘制 | SVG 拼版 + sharp 转 PNG | SVG 描述版式更直观，文字/渐变/二维码嵌入一目了然 |
| 测试 | 黑盒 + 白盒、Jest/Vitest/Cypress | vitest 单元测试（UTM 拼接、XML 转义、校验） | 先保住纯函数层测试，E2E 后续再加 |

保留下来的核心链路和论文一致：**模板管理 → 渠道参数（UTM）→ 二维码生成 → 服务端渲染出图 → 记录可追溯**。

## 架构

```mermaid
flowchart LR
  subgraph Browser["浏览器"]
    Page["pages/index.vue<br/>表单 + 实时预览"]
  end
  subgraph Nuxt["Nuxt 3 服务端 (Nitro)"]
    T["GET /api/templates"]
    P["POST /api/posters"]
    H["GET /api/posters"]
    R["server/utils/render.ts<br/>SVG 拼版 + sharp"]
    Rec["server/utils/records.ts"]
  end
  Page -->|"拉模板"| T
  Page -->|"提交文案/颜色/渠道参数"| P
  P -->|"校验 validatePosterInput"| R
  R -->|"PNG 二进制"| Page
  P --> Rec
  Rec --> File[("data/posters.json")]
  Page -->|"拉历史"| H
  H --> Rec
  Shared["utils/poster.ts<br/>模板定义 + 纯函数（前后端共用）"]
  Page -.-> Shared
  T -.-> Shared
  P -.-> Shared
```

## 本地运行（Mac）

需要 Node.js 18 以上（开发时用 Node 24 验证；Nuxt 锁定 3.x 稳定版，和论文的 Nuxt 3 一致，不用 Nuxt 4）。

```bash
npm install
npm run dev
# 打开 http://localhost:3000
```

生产构建：`npm run build` 后 `npm run preview`。

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/templates` | 返回 3 个预设模板 |
| POST | `/api/posters` | 提交文案/颜色/渠道参数，返回 PNG 下载；非法输入返回 400 + 中文错误信息 |
| GET | `/api/posters` | 返回最近 50 条生成记录（新到旧） |

POST 请求体示例：

```json
{
  "templateId": "sale-blue",
  "title": "夏日大促",
  "subtitle": "全场五折 · 限时三天",
  "price": "¥99 起",
  "bgFrom": "#1d4ed8",
  "bgTo": "#7c3aed",
  "textColor": "#ffffff",
  "channelUrl": "https://example.com/sale",
  "utmSource": "wechat",
  "utmMedium": "poster",
  "utmCampaign": "summer"
}
```

## 目录结构

```
poster-generator-lite/
├── pages/index.vue          # 编辑页：表单 + 实时预览 + 历史记录
├── server/
│   ├── api/
│   │   ├── templates.get.ts # GET  /api/templates
│   │   ├── posters.get.ts   # GET  /api/posters
│   │   └── posters.post.ts  # POST /api/posters（校验→渲染→存记录）
│   └── utils/
│       ├── render.ts        # SVG 拼版 + 二维码嵌入 + sharp 转 PNG
│       └── records.ts       # 生成记录读写 data/posters.json
├── utils/poster.ts          # 模板定义 + 纯函数：UTM 拼接/XML 转义/校验（前后端共用）
├── tests/poster.test.ts     # vitest 单元测试
├── data/                    # 生成记录（posters.json 不进 Git）
└── docs/sample-poster.png   # 样图
```

## 测试

```bash
npm test
```

覆盖三组纯函数：UTM URL 拼接（空参数不写、同名覆盖、特殊字符编码）、XML 转义、颜色/URL 校验与整体输入校验。

## 面试讲解要点：一次生成的数据流

1. 页面打开时 `GET /api/templates` 拉模板，选中模板后把默认颜色带进表单。
2. 用户改文案和渠道参数时，前端用和服务端**同一个** `buildUtmUrl` 拼 UTM 链接、生成二维码预览，CSS 按 1080×1350 等比缩放实时预览。
3. 点生成，前端把表单 JSON `POST /api/posters`。
4. 服务端先 `validatePosterInput` 校验（长度、颜色格式、URL 协议），非法直接 400。
5. 校验通过后 `renderPosterPng`：先用 `qrcode` 把带 UTM 的 URL 生成二维码图片，再把渐变背景、转义后的文字、二维码拼成 SVG，最后 `sharp` 把 SVG 转成 PNG。
6. 同时把一条记录（时间、模板 id、标题、带 UTM 的渠道 URL）追加到 `data/posters.json`，实现论文里「从模板到成品到渠道可追溯」的思路。
7. PNG 以附件形式返回浏览器下载，页面刷新历史记录。

能主动讲的取舍：为什么不用数据库（单机演示、JSON 足够）、为什么 SVG 而不是 Canvas（版式声明式、好维护）、为什么校验放纯函数层（前后端共用、可单测）、下一步改进（批量生成加队列、模板存数据库、E2E 测试）。

## 日本語プロジェクト概要

卒業制作として、Nuxt 3 と Node.js を使ったポスター生成システムを設計・実装しました。元のソースコードを紛失したため、卒業論文の設計をもとに、説明とデモがしやすい簡易版として再構築したものがこのリポジトリです。テンプレートを選択し、タイトルや価格、背景色を編集すると、UTMパラメータ付きのチャネルURLを埋め込んだQRコード入りのポスターを、サーバー側でSVGからPNGに変換して生成します。入力検証やXMLエスケープなどの純粋関数はフロントエンドとサーバーで共有し、Vitestで単体テストを書いています。ログイン機能やバッチ処理、データベースは、個人デモ用途に合わせて意図的に省略しました。今後はテンプレートのDB保存と一括生成への拡張を考えています。

## 已知限制

- 字体依赖运行机器的系统字体（`Noto Sans CJK SC` / `Hiragino Sans` / `Yu Gothic`），没有中日文字体的机器上中文可能变方块。
- 标题只做字号自适应，不自动换行；超长标题会被长度校验挡住（≤30 字）。
- 记录文件是单机 JSON，并发写入没有加锁，不适合多实例部署。
- 无登录、无权限控制，不要直接暴露到公网当生产服务用。
