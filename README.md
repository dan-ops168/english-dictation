# 英语听写

面向中小学英语教材的在线听写网站：按版本、年级、学期选择教材，浏览单元词表，在线听写判分，并生成可直接打印的单词练习卷。内置管理后台，支持教材、单元、词条的在线维护与 CSV / Excel 批量导入。

- 前台免登录，打开即用
- 词库按教材单元组织，支持单词、短语、句子
- 讯飞在线语音合成，本地缓存音频，未配置时自动降级为浏览器朗读
- 打印版式按 A4 四列双栏排版，支持汉译英、英译汉、双向
- 免费可看词表、在线听写；打印版式通过兑换码解锁，适合小红书等渠道售卖

## 功能

### 前台

- 教材选择：版本 / 年级 / 学期三级筛选，展示教材封面
- 单元列表：每单元支持「按课本顺序」「随机顺序」「选词打印」
- 单词表：在线朗读、隐藏中文、切换打印模式、一键打印
- 跨单元选词：组合多个单元或指定词条生成练习卷
- 在线听写：逐词播放、输入判分、跳过、显示答案、结果统计、错词重练
- 兑换码：输入兑换码解锁单册或全站打印版，不限设备
- 我的权限：查看当前设备已解锁内容与失效提示

### 管理后台

入口 `/admin`，口令登录。

- 教材列表：搜索、封面、单元数、启停状态
- 单元管理：新增、删除、修改排序 / 标题 / 描述 / 状态
- 词条管理：行内编辑英文、中文、音标、词性、类型、序号，支持新增、删除、搜索
- 书籍信息：批量修改某本书的版本、年级、学期、版次、书名
- 批量导入：CSV / XLSX / XLS 或粘贴文本，预览校验后幂等导入，返回新增 / 更新 / 跳过报告
- 售卖与兑换码：按教材维护固定兑换码、设置价格、批量初始化、轮换、停用、导出网盘文案、查看历史

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | Nuxt 3.12.4 / Vue 3 |
| 样式 | 手写 CSS，无 UI 组件库 |
| 数据库 | MySQL 5.7+，mysql2 连接池 |
| 语音 | 讯飞 WebSocket TTS + 本地文件缓存，浏览器 SpeechSynthesis 兜底 |
| 导入 | xlsx（浏览器端解析 Excel） |
| 运行环境 | Node.js 20.x（建议 20.19.0） |

## 环境要求

- Node.js 20.x（推荐 20.19.0；过旧的 Node 可能无法运行新版 nuxi）
- MySQL 5.7 及以上
- 可选：讯飞开放平台账号（在线语音合成服务）

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 准备数据库

创建数据库（默认名 `english_dictation`）：

```sql
CREATE DATABASE english_dictation DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

核心数据表：

| 表 | 用途 | 关键约束 |
| --- | --- | --- |
| `textbook_unit` | 教材单元，一行 = 一本书的一个单元；书级信息冗余存储 | 唯一键 `(book_code, unit_key)` |
| `word_entry` | 词条，一行 = 一个单词 / 短语 / 句子 | 唯一键 `(unit_id, source_id)`；`unit_id` 外键级联删除 |
| `word_list` | 分享清单（预留） | 唯一键 `share_token` |
| `sale_item` | 售卖项（单册 / 全站），指向当前生效兑换码 | 唯一键 `(scope_mode, book_code)` |
| `access_code` | 兑换码历史，密文存储，可回显、轮换、停用 | 唯一键 `code_hash` |
| `app_subject` | 匿名设备身份，cookie token 的哈希 | 唯一键 `token_hash` |
| `entitlement` | 设备已解锁权限，按兑换码快照范围 | 唯一键 `(subject_id, access_code_id)` |
| `usage_log` | 兑换、打印、轮换、停用日志 | 按动作与时间索引 |

主要字段：

- `textbook_unit`：`book_code`、`version_code`、`version_name`、`version_short`、`grade`、`semester`、`edition`、`edition_year`、`book_name`、`unit_key`、`unit_title`、`unit_desc`、`unit_sort`、`status`
- `word_entry`：`unit_id`、`source_id`、`word_type`（1 单词 / 2 短语 / 3 句子）、`english`、`chinese`、`phonetic`、`pos`、`audio_key`、`star`、`seq`

参考数据规模：22 本书 / 181 个单元 / 5187 条词条。

建表脚本：

- `db/002_commerce.sql`：售卖项、兑换码、设备、权限与日志表，并初始化已有教材的售卖项
- 执行后进入后台「售卖与兑换码」，点击「初始化/补齐兑换码」为每个商品生成当前兑换码

> 教材词库数据涉及版权，本仓库不包含初始数据。可通过管理后台的批量导入功能自行录入；表结构可参考上述字段自行建表。

### 3. 配置环境变量

复制或新建 `.env`（已被 `.gitignore` 忽略，不会提交）：

```env
# 数据库
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=english_dictation

# 后台口令（建议修改为强口令）
ADMIN_PASSWORD=change-me

# 兑换码加密与签名密钥（至少 24 位，生成后不要随意修改）
APP_SECRET=replace-with-a-long-random-secret

# 站点地址（可选，用于导出兑换码文案；不填则使用请求 Host）
SITE_URL=https://your-domain.com

# 讯飞语音合成（可选，留空则使用浏览器朗读）
XFYUN_APPID=
XFYUN_APIKEY=
XFYUN_APISECRET=
XFYUN_VOICE=x4_lingyuzhao
```

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DB_HOST` | 否 | 默认 `127.0.0.1` |
| `DB_PORT` | 否 | 默认 `3306` |
| `DB_USER` | 否 | 默认 `root` |
| `DB_PASSWORD` | 否 | 默认空 |
| `DB_NAME` | 否 | 默认 `english_dictation` |
| `ADMIN_PASSWORD` | 是 | 后台登录口令；为空时后台无法登录 |
| `APP_SECRET` | 是 | 兑换码哈希与 AES 加密密钥，至少 24 位；生成兑换码后不要修改，否则旧码无法解密与兑换 |
| `SITE_URL` | 否 | 导出兑换码文案时使用的站点地址，如 `https://your-domain.com`；不填则按请求 Host 生成 |
| `XFYUN_APPID` / `XFYUN_APIKEY` / `XFYUN_APISECRET` | 否 | 讯飞 TTS 凭证，三者齐全才启用 |
| `XFYUN_VOICE` | 否 | 发音人，例：`x4_lingyuzhao` |

> `runtimeConfig` 在构建时注入。修改 `.env` 后，开发模式需重启进程；生产环境需重新执行 `npm run build`。

讯飞发音人实测可用：`x4_lingyuzhao`（默认）、`x4_lingyichen`、`aisbabyxu`、`aisjiuxu`、`aisxping`、`aisjinger`、`aisjwxc`。部分发音人可能返回 `11200 licc failed`，请按账号权限选择。

### 4. 启动开发服务

```bash
npm run dev
```

访问 `http://localhost:3000`（开发模式仅监听 localhost）。

### 5. 生产构建

```bash
npm run build
npm start
```

`npm start` 实际执行 `node .output/server/index.mjs`，默认监听 `3000` 端口，可用 `PORT` 环境变量覆盖。

## 目录结构

```text
.
├─ app.vue                     # 全局外壳与导航
├─ assets/css/main.css         # 全局样式、后台与打印样式
├─ components/
│  ├─ BookCover.vue            # 教材封面，加载失败显示占位
│  └─ Paywall.vue              # 打印未解锁弹窗
├─ composables/
│  └─ useSpeak.ts              # TTS 播放与浏览器朗读降级
├─ db/
│  └─ 002_commerce.sql         # 兑换码与权限表
├─ pages/
│  ├─ index.vue                # 选择教材
│  ├─ dictation.vue            # 在线听写
│  ├─ redeem.vue               # 兑换打印权限
│  ├─ account.vue              # 我的权限
│  ├─ book/[code]/
│  │  ├─ index.vue             # 单元列表
│  │  ├─ words.vue             # 单词表与打印
│  │  └─ select.vue            # 跨单元选词
│  └─ admin/
│     ├─ login.vue             # 后台登录
│     ├─ index.vue             # 教材管理
│     ├─ access-codes.vue      # 售卖与兑换码
│     ├─ import.vue            # 批量导入
│     ├─ book/[code].vue       # 单元管理
│     └─ unit/[id].vue         # 词条管理
├─ public/covers/              # 教材封面，命名 cover_{book_code}.jpg
├─ server/
│  ├─ api/                     # 前台与后台接口
│  ├─ middleware/admin-auth.ts # 后台鉴权
│  └─ utils/                   # 数据库、CSV、TTS、兑换码、设备与权限工具
├─ storage/tts/                # TTS 音频缓存（运行时生成，不提交）
├─ nuxt.config.ts
├─ package.json
└─ .env                        # 本地配置（不提交）
```

## 批量导入

后台「批量导入」支持：

- `.csv` / `.xlsx` / `.xls`，读取第一个工作表
- 直接粘贴 CSV 文本
- 先「预览校验」，确认后「开始导入」
- 幂等写入：`textbook_unit` 按 `(book_code, unit_key)`，`word_entry` 按 `(unit_id, source_id)` 执行 upsert

### 列说明

表头支持英文列名或常见中文列名。必填：`book_code`、`unit_key`、`english`、`chinese`。

| 列 | 中文别名 | 说明 |
| --- | --- | --- |
| `book_code` | 书籍编码 / 书ID | 教材唯一编码，如 `renjiao-7-2` |
| `version_code` | 版本编码 | 如 `renjiao` |
| `version_name` | 出版社 / 版本全称 | 如 `人民教育出版社` |
| `version_short` | 版本简称 / 版本 | 如 `人教版` |
| `grade` | 年级 | 3~9 |
| `semester` | 学期 | 1 上册，2 下册 |
| `edition` | 版次 | 如 `2024` |
| `edition_year` | 版次年份 | 普通版可留空 |
| `book_name` | 书名 | 如 `七年级下册` |
| `unit_key` | 单元编码 / 单元 | 如 `u1`、`review` |
| `unit_title` | 单元标题 | 如 `Unit 1` |
| `unit_desc` | 单元中文 / 单元描述 | 如 `第一单元` |
| `unit_sort` | 单元排序 | 数字，越小越靠前 |
| `source_id` | 原始ID | 单元内唯一；留空自动生成 |
| `word_type` | 类型 | `单词`/`短语`/`句子`，或 1/2/3；默认 1 |
| `english` | 英文 / 单词 | 必填 |
| `chinese` | 中文 / 释义 | 必填 |
| `phonetic` | 音标 | 可空 |
| `pos` | 词性 | 可空 |
| `audio_key` | 音频key | 预留 |
| `star` | 重点 | 0/1 |
| `seq` | 序号 / 单词序号 | 留空自动递增 |

### 示例

```csv
book_code,version_code,version_name,version_short,grade,semester,edition,edition_year,book_name,unit_key,unit_title,unit_desc,unit_sort,source_id,word_type,english,chinese,phonetic,pos,seq
demo-2024,demo,示例版,示例,7,1,2024,2024,示例版七年级上册,u1,Unit 1,第一单元,1,u1_w001,1,hello,你好,/həˈləʊ/,int.,1
demo-2024,demo,示例版,示例,7,1,2024,2024,示例版七年级上册,u1,Unit 1,第一单元,1,u1_w002,2,good morning,早上好,,,2
```

说明：

- 新书首次导入需完整填写版本、年级、学期、书名；已有教材可只填 `book_code`、`unit_key`、`english`、`chinese`
- 同一单元多行时，书级字段可在首行填写，后续行留空（兼容 Excel 合并单元格）
- 重复导入同一份数据会更新已有记录，不会产生重复词条

## TTS 语音

- 接口：`GET /api/tts?text=...&voice=...`
- 通过讯飞 WebSocket 合成 MP3，成功后写入 `storage/tts/` 缓存
- 缓存键由文本、发音人及语速等参数计算 MD5，重复请求直接命中缓存
- 未配置讯飞凭证时接口返回 503，前端自动使用浏览器 `SpeechSynthesis`
- 部署时需保证 `storage/tts` 可写

## 教材封面

- 路径：`public/covers/cover_{book_code}.jpg`
- 示例：`renjiao-7-2` 对应 `public/covers/cover_renjiao-7-2.jpg`
- 缺失或加载失败时显示书名首字占位
- 新增教材后按同样命名放入封面即可，无需改数据库

## 打印

- A4 纸，四列双栏（序号 / 提示 / 作答）
- 模式：汉译英、英译汉、双向
- 可隐藏中文，短语单独分组
- 打印时自动隐藏页面导航与操作按钮

## 打印解锁与兑换码

### 免费与付费边界

- 免费：浏览词表、在线听写
- 付费：打印版式（作答格、双向、跨单元组卷、带水印）
- 不提供 PDF 下载，用户通过浏览器“打印为 PDF”

### 兑换码规则

- 每个教材一个固定兑换码，全站一个固定兑换码
- 兑换码不限设备，同一码可在手机、电脑重复兑换
- 兑换后写入匿名设备权限，清缓存后可重新输入同一个码
- 后台轮换会立即停用旧码，并回收旧码产生的全部权限

### 后台操作

1. 进入 `/admin/access-codes`
2. 点击「初始化/补齐兑换码」，为所有教材和全站生成当前码
3. 点击「导出网盘文案」，把对应内容放进每个商品独立的百度网盘文件
4. 小红书自动发货网盘链接，买家下载兑换码后到 `/redeem` 输入
5. 发现泄露时点击「轮换」，更新网盘文件；网站 `/account` 会提示买家重新下载

> 固定码 + 网盘链接无法验证真实购买，码可能被转发；请使用每商品独立网盘文件，并在泄露时及时轮换。

## API 一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/catalog` | 教材列表 |
| GET | `/api/books/:code/units` | 某本书的启用单元 |
| GET | `/api/words` | 词条查询，参数 `book`、`units`、`ids`、`seed`、`order` |
| GET | `/api/print/sheet` | 受保护的打印数据，未解锁返回 402 |
| GET | `/api/me` | 当前设备与已解锁权限 |
| POST | `/api/redeem` | 兑换打印权限 |
| GET | `/api/tts` | 语音合成，参数 `text`、`voice` |
| POST | `/api/admin/login` | 后台登录 |
| POST | `/api/admin/logout` | 退出登录 |
| GET | `/api/admin/books` | 全部教材（含停用） |
| POST | `/api/admin/books` | 更新书籍级信息 |
| GET | `/api/admin/units` | 单元列表，参数 `bookCode` |
| POST | `/api/admin/units` | 新增 / 更新单元 |
| DELETE | `/api/admin/units/:id` | 删除单元及词条 |
| GET | `/api/admin/words` | 词条列表，参数 `unitId`、`q` |
| POST | `/api/admin/words` | 新增 / 更新词条 |
| DELETE | `/api/admin/words/:id` | 删除词条 |
| POST | `/api/admin/import` | 预览或执行批量导入 |
| GET | `/api/admin/access-codes` | 售卖项与当前兑换码 |
| POST | `/api/admin/access-codes/sync` | 初始化售卖项并补齐兑换码 |
| POST | `/api/admin/access-codes/rotate` | 轮换兑换码并回收旧权限 |
| POST | `/api/admin/access-codes/disable` | 停用当前码并回收权限 |
| POST | `/api/admin/access-codes/update` | 更新价格 / 店铺链接 |
| GET | `/api/admin/access-codes/export` | 导出网盘文案 |
| GET | `/api/admin/access-codes/history` | 兑换码历史 |

## 部署参考

使用 Nginx 反向代理到 Node 服务：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

注意事项：

- 先执行 `db/002_commerce.sql`，再启动服务
- 先 `npm run build`，再 `npm start`
- `.env` 不进入版本库，部署机上需单独配置
- 修改环境变量后需重新构建
- 生产环境使用 HTTPS；设备 cookie 在 `NODE_ENV=production` 时启用 `secure`
- `APP_SECRET` 一旦生成兑换码后不要修改，否则旧码无法解密与兑换
- 确保 `storage/tts` 目录存在且进程有写权限
- 后台口令务必改为强口令，避免弱口令暴露管理入口
- 兑换限流为单进程内存实现；多实例部署需改为共享存储

## 已知限制

- 前台为匿名设备权限，不含手机号 / 微信账号体系；清缓存后重新输入兑换码即可
- 固定兑换码 + 网盘发货无法验证真实购买，需依靠独立网盘文件、水印和轮换控制分享
- 打印版式无法绝对防复制，适合小规模售卖场景
- 听写进度与错词不持久化
- 仓库不包含教材词库原始数据
- Excel 导入仅读取第一个工作表
- 部分讯飞发音人受账号权限限制不可用

## 版权说明

教材名称、词表及相关内容的版权归原出版社所有。用于商业售卖前，请确认已获得相应授权，并遵守小红书等平台的商品与虚拟内容规则。
