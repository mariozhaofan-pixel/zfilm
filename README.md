# ZFilm Studio — AI 影视承制全栈工作台（v13.0 · 半教学式开源参考工程）

![Version](https://img.shields.io/badge/Version-v13.0%20Astra%206.3%20%C3%97%20Opus%205.5-2563eb?style=flat-square)
![FreePool](https://img.shields.io/badge/Free%20Pool-11M%20Tokens%2FDay%20Smart%20Routing-0d9488?style=flat-square)
![UI](https://img.shields.io/badge/UI-ReactBits%20v13%20Spatial%20144fps%20%C2%B7%20Full%20Responsive-4f46e5?style=flat-square)
![Guide](https://img.shields.io/badge/Style-%E5%8D%8A%E6%95%99%E5%AD%A6%E5%BC%8F%E5%85%A8%E6%A0%88%E5%8F%82%E8%80%83%E5%B7%A5%E7%A8%8B-0891b2?style=flat-square)
![License](https://img.shields.io/badge/License-Non--Commercial%20(Auth%20Required)-dc2626?style=flat-square)
![WeChat](https://img.shields.io/badge/WeChat-%E5%90%88%E4%BD%9C%E4%B8%8E%E6%8E%88%E6%9D%83%3A%20MARIOZHAOFAN-16a34a?style=flat-square)
![PRs Welcome](https://img.shields.io/badge/PRs-Welcome%20(%E5%BC%80%E6%BA%90%E5%85%B1%E5%BB%BA)-7c3aed?style=flat-square)

**开源初心与共建邀请**：我们开源 ZFilm 完整前后端架构、双旗舰四档 Agent 协同引擎、单 Key 每日 1,100 万免费智能分流、六层 CV 角色板防串染算法与 1,360+ 活水视听知识库工程，希望汇聚更多开发者、AI 导演、编剧与视觉创作者共同学习、交流与打磨完善，一起为 AIGC 影视创作与生成技术生态出一份力！欢迎提交 Issue / PR 共建（详见 [CONTRIBUTING.md](CONTRIBUTING.md)）。

> [!IMPORTANT]
> **🚫 非商用开源声明（Non-Commercial Only）**
> 本项目遵循 [《ZFilm 非商业开源协作许可证 v1.0》](LICENSE)：**仅限个人学习、学术研究、非营利交流与开源共建，严禁未经版权所有人书面授权用于任何商业用途**（包括收费 SaaS/会员站、付费 API 转售、商业代制作平台、企业商业生产部署及去署名换皮售卖）。
> **如需商业授权、企业定制合作或深度技术共建，请联系作者本人授权 —— 唯一官方合作联系微信：`MARIOZHAOFAN`**。

---

## 项目简介：半教学式 AIGC 影视全栈开源参考工程

**ZFilm Studio v12.0** 既是一套**可直接在个人电脑零服务器运行的本地 AI 影视创作工作台**（也支持团队/云端 7×24 部署，覆盖 **编剧立项与九维评估 → 逐场剧本定稿 → 实名角色/场景/道具视觉资产定妆与六层 CV 防串染 → Seedance 2.5 五栏导演分镜** 全流程），也是一份面向 AIGC 开发者、提示词工程师与影视创作者的**半教学式全栈工程样板**。

### ✨ ZFilm v12.0 核心架构亮点

1. **🎭 `gpt-6.3-astra × claude-opus-5-5` 双模旗舰协同与 4 档 Agent 协作模式**：
   - 支持 **`auto`（自动协同）**、**`roundtable`（Astra 6.3 × Opus 5.5 双模联席圆桌交叉推演）**、**`multi_agent`（原生 `delegate_subagent` 并发派发 1~4 个跨模型专席子 Agent 并行拆戏/180° 轴线审计/资产考据）** 与 **`opus_lead`（Opus 5.5 专席主刀）** 四档模式，支持前端一键切换或自然语言自动触发。
2. **💸 单 Key 每日 1,100 万 Token 免费智能分流（日常零成本 + 核心审美不降级）**：
   - 原生对接 OpenAI UTC 日免双池：**L1 日常问答优先走 `gpt-5.4-mini`（1,000 万/日免费池）**，触顶无感滑移至 `gpt-6-luna`；**L2 工程流（维基编译/冲突巡检/多模态审片/节拍规划）优先走 `gpt-5.4`（100 万/日免费池）**，触顶无感滑移至 `gpt-6.2-sol`；而 **L3 核心导演分镜、剧本创作与角色板定妆严格锁定旗舰 `gpt-6.3-astra` / `claude-opus-5-5` 绝不降级**。
3. **🛡️ 六层 CV 角色三视图头部防串染算法（[`mask_front_head.py`](mask_front_head.py)）**：
   - 针对纯三格零文字角色中性身份板（左格正面大头特写 + 中格正面全身 + 右格背面全身），内置纯 Pillow 六层计算机视觉管线（外框与分格线识别、纵向渐变背景建模、上半身躯干波谷分割、头顶脚底实心度定位、颈/下巴/肩线多线索解剖级 `cut_y` 融合、中格内逐行无缝背景涂抹），并支持 Web 端 `cut_y_offset_pct` 微调，彻底消除生视频时的正脸像素串染与双头伪影。
4. **📦 官方双主创 Skill 内置与公开仓直链**：
   - 工作台默认内置双主创完整规范包，同时网关 `/web-api/download-skill/{slug}` 原生直链作者官方公开 GitHub 仓库：
     - 🎬 导演五栏分镜与视听编译 Skill：[**`mariozhaofan-pixel/director-seedance-prompt`**](https://github.com/mariozhaofan-pixel/director-seedance-prompt)
     - ✍️ 爆款编剧与九维剧本评估 Skill：[**`mariozhaofan-pixel/screenplay-generator-skill`**](https://github.com/mariozhaofan-pixel/screenplay-generator-skill)
5. **📚 1,360+ 活水知识库 RAG（零外部向量库依赖 + 100% 兼容前缀缓存）**：
   - 基于 SQLite WAL + FTS5（CJK Bigram `<15ms` 毫秒级检索）构建 **1,360+ 张**高密度影视视听规则卡（基础种子层 + `/admin` 永久隔离保护的自定义规则卡层 + 运行时飞轮沉淀层，配套 `cold_vault/` **201 套** Skill 与 **5,050 条** 85 分类提示词语料）；命中卡片仅以 `<zfilm_kb_reference>` 追加至当轮 `user` 消息尾部，绝不破坏上游 `1h / 5m` Prompt Prefix Cache。
6. **✨ ReactBits v13 空间交互架构、144fps 弧形图库主页与 `< 1ms` 零冷启动网关**：
   - `/` 承载个人品牌与 19 仓开源矩阵主页（[`zfilm_showcase_ui.html`](zfilm_showcase_ui.html)），以日光白瓷（Daylight Porcelain）统一设计系统重构全站交互范式：`CardNav` 三栏弹簧抽屉导航、首屏 `RubberSegment` 身份切换与 3D 透视 `CardSwap` 主理人身份卡叠、非对称六维实时交互可视化 `MagicBento`、`AgentRelay` 光路路由 + `RewriteDiff` 单变量窄修在线沙盒、5 组 3D `Folder` 档案夹 + `FlowingMenu` 分栏 18 Skill 交互展台、双轨 16 海报 **144fps 物理惯性弧形图库（Circular Gallery）** + 四面板 `AccordionGallery` 交付准则，以及底部余弦弹簧 `Dock`；
   - 网关内置 **`_prewarm_static_ram_cache()` 启动预热引擎**，在服务启动瞬间非阻塞将三大 HTML 与 `assets/` 下全部 `.js` / `.woff2` / `.webp` 高压缩比预压入纯内存 `_STATIC_RAM_CACHE`（配强 ETag `304 Not Modified` 与 `?v=` `immutable` 长效缓存），服务重启后的第 1 位访客亦享 **`< 1ms` 纯内存零磁盘 I/O 秒开**。
7. **📱 桌面 / 平板 / 手机全端响应式支持（零横向溢出 & 国内蜂窝网络秒开）**：
   - `/` 个人主页、`/studio` 影视创作台与 `/admin` 管理审计后台全面适配桌面端（`1440px+`）、平板端（`768px~960px`）与移动端（`360px` / `390px` / `430px`）：手机端配备毛玻璃抽屉导航、单行触控滑块胶囊、五栏分镜宽表与审计宽表卡片内独立横滑、`>=16px` 输入控件防 iOS 自动放大，并统一采用本地 `/assets/newsreader-latin.woff2` + 系统字体栈消除第三方字体外链阻塞。

> **协作者零外部依赖承诺**：本仓库不含任何私密密钥、真实用户数据或历史运行库，同时完整收录前后端全部源码、本地 WebP/Woff2/WebGL 静态资产、双主创内置 Skill 包、知识库种子卡及 201 套冷存 Skill / 5,050 条分类提示词语料（所有单文件均 `< 8 MB`，免 Git LFS 原生 `git clone`）。填入自己的 API Key 后，3 分钟即可一键完成数据库初始化、知识库构建并拉起完整前后端。

---

## 一、全栈系统架构（v12.0）

```mermaid
flowchart LR
    Browser["全端响应式前端 (Desktop / Tablet / Mobile)\n/ 个人品牌与60fps弧形图库主页 (zfilm_showcase_ui.html)\n/studio 影视创作台 (zfilm_web_ui.html)\n/admin 运营与双池账本后台 (zfilm_admin_ui.html)"] --> Caddy["Caddy HTTPS Proxy (Prod)\n或本地直连 :18000"]
    Caddy --> GW["Zero-Cold-Start Audit Gateway\nzfilm_live_audit_gateway.py (:18000)\n_STATIC_RAM_CACHE 预热 (<1ms 零I/O) / 强ETag 304\n账密会话 / 熔断守护 / 智能路由 / KB尾注 / MCP"]
    GW --> Router["Intent & 4-Mode Collab Router\nzfilm_router_v51.py\n(auto / roundtable / multi_agent / opus_lead)"]
    GW --> KB["1,360+ FTS5 Knowledge Base\nzfilm_kb_engine.py\nzfilm_kb.sqlite (种子层 + /admin 自定义卡层)"]
    GW --> Store["Admin & Dual-Pool Billing Store\nzfilm_admin_store.py\nzfilm_admin.db (订阅池 + 11M/日免池精确计量)"]
    GW --> Backend["Standalone Multi-Agent Backend\nzfilm_opus_backend.py (:8000)\nOpenAI /v1/responses + Anthropic /v1/messages\n三跳维基 Mini-RAG / delegate_subagent 并发专席"]

    Backend --> L3["L3 核心编导与双模圆桌 (旗舰白名单不降级)\ngpt-6.3-astra × claude-opus-5-5"]
    Backend --> L2["L2 工程化工作流 (1M/日免池自动滑移)\ngpt-5.4 (日免100万) -> gpt-6.2-sol\n跨厂商备援: claude-sonnet-5-5"]
    Backend --> L1["L1 极速日常问答 (10M/日免池自动滑移)\ngpt-5.4-mini (日免1,000万) -> gpt-6-luna\n跨厂商备援: claude-haiku-5-5"]
    Backend --> Img["视觉资产出图与六层CV防串染\n兼容 OpenAI Images API + mask_front_head.py"]
```

---

## 二、4 档 Agent 协同模式与单 Key 每日 1,100 万免费分流体系

在 AIGC 影视生产中，**「所有请求无脑用最贵模型」会导致成本爆炸，而「核心创作混用轻量模型」又会毁掉剧本张力与镜头审美**。ZFilm v12.0 通过**「4 档主创协同 + 三级白名单路由 + 单 Key 每日 1,100 万日免双池」**实现质量与成本的最优解：

### 2.1 四档 Agent 协同模式（`collab_mode`）

| 协同档位 (`collab_mode`) | 触发方式 | 底层多模型编排机制 | 最适影视制片场景 |
| :--- | :--- | :--- | :--- |
| **`auto`（🎬 自动协同，默认）** | 工作台默认档位 | 按五阶段状态机智能分流：L1/L2 优先吃满每日 1,100 万免费池，L3 创作自动锁定 `gpt-6.3-astra`（备援 `claude-opus-5-5`） | 日常全流程顺滑共创、分批剧本、角色定妆与每批 2 段五栏分镜编译 |
| **`roundtable`（🎭 双模联席圆桌）** | 菜单选择或口述「双模圆桌 / 联席会诊 / 互相挑刺」 | **`gpt-6.3-astra × claude-opus-5-5`** 跨厂商双旗舰并行起草、戏剧张力与视听调度交叉审阅、取长补短融合定稿 | 核心集开篇钩子、关键高潮场戏、高难度长镜头调度方案拍板 |
| **`multi_agent`（🐝 多模多 Agent 蜂群）** | 菜单选择或口述「多模型并行 / 多 Agent 分工」 | 主控调用 `delegate_subagent` 并发派发 1~4 个专席子 Agent（`astra-6.3` / `opus-5.5` / `sol-6.2`）分头执行后汇总 | 复杂长剧本多维会诊、180° 空间轴线与跨集连贯性并行审计、资产与方言考据 |
| **`opus_lead`（✒️ Opus 5.5 专席主刀）** | 菜单选择或口述「让 Opus 5.5 主写 / 切换到 Opus」 | 锁定 Anthropic **`claude-opus-5-5`** 主刀创作（配 `1h / 5m` 跨轮共享前缀缓存，极端故障自动备援 `gpt-6.3-astra`） | 偏爱 Opus 细腻文学台词质感、复杂潜台词对手戏与深度剧本改稿 |

### 2.2 三级模型路由与单 Key 1,100 万/日免费池滑移策略

| 路由层级 | 默认首选通道（含日免池） | 额度触顶滑移 / 跨厂商容灾备援 | 核心职责边界 | 计费参考（USD / 1M Tokens） |
| :--- | :--- | :--- | :--- | :--- |
| **L3 核心编导旗舰层**<br>*(白名单锁定，绝不降级日免池)* | **OpenAI `/v1/responses`** `gpt-6.3-astra`<br>**Anthropic `/v1/messages`** `claude-opus-5-5` | `gpt-6.3-astra` ⇄ `claude-opus-5-5` 双向旗舰互备；极端 529 备援 `claude-sonnet-5-5` | 具体 Seedance 2.5 五栏导演分镜与窄修、标准剧本立项/大纲/正文/改稿、九维只评不改评估、纯三格角色板与场景定妆提示词 | Astra 6.3: `$4.00 / $0.20(缓存) / $20.00`<br>Opus 5.5: `$4.00 / $0.20(缓存) / $20.00` |
| **L2 工程化工作流层**<br>*(享 UTC 每日 **100 万** 免费池)* | **日免优先**：`gpt-5.4`（UTC 当日 `< 950K` 软阈值内 **$0 免费**） | 当日满额自动滑移 **`gpt-6.2-sol`**（`effort=low`）；跨厂商备援 `claude-sonnet-5-5` | 项目设定维基编译（`wiki_compile`）、三跳维基问答与跨集冲突巡检（`wiki_audit`）、节拍切分（`beat_split`）、多模态审片（`vl_qa`）、格式字数核查与台账修补 | 日免池内 **`$0.00`**；<br>滑移 Sol 6.2: `$2.00 / $0.10 / $10.00` |
| **L1 极速日常问答层**<br>*(享 UTC 每日 **1,000 万** 免费池)* | **日免优先**：`gpt-5.4-mini`（UTC 当日 `< 9.8M` 软阈值内 **$0 免费**） | 当日满额自动滑移 **`gpt-6-luna`**（`effort=none`）；跨厂商备援 `claude-haiku-5-5` | 日常影视规则咨询、工作流引导、短追问与进度确认（历史带图普通文字追问自动裁剪旧图省流） | 日免池内 **`$0.00`**；<br>滑移 Luna 6.0: `$0.10 / $0.01 / $0.50` |
| **视觉资产定妆与六层 CV 防串染** | **任意兼容 OpenAI Images 协议的生图 / 改图 API** | `.env` 配置 `OPENLUX_BASE_URL` / `OPENLUX_API_KEY` 自由接入 | 角色中性身份板、场景基准图与关键证物道具图生成；角色板出图后自动执行 [`mask_front_head.py`](mask_front_head.py) 六层 CV 正面全身盖头保护 | 视所接生图服务商按张计费 |

> 📖 **架构解耦与未来模型平滑换代**：路由层（`zfilm_router_v51.py`）与具体模型名解耦，未来新一代模型发布时只需在 `.env` 更新 `ZFILM_L3_ASTRA_MODEL`、`ZFILM_OPUS_MODEL`、`ZFILM_L2_MODEL`、`ZFILM_L1_MODEL` 等变量即可零代码升级（详见 **[docs/TUTORIAL_EXTENDING_GUIDE.md](docs/TUTORIAL_EXTENDING_GUIDE.md)**）。

---

## 三、1,360+ 活水知识库架构：持续无限扩充专业规则

ZFilm 的知识库由 [`zfilm_kb_engine.py`](zfilm_kb_engine.py) 驱动（纯 Python 标准库 + SQLite WAL + FTS5 CJK Bigram 分词），支持开发者与影视创作者持续无限扩充且零破坏上游前缀缓存：

| 知识库层级 | 维护方式与位置 | 适用人群与典型内容 | 重建索引行为 |
| :--- | :--- | :--- | :--- |
| **第一层：官方内置与拉片种子层（`skill_rule`）** | `zfilm_skill_packs.json`、`zfilm_kb_extra_docs.json` 及 `kb_seed/*.json`（联动 `cold_vault/` **201 套**影视/美术 Skill 与 **5,050 条** 85 分类提示词语料，全库规则卡规模达 **1,360+ 张**） | 开发者 / 团队版本化沉淀：Seedance 2.5 五栏语法、180° 轴线与景别调度、场面可演性与去 AI 腔台词、角色板纯三格规范、光影色彩与物理力学 | 可持续向 `kb_seed/` 追加标准化 JSON 卡片包，执行索引重建即可全量纳入 FTS5 检索引擎 |
| **第二层：`/admin` 自定义规则卡层（`custom_card`）** | 登录 `/admin` 后台「知识库管理」面板在线可视化增删改查（享 `1.25x` 检索优先加权） | 导演 / 编剧 / 制片人日常微调：特定项目画风禁忌、专属镜头调度偏好、剧组定制资产铁律 | **100% 永久持久化隔离保护**——在后台点击「重建索引」更新基础种子层时，自定义卡零丢失 |
| **第三层：结构化飞轮沉淀层（`private_flywheel`）** | `zfilm_flywheel_collector.py` 运行时从本地高分创作轨迹按需提纯（公开仓默认空置，零历史隐私） | 工作室私有高分样板自演进闭环 | 严格隔离评测保留集与外部厂商词，支持一键导出脱敏 JSONL |

> 📖 **动手实战教程**：关于“如何 1 分钟添加一张新知识库规则卡并立即在对话中生效”，请查阅 **[《ZFilm 进阶教学：如何持续扩充知识库与平滑接入新一代大模型 API》](docs/TUTORIAL_EXTENDING_GUIDE.md)** 与 **[docs/KNOWLEDGE_BASE_AND_VAULT.md](docs/KNOWLEDGE_BASE_AND_VAULT.md)**。

---

## 四、仓库目录导览

```text
.
├── zfilm_showcase_ui.html         # ⭐ 个人品牌与开源矩阵主页（/）：ReactBits v13 空间交互组件体系 + 双轨 16 海报 144fps 弧形图库
├── zfilm_web_ui.html              # ⭐ 主影视创作工作台（/studio）：MagicBento 导演启动台、RubberSegment 4 档协同、角色板遮挡预览
├── zfilm_admin_ui.html            # ⭐ 运营与审计中枢（/admin）：RubberSegment 分栏、双池账本、1,100 万日免池监控、活水 KB 管理
├── assets/                        # 零外链本地高性能静态资产（ReactBits v13 交互模块、WebGL2 丝绸着色器、审片镜、WebP/Woff2）
│   ├── zfilm_rb_v13_nav_dock.js   #   ReactBits CardNav 三栏弹簧抽屉顶栏与底部余弦弹簧 Contact Dock
│   ├── zfilm_rb_v13_hero_deck.js  #   首屏 RubberSegment 视角切换与 3D 透视 CardSwap 主理人凭证卡叠
│   ├── zfilm_rb_v13_magic_bento.js#   非对称六维实时交互可视化 MagicBento（可拖拽曲线/双指针分镜/编译流水线/焦段直方图）
│   ├── zfilm_rb_v13_workbench_lab.js # 在线可试玩的 Stepper + AgentRelay 光路路由 + RewriteDiff 单变量窄修沙盒
│   ├── zfilm_rb_v13_skills_explorer.js # 5 组 3D 弹簧档案夹（Folder）+ FlowingMenu 分栏 18 套开源 Skill 架构检视台
│   ├── zfilm_rb_v13_works_axioms.js  # 弧形展厅 RubberSegment 轨道切换与 4 面板 AccordionGallery 交付准则
│   ├── zfilm_iridescence_bg.js    #   WebGL2 OffscreenCanvas 日光白瓷丝绸背景着色器
│   ├── zfilm_rb_studio_micro.js   #   工作台 AI 协同呼吸球（Signal Orb）、2.4x 角色板光学审片放大镜（Focus Lens）
│   └── *.webp / *.woff2           #   16 张弧形图库本地高清封面、光学主视觉图与本地 Newsreader 字体（国内移动网零阻塞）
├── zfilm_live_audit_gateway.py    # 统一零冷启动网关（:18000）：_STATIC_RAM_CACHE 启动预热（<1ms 零I/O）、强 ETag 304、鉴权、KB 尾注、MCP
├── zfilm_opus_backend.py          # 核心多模型推理后端（:8000）：Astra 6.3 × Opus 5.5 协同、11M 日免滑移、三跳维基工具、delegate_subagent
├── zfilm_router_v51.py            # 五阶段共创意图分类器、4 档 Agent 协同解析与三级白名单模型路由引擎
├── zfilm_admin_store.py           # SQLite 持久化层（用户/会话/防爆破限流/订阅池+日免双池精确账本/上游熔断探针/审计流水）
├── zfilm_kb_engine.py             # 零外部依赖 SQLite FTS5 CJK Bigram 1,360+ 活水知识库检索与无损重建引擎
├── mask_front_head.py             # ⭐ 六层 CV 角色三视图正面全身头部自适应防串染算法模块（支持 cut_y_offset_pct 微调）
├── seedance_validator.py          # Seedance 2.5 五栏分镜提示词合规校验器
├── doc_parser.py                  # PDF / DOCX / XLSX / TXT 多格式剧本解析器
├── zfilm_mcp_handler.py           # MCP JSON-RPC 服务端处理器
├── zfilm_flywheel_collector.py    # 结构化轨迹飞轮采集器
├── zfilm_skill_packs.json         # 内置官方双主创 Skill（director-seedance-prompt & viral-screenwriter）完整种子包
├── zfilm_kb_extra_docs.json       # 扩展影视视听规则种子文档
├── skill_releases/                # 官方双主创 Skill 发行元数据（网关 /web-api/download-skill/* 直链官方公开 GitHub 仓）
├── kb_seed/                       # 脱敏高密度规则卡源码、JSON 种子包与自动化合规审计门禁（支持持续追加）
├── cold_vault/                    # 完整冷存视听语料（201 套影视/美术 Skill + 5,050 条 85 分类提示词正文）
├── docs/
│   ├── TUTORIAL_EXTENDING_GUIDE.md# ⭐ 半教学实战手册：持续扩充知识库与平滑接入新一代大模型 API
│   └── KNOWLEDGE_BASE_AND_VAULT.md# 知识库分层结构说明与冷存语料二次开发指南
├── scripts/
│   ├── bootstrap_dev.py           # 一键初始化 data/、构建本地 FTS5 知识库、创建管理员账号并拉起双服务
│   └── verify_zero_secrets.py     # 全仓零密钥 / 零隐私 / 单文件体积自动化门禁扫描脚本
├── deploy/                        # 脱敏版 systemd 服务模板与 Caddyfile.example
├── .env.example                   # 全量环境变量与多模型 API 密钥对接模板
├── start_workbench.py             # ⭐ 跨平台一键个人本地工作台启动器（自动建库/免邮激活/探活弹浏览器）
├── 双击启动本地工作台.bat          # ⭐ Windows 双击即跑入口（自动检测 Python 与依赖并启动本地工作台）
├── start_local.ps1 / start_local.sh # Windows / macOS / Linux 命令行快捷入口
├── Dockerfile & docker-compose.yml# 团队/服务器容器化一键部署配置
├── CONTRIBUTING.md                # 开源共建与 PR 提交指南
└── LICENSE                        # ZFilm 非商业开源协作许可证 v1.0（中英双语）
```

---

## 五、快速开始：双模式部署指南

ZFilm 支持两种部署形态，**强烈推荐个人创作者与学习者首选「模式 A：个人本地工作台」**，零服务器费用即可在自己电脑（及局域网平板/手机）上跑通全栈体验：

### 模式 A：个人本地工作台（推荐个人自用与学习）

> **💻 零云服务器 · 零域名 · 零邮箱配置 · 数据 100% 留存本机 `./data/`**
> 无需购买 VPS，也无需配置 Resend/SMTP 邮件服务。首次启动自动初始化本地 SQLite FTS5 知识库并激活免邮验证的本地主创/管理员账号；若在本机注册新号且未配置邮件，6 位验证码会自动打印在启动终端窗口！

#### 1. 克隆项目并配置你的 API 密钥（Python 3.10+）

```bash
git clone https://github.com/mariozhaofan-pixel/zfilm.git
cd zfilm
cp .env.example .env
```

编辑 `.env`，填入你自己的模型密钥（未填密钥前也可直接启动，零延迟体验 `/` 60fps 弧形图库品牌主页、`/studio` 响应式界面与 `/admin` 知识库管理）：

| 环境变量 | 本地自用是否必填 | 用途说明 |
| :--- | :---: | :--- |
| `OPENAI_API_KEY` | AI 对话必填 | 驱动 L3 主编导（`gpt-6.3-astra`）及单 Key 每日 1,100 万免费分流池（`gpt-5.4-mini` 10M + `gpt-5.4` 1M → `gpt-6-luna` / `gpt-6.2-sol`） |
| `ANTHROPIC_API_KEY` / `ZFILM_OPUS_MODEL` | 圆桌 / Opus 必填 | 驱动 `Astra 6.3 × Opus 5.5` 双模圆桌、`opus_lead` 专席（`claude-opus-5-5`）及跨厂商自动容灾备援（`claude-sonnet-5-5` / `claude-haiku-5-5`） |
| `OPENLUX_API_KEY` / `OPENLUX_BASE_URL` | 生图时选填 | 角色中性身份板、场景基准图、关键道具图生成与改图上游（兼容 OpenAI Images 协议） |
| `ZFILM_INIT_ADMIN_USER` / `ZFILM_INIT_ADMIN_PASSWORD` | 可用默认 | 首次运行自动创建的免邮激活本地主创/管理员账号（默认 `admin` / `ChangeMeNow#2026`） |
| `ZFILM_ADMIN_TOKEN` | 可留空自动生成 | 内部网关与后端鉴权令牌（本地启动器首次运行会自动生成随机安全令牌） |
| `ZFILM_RESEND_API_KEY` / `ZFILM_SMTP_*` | **本地免填** | 本地模式下未配置时，注册验证码自动直出至终端控制台 |

#### 2. 一键启动个人本地工作台（自动弹浏览器）

- **Windows 用户（最简双击方式）**：直接双击仓库根目录的 **`双击启动本地工作台.bat`**；或在 PowerShell 执行 `.\start_local.ps1`；
- **macOS / Linux / 全平台通用命令**：
  ```bash
  pip install -r requirements.txt
  python start_workbench.py
  # 或执行: chmod +x start_local.sh && ./start_local.sh
  ```
- **常用命令行参数**：
  - `python start_workbench.py --check`：不启动服务，快速自检 Python 环境、数据库与本地知识库；
  - `python start_workbench.py --no-browser`：静默启动双服务，不自动打开浏览器；
  - `python start_workbench.py --bind 0.0.0.0`：允许局域网内 iPad / 手机直接访问你的全端响应式工作台；
  - 按 **`Ctrl+C`** 即可一键安全停止前后端双进程。

启动成功后即可访问三大全端响应式入口（均由网关 `_STATIC_RAM_CACHE` 预热加速，`< 1ms` 纯内存直出）：
- 个人品牌与 60fps 弧形图库主页：`http://127.0.0.1:18000/`
- ZFilm AI 影视创作工作台：`http://127.0.0.1:18000/studio`
- 本地知识库与双池账本管理中枢：`http://127.0.0.1:18000/admin`

---

### 模式 B：团队 / 云端服务器部署（Docker & Linux VPS）

如需在独立云主机部署供团队内部研究与教学协作（非商业用途），可使用 Docker Compose 或 systemd + Caddy HTTPS：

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

## 六、进阶教学、官方双主创 Skill 与安全门禁

- 🎬 **官方双主创公开 Skill 仓库**：
  - 导演五栏分镜与视听编译 Skill：[`https://github.com/mariozhaofan-pixel/director-seedance-prompt`](https://github.com/mariozhaofan-pixel/director-seedance-prompt)
  - 爆款编剧与九维剧本评估 Skill：[`https://github.com/mariozhaofan-pixel/screenplay-generator-skill`](https://github.com/mariozhaofan-pixel/screenplay-generator-skill)
- 🎓 **半教学实战指南**：**[《ZFilm 进阶教学：如何持续扩充知识库与平滑接入新一代大模型 API》](docs/TUTORIAL_EXTENDING_GUIDE.md)**
- 📚 **知识库与冷存语料说明**：**[docs/KNOWLEDGE_BASE_AND_VAULT.md](docs/KNOWLEDGE_BASE_AND_VAULT.md)**
- 🔐 **提交 PR 前零密钥与零隐私自检**：每次修改提交前，请务必运行全仓脱敏门禁脚本（确保 `findings=0`）：

```bash
python scripts/verify_zero_secrets.py
```

---

## 七、🤝 参与共建与合作联系

我们诚邀全球 AIGC 开发者、AI 导演、编剧及提示词工程师共同参与 ZFilm 开源生态建设：
- **开源代码与规则卡贡献**：请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 并直接提交 Issue / Pull Request；
- **商业授权 / 企业合作 / 深度交流**：请添加版权所有人（Mario）唯一官方微信 **`MARIOZHAOFAN`**（添加请备注「ZFilm 开源合作 / 商业授权」）。

---

## 八、⚖️ 开源许可与反商用声明

本项目采用 **[《ZFilm 非商业开源协作许可证 v1.0》（Non-Commercial Open Collaboration License v1.0）](LICENSE)** 发布：
- ✅ **允许**：个人学习、学术研究、非营利技术探索与向本项目提交 PR/Issue 开源共建；
- 🚫 **严禁**：未经版权所有人（Mario）事先书面授权的任何商业用途（含收费 SaaS/会员站、付费 API 转售、企业商业生产部署、去署名换皮及打包售卖源码/提示词/知识库资产）；
- 📩 **唯一商业授权联系微信**：**`MARIOZHAOFAN`**。
