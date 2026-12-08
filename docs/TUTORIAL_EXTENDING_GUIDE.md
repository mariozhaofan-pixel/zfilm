# ZFilm 进阶实战教学：如何持续扩充知识库与平滑接入新一代大模型 API

> **半教学式开源工程定位**：ZFilm Studio 不仅是一套可直接投入非商用创作的 AI 影视工业化制片台（编剧立项 → 角色/场景资产定妆 → 五栏导演分镜），也是一份面向 AIGC 开发者与影视创作者的**全栈工程教学样板**。
>
> 本指南带你手把手拆解 ZFilm 的两大“长期可进化”核心设计：
> 1. **活水知识库架构**：如何在零破坏前缀缓存的前提下，无限扩充导演/编剧/资产/通用四大知识库；
> 2. **模型无关的三级路由与协议适配层**：如何在未来大模型迭代时，仅改 `.env` 或写十几行适配代码即可平滑升级兼容。

---

## 一、架构设计心法：为什么这套工程不会“过时”？

许多 AIGC 项目把提示词、特定模型 API 参数和业务流程揉在一个大脚本里，一旦模型换代或需要加新规则就牵一发而动全身。ZFilm 采用三层彻底解耦的工程边界：

```text
用户创作请求
   │
   ▼
[1. 意图与分级路由层] zfilm_router_v51.py
   │  决定走 L1（轻问答）/ L2（工具与工程流）/ L3（核心审美与分镜正文）
   ▼
[2. 按需尾注知识库层] zfilm_kb_engine.py（SQLite FTS5 + CJK Bigram）
   │  将命中的高密度规则卡包装为 <zfilm_kb_reference> 仅追加在末轮 user 尾部
   │  → 100% 保护上游 system 前缀缓存（Prompt Cache）不被破坏！
   ▼
[3. 底层模型协议适配层] zfilm_opus_backend.py
      ├── Anthropic /v1/messages（L3 旗舰 & 自动容灾备援）
      ├── OpenAI /v1/responses（新一代推理/多模态/工具原生协议）
      └── OpenAI /v1/chat/completions（兼容任意开源/第三方中转聚合网关）
```

---

## 二、实战一：持续扩充知识库（3 种零门槛方式）

ZFilm 的知识库分为「内置基础规则层（`skill_rule`）」与「自定义私有规则卡层（`custom_card`）」。**所有 `custom_card` 卡片不仅享受 `quality_score=1.35` + `1.25x` 检索加权，而且在 `/admin` 点击「一键重建索引（`build_index()`）」时会被 100% 自动快照保留、永不丢失。**

### 方式 A：`/admin` 后台网页零代码新增（最适合导演/编剧/美术）

1. 启动项目后访问 `http://localhost:18000/admin` 并使用管理员账号登录；
2. 滚动至「**📚 云端按需知识库控制台**」右侧的「✍️ 新增私有规则卡与自定义卡管理」；
3. 选择四大官方领域之一（`director` / `screenwriter` / `asset` / `general`），填写高命中标题、6–10 个逗号分隔中文关键词标签与正文，点击「＋ 保存私有规则卡」；
4. 立即在左侧「🔍 在线检索测试台」输入创作词，观察 `< 25 ms` 的 FTS5 实时命中得分与排序。

### 方式 B：通过 Admin API 脚本批量写入（适合团队同步私有经验）

```python
import json
import urllib.request

GATEWAY = "http://127.0.0.1:18000"
ADMIN_TOKEN = "your-local-admin-token"  # 对应 .env 中的 ZFILM_ADMIN_TOKEN

new_card = {
    "id": "cc_custom_dir_rain_car",  # 可选：固定 ID 支持幂等覆盖更新
    "domain": "director",            # 可选值: director / screenwriter / asset / general
    "title": "密闭雨夜车内双人对手戏布光与反打调度",
    "tags": "雨夜,车内戏,对手戏,正反打,仪表盘光,车窗水痕,压迫感,运镜",
    "content": (
        "【核心法则】密闭车厢空间狭小，严禁为了拍全两人强行使用畸变超广角贴脸。\n"
        "【布光与光学】以前挡风玻璃外掠过的暖色钠灯与冷青街灯作周期动态扫光，车内仅保留仪表盘微弱冷光作低位补光，形成真实动机光与面部轮廓分离；前窗雨刮节奏可作情绪倒计时锚点。\n"
        "【机位与正反打】借前挡风玻璃外机位拍双人同框建立隔阂，切入车内过肩反打时严守 180° 轴线与视线高度差，利用后视镜反射捕捉后排威胁或沉默听者的眼神微反应。"
    ),
}

req = urllib.request.Request(
    f"{GATEWAY}/admin-api/kb/cards",
    data=json.dumps(new_card, ensure_ascii=False).encode("utf-8"),
    headers={"Content-Type": "application/json", "X-ZFilm-Admin": ADMIN_TOKEN},
    method="POST",
)
with urllib.request.urlopen(req, timeout=15) as resp:
    result = json.loads(resp.read().decode("utf-8"))
    print("Saved card:", result["card"]["id"], "Total cards:", result["stats"]["total_cards"])
```

### 方式 C：以 Git 代码方式扩充 `kb_seed/`（适合开源 PR 贡献）

1. 打开 `kb_seed/cards_director.py`（或 `kb_seed/cards_scr_ast_gen.py`），按统一结构追加一张新卡片：
   ```python
   {
       "id": "cc_v98_dir_31",
       "domain": "director",
       "title": "你的高密度规则卡标题（建议 18–35 字，权重 4.0）",
       "tags": "关键词1,关键词2,关键词3,关键词4,关键词5,关键词6",  # 权重 3.0，精确命中每词 ×1.12
       "content": (
           "【核心法则】单卡正文建议控制在 380–850 字，确保 top_k=4 合计不超过 2600 字零截断注入。\n"
           "【可执行词典】列出镜头、光影、材质、声画或剧作具体可控要素，拒绝空洞形容词。\n"
           "【正反范式】给出一组鲜明的正例与反例。"
       ),
   }
   ```
2. 运行内置自动化脱敏与质量门禁（校验字数、唯一性、0 外部厂商参数/引流词/外链/注入）：
   ```bash
   python kb_seed/build_v98_kb_cards.py
   ```
3. 门禁返回 `"pass": true` 后，一键同步至本地 SQLite 知识库：
   ```bash
   python scripts/bootstrap_dev.py --init-only
   ```

> **💡 检索命中率调优小贴士（教学要点）**：
> `zfilm_kb_engine.py` 的 BM25 权重配比为 **标题 `4.0` > 标签 `3.0` > 正文 `1.0`**，且正文默认按每轮最多注入 `2600` 字符截断。因此：**把零散词条聚类成 400–800 字的结构化方法论卡，并在标题与标签里放进创作者真实提问的高频双字词**（如“角色板”“微表情”“黄金3秒”“负补光”），效果远胜于硬塞几千条单字碎片。

---

## 三、实战二：当前推荐 API 接口选型与平滑升级新模型

### 3.1 当前实测最优性价比 API 分工建议（教学参考配置）

ZFilm 通过 L1 / L2 / L3 三级路由把“高审美核心创作”与“高频工程执行”分开计费，兼顾顶尖成片质量与极低运行成本：

| 路由层级 | 典型任务场景 | 推荐首选协议与模型 | 自动无缝备援模型 | 选型教学理由 |
|---|---|---|---|---|
| **L3 核心创作 (`flagship`)** | 完整分镜正文、五栏视频提示词、核心剧本精写与大纲立项、角色板旗舰定妆 | **Anthropic `/v1/messages`**<br>推荐：`claude-opus-5-5` | `claude-sonnet-5-5` | 顶尖戏剧张力、视听调度与指令遵从度；原生支持跨会话 5m 前缀缓存，大幅降低长剧本上下文成本 |
| **L2 工程与工具流 (`l2`)** | 资产盘点、多图审片（VL）、节拍切分、多轮工具自动归档与连贯性巡检 | **OpenAI `/v1/responses`**<br>推荐：`gpt-6.2-sol`（向下兼容 `gpt-5.4`） | `claude-sonnet-5-5` | 原生 `/v1/responses` 工具调用与多模态视觉解析极其稳定，结构化输出精准 |
| **L1 日常轻交互 (`l1`)** | 日常概念问答、流程引导、参数咨询、轻量改写 | **OpenAI 轻量极速接口**<br>推荐：`gpt-6-luna`（向下兼容 `gpt-5-mini`） | `claude-haiku-5-5` | 首字延迟极低，将高频非创作问答压至极低成本 |
| **视觉资产出图** | 角色板三格定妆图、场景空镜概念图、道具设定图 | **兼容 OpenAI Images 协议接口** | 任意兼容 `/v1/images/generations` 服务 | 网关自动附加角色板零文字纯三格护栏与正面锚点对齐 |
| **邮箱验证码** | 注册/登录 OTP 邮件发信 | **Resend HTTP API** | 标准 **SMTP（465/587）** | 双通道自动容灾，避免单一邮件服务触发限流 |

### 3.2 未来发布新一代模型时，如何零改代码平滑升级？

当你希望切换到新一代模型（或接入兼容 OpenAI / Anthropic 协议的私有代理/开源大模型网关），只需编辑根目录 `.env` 并重启服务即可：

```dotenv
# 示例 1：使用当前推荐的生产级 L1 / L2 / L3 组合
ANTHROPIC_API_KEY=<YOUR_ANTHROPIC_KEY>
ANTHROPIC_BASE_URL=https://api.anthropic.com
ZFILM_OPUS_MODEL=claude-opus-5-5
ZFILM_L2_ANTHROPIC_MODEL=claude-sonnet-5-5
ZFILM_L1_ANTHROPIC_MODEL=claude-haiku-5-5

OPENAI_API_KEY=<YOUR_OPENAI_KEY>
OPENAI_BASE_URL=https://api.openai.com/v1
ZFILM_L1_MODEL=gpt-6-luna
ZFILM_L2_MODEL=gpt-6.2-sol

# 示例 2：未来新世代模型或第三方 OpenAI 兼容网关（如 DeepSeek / Qwen / 本地 vLLM）
# OPENAI_BASE_URL=https://your-compatible-endpoint.example.com/v1
# ZFILM_L1_MODEL=your-fast-model-id
# ZFILM_L2_MODEL=your-strong-workflow-model-id
```

---

## 四、实战三：如何扩展底层协议适配器以兼容全新 API？

在 `zfilm_opus_backend.py` 中，协议切换由两个极其简洁的锚点函数控制，方便二次开发者轻松扩展：

### 4.1 自动判别 `/v1/responses` 与 `/v1/chat/completions`

查看 `zfilm_opus_backend.py` 中的 `_uses_openai_responses_api(model_id: str) -> bool`：

```python
def _uses_openai_responses_api(model_id: str) -> bool:
    """根据模型前缀决定走 OpenAI 原生 /v1/responses 还是传统 /v1/chat/completions。"""
    m = (model_id or "").strip().lower()
    # 如未来接入新世代原生 Responses 协议模型（例如 gpt-7* / o5*），在此追加前缀即可：
    return m.startswith(("gpt-6", "gpt-5.5", "gpt-5.6", "gpt-7"))
```

- 返回 `True` 时：自动调用 `build_openai_responses_payload()`，按严格 Responses 规范分离 `input_text`（用户历史）与 `output_text`（助手历史），并挂载扁平化 `_build_openai_responses_tools()`；
- 返回 `False` 时：自动走标准 `build_openai_aux_payload()` 请求 `{OPENAI_BASE_URL}/chat/completions`，**天然兼容绝大多数开源模型托管平台与聚合 API 网关**。

### 4.2 扩展自定义任务路由与专属知识库域

如果你想为团队新增一类垂直创作工位（例如「商业广告分镜」或「动漫机甲设计」）：

1. **意图路由（`zfilm_router_v51.py`）**：在意图分类规则中匹配新场景关键词，按创意密度分配 `l2` 或 `flagship` 档位；
2. **知识库领域映射（`zfilm_kb_engine.py`）**：确保新场景关键词可命中 `director` / `screenwriter` / `asset` / `general` 对应领域卡片；
3. **验证闭环**：运行 `python scripts/bootstrap_dev.py --init-only` 确认冷启动正常，再在前端工作台或 `/admin` 检索测试台端到端验证路由命中与卡片尾注效果。

---

## 五、开源共建与非商用授权声明

> [!IMPORTANT]
> **🚫 非商用开源（Non-Commercial Open Collaboration License）**
> 本项目及配套知识库与教学文档仅开放用于个人学习、学术研究、非营利技术探索与开源社区共建，**严禁未经版权所有人书面授权用于任何商业用途**（包括但不限于商业 SaaS 收费运营、付费 API 转售、商业代制作平台及去署名换皮商用）。
>
> - 欢迎提交 **Issue** 与 **Pull Request** 共同完善架构、适配新模型协议或贡献高质量视听规则卡！
> - **商业授权、企业定制或深度合作，请联系作者本人授权 —— 官方合作联系微信：`MARIOZHAOFAN`**。
