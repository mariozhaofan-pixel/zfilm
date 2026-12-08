# ZFilm Studio — AI 影视承制全栈工作台（v9.9 · GPT-6 + Opus 5.5 三级智能路由）

ZFilm Studio 是一套面向 AI 短剧与影视工业化承制的**全栈单仓自包含系统**，涵盖五步共创工作台（创意选向 → 项目立项与大纲 → 逐场剧本定稿 → 实名视觉资产与角色板定妆 → 导演分镜与 Seedance 2.5 五栏视频提示词编译）、双主创专家 Skill 引擎、本地 FTS5 影视知识库（1,077 规则卡）、201 套冷存 Skill 与 5,050 条结构化提示词语料库，以及多租户权限与账本管理后台（`/admin`）。

> **协作者零外部依赖承诺**：本仓库不含任何私密密钥、真实用户数据或历史运行库，同时已完整收录前后端全部源码、双主创内置 Skill 包、知识库种子卡及结构化冷存语料（所有单文件均 `< 8 MB`，免 Git LFS 原生 `git clone`）。协作者仅需填入自己的 API Key，即可 3 分钟内一键完成数据库初始化、1,077 张知识库构建并启动完整前后端。

---

## 一、全栈系统架构

```mermaid
flowchart LR
    Browser["Web Studio (/) & Admin Console (/admin)"] --> Caddy["Caddy HTTPS Proxy (Prod)\n或本地直连 :18000"]
    Caddy --> GW["Live Audit & Sovereign Gateway\nzfilm_live_audit_gateway.py (:18000)\n账密会话 / 权限限流 / 智能路由 / KB尾注 / 审计账本"]
    GW --> Router["Intent & 3-Tier Router\nzfilm_router_v51.py"]
    GW --> KB["FTS5 Knowledge Base\nzfilm_kb_engine.py\nzfilm_kb.sqlite (1,077 卡)"]
    GW --> Store["Admin & Billing Store\nzfilm_admin_store.py\nzfilm_admin.db"]
    GW --> Backend["Standalone Inference Backend\nzfilm_opus_backend.py (:8000)\n流式SSE / Mini-RAG工具 / Swarm分波 / 生图盖头"]

    Backend --> L1["L1 普通问答\nOpenAI gpt-6-luna (/v1/responses)\n备援: claude-haiku-5-5"]
    Backend --> L2["L2 外围工作流\nOpenAI gpt-6.2-sol (/v1/responses)\n备援: claude-sonnet-5-5"]
    Backend --> L3["L3 编导审美旗舰\nAnthropic claude-opus-5-5\n极端故障备援: claude-sonnet-5-5"]
    Backend --> Img["静态视觉资产生成\nOpenLux / 兼容生图API + mask_front_head.py"]
```

---

## 二、三级智能路由与计费矩阵（v9.9 · GPT-6）

| 层级 | 默认主模型 | 自动备援模型 | 负责业务范围 | 计费单价（USD / 1M Tokens） |
| :--- | :--- | :--- | :--- | :--- |
| **L1 Fast** | `gpt-6-luna`（`/v1/responses`, `effort=none`） | `claude-haiku-5-5`（`l1_anth`） | **全部普通问答**（长/短咨询、工作流讨论、进度确认、历史带图普通追问自动裁剪旧图） | 主 `$0.10 / $0.01(缓存) / $0.50`；备 `$1.00 / $0.10 / $5.00` |
| **L2 Workflow** | `gpt-6.2-sol`（`/v1/responses`, `effort=low`） | `claude-sonnet-5-5`（`l2_anth`） | 实名资产台账与角色板（`asset_board`，保留零文字三格规范）、多图视觉审片（`vl_qa`）、节拍切分（`beat_split`）、`02K` 格式字数核查、维基编译与连贯性冲突巡检（`wiki_compile` / `wiki_audit`） | 主 `$2.00 / $0.10(缓存) / $10.00`；备 `$3.00 / $0.30 / $15.00` |
| **L3 Flagship** | `claude-opus-5-5` | 仅 529/503 切 `claude-sonnet-5-5` | **白名单收敛制**：仅限①具体导演五栏分镜创作与返修；②具体编剧剧本/大纲/立项提案创作 | `$4.00 / $0.20(缓存) / $20.00`（5m 缓存写 `$5.00`） |

---

## 三、仓库目录导览

```text
.
├── zfilm_web_ui.html              # 主创作工作台前端（单页应用，支持项目档案/角色板/流式分镜）
├── zfilm_admin_ui.html            # 运营与审计后台前端（账密门禁、用户分页排序、双池账本、KB 管理）
├── zfilm_live_audit_gateway.py    # 统一网关（:18000）：认证鉴权、路由调度、KB 尾注注入、实时审计、MCP
├── zfilm_opus_backend.py          # 核心推理后端（:8000）：OpenAI /v1/responses + Anthropic 流式、Mini-RAG 工具、Swarm 分波
├── zfilm_router_v51.py            # 五阶段共创意图分类器与三级模型路由引擎
├── zfilm_admin_store.py           # SQLite 持久化层（用户/会话/防爆破限流/双池账本/审计流水）
├── zfilm_kb_engine.py             # 零外部依赖 SQLite FTS5 CJK Bigram 知识库检索与重建引擎
├── zfilm_mcp_handler.py           # MCP JSON-RPC 服务端处理器
├── zfilm_flywheel_collector.py    # 结构化轨迹飞轮采集器
├── mask_front_head.py             # 角色三视图正面头部自适应防遮挡处理模块
├── seedance_validator.py          # Seedance 五栏分镜提示词合规校验器
├── doc_parser.py                  # PDF / DOCX / XLSX / TXT 多格式剧本解析器
├── zfilm_skill_packs.json         # 内置双主创 Skill + ASSET_PREPRODUCTION.md 种子包
├── zfilm_kb_extra_docs.json       # 扩展影视视听规则种子文档
├── skill_releases/                # 可下载官方 Skill 发行包（director-seedance-prompt & viral-screenwriter）
├── kb_seed/                       # ZFilm v9.8 68 张脱敏高密度规则卡 JSON + 清洗/审计脚本
├── cold_vault/                    # 完整冷存语料（201 套影视/美术 Skill + 5,050 条分类提示词正文）
├── docs/                          # 知识库与冷存语料二次开发指南（KNOWLEDGE_BASE_AND_VAULT.md）
├── scripts/
│   ├── bootstrap_dev.py           # 一键初始化 data/、构建 1,077 卡 KB、建管理员账号并拉起双服务
│   └── verify_zero_secrets.py     # 全仓零密钥/零隐私/单文件体积门禁扫描脚本
├── deploy/                        # 脱敏版 systemd 服务模板与 Caddyfile.example
├── .env.example                   # 全量环境变量与 API 密钥对接模板
├── requirements.txt               # Python 依赖清单
├── Dockerfile & docker-compose.yml# 容器化一键部署配置
├── start_local.ps1 / start_local.sh # Windows / macOS / Linux 本地一键启动脚本
```

---

## 四、协作者 3 分钟本地启动指南

### 1. 克隆并安装依赖（Python 3.11+）

```bash
git clone https://github.com/mariozhaofan-pixel/zfilm.git
cd zfilm
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
```

### 2. 配置自己的 API 密钥

```bash
cp .env.example .env
```

编辑 `.env`，至少填入以下密钥：

| 环境变量 | 是否必填 | 用途说明 |
| :--- | :---: | :--- |
| `ANTHROPIC_API_KEY` | 必填 | L3 旗舰编剧/导演分镜（`claude-opus-5-5`）及 L1/L2 备援（`haiku-5-5`/`sonnet-5-5`） |
| `OPENAI_API_KEY` | 必填 | L1 普通问答（`gpt-6-luna`）与 L2 工作流（`gpt-6.2-sol`，走 `/v1/responses`） |
| `OPENLUX_API_KEY` / `OPENLUX_BASE_URL` | 生图必填 | 角色板、场景基准图、道具图生成与改图上游 |
| `ZFILM_ADMIN_TOKEN` | 必填 | 网关调用内部后端与本机回环运维鉴权（请设为随机长串） |
| `ZFILM_INIT_ADMIN_USER` / `ZFILM_INIT_ADMIN_PASSWORD` | 必填 | 首次运行自动创建的 `/admin` 管理员账号与密码 |
| `ZFILM_DEFAULT_INVITE_CODE` | 选填 | 新用户注册门禁默认邀请码（默认 `ZFILM2026_DEV`） |
| `ZFILM_RESEND_API_KEY` / `ZFILM_SMTP_*` | 选填 | 邮箱验证码发信通道（本地开发可在 `/admin` 关闭强制邮箱验证） |

### 3. 一键初始化知识库并启动服务

- **Windows PowerShell**：
  ```powershell
  .\start_local.ps1
  ```
- **macOS / Linux**：
  ```bash
  chmod +x start_local.sh && ./start_local.sh
  ```
- **仅初始化数据库与 1,077 卡知识库（不启动进程）**：
  ```bash
  python scripts/bootstrap_dev.py --init-only
  ```

启动成功后访问：
- 主创作工作台：`http://127.0.0.1:18000/`
- 管理员后台：`http://127.0.0.1:18000/admin`（使用 `.env` 中配置的管理员账密登录）

---

## 五、Docker 与 Linux VPS 生产部署

### Docker Compose 一键运行

```bash
cp .env.example .env  # 填入你的 API Key
docker compose up -d --build
curl http://127.0.0.1:18000/health
```

### Linux VPS（systemd + Caddy HTTPS）

参考 `deploy/` 目录下的脱敏配置模板：
1. 将代码部署至 `/opt/zfilm/app`，创建 Python 虚拟环境 `/opt/zfilm/venv` 并安装 `requirements.txt`；
2. 将 `.env.example` 复制为 `/etc/zfilm/zfilm.env`（权限 `chmod 600`）并填写真实密钥；
3. 执行 `/opt/zfilm/venv/bin/python /opt/zfilm/app/scripts/bootstrap_dev.py --init-only --data-dir /opt/zfilm/data`；
4. 复制 `deploy/zfilm-opus-backend.service.example`、`deploy/zfilm-gateway.service.example` 至 `/etc/systemd/system/` 并启用，配合 `deploy/Caddyfile.example` 签发自动 HTTPS。

---

## 六、知识库与冷存二次开发

详见 [docs/KNOWLEDGE_BASE_AND_VAULT.md](docs/KNOWLEDGE_BASE_AND_VAULT.md)。所有提交代码前，推荐运行零密钥门禁检查：

```bash
python scripts/verify_zero_secrets.py
```
