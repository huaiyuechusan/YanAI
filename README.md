<p align="center">
  <img src="assets/logo.svg" width="112" height="112" alt="颜AI 项目图标">
</p>

<h1 align="center">颜AI</h1>

<p align="center"><strong>自托管 AI 图片创作工作台与多用户管理控制台</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-1.0.0-141413" alt="Version 1.0.0">
  <img src="https://img.shields.io/badge/Docker-amd64%20%7C%20arm64-2563eb" alt="Docker linux/amd64 & linux/arm64">
  <img src="https://img.shields.io/badge/OpenAI-Compatible-475569" alt="OpenAI API 兼容">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-475569" alt="MIT License"></a>
</p>

<p align="center">
  <a href="#项目介绍">项目介绍</a> ·
  <a href="#创作与管理">创作与管理</a> ·
  <a href="#效果截图">效果截图</a> ·
  <a href="#部署与配置">部署与配置</a> ·
  <a href="#api-接口">API 接口</a> ·
  <a href="#开发进度">开发进度</a> ·
  <a href="docs/feature-status.en.md">功能状态</a> ·
  <a href="#社区支持">社区支持</a> ·
  <a href="#致谢">致谢</a> ·
  <a href="#star-history">Star History</a>
</p>

<details>
<summary>⚠️ 免责声明与账号风险提示（使用前请点击展开阅读）</summary>

> **⚠️ 免责声明**
>
> 本项目涉及对 ChatGPT 官网文本生成、图片生成与图片编辑等相关接口的逆向研究，仅供个人学习、技术研究与非商业性技术交流使用。
>
> - 严禁将本项目用于任何商业用途、盈利性使用、批量操作、自动化滥用或规模化调用。
> - 严禁将本项目用于破坏市场秩序、恶意竞争、套利倒卖、二次售卖相关服务，以及任何违反 OpenAI 服务条款或当地法律法规的行为。
> - 严禁将本项目用于生成、传播或协助生成违法、暴力、色情、未成年人相关内容，或用于诈骗、欺诈、骚扰等非法或不当用途。
> - 使用者应自行承担全部风险，包括但不限于账号被限制、临时封禁或永久封禁以及因违规使用等所导致的法律责任。
> - 使用本项目即视为你已充分理解并同意本免责声明全部内容；如因滥用、违规或违法使用造成任何后果，均由使用者自行承担。

> **❗ 重要风险提示**
>
> 本项目基于对 ChatGPT 官网相关能力的逆向研究实现，存在账号受限、临时封禁或永久封禁的风险。请勿使用你自己的重要账号、常用账号或高价值账号进行测试。

</details>

## 项目介绍

颜AI 是一个围绕 ChatGPT 图片生成与编辑能力封装的自托管创作平台，采用极简画廊式交互界面，集在线画图工作台、提示词库协作、账号池调度、第三方渠道路由、个人用户配额、模型计费配置与 WebDAV 归档于一体，并对外提供 OpenAI 兼容接口，可直接接入 New API、Cherry Studio 等客户端。

- **画廊式在线创作**内置文生图、图生图与多参考图连续编辑，聚焦自然美颜精修、电影光影写真、暗光逆光修复与高清细节还原等精选模板，支持画图模型动态切换、二级分类提示词库、本地会话回看、高清灯箱预览与多张任务队列。
- **OpenAI 兼容与多渠道路由**支持图片生成、图片编辑、模型列表以及管理员可用的文本与多模态流式接口，支持全局默认生图模型配置，并可按模型、权重和优先级在内置账号池与外部兼容渠道之间自动路由。
- **多用户配额、公告与个人空间**支持邮箱注册验证与 Linux DO OAuth 登录、Markdown 进站系统公告弹窗、顶栏 GitHub 仓库徽章、兑换码批量发放与领取、个人自定义生图渠道、个人提示词审核投稿以及「我的图片」批量打包下载与 WebDAV 同步。
- **并发调度、安全加固与多存储后端**支持 `json`、`sqlite`、`postgres` 和 `git` 四种存储方式，内置请求级额度防重放预扣、账号租约并发控制、SSRF 防护、登录/核销限流、安全响应头与 `x-request-id` 全链路追踪。

## 创作与管理

### 在线画图与提示词库

- **画图工作台**支持文生图、图生图、粘贴或上传多张参考图、比例选择、可搜索的生图模型选择器（自动同步已启用渠道或个人渠道模型）、纵向拉伸输入框与一键清空模板；空态画廊内置自然美颜精修、写真随机风格、暗光逆光修复、照片质感优化、高清细节修复、发型美学与眼镜搭配等一键体验案例；支持 `n=1-4` 并按张数拆分任务队列，结果画廊按比例自适应单图展示宽度并标注所用模型，可从任意生成结果直接继续编辑。
- **提示词二级分类与分享**提示词管理页与工作台提示词弹窗均采用「大类 + 二级标签」矩阵筛选（优先呈现生活、美颜、写真、修复与内置快捷分类）；普通用户可维护个人提示词并提交审核，任意提示词或历史记录均可生成分享链接供他人一键导入，上传参考图自动校验格式并拦截 SVG/伪装 HTML。
- **图片归档与 WebDAV**服务端自动缓存生成记录，支持按日期、用户与渠道筛选；管理员与普通用户均可配置各自 WebDAV 存储目录（开启 SSRF 与重定向拦截），启用后新图直传并优先返回远程/CDN 地址，历史图片也支持勾选定向同步。

### 号池调度、公告运营与安全加固

- **账号池与多源导入**自动定时刷新邮箱、订阅类型、可用额度与恢复时间，自动剔除失效 Token；支持本地 CPA JSON、远程 CPA 服务器、`sub2api` 服务器与 `access_token` 四种导入方式，并支持网页端配置全局 HTTP / HTTPS / SOCKS5 / SOCKS5H 代理。
- **内置池与外部兼容渠道**支持在渠道管理中独立启停内置账号池或接入外部 OpenAI 图片兼容渠道，自动规范化根地址与 `/v1` 路径；内置真实生图测试，可按所选模型检测返回图片数量、上游报错与延迟；支持在系统设置中配置全局「默认生图模型」（留空时按已启用渠道优先级自动选择，未传 `model` 的生图/编辑请求自动路由），个人生图渠道启用后工作台仅展示并默认使用个人渠道模型。支持 Codex 独立画图逆向链路（`codex-gpt-image-2`，仅 `Plus` / `Team` / `Pro` 订阅可用）。
- **模型目录与计费标准**可按渠道汇总模型并通过 `/v1/models` 同步列表，为每个模型单独配置按 Token（输入/输出单价、`model_ratio`、`completion_ratio`）或按次（`model_price`）计费，便于对接 New API。
- **系统公告与多用户运营**系统设置内置 Markdown 公告分栏编辑器（支持编辑/分栏/预览切换与弹窗预览），开启后向访客与已登录用户自动弹出，修改保存后自动重新提醒；支持管理员创建/禁用用户、调整额度、重置密码与批量生成导出兑换码；普通用户配置有效个人生图渠道后，即使本地额度为 0 也可使用，个人渠道失败时不会回落消耗内置号池。

<details>
<summary>查看多用户并发与安全加固细节及实验性说明</summary>

- **Repository 边界与自动建表**：数据库后端覆盖账号、密钥、用户、会话、兑换码、渠道、提示词库、图片记录、额度预留、系统配置、系统日志与审计日志；SQLite / PostgreSQL 启动时自动初始化业务表，PostgreSQL 在目标库不存在时会尝试通过维护库自动创建。
- **请求级防重放预扣与账号租约**：普通用户发起生图前按 `request_id` 预留额度并拒绝重复 `x-request-id` 重放，完成后按实际出图数确认，失败或超时由 `quota-reservation-watcher` 自动返还；账号池通过 `max_concurrency`、`inflight_count` 与租约字段防止并发抢占，PostgreSQL 下配合行级锁保证安全。
- **安全加固体系**：
  - 统一管理员登录（保留管理员邮箱 + `auth-key` 校验）与登录失败锁定保护；邮箱验证码并发冷却防重发、兑换码核销限流、`/v1/images/edits` 上传体积限制。
  - 个人生图渠道、用户 WebDAV 与远端参考图拉取均启用公网 URL/DNS SSRF 防护与超时上限收敛（个人渠道超时上限 60s 且与系统代理隔离）。
  - 系统配置接口屏蔽 `DATABASE_URL`、`GIT_TOKEN` 等敏感配置回显并禁止通过前端接口写入；全局响应附加安全头，静态上传目录 `/images/` 与 `/prompt-assets/` 附加沙箱 CSP；Linux DO OAuth 强制校验 `state` Cookie 与回调基址。
- **逐条记录与全链路追踪**：图片记录采用 UUID 逐条写入并支持分页检索；`x-request-id` / `request_id` 贯穿 API 调用、额度预留、账号租约、图片记录、系统日志与审计日志，可通过 `/api/storage/info` 查看存储状态。
- **注意事项**：文本类兼容接口（`/v1/chat/completions`、`/v1/responses`、`/v1/messages`）主要面向管理员密钥与调试场景，个人用户仅开放图片相关能力；流式文本与图片输出仍建议谨慎测试，完整能力矩阵见 [功能状态清单](docs/feature-status.en.md)。

</details>

## 效果截图

![颜AI 画图创作工作台，展示人像精修作品对比、历史会话抽屉、顶栏 GitHub 徽章与底部悬浮创作栏](docs/images/studio-workspace.jpg)

画图创作工作台采用美术馆极简白视觉设计，左侧可随时展开会话历史，顶栏集成 GitHub Star 徽章与系统公告入口，底部悬浮创作栏集成参考图上传、比例选择、快捷预设与提示词库。

![颜AI 人像精修灵感画廊，内置自然美颜、电影写真、逆光修复与造型美学精选模板](docs/images/studio-inspiration.jpg)

空态灵感画廊内置自然美颜精修、电影光影写真、暗光逆光修复、照片质感优化、高清细节修复与发型/眼镜美学报告等精选案例，点击任意卡片即可一键填入提示词。

### 核心界面预览

<table>
  <tr>
    <th width="50%">双栏画廊式登录页</th>
    <th width="50%">提示词库 · 二级分类筛选</th>
  </tr>
  <tr>
    <td><a href="docs/images/login.jpg"><img src="docs/images/login.jpg" alt="双栏画廊式登录页，展示自然美颜与写真精选案例，统一支持邮箱密码、Linux DO OAuth 与系统公告入口" width="100%"></a></td>
    <td><a href="docs/images/prompt-library.jpg"><img src="docs/images/prompt-library.jpg" alt="提示词管理页，支持大类与二级标签矩阵筛选、关键词搜索、分享导入与投稿审核" width="100%"></a></td>
  </tr>
  <tr>
    <th>进站系统公告弹窗</th>
    <th>系统设置 · Markdown 公告编辑</th>
  </tr>
  <tr>
    <td><a href="docs/images/system-announcement.jpg"><img src="docs/images/system-announcement.jpg" alt="进站系统公告弹窗，支持安全 Markdown 渲染、版本更新自动重新提醒与不再弹出选项" width="100%"></a></td>
    <td><a href="docs/images/system-settings.png"><img src="docs/images/system-settings.png" alt="系统设置页，顶部提供 Markdown 公告分栏编辑器与实时预览，下方集中配置全局参数与连接" width="100%"></a></td>
  </tr>
  <tr>
    <th>图片归档与 WebDAV</th>
    <th>渠道管理与生图测试</th>
  </tr>
  <tr>
    <td><a href="docs/images/image-archive.jpg"><img src="docs/images/image-archive.jpg" alt="图片归档页，按日期分组展示生成记录、渠道来源与 WebDAV 同步状态" width="100%"></a></td>
    <td><a href="docs/images/channels-manager.png"><img src="docs/images/channels-manager.png" alt="渠道管理页，支持启停内置号池、配置外部 OpenAI 兼容渠道权重与生图测试" width="100%"></a></td>
  </tr>
</table>

<details>
<summary>查看更多管理后台截图（号池、模型计费、用户、兑换码、注册机与系统日志）</summary>

<table>
  <tr>
    <th width="50%">号池管理</th>
    <th width="50%">模型管理与计费标准</th>
  </tr>
  <tr>
    <td><a href="docs/images/accounts-pool.png"><img src="docs/images/accounts-pool.png" alt="号池管理页，展示账号类型、状态、剩余额度、恢复时间与 RT 凭证" width="100%"></a></td>
    <td><a href="docs/images/models-pricing.png"><img src="docs/images/models-pricing.png" alt="模型管理页，汇总各渠道模型并配置按 Token 或按次计费标准" width="100%"></a></td>
  </tr>
  <tr>
    <th>用户管理</th>
    <th>兑换码管理</th>
  </tr>
  <tr>
    <td><a href="docs/images/users-management.png"><img src="docs/images/users-management.png" alt="用户管理页，支持创建个人用户、调整配额、启停状态与重置密码" width="100%"></a></td>
    <td><a href="docs/images/redeem-codes.png"><img src="docs/images/redeem-codes.png" alt="兑换码管理页，支持批量生成、核销进度查看、启停与导出" width="100%"></a></td>
  </tr>
  <tr>
    <th>ChatGPT 注册机</th>
    <th>系统日志与请求追踪</th>
  </tr>
  <tr>
    <td><a href="docs/images/register-console.png"><img src="docs/images/register-console.png" alt="注册机控制台，配置并发策略与临时邮箱 Provider 并通过 SSE 实时查看日志" width="100%"></a></td>
    <td><a href="docs/images/system-logs.png"><img src="docs/images/system-logs.png" alt="日志管理页，支持按类型、状态、用户与日期筛选调用日志、账号日志与审计日志" width="100%"></a></td>
  </tr>
</table>

</details>

## 部署与配置

已发布镜像同时支持 `linux/amd64` 与 `linux/arm64`，在 x86 服务器和 Apple Silicon / ARM Linux 设备上都会自动拉取匹配架构的版本。镜像不包含 `config.json`、`data/`、`.env` 或数据库文件，部署时请通过宿主机目录挂载提供配置与持久数据。

1. 克隆仓库并准备配置文件和数据目录：

```bash
git clone git@github.com:huaiyuechusan/YanAI.git
cd YanAI
cp config.example.json config.json
mkdir -p data
```

2. 编辑 `config.json`，将 `auth-key` 修改为你自己的长随机密钥（也可用环境变量 `CHATGPT2API_AUTH_KEY` 覆盖，请勿将真实密钥写入镜像或公开 compose 文件）。管理员在网页登录页使用管理员邮箱（默认 `admin@163.com`，可通过环境变量 `CHATGPT2API_ADMIN_EMAIL` 自定义）和 `auth-key` 登录；如经 Nginx 等反向代理暴露服务并需按真实客户端 IP 限流，可设置 `CHATGPT2API_TRUST_PROXY_HEADERS=true`。

3. 启动容器（默认挂载 `./data:/app/data` 与 `./config.json:/app/config.json`）：

```bash
YANAI_IMAGE=huaiyuechusan/yanai:latest docker compose up -d
```

如需直接用 PostgreSQL 编排部署或基于本地源码构建启动，可使用仓库内的 `docker-compose.local.yml`：

```bash
docker compose -f docker-compose.local.yml up -d --build
```

### 存储后端配置

支持通过环境变量或 `config.json` 同名字段切换存储后端，环境变量优先级更高。

| 后端 | 必填配置 | 适用场景 |
| --- | --- | --- |
| `json`（默认） | 无 | 单实例低并发、轻量试用或过渡备份 |
| `sqlite` | `DATABASE_URL` | 本地开发、单机轻量部署 |
| `postgres` | `DATABASE_URL` | 多人稳定并发生产部署（推荐） |
| `git` | `GIT_REPO_URL`、`GIT_TOKEN` | 单实例远程私有仓库备份同步 |

PostgreSQL 后端启动时会自动检测目标数据库，不存在时尝试通过 `postgres` / `template1` 维护库自动建库并初始化业务表：

```yaml
environment:
  - STORAGE_BACKEND=postgres
  - DATABASE_URL=postgresql://user:password@host:5432/dbname
```

### 反向代理与流式输出

通过 Nginx、宝塔或 CDN 暴露服务时，建议仅对 `/v1/*` 与 SSE 关闭缓冲和缓存；`/_next/static/`、`/banana-prompt-quicker/`、`/prompt-assets/` 与 `/images/` 建议启用长缓存。完整配置见 [`docs/nginx.example.conf`](docs/nginx.example.conf)。

```nginx
location ^~ /v1/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_request_buffering off;
    proxy_cache off;
    gzip off;
    proxy_set_header Connection "";
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
    add_header X-Accel-Buffering no always;
    add_header Cache-Control "no-cache, no-transform" always;
}

location ^~ /_next/static/ {
    proxy_pass http://127.0.0.1:3001;
    expires 1y;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
}
```

Windows `cmd.exe` 测试流式文本接口时需转义双引号：

```cmd
curl.exe -N "http://127.0.0.1:8000/v1/chat/completions" ^
  -H "Authorization: Bearer <auth-key>" ^
  -H "Content-Type: application/json" ^
  -d "{\"model\":\"gpt-5-5\",\"stream\":true,\"messages\":[{\"role\":\"user\",\"content\":\"你好\"}]}"
```

<details>
<summary>数据备份、迁移前审计与存储迁移</summary>

从旧 JSON 存储迁移到 SQLite、PostgreSQL 或 Git 前必须先停写，避免后台任务继续修改 `data/*.json`：

```bash
docker compose stop app
# 若按容器名直接管理：docker stop yanai
```

执行只读审计、生成备份并验证可恢复性：

```bash
python scripts/audit_storage.py --data-dir data
python scripts/backup_storage.py --data-dir data --backup-dir data/backups/pre-migration
python scripts/backup_storage.py --verify data/backups/pre-migration
```

如需在临时目录进行恢复演练：

```bash
python scripts/backup_storage.py --restore data/backups/pre-migration --target-dir .tmp/restore-check
python scripts/audit_storage.py --data-dir .tmp/restore-check --fail-on-issues
```

使用迁移脚本预演、迁移并校验完整数据（涵盖账号、密钥、用户、会话、兑换码、渠道、提示词库、图片记录、额度预留、系统配置与日志）：

```bash
python scripts/migrate_storage.py --from json --to postgres --dry-run
python scripts/migrate_storage.py --from json --to postgres --backup-dir data/backups/pre-postgres
python scripts/migrate_storage.py --from json --to postgres --verify-only
```

已有 PostgreSQL 部署升级到安全加固版本时，可运行安全索引与数据同步脚本（自动补齐大小写无关邮箱/会话唯一索引、清理残留敏感系统配置项、收敛超长个人渠道超时并清理过期会话）：

```bash
python -m scripts.sync_postgres_security --dry-run
python -m scripts.sync_postgres_security
```

</details>

<details>
<summary>注册机邮箱 Provider 配置示例</summary>

注册机支持在 `/register` 页面配置多个临时邮箱 Provider，并按启用顺序轮换。`moemail` 配置示例（`api_base` 可替换为自部署地址，`expiry_time` 单位为毫秒，`3600000` 表示 1 小时）：

```json
{
  "enable": true,
  "type": "moemail",
  "api_base": "https://moemail.app",
  "api_key": "YOUR_MOEMAIL_API_KEY",
  "default_domain": "moemail.app",
  "expiry_time": 3600000
}
```

</details>

<details>
<summary>从源码构建镜像与本地开发启动</summary>

构建并推送自定义镜像：

```bash
docker build -t huaiyuechusan/yanai:latest .
docker push huaiyuechusan/yanai:latest
```

Windows 本地前后端开发启动：

```powershell
# 后端 API（项目根目录）
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000

# 前端开发服务
cd web
npm run dev
```

</details>

## API 接口

所有 AI 接口均需携带鉴权请求头：

```http
Authorization: Bearer <auth-key>
```

| 接口 | 说明 | 权限范围 |
| --- | --- | --- |
| `GET /v1/models` | 返回上游模型列表及内置默认模型 | 管理员 / 用户 |
| `GET /api/image/models` | 返回当前身份可用的生图模型、默认模型与来源（全局渠道或个人渠道） | 管理员 / 用户 |
| `POST /v1/images/generations` | OpenAI 兼容文生图接口（支持 `n=1-4`，未传 `model` 时自动采用默认模型） | 管理员 / 用户 |
| `POST /v1/images/edits` | OpenAI 兼容图片编辑与多参考图接口（未传 `model` 时自动采用默认模型） | 管理员 / 用户 |
| `POST /v1/chat/completions` | Chat Completions 文本流式与图片工作流 | 管理员密钥 |
| `POST /v1/responses` | Responses API 文本、多模态视觉与生图工具 | 管理员密钥 |
| `POST /v1/messages` | 兼容消息调用接口 | 管理员密钥 |

<details>
<summary><code>GET /v1/models</code> — 获取可用模型列表</summary>

返回上游模型列表，并补充内置默认模型 `gpt-5`、`gpt-5-1`、`gpt-5-2`、`gpt-5-3`、`gpt-5-3-mini`、`gpt-5-5`、`gpt-5-mini`、`gpt-image-2`、`codex-gpt-image-2`、`auto`，可直接接入 Cherry Studio、New API 等客户端。

```bash
curl http://localhost:8000/v1/models \
  -H "Authorization: Bearer <auth-key>"
```

</details>

<details>
<summary><code>GET /api/image/models</code> — 获取画图工作台可用生图模型与默认模型</summary>

按当前登录身份汇总已启用生图渠道的可用模型（当普通用户启用个人生图渠道时自动隔离为个人渠道模型），返回 `models`、`default_model`、`configured_default_model` 与 `source`（`global_channels` 或 `personal_channel`）。

```bash
curl http://localhost:8000/api/image/models \
  -H "Authorization: Bearer <auth-key>"
```

</details>

<details>
<summary><code>POST /v1/images/generations</code> — 文生图</summary>

```bash
curl http://localhost:8000/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-image-2",
    "prompt": "一只漂浮在太空里的猫",
    "n": 1,
    "response_format": "b64_json"
  }'
```

| 字段 | 说明 |
| --- | --- |
| `model` | 可选；留空时自动使用系统配置的 `default_image_model`（或已启用渠道/个人渠道默认模型），完整列表以 `/v1/models` 或 `/api/image/models` 为准 |
| `prompt` | 图片生成提示词 |
| `n` | 生成数量，后端限制为 `1-4` |
| `response_format` | 返回格式，默认为 `b64_json`，也支持 `url` |

</details>

<details>
<summary><code>POST /v1/images/edits</code> — 图片编辑与参考图创作</summary>

```bash
curl http://localhost:8000/v1/images/edits \
  -H "Authorization: Bearer <auth-key>" \
  -F "model=gpt-image-2" \
  -F "prompt=把这张图改成赛博朋克夜景风格" \
  -F "n=1" \
  -F "image=@./input.png"
```

| 字段 | 说明 |
| --- | --- |
| `model` | 可选；留空时自动使用默认生图模型（如 `gpt-image-2` 或已启用外部/个人渠道模型） |
| `prompt` | 图片编辑提示词 |
| `n` | 生成数量，后端限制为 `1-4` |
| `image` | 需要编辑的图片文件，使用 `multipart/form-data` 上传（支持多张参考图） |

</details>

<details>
<summary><code>POST /v1/chat/completions</code> — 文本对话与图片工作流</summary>

文本模型走 ChatGPT 文本对话链路（支持流式输出并兼容多种上游 SSE patch 格式）；图片模型或 `modalities` 包含 `image` 时自动走图片工作流。

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-5-5",
    "messages": [
      {
        "role": "user",
        "content": "你好，请简单介绍一下你自己"
      }
    ],
    "stream": true
  }'
```

```bash
curl http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-image-2",
    "messages": [
      {
        "role": "user",
        "content": "生成一张雨夜东京街头的赛博朋克猫"
      }
    ],
    "n": 1
  }'
```

| 字段 | 说明 |
| --- | --- |
| `model` | 文本模型走对话链路；`gpt-image-2` / `codex-gpt-image-2` 走图片链路 |
| `messages` | OpenAI Chat Completions 消息数组 |
| `prompt` | 兼容字段；未传 `messages` 时可作为用户输入 |
| `n` | 图片链路生成数量，后端限制为 `1-4` |
| `stream` | 支持流式输出；反向代理需关闭缓冲 |

</details>

<details>
<summary><code>POST /v1/responses</code> — Responses API 文本、多模态与生图工具</summary>

未传 `image_generation` 工具时走文本/视觉输出，支持 `input_text` 与 `input_image`（data URL、服务端本地路径或 HTTP(S) 图片地址）；传入 `image_generation` 工具时触发图片工作流。

```bash
curl http://localhost:8000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-5",
    "input": "你好，请简单介绍一下你自己",
    "stream": true
  }'
```

```bash
curl http://localhost:8000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-5",
    "input": [
      {
        "role": "user",
        "content": [
          {
            "type": "input_text",
            "text": "输出截图里的内容"
          },
          {
            "type": "input_image",
            "image_url": "data:image/png;base64,<base64>"
          }
        ]
      }
    ]
  }'
```

```bash
curl http://localhost:8000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <auth-key>" \
  -d '{
    "model": "gpt-5",
    "input": "生成一张未来感城市天际线图片",
    "tools": [
      {
        "type": "image_generation"
      }
    ]
  }'
```

| 字段 | 说明 |
| --- | --- |
| `model` | 文本链路按传入模型调用；图片工具链路回显该模型字段 |
| `input` | 文本或消息数组；文本链路自动转换并转发 `input_image` 附件 |
| `instructions` | 可选系统指令，会合并到文本链路消息中 |
| `tools` | 包含 `image_generation` 时触发图片生成工具调用 |
| `stream` | 支持流式输出；反向代理需关闭缓冲 |

</details>

## 开发进度

<details>
<summary>查看已实现与规划中的功能清单</summary>

- [x] 选择默认提示词模板后支持一键清空模板
- [x] 提示词输入框支持自由纵向拉伸
- [x] 提示词分享与用户导入，个人独立管理与提交审核
- [x] 用户端配置个人生图 API 渠道
- [x] 改为图片 URL、缩略图与原图懒加载，解决大图 base64 卡顿
- [x] 兑换码批量导出
- [x] PostgreSQL 自动建库建表与全量 JSON 数据迁移（含额度预留、系统配置与审计日志）
- [x] 自定义渠道配额显示优化与无回落隔离
- [x] 日志支持按用户邮箱 / 昵称 / ID 与请求 ID 检索
- [x] 全局与个人 WebDAV 图片归档与勾选同步
- [x] 「我的图片」支持多选、单张下载、打包下载、批量删除与定向 WebDAV 同步
- [x] 渠道模型真实生图可用性测试，展示缺失模型、返回图数与延迟
- [x] 外部渠道 Base URL 自动兼容根地址与 `/v1` 地址，优化错误提示
- [x] 全站界面升级为「美术馆极简白（Gallery Alabaster & Sumi Black）」视觉体系与全新品牌图标（详见 [设计规范](DESIGN.md)）
- [x] 优化顶部导航与管理后台分组子导航，画图工作台升级为全宽画廊、可折叠历史会话抽屉与底部悬浮创作栏
- [x] 登录页与画图灵感画廊升级为自然人像精修精选案例，并支持顶栏 GitHub 仓库 Star 徽章
- [x] 新增 Markdown 进站系统公告（分栏编辑、实时预览、弹窗提醒与版本更新自动复弹）
- [x] 提示词管理与工作台提示词弹窗升级为「大类 + 二级标签」矩阵分类筛选
- [x] 全面安全加固：统一管理员邮箱密码登录与暴力破解锁定、SSRF 防护、额度预扣防重放、敏感配置隔离、安全响应头与静态资源沙箱 CSP 及 PostgreSQL 安全索引同步脚本
- [x] 支持系统配置「默认生图模型」与 `GET /api/image/models` 动态模型目录，画图工作台新增可搜索模型选择器（个人渠道自动隔离），并优化结果画廊按比例自适应宽度与模型标签展示
- [ ] 接入支付功能

</details>

## 社区支持

- 提交问题或建议时，建议附上部署方式、存储后端类型与复现步骤。[GitHub Issues](https://github.com/huaiyuechusan/YanAI/issues)
- 欢迎提交功能改进、渠道适配、界面优化与文档补充。[Pull Requests](https://github.com/huaiyuechusan/YanAI/pulls)
- 学 AI , 上 L 站：[LINUX DO](https://linux.do/)

## 致谢

- 感谢佬友的 [basketikun/chatgpt2api](https://github.com/basketikun/chatgpt2api) 项目在 ChatGPT 逆向整理、OpenAI 兼容接口封装与自托管部署思路上的探索与开源分享，颜AI 的项目方向与部分实现受其启发。
- 感谢佬友的 [贴一个让设计师也觉得脊背发凉的提示词](https://linux.do/t/topic/532495)。
- 感谢佬友的 [Banana Prompt Quicker](https://linux.do/t/topic/1244563) 项目在提示词快捷工作流上的开源分享与启发。

## 贡献者

感谢所有为本项目提交代码、修复与文档的开发者。

<a href="https://github.com/huaiyuechusan/YanAI/graphs/contributors">
  <img alt="Contributors" src="https://contrib.rocks/image?repo=huaiyuechusan/YanAI" />
</a>

## Star History

[![YanAI 的 Star History 图表](https://api.star-history.com/chart?repos=huaiyuechusan/YanAI&type=date&legend=top-left)](https://www.star-history.com/?repos=huaiyuechusan%2FYanAI&type=date&legend=top-left)
