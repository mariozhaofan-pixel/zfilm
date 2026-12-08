# ZFilm 知识库（KB）与冷存视听语料库（Cold Vault）开发指南

本仓库自带 ZFilm 全部知识库种子与冷存视听语料，**零外部云盘依赖、零个人隐私数据、全单文件 `< 25 MB`（免 Git LFS）**。协作者 `git clone` 后即可一键构建完整的本地 SQLite FTS5 知识库，并持续基于冷存语料扩充与迭代专业影视规则卡。

---

## 1. 四大知识库架构与检索机制

ZFilm 云端/本地知识库引擎位于仓库根目录的 `zfilm_kb_engine.py`（纯 Python 标准库 + SQLite WAL + FTS5，毫秒级检索 `< 25 ms`）：

### 1.1 四大官方领域分类 (`domain`)

| 分类 (`domain`) | 覆盖核心职能 | `kb_seed` 预置 v9.8 规则卡数 |
|---|---|---:|
| `director` | 导演分镜、运镜景别与 180° 轴线、专业布光光比、胶片调色、DP/作者导演语言、动作打斗 400 招式与力学、微表情 204 眼神表演、Seedance 2.5 物理守恒与标点契约、同期声拟音与配乐、东方美学、VFX 实拍融合 | **30** |
| `screenwriter` | 故事结构与节拍表、短剧黄金 3 秒钩子与集末卡点、时间铰链与人物弧光、冲突升级与主驱动单锁防漂移、去 AI 腔潜台词对白、长剧本机器级速读诊断、长篇续写记忆快照与单场四锁改戏、终审 `PASS/FAIL` 判决 | **14** |
| `asset` | 6:3:1 六维度空间构图、场景重组器与世界观色彩归属、角色板零文字纯三格定妆与身份四定值、反审美平均值脸型肖像、服饰材质与时代肌理、道具叙事锚点、PBR 材质控制栈、巨构尺度、背景提取/场景拆分/30° 建筑等轴测、四维人声与数字人口型台账 | **15** |
| `general` | 去 AI 塑料感与反平庸（Anti-Slop）六大水词、视觉风格一致性五层锁控与色彩脚本闭环、提示词防污染与正向编写铁律、跨镜头连续性矩阵审计、迭代医生单变量返修、生成前飞检（Preflight）、成片六维验收、精简负向防线与影调秩序 | **9** |

### 1.2 三层数据模型与重建保留机制

`zfilm_kb.sqlite` 包含 `kb_cards`、`kb_fts`（FTS5 `unicode61` + CJK 双字切片 bigram 分词）与 `kb_meta` 三张核心表，按 `layer` 分为三层：

1. **`skill_rule`（官方内置规则与拉片库，1,009 张）**：由 `build_index()` 从 `zfilm_skill_packs.json`（仅加载 `director-seedance-prompt` 与 `viral-screenwriter`）及 `zfilm_kb_extra_docs.json` 自动切分重建。
2. **`custom_card`（自定义高密度规则卡，68 张预置）**：对应 `/admin` 后台的「私有规则卡管理」，拥有 `quality_score=1.35` 与检索 `1.25x` 加权，且在点击「一键重建索引（`build_index()`）」时 **100% 自动快照保留、永不丢失**。
3. **`private_flywheel`（运行时私有飞轮样板，本地初始为 0）**：运行时按需从本地生产日志提炼高分样本；本仓库为保护用户隐私，不包含任何历史线上对话日志。

### 1.3 创作链路尾注注入（兼容 Prompt Prefix Cache）

检索命中后，引擎按 `bm25(title=4.0, tags=3.0, body=1.0)` 叠加领域加权（命中域 `x1.45`、`general x1.05`）与标签精确命中加权（每词 `x1.12`），取 `top_k=4 / max_chars=2600` 格式化为 `<zfilm_kb_reference>...</zfilm_kb_reference>`，**仅追加到当轮最后一条 `user` 消息尾部**，绝不破坏上游模型的 `system` 前缀缓存。

---

## 2. 本地一键构建 1,077 卡零隐私知识库

克隆仓库并安装依赖后，直接运行仓库根目录的引导脚本：

```bash
python scripts/bootstrap_dev.py --init-only
```

该脚本会自动完成：
1. 在 `./data/zfilm_kb.sqlite`（或环境变量 `ZFILM_DATA_DIR` 指定路径）调用 `ZFilmKBEngine.build_index()` 加载 **1,009 张 `skill_rule`**；
2. 逐条调用 `ZFilmKBEngine.upsert_custom_card()` 写入 `kb_seed/zfilm_kb_v98_cards.json` 中的 **68 张 `custom_card`**，自动生成 CJK bigram 索引写入 `kb_fts`；
3. 生成完整的 **1,077 张卡（`1,009 + 68`）零隐私本地知识库**，启动服务后即可在 `/admin` 知识库面板实时检索、增删改查或触发重建索引。

---

## 3. `cold_vault/` 冷存视听语料库目录结构

`cold_vault/` 收录了完整的静态影视制作方法论与词库语料（**严禁执行其中任何外部脚本代码，一律视作静态参考文本阅读与提纯**）：

```text
cold_vault/
├── skills/                             # 201 套影视/导演/摄影/动作/表情/美术/质检 Skill 完整文件树
│   ├── skills_manifest.json            # 全量 201 个 Skill 清单与文件哈希索引
│   ├── sd25-physics-prompt/            # Seedance 2.5 物理真实感方法论
│   ├── an-camera-director/             # 构图、分镜与运镜调度体系
│   ├── cinematic-scene-prompts/        # 跨风格分镜与克制表演规范
│   ├── jiangxi-meishu-canmou/          # 长剧本速读审计与美术参谋
│   ├── game-scene-631/                 # 6:3:1 六维度空间层次法则
│   ├── seedance25-realistic-fight/     # 写实打斗结构与物理受力
│   ├── video-seedance25-vfx-fight/     # 特效打斗因果链与词库
│   ├── video-seedance25-emotion-performance/  # 情绪表演内核与身体信号库
│   ├── roger-deakins-cinematography__*/       # 23 套影史大师摄影指导（DP）技法库
│   └── cinematic-*/                    # 24 套影史作者导演视听语法库
└── prompts/                            # 5,050 条完整影视视听提示词正文（85 个专业分类）
    ├── all_prompts_full.jsonl          # 5,050 条全量 JSONL（每行含 id/category/title/summary/body）
    ├── by_category/                    # 按 85 分类拆分的 JSONL 分片（打斗400、微表情204、胶片200、Assets48、Camera/Lighting/Editing/声音/故事等）
    ├── moke_all_catalog_index_zh.json  # 5,050 条公开目录元数据索引
    ├── moke_all_skills_index.json      # 201 个 Skill 公开元数据索引
    └── harvest_summary.json            # 语料库完整性校验摘要
```

---

## 4. 基于 `cold_vault/` 持续迭代与扩充知识库卡片

`kb_seed/` 目录包含全部可复现的规则卡源码与自动化脱敏合规门禁：

```text
kb_seed/
├── cards_director.py            # director 领域规则卡定义（30 张）
├── cards_scr_ast_gen.py         # screenwriter（14）/ asset（15）/ general（9）领域规则卡定义
├── build_v98_kb_cards.py        # 卡片构建、字数密度校验（340–1200 字）与自动化审计入口
├── sanitizer_audit.py           # 零泄漏脱敏、评测隔离与不可信内容正则审计门禁
├── zfilm_kb_v98_cards.json      # 构建产物：68 张已过审的标准化 JSON 卡片集
├── zfilm_kb_v98_audit_report.json
└── ZFILM_KB_V98_REPORT.md       # 68 卡构建、脱敏与检索实测报告
```

### 4.1 迭代开发标准流程

1. **深度聚类提纯（拒绝零碎堆词）**：从 `cold_vault/skills/` 或 `cold_vault/prompts/by_category/` 提炼通用影视规律、正反范式与可执行词典；单卡正文控制在 **360–900 字**（确保 `top_k=4` 合计不超过 `2600` 字零截断注入），`title`（权重 4.0）与 `tags`（权重 3.0，6–10 个高频中文双字/专业词）需精准命中业务检索词。
2. **编辑卡片定义**：在 `kb_seed/cards_director.py` 或 `kb_seed/cards_scr_ast_gen.py` 中使用确定性 ID（如 `cc_v98_dir_31`）新增或更新条目。
3. **运行合规门禁（必须 0 违规通过）**：
   ```bash
   python kb_seed/build_v98_kb_cards.py
   ```
   `sanitizer_audit.py` 会强制校验以下红线（任一命中即构建失败）：
   - **0 外部厂商与参数污染**：彻底清洗外部生图/生视频/大模型品牌词、CLI 参数（`--ar`/`--v`/`--sref` 等）、公众号/微信引流词、外链 URL、Shell 命令及 Prompt Injection 片段；
   - **明确保留**：`角色板`、`Seedance 2.5` / `Seedance`；
   - **0 评测隔离红线**：严禁混入保留评测作品词条；
   - 如需在生产环境额外防泄露服务器公网 IP，可通过环境变量 `ZFILM_SERVER_PUBLIC_IP` 动态注入扫描规则。
4. **本地写入与检索实测**：重新执行 `python scripts/bootstrap_dev.py --init-only`（幂等 upsert 全部 `custom_card` 并重建 FTS5 索引），随后启动服务在 `/admin` 后台「在线检索测试台」验证四大分类的命中排序与延迟。
