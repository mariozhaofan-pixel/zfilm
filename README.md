# ZFilm Studio — AI 影视承制全栈工作台（v9.9 · 半教学式开源参考工程）

![Version](https://img.shields.io/badge/Version-v9.9%20GPT--6%20%2B%20Opus%205.5-2563eb?style=flat-square)
![Guide](https://img.shields.io/badge/Style-%E5%8D%8A%E6%95%99%E5%AD%A6%E5%BC%8F%E5%85%A8%E6%A0%88%E5%8F%82%E8%80%83%E5%B7%A5%E7%A8%8B-0891b2?style=flat-square)
![License](https://img.shields.io/badge/License-Non--Commercial%20(Auth%20Required)-dc2626?style=flat-square)
![WeChat](https://img.shields.io/badge/WeChat-%E5%90%88%E4%BD%9C%E4%B8%8E%E6%8E%88%E6%9D%83%3A%20MARIOZHAOFAN-16a34a?style=flat-square)
![PRs Welcome](https://img.shields.io/badge/PRs-Welcome%20(%E5%BC%80%E6%BA%90%E5%85%B1%E5%BB%BA)-7c3aed?style=flat-square)

**开源初心与共建邀请**：我们开源 ZFilm 完整前后端架构、三级智能路由与视听知识库工程，希望汇聚更多开发者、AI 导演、编剧与视觉创作者共同学习、交流与打磨完善，一起为 AIGC 影视创作与生成技术生态出一份力！欢迎提交 Issue / PR 共建（详见 [CONTRIBUTING.md](CONTRIBUTING.md)）。

> [!IMPORTANT]
> **🚫 非商用开源声明（Non-Commercial Only）**
> 本项目遵循 [《ZFilm 非商业开源协作许可证 v1.0》](LICENSE)：**仅限个人学习、学术研究、非营利交流与开源共建，严禁未经版权所有人书面授权用于任何商业用途**（包括收费 SaaS/会员站、付费 API 转售、商业代制作平台、企业商业生产部署及去署名换皮售卖）。
> **如需商业授权、企业定制合作或深度技术共建，请联系作者本人授权 —— 唯一官方合作联系微信：`MARIOZHAOFAN`**。

---

## 项目简介：半教学式 AIGC 影视全栈开源参考工程

**ZFilm Studio** 既是一套**可直接在个人电脑零服务器运行的本地 AI 影视创作工作台**（也支持团队/云端部署，覆盖 **编剧立项与大纲 → 逐场剧本定稿 → 实名角色/场景/道具视觉资产定妆 → Seedance 2.5 五栏导演分镜** 全流程），也是一份面向 AIGC 开发者、提示词工程师与影视创作者的**半教学式全栈工程样板**。

如果你希望在自己电脑上搭建一套私有专属的 AI 影视工作台，或学习如何把大模型真正落地为可控、省钱、可演进的垂类生产级产品，本仓库手把手展示了四个核心工程实践：

1. **💻 个人本地工作台即开即用（零服务器 / 零域名 / 零邮箱配置）**：Windows 双击 `双击启动本地工作台.bat` 或全平台一行 `python start_workbench.py`，自动建好 1,077 卡本地知识库与免邮验证本地主创账号并弹出浏览器，**所有剧本、资产与知识库 100% 存储在你自己的 `./data` 目录**（见[第六章 · 模式 A](#模式-a个人本地工作台推荐个人自用与学习)）；
2. **🔄 多模型分级路由与解耦演进**：如何用 `zfilm_router_v51.py` + `zfilm_opus_backend.py` 把「审美核心 / 工程流 / 普通问答」解耦分流，并随着新一代大模型迭代通过 `.env` 平滑升级兼容，不被单一模型绑死（见[第三章](#三模型架构平滑演进设计如何兼容未来新一代大模型)与[进阶教学文档](docs/TUTORIAL_EXTENDING_GUIDE.md)）；
3. **📚 活水知识库 RAG（持续无限扩充）**：如何用零外部向量库依赖的 SQLite FTS5（CJK Bigram）实现「基础种子层 + `/admin` 可视化自定义规则卡层」双层知识库，随时追加新导演/编剧/美术规则卡且重建索引永不丢失（见[第二章](#二活水知识库架构如何持续无限扩充专业规则)）；
4. **🛠️ Agentic 多轮工具自动归档与治理**：如何通过流式 SSE、多轮工具回调（Mini-RAG 检索、自动归档/补丁文档、跨集连贯性巡检、生图角色板防遮挡）与 `/admin` 多租户双池账本后台，构成完整单仓自包含产品。

> **协作者零外部依赖承诺**：本仓库不含任何私密密钥、真实用户数据或历史运行库，同时已完整收录前后端全部源码、双主创内置 Skill 包、1,077 张知识库种子卡及 201 套冷存 Skill / 5,050 条分类提示词语料（所有单文件均 `< 8 MB`，免 Git LFS 原生 `git clone`）。填入自己的 API Key 后，3 分钟即可一键完成数据库初始化、知识库构建并拉起完整前后端。

---

## 一、全栈系统架构

```mermaid
flowchart LR
    Browser["Web Studio (/) & Admin Console (/admin)"] --> Caddy["Caddy HTTPS Proxy (Prod)\n或本地直连 :18000"]
    Caddy --> GW["Live Audit & Sovereign Gateway\nzfilm_live_audit_gateway.py (:18000)\n账密会话 / 权限限流 / 智能路由 / KB尾注 / 审计账本"]
    GW --> Router["Intent & 3-Tier Router\nzfilm_router_v51.py\n(模型无关的任务分流层)"]
    GW --> KB["FTS5 Knowledge Base\nzfilm_kb_engine.py\nzfilm_kb.sqlite (种子层 + /admin 自定义卡层)"]
    GW --> Store["Admin & Billing Store\nzfilm_admin_store.py\nzfilm_admin.db"]
    GW --> Backend["Standalone Inference Backend\nzfilm_opus_backend.py (:8000)\n多协议适配层 / 流式SSE / Mini-RAG工具 / Swarm分波"]

    Backend --> L1["L1 日常问答\nOpenAI /v1/responses (gpt-6-luna)\n自动备援: claude-haiku-5-5"]
    Backend --> L2["L2 工程化工作流\nOpenAI /v1/responses (gpt-6.2-sol)\n自动备援: claude-sonnet-5-5"]
    Backend --> L3["L3 核心编导审美\nAnthropic /v1/messages (claude-opus-5-5)\n极端故障备援: claude-sonnet-5-5"]
    Backend --> Img["视觉资产出图\n兼容 OpenAI Images API + mask_front_head.py"]
```

---

## 二、活水知识库架构：如何持续无限扩充专业规则

ZFilm 的知识库并非一次性写死的静态 Prompt，而是由 [`zfilm_kb_engine.py`](zfilm_kb_engine.py) 驱动的**「双层活水 FTS5（CJK Bigram）检索架构」**，支持开发者与影视创作者持续无限扩充：

| 知识库层级 | 维护方式与位置 | 适用人群与典型内容 | 重建索引行为 |
| :--- | :--- | :--- | :--- |
| **第一层：基础种子层（Seed Layer）** | `zfilm_skill_packs.json`、`zfilm_kb_extra_docs.json` 及 `kb_seed/*.json`（当前内置 **1,077 张**脱敏规则卡 + `cold_vault/` **201 套** Skill / **5,050 条**语料） | 开发者 / 团队版本化沉淀：通用视听语言、Seedance 五栏分镜语法、剧本结构、光影色彩与美术规范 | 可持续向 `kb_seed/` 追加新 JSON 卡片包，执行索引重建即可全量纳入检索引擎 |
| **第二层：`/admin` 自定义规则卡层（`custom_card`）** | 登录 `/admin` 后台「知识库管理」面板在线可视化增删改查（或通过 API 写入） | 导演 / 编剧 / 制片人日常微调：特定项目画风禁忌、专属镜头调度口癖、剧组定制资产铁律 | **100% 永久持久化隔离保护**——在后台点击「重建索引」更新基础种子层时，自定义卡零丢失 |

> 📖 **动手实战教程**：关于“如何 1 分钟添加一张新知识库规则卡并立即在对话中生效”，请直接查看配套半教学手册 **[《ZFilm 进阶教学：如何持续扩充知识库与平滑接入新一代大模型 API》](docs/TUTORIAL_EXTENDING_GUIDE.md)** 与 [docs/KNOWLEDGE_BASE_AND_VAULT.md](docs/KNOWLEDGE_BASE_AND_VAULT.md)。

---

## 三、模型架构平滑演进设计：如何兼容未来新一代大模型

大模型迭代极快，ZFilm 在工程设计上刻意将**「业务意图决策」与「底层模型/协议调用」完全解耦**，确保架构可随未来模型更新持续平滑兼容，绝不绑死单一时代模型：

1. **业务分流层与具体模型解耦（`zfilm_router_v51.py`）**：
   路由器只负责根据当前五阶段状态与用户意图，将请求划分为 **L1（日常问答）**、**L2（工程化工作流）**、**L3（核心编导审美）** 三个抽象档位，不写死任何具体厂商或版本号；
2. **多协议统一适配层（`zfilm_opus_backend.py`）**：
   推理后端原生支持并统一抽象了三大主流接口协议——**OpenAI 新版 `/v1/responses`**、**OpenAI 标准 `chat/completions`** 以及 **Anthropic `/v1/messages`**（包含流式 SSE、多轮 Tool Use、多图视觉输入与 Anthropic 5m 共享前缀缓存），并内置跨厂商自动容灾降级；
3. **随模型更新的两种零痛升级路径**：
   - **同协议换代（最常见，零代码改动）**：未来无论 OpenAI GPT、Anthropic Claude，还是任意兼容 OpenAI / Anthropic 协议的第三方或开源模型发布新版本，只需修改 `.env` 中的 `ZFILM_L1_MODEL`、`ZFILM_L2_MODEL`、`ZFILM_OPUS_MODEL`（及备援 `ZFILM_L1_ANTHROPIC_MODEL` / `ZFILM_L2_ANTHROPIC_MODEL`）与 `*_BASE_URL` 即可平滑升级；
   - **新协议扩展（插件式扩展）**：若未来出现全新推理协议，只需在 `zfilm_opus_backend.py` 增补轻量协议适配函数，前端、网关、路由与知识库零改动。

> 📖 **动手实战教程**：替换新模型 ID 与扩展自定义 API 适配器的完整代码示范，详见 **[docs/TUTORIAL_EXTENDING_GUIDE.md](docs/TUTORIAL_EXTENDING_GUIDE.md)**。

---

## 四、当前实测推荐的 API 接口选型与分级路由建议（教学参考配置）

在 AIGC 影视生产中，**「所有请求无脑用最贵模型」会导致成本爆炸，而「全用便宜模型」又会毁掉剧本张力与镜头审美**。以下是 ZFilm v9.9 当前生产实测性价比最优的 API 选型与分工建议（可直接照搬，也可按预算自由替换）：

| 业务角色 / 路由层级 | 推荐接入协议与模型（当前实测最优） | 自动备援 / 兼容替代方案 | 选型教学理由与核心分工 | 计费参考（USD / 1M Tokens） |
| :--- | :--- | :--- | :--- | :--- |
| **L3 核心审美与导演分镜 / 剧本正文** | **Anthropic `/v1/messages`**<br>推荐：`claude-opus-5-5` | 极端故障（529/503）自动切换 `claude-sonnet-5-5` | **白名单收敛制**：把旗舰预算集中花在刀刃上——仅限①具体导演五栏分镜创作与返修；②具体编剧剧本/大纲/立项提案。充分发挥顶尖戏剧审美、运镜调度与 **5m 跨会话共享前缀缓存** | `$4.00 / $0.20(缓存) / $20.00`（5m 缓存写 `$5.00`） |
| **L2 其余工程化工作流** | **OpenAI `/v1/responses`**<br>推荐：`gpt-6.2-sol`（`effort=low`） | 向下兼容 `gpt-5.4`；跨厂商无缝备援 Anthropic `claude-sonnet-5-5`（`l2_anth`） | 承接高频结构化任务：实名资产台账与角色板（`asset_board`，严守零文字三格规范）、多图视觉审片（`vl_qa`）、节拍切分（`beat_split`）、`02K` 格式字数核查、维基编译与多轮工具连贯性巡检（`wiki_compile` / `wiki_audit`） | 主 `$2.00 / $0.10(缓存) / $10.00`；备 `$3.00 / $0.30 / $15.00` |
| **L1 日常普通问答与流程引导** | **OpenAI 轻量极速 `/v1/responses`**<br>推荐：`gpt-6-luna`（`effort=none`） | 向下兼容 `gpt-5-mini`；跨厂商备援 Anthropic `claude-haiku-5-5`（`l1_anth`） | 承接全部普通长/短咨询、工作流引导与进度确认（历史带图普通追问自动裁剪旧图），毫秒级首字响应，将日常交互成本压至**美分之几** | 主 `$0.10 / $0.01(缓存) / $0.50`；备 `$1.00 / $0.10 / $5.00` |
| **视觉资产出图（角色板 / 场景 / 道具）** | **任意兼容 OpenAI Images 协议的生图 / 改图 API** | `.env` 配置 `OPENLUX_BASE_URL` 与 `OPENLUX_API_KEY` 自由接入 | 生成角色三视图、场景基准图与道具锚点图，配合 `mask_front_head.py` 自动防遮挡；无供应商锁定 | 视所接生图服务商按张计费 |
| **邮件验证码与通知通道** | **Resend HTTP API**（首选） | **标准 SMTP**（支持在 `/admin` 后台实时配置切换） | 注册邮箱验证码与告警通道；本地学习/开发模式可在 `/admin` 一键关闭强制邮箱验证 | Resend 免费额度即可满足中小型测试 |

---

## 五、仓库目录导览

```text
.
├── zfilm_web_ui.html              # 主创作工作台前端（单页应用，支持项目档案/角色板/流式分镜）
├── zfilm_admin_ui.html            # 运营与审计后台前端（账密门禁、用户分页排序、双池账本、KB 管理）
├── zfilm_live_audit_gateway.py    # 统一网关（:18000）：认证鉴权、路由调度、KB 尾注注入、实时审计、MCP
├── zfilm_opus_backend.py          # 核心推理后端（:8000）：OpenAI /v1/responses + Anthropic 流式、Mini-RAG 工具、Swarm 分波
├── zfilm_router_v51.py            # 五阶段共创意图分类器与三级模型路由引擎（与具体模型解耦）
├── zfilm_admin_store.py           # SQLite 持久化层（用户/会话/防爆破限流/双池账本/审计流水）
├── zfilm_kb_engine.py             # 零外部依赖 SQLite FTS5 CJK Bigram 双层知识库检索与重建引擎
├── zfilm_mcp_handler.py           # MCP JSON-RPC 服务端处理器
├── zfilm_flywheel_collector.py    # 结构化轨迹飞轮采集器
├── mask_front_head.py             # 角色三视图正面头部自适应防遮挡处理模块
├── seedance_validator.py          # Seedance 五栏分镜提示词合规校验器
├── doc_parser.py                  # PDF / DOCX / XLSX / TXT 多格式剧本解析器
├── zfilm_skill_packs.json         # 内置双主创 Skill + ASSET_PREPRODUCTION.md 种子包
├── zfilm_kb_extra_docs.json       # 扩展影视视听规则种子文档
├── skill_releases/                # 可下载官方 Skill 发行包（director-seedance-prompt & viral-screenwriter）
├── kb_seed/                       # ZFilm v9.8 68 张脱敏高密度规则卡 JSON + 清洗/审计脚本（支持持续追加）
├── cold_vault/                    # 完整冷存语料（201 套影视/美术 Skill + 5,050 条分类提示词正文）
├── docs/
│   ├── TUTORIAL_EXTENDING_GUIDE.md# ⭐ 半教学实战手册：持续扩充知识库与平滑接入新一代大模型 API
│   └── KNOWLEDGE_BASE_AND_VAULT.md# 知识库结构说明与冷存语料二次开发指南
├── scripts/
│   ├── bootstrap_dev.py           # 一键初始化 data/、构建 1,077 卡 KB、建管理员账号并拉起双服务
│   └── verify_zero_secrets.py     # 全仓零密钥/零隐私/单文件体积门禁扫描脚本
├── deploy/                        # 脱敏版 systemd 服务模板与 Caddyfile.example
├── .env.example                   # 全量环境变量与多模型 API 密钥对接模板
├── requirements.txt               # Python 依赖清单
├── start_workbench.py             # ⭐ 跨平台一键个人本地工作台启动器（自动建库/免邮激活/探活弹浏览器）
├── 双击启动本地工作台.bat          # ⭐ Windows 双击即跑入口（自动检测 Python 与依赖并启动本地工作台）
├── start_local.ps1 / start_local.sh # Windows / macOS / Linux 命令行快捷入口（自动调用 start_workbench.py）
├── Dockerfile & docker-compose.yml# 团队/服务器容器化一键部署配置
├── CONTRIBUTING.md                # 开源共建与 PR 提交指南
└── LICENSE                        # ZFilm 非商业开源协作许可证 v1.0（中英双语）
```

---

## 六、快速开始：双模式部署指南

ZFilm 支持两种部署形态，**强烈推荐个人创作者与学习者首选「模式 A：个人本地工作台」**，零服务器费用即可在自己电脑上跑通全栈体验：

### 模式 A：个人本地工作台（推荐个人自用与学习）

> **💻 零云服务器 · 零域名 · 零邮箱配置 · 数据 100% 留存本机 `./data/`**
> 无需购买 VPS，也无需折腾 Resend/SMTP 邮件服务。首次启动自动初始化 **1,077 卡本地 FTS5 知识库**并激活免邮验证的本地主创/管理员账号；若在本机注册新号且未配置邮件，6 位验证码会自动打印在启动终端窗口！

#### 1. 克隆项目并配置你的 API 密钥（Python 3.10+）

```bash
git clone https://github.com/mariozhaofan-pixel/zfilm.git
cd zfilm
cp .env.example .env
```

编辑 `.env`，按第四章建议填入你自己的模型密钥（未填密钥前也可以先启动浏览界面与 `/admin` 知识库管理）：

| 环境变量 | 本地自用是否必填 | 用途说明 |
| :--- | :---: | :--- |
| `ANTHROPIC_API_KEY` / `ZFILM_OPUS_MODEL` | AI 对话必填 | L3 旗舰编剧/导演分镜（推荐 `claude-opus-5-5`）及 L1/L2 备援（`ZFILM_L1_ANTHROPIC_MODEL` / `ZFILM_L2_ANTHROPIC_MODEL`） |
| `OPENAI_API_KEY` / `ZFILM_L1_MODEL` / `ZFILM_L2_MODEL` | AI 对话必填 | L1 普通问答（推荐 `gpt-6-luna`）与 L2 工程工作流（推荐 `gpt-6.2-sol`，走 `/v1/responses`） |
| `OPENLUX_API_KEY` / `OPENLUX_BASE_URL` | 生图时必填 | 角色板、场景基准图、道具图生成与改图上游（兼容 OpenAI Images 协议） |
| `ZFILM_INIT_ADMIN_USER` / `ZFILM_INIT_ADMIN_PASSWORD` | 可用默认 | 首次运行自动创建的免邮激活本地主创/管理员账号（默认 `admin` / `ChangeMeNow#2026`） |
| `ZFILM_ADMIN_TOKEN` | 可留空自动生成 | 内部鉴权令牌（本地工作台首次启动会自动生成随机安全令牌） |
| `ZFILM_RESEND_API_KEY` / `ZFILM_SMTP_*` | **本地免填** | 本地模式下未配置时，注册验证码自动直出至终端控制台 |

#### 2. 一键启动个人本地工作台（自动弹浏览器）

- **Windows 用户（最简双击方式）**：直接双击仓库根目录的 **`双击启动本地工作台.bat`**（自动检查 Python 与依赖、建好 1,077 卡知识库并打开浏览器）；或在 PowerShell 执行 `.\start_local.ps1`；
- **macOS / Linux / 全平台通用命令**：
  ```bash
  pip install -r requirements.txt
  python start_workbench.py
  # 或执行: chmod +x start_local.sh && ./start_local.sh
  ```
- **常用命令行参数**：
  - `python start_workbench.py --check`：不启动服务，快速自检 Python 环境、数据库与 1,077 卡知识库；
  - `python start_workbench.py --no-browser`：静默启动双服务，不自动打开浏览器；
  - `python start_workbench.py --bind 0.0.0.0`：允许局域网内其他设备（如 iPad/手机）访问你的本地工作台；
  - 按 **`Ctrl+C`** 即可一键安全停止前后端双进程。

启动成功后自动弹出：
- 主创作工作台：`http://127.0.0.1:18000/`
- 本地知识库与后台管理：`http://127.0.0.1:18000/admin`（使用终端打印的本地主创/管理员账密登录，随时增删改查专属规则卡）

---

### 模式 B：团队 / 云端服务器部署（Docker & Linux VPS）

如需在独立云主机部署供多人协作（非商业研究/内部教学用途），可使用 Docker Compose 或 systemd + Caddy HTTPS：

#### Docker Compose 一键运行

```bash
cp .env.example .env  # 填入你的 API Key、随机 ZFILM_ADMIN_TOKEN 与管理员账密
docker compose up -d --build
curl http://127.0.0.1:18000/health
```

#### Linux VPS（systemd + Caddy HTTPS）

参考 `deploy/` 目录下的脱敏配置模板：
1. 将代码部署至 `/opt/zfilm/app`，创建 Python 虚拟环境 `/opt/zfilm/venv` 并安装 `requirements.txt`；
2. 将 `.env.example` 复制为 `/etc/zfilm/zfilm.env`（权限 `chmod 600`）并填写真实密钥与发信配置；
3. 执行 `/opt/zfilm/venv/bin/python /opt/zfilm/app/scripts/bootstrap_dev.py --init-only --data-dir /opt/zfilm/data`；
4. 复制 `deploy/zfilm-opus-backend.service.example`、`deploy/zfilm-gateway.service.example` 至 `/etc/systemd/system/` 并启用，配合 `deploy/Caddyfile.example` 签发自动 HTTPS。

---

## 七、进阶教学与二次开发指引

- 🎓 **半教学实战指南**：**[《ZFilm 进阶教学：如何持续扩充知识库与平滑接入新一代大模型 API》](docs/TUTORIAL_EXTENDING_GUIDE.md)**（手把手演示新增规则卡、`.env` 平滑替换模型 ID、以及扩展自定义 API 端点）
- 📚 **知识库与冷存语料说明**：[docs/KNOWLEDGE_BASE_AND_VAULT.md](docs/KNOWLEDGE_BASE_AND_VAULT.md)
- 🔐 **提交 PR 前零密钥自检**：每次修改提交前，请务必运行全仓脱敏门禁脚本：

```bash
python scripts/verify_zero_secrets.py
```

---

## 八、🤝 参与共建与合作联系

我们诚邀全球 AIGC 开发者、AI 导演、编剧及提示词工程师共同参与 ZFilm 开源生态建设：
- **开源代码与规则卡贡献**：请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 并直接提交 Issue / Pull Request；
- **商业授权 / 企业合作 / 深度交流**：请添加版权所有人（Mario）唯一官方微信 **`MARIOZHAOFAN`**（添加请备注「ZFilm 开源合作 / 商业授权」）。

---

## 九、⚖️ 开源许可与反商用声明

本项目采用 **[《ZFilm 非商业开源协作许可证 v1.0》（Non-Commercial Open Collaboration License v1.0）](LICENSE)** 发布：
- ✅ **允许**：个人学习、学术研究、非营利技术探索与向本项目提交 PR/Issue 开源共建；
- 🚫 **严禁**：未经版权所有人（Mario）事先书面授权的任何商业用途（含收费 SaaS/会员站、付费 API 转售、企业商业生产部署、去署名换皮及打包售卖源码/提示词/知识库资产）；
- 📩 **唯一商业授权联系微信**：**`MARIOZHAOFAN`**。
