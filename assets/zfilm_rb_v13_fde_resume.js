/**
 * ZFilm v13.2 — FDE (Forward Deployed Engineer), Systems Architect & Enterprise AI Enablement Dossier
 * Pure zero-dependency Vanilla ES6 + Scoped Daylight-Porcelain CSS (`#zf-rb-v13-fde-resume-css`).
 *
 * Mounts `#zfFdeResumeRoot`:
 *   1. 3-Column Verified Executive Dossier:
 *      - Academic & Dual-Engineering Pedigree (福建师范大学 · 数字媒体技术本科 · 软件工程 × 网络工程 × 影视视听)
 *      - Official Entrepreneurship & Soundstage Endorsements (福州市首张外籍青年创业居留许可 · 福州蚍蜉影视/片场 · 新片场17部商业片)
 *      - Forward Deployed Engineer (FDE) & Project Architect Positioning (企业驻场架构与跨客户端工业化交付)
 *   2. Interactive 5-Stage Enterprise AI Video Production Training & Architecture Sandbox (120-Min SOP):
 *      - Demand-driven 240Hz RubberSegment stage switcher (0 rAF at rest)
 *      - 5 custom vector engineering SVG schematics + FDE Deliverables, Verification Gates & Copyable SOP Prompts
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-fde-resume-css';

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const prefersReducedMotion = () =>
    Boolean(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==================== Verified Engineering & FDE Training Datasets ==================== */

  const PEDIGREE_DOMAINS = [
    {
      key: 'se',
      label: '软件工程与多模系统架构',
      tag: 'Codex & Claude API Certified',
      pct: 98,
      detail: '同时持有 OpenAI「Build with AI - Codex」与 Anthropic「Building with the Claude API」等 5 项官方工程认证；独立架构 ZFilm 全栈多模制片系统与 18 套开源 Skill 编译器。'
    },
    {
      key: 'ne',
      label: '计算机网络工程与云边基建',
      tag: 'Network & Edge Infra',
      pct: 95,
      detail: '精通企业跨网环境与高可用传输：从跨平台虚拟网卡 TUN 规则分流、DNS/WebRTC/UDP 零泄漏验收（dns-proxy-guard），到 Cloudflare Anycast 边缘加速、Caddy TLS 终端与长耗时 SSE 流控护航。'
    },
    {
      key: 'cinema',
      label: '数字媒体科班与 AI 创意导演',
      tag: 'Creative AI · Cinema',
      pct: 97,
      detail: '福建师范大学数字媒体技术科班出身（兼获 Claude Code & Creative Work 官方认证），把焦段透视、180° 轴线、暗调光比与后期声画纪律转化为可自动校验的 AI 影视工程约束。'
    }
  ];

  const OFFICIAL_CERTS = [
    {
      id: 'openai-codex',
      tier: 'flagship',
      rankTag: '核心工程认证 #01',
      vendor: 'OPENAI ACADEMY',
      vendorColor: '#059669',
      cardBorder: 'rgba(5, 150, 105, 0.22)',
      cardBg: 'linear-gradient(180deg, #FFFFFF 0%, #F6FBF9 100%)',
      shortTitle: 'Build with AI - Codex',
      fullTitle: 'OpenAI Academy · Pathway Completion Certificate: Build with AI - Codex',
      zhRole: 'Pathway 全三阶 Codex 研发课程高分通过（≥80%）· Agentic 架构工程认证',
      img: '/assets/openai_cert_codex_pathway.webp?v=13.6',
      verifyUrl: 'https://oaiacademy.credential.net/2bcfa356-b3b2-476a-a63d-eb89cf4a7734#acc.rFEzXN2I',
      verifyLabel: '官网验真 ↗',
      modalCta: '前往 OpenAI Academy 官网验真 ↗',
      metaLine: 'Awarded to MARIO ZHAO FAN · Credential ID 205319876 · Issued Dec 25, 2026 (Valid thru Jun 25, 2027)'
    },
    {
      id: 'claude-api',
      tier: 'flagship',
      rankTag: '核心架构认证 #02',
      vendor: 'CLAUDE ACADEMY',
      vendorColor: '#C46647',
      cardBorder: 'rgba(196, 102, 71, 0.24)',
      cardBg: 'linear-gradient(180deg, #FFFFFF 0%, #FDF8F6 100%)',
      shortTitle: 'Building with the Claude API',
      fullTitle: 'Anthropic Claude Academy · Building with the Claude API',
      zhRole: 'Claude API 原生多模架构、Tool Use 编排与生产级接口工程官方认证',
      img: '/assets/claude_cert_claude_api.webp?v=13.8',
      verifyUrl: 'https://academy.claude.com/verify/791cd3a8c5a68622d07012127c60bb0d',
      verifyLabel: '官网验真 ↗',
      modalCta: '前往 Claude Academy 官网验真 ↗',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 27, 2026 · Verify ID 791cd3a8...60bb0d'
    },
    {
      id: 'claude-code',
      tier: 'stacked',
      pillLabel: 'Code',
      vendor: 'CLAUDE ACADEMY',
      vendorColor: '#4E8271',
      shortTitle: 'Claude Code in Action',
      fullTitle: 'Anthropic Claude Academy · Claude Code in Action',
      zhRole: 'Agentic 终端自动化编码认证',
      img: '/assets/claude_cert_code_in_action.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/f759894081001a31f1ee4216099b2050',
      verifyLabel: '官网验真 ↗',
      modalCta: '前往 Claude Academy 官网验真 ↗',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026 · Verify ID f7598940...b2050'
    },
    {
      id: 'claude-builders',
      tier: 'stacked',
      pillLabel: 'Builders',
      vendor: 'CLAUDE ACADEMY',
      vendorColor: '#C46647',
      shortTitle: 'AI Fluency for Builders',
      fullTitle: 'Anthropic Claude Academy · AI Fluency for Builders',
      zhRole: 'AI 系统构建与工程开发认证',
      img: '/assets/claude_cert_builders.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/717fc9cb6a0b1489d878f99c3c3abe79',
      verifyLabel: '官网验真 ↗',
      modalCta: '前往 Claude Academy 官网验真 ↗',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026 · Verify ID 717fc9cb...abe79'
    },
    {
      id: 'claude-creative',
      tier: 'stacked',
      pillLabel: 'Creative',
      vendor: 'CLAUDE ACADEMY',
      vendorColor: '#6C69A8',
      shortTitle: 'AI Fluency · Creative',
      fullTitle: 'Anthropic Claude Academy · AI Fluency for Creative Work',
      zhRole: 'AI 影视创意与多模态协作认证',
      img: '/assets/claude_cert_creative.webp?v=13.5',
      verifyUrl: 'https://academy.claude.com/verify/3968cd86c8a12ec877380b5e2b9d56b8',
      verifyLabel: '官网验真 ↗',
      modalCta: '前往 Claude Academy 官网验真 ↗',
      metaLine: 'Presented to MARIO ZHAO FAN · Issued Dec 26, 2026 · Verify ID 3968cd86...d56b8'
    }
  ];

  const FDE_STAGES = [
    {
      id: 'env',
      step: '01',
      duration: '25 min',
      shortTitle: '01 · 网络与多端部署',
      fullTitle: 'Stage 01 · 企业网络工程基建与跨客户端权限落盘',
      pillar: '网络工程 · Multi-Client FDE',
      painPoint: '彻底解决企业团队常见的“模型连不上、WebSocket 频繁断连、客户端只聊天不落盘、换个员工电脑环境全崩”痛点。',
      deliverables: [
        'Win (x64/ARM64) 与 macOS (Apple/Intel) 跨平台 TUN 虚拟网卡规则分流标准包（关闭系统代理、开启 TUN、DNS/WebRTC 防漏核验）',
        '客户端解耦适配方案：统一兼容 Codex、Claude Code、WorkBuddy、豆包客户端与 ZFilm 工作台，绝不锁定单一厂商',
        '工作区目录信任与真实读写闭环：强制产出《00_环境检查.md》验证绝对路径落盘，杜绝“对话框假保存”'
      ],
      gate: '目标客户端稳定连通 + 规则分流零泄漏 + 本地工程目录真实写入《00_环境检查.md》并复核通过。',
      promptTitle: '实训标准口令 · 环境与落盘核验',
      promptText: '我使用【客户端名称与版本】，项目目录是【本地工程路径】。先核验本次能否实际读取和写入该目录；能写入时保存 00_环境检查.md 并返回真实路径，不能时列出最少上传材料清单并输出可保存正文。只记录实测验证结果，本轮只做环境检查。'
    },
    {
      id: 'arch',
      step: '02',
      duration: '20 min',
      shortTitle: '02 · 工程架构与双规则',
      fullTitle: 'Stage 02 · 标准化九目录工程架构与双层规则隔离',
      pillar: '项目架构师 · Rule Governance',
      painPoint: '消除多人协作中“提示词散落聊天记录、空喊‘电影感/唯美’导致每人画风割裂、换会话即失忆重做”的混乱局面。',
      deliverables: [
        '九目录标准工程树：《00_总目录索引.md》统管规则、剧本、角色/场景/道具资产、提示词、待验收/已采用视频、台账与剪辑交接',
        '双规则职责解耦：《项目总规则.md》锁定画幅/模型/剧情保护项/两段纪律；《项目光影运镜规则.md》从女频/对白/电影叙事三基线按需单选挂载',
        '《片名_接续.md》跨会话状态锚点：记录已交集场、人物知情关系、锁定伏笔与当前终态，任意成员换窗零失忆续接'
      ],
      gate: '《00_总目录索引.md》与双规则落盘就绪，唯一当前采用剧本与缺口资产如实建档（未生成文件严禁挂假完成链接）。',
      promptTitle: '实训标准口令 · 挂载项目光影运镜基线',
      promptText: '使用 Seedance 导演工作流（director-seedance-prompt）。采用剧本【版本路径】，主基线【对白/电影叙事/女频-光影运镜规则.md】，本项目画幅【9:16 或 16:9】。保留剧情、逐字台词与已采用资产，整理生成《项目光影运镜规则.md》并登记来源版本；总索引规划全范围，本轮不提前编译后续正文。'
    },
    {
      id: 'asset',
      step: '03',
      duration: '20 min',
      shortTitle: '03 · 场景路由与资产锁',
      fullTitle: 'Stage 03 · 算力控本场景决策树与 A→B 空间一致性锁定',
      pillar: '成本与一致性 · Asset Compiler',
      painPoint: '砍掉团队 60%+ 无效盲抽生图算力浪费，根治正反打镜头“随机生成两间相似假房间”与多参考图角色串脸漂移。',
      deliverables: [
        '三级场景算力路由：非跨段短暂场景“文生直出视频”零生图等待 → 跨请求复用场景才锁定 A 图 → 反打确需跨段复用才补 B 图',
        '真实 A 图约束反打 B 图协议：严禁独立盲抽两张图，必须先审定真实 A 图空间结构与光源，再以 A 图反向约束同空间 B 图',
        '生图平台自由解耦：支持直连生图接口，亦支持 Agent 仅输出带避错项与参考分工清单的提示词，回收外部平台成图审定归档'
      ],
      gate: '提示词已交付 / 图片已生成 / 身份光源已核验 / 负责人已采用 四态分离建档，共用场景统一后才向下游分配依赖段落。',
      promptTitle: '实训标准口令 · 文生优先与 A 图约束 B 图',
      promptText: '按本项目已采用规则准备【角色/场景/道具】生图方案。场景严守“文生优先 → 跨段复用才生图 → 反打确需复用才补 B”：确需 A/B 时先依据已确认的真实 A 图空间门窗与主光方向分步约束 B 图；隔离面部、服装姿态与空间参考职责，回传真实成图核验通过后归档。'
    },
    {
      id: 'batch',
      step: '04',
      duration: '35 min',
      shortTitle: '04 · 双 Skill 两段式与窄修',
      fullTitle: 'Stage 04 · 双核心 Skill 驱动“两段一交付”与五要素单变量窄修',
      pillar: '核心工业纪律 · 2-Seg & Delta Lock',
      painPoint: '终结“一口气生成十几段废片全部返工”与“只想改一句走位却把已过审的好镜头整段毁掉”的 AI 制片最大黑洞。',
      deliverables: [
        '双引擎协同：viral-screenwriter（单批 ≤2 集可演标准剧本）× director-seedance-prompt（15s/30s 独立五栏导演提示词 .md）',
        '“全局规划、单轮两段”铁律：先排定全集时长容量与资产衔接总表，但每个会话严格只编译推进当前 2 段，验收交接后再开下一批',
        '五要素单变量窄修协议：明确【基线版本 + 段号/CUT + 可见问题证据 + 修改目标 + 保护锁定项】，配合四阶微表演链精准改戏'
      ],
      gate: '当批 2 段独立五栏 .md + 真实参考附件核验 + 实片声画手部道具审片通过，局部返修 100% 保持无关镜头与段尾接力不变。',
      promptTitle: '实训标准口令 · 五要素单变量定位窄修',
      promptText: '以【第 02 段采用稿版本】为基线，只修 CUT 2 的机位调度：将横向跟拍改为缓慢向前推进。原逐字台词、人物站位、主光源、道具归属与段尾终态严格锁定不变；检查关键动作可见性与前后接力，另存修订版完整当段 .md 并更新台账，本轮不开启第 03、04 段。'
    },
    {
      id: 'feishu',
      step: '05',
      duration: '20 min',
      shortTitle: '05 · 飞书四表与剪辑并行',
      fullTitle: 'Stage 05 · 飞书 1-Base 四表防覆盖协同与制片/剪辑流水线并行',
      pillar: '团队规模量产 · Feishu & Edit Ops',
      painPoint: '打通编剧、AI 导演组与后期剪辑台的工业交接界面，防止多人并发改表互相覆盖视频资产，让剪辑无需在废片堆里盲猜。',
      deliverables: [
        '飞书多维表 1 Base × 4 逻辑表标准架构：《项目总览》《剧本交付》《资产库》《段落交付》同项目 ID 贯通，换人换机不重建孤岛库',
        '单一云端发布者顺序写与版本留痕：内容换版自动新建修订行并保留历史视频关联，上传后强制云端读回校验，断网降级本地待同步',
        '每两段即时剪辑交接包：每完成 2 段即附入出点、末段真实尾态与声画说明移交剪辑台先行粗剪，制作组同步并行推进下一批'
      ],
      gate: '新员工 120 分钟实操跑通完整闭环；提示词状态、实片验收状态、飞书读回状态与剪辑接收状态四账合一。',
      promptTitle: '实训标准口令 · 飞书 Base 四表增量同步',
      promptText: '将本批已验收采用稿与新增资产增量同步至项目飞书 Base（复用同一项目 ID）：所有 .md 与采用成片作为真实附件上传；内容换版新建修订记录并保留历史视频关联，严禁覆盖未变动字段；上传后执行云端读回核验，确认四表版本关联一致。'
    }
  ];

  /* ==================== Scoped Daylight Porcelain Styles ==================== */
  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .zff-shell {
        width: 100%;
        max-width: 100%;
        font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif);
        color: #111622;
        font-variant-numeric: tabular-nums;
      }
      .zff-shell *, .zff-shell *::before, .zff-shell *::after {
        box-sizing: border-box;
      }

      /* Top 3-Column Executive Resume & Endorsement Matrix */
      .zff-dossier-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 14px;
        margin-bottom: 14px;
      }

      .zff-card {
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.072);
        border-radius: 20px;
        padding: 18px 19px;
        box-shadow:
          0 12px 32px -18px rgba(15, 23, 42, 0.07),
          0 1px 3px rgba(15, 23, 42, 0.03),
          inset 0 1px 0 #FFFFFF;
        display: flex;
        flex-direction: column;
        min-width: 0;
        transition: border-color 180ms ease, box-shadow 180ms ease;
      }
      @media (hover: hover) and (pointer: fine) {
        .zff-card:hover {
          border-color: rgba(37, 99, 235, 0.20);
          box-shadow:
            0 16px 38px -18px rgba(30, 58, 138, 0.11),
            0 2px 6px rgba(15, 23, 42, 0.035),
            inset 0 1px 0 #FFFFFF;
        }
      }

      .zff-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 9px;
      }
      .zff-kicker {
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.07em;
        text-transform: uppercase;
        color: #64748B;
      }
      .zff-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 999px;
        background: #EFF6FF;
        border: 1px solid rgba(37, 99, 235, 0.16);
        color: #1D4ED8;
        font-size: 10.8px;
        font-weight: 600;
        white-space: nowrap;
      }
      .zff-badge--emerald {
        background: #ECFDF5;
        border-color: rgba(5, 150, 105, 0.2);
        color: #047857;
      }
      .zff-card-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 17.5px;
        font-weight: 600;
        color: #0F172A;
        line-height: 1.3;
        margin: 0 0 10px;
      }

      /* Card 1: Interactive 3-Domain Engineering Bars */
      .zff-domain-list {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .zff-domain-btn {
        appearance: none;
        width: 100%;
        border: 1px solid rgba(15, 23, 42, 0.06);
        background: #F8FAFD;
        border-radius: 11px;
        padding: 8px 10px;
        text-align: left;
        font-family: inherit;
        cursor: pointer;
        transition: background 150ms ease, border-color 150ms ease;
      }
      .zff-domain-btn:hover,
      .zff-domain-btn[data-active="1"] {
        background: #EFF6FF;
        border-color: #93C5FD;
      }
      .zff-domain-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 5px;
      }
      .zff-domain-name {
        font-size: 12.2px;
        font-weight: 620;
        color: #0F172A;
      }
      .zff-domain-tag {
        font-family: var(--font-mono, monospace);
        font-size: 9.8px;
        color: #2563EB;
        font-weight: 600;
      }
      .zff-domain-track {
        display: block;
        width: 100%;
        height: 4.5px;
        border-radius: 999px;
        background: #E2E8F0;
        overflow: hidden;
      }
      .zff-domain-fill {
        display: block;
        height: 100%;
        border-radius: 999px;
        background: linear-gradient(90deg, #2563EB 0%, #4F46E5 100%);
      }
      .zff-domain-note {
        margin-top: 9px;
        padding: 8.5px 10px;
        border-radius: 10px;
        background: #F8FAFC;
        border: 1px solid rgba(15, 23, 42, 0.055);
        font-size: 11.8px;
        line-height: 1.54;
        color: #475569;
        flex: 1;
      }

      /* Card 2: Verified Endorsement Timeline */
      .zff-endorse-list {
        display: flex;
        flex-direction: column;
        gap: 9px;
        flex: 1;
      }
      .zff-endorse-item {
        position: relative;
        padding-left: 13px;
        border-left: 2px solid rgba(37, 99, 235, 0.24);
      }
      .zff-endorse-item > strong {
        display: block;
        font-size: 12.4px;
        font-weight: 650;
        color: #0F172A;
        margin-bottom: 2px;
      }
      .zff-endorse-item p {
        margin: 0;
        font-size: 11.8px;
        line-height: 1.54;
        color: #475569;
      }
      .zff-endorse-item p strong {
        font-weight: 640;
        color: #0F172A;
      }

      /* Card 3: FDE Role & Enterprise Value */
      .zff-fde-prose {
        font-size: 12.3px;
        line-height: 1.62;
        color: #334155;
        margin: 0 0 11px;
      }
      .zff-fde-matrix {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
        margin-top: auto;
      }
      .zff-fde-stat {
        padding: 8px 10px;
        border-radius: 11px;
        background: #F8FAFD;
        border: 1px solid rgba(15, 23, 42, 0.06);
      }
      .zff-fde-stat-v {
        font-size: 13.5px;
        font-weight: 700;
        color: #1E3A8A;
        line-height: 1.2;
      }
      .zff-fde-stat-k {
        font-size: 11px;
        color: #64748B;
        margin-top: 2px;
      }
      .zff-inline-link {
        color: #2563EB;
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
      }
      .zff-inline-link:hover {
        text-decoration: underline;
      }

      /* Compact Sleek Anthropic Claude Certified Engineer 3-Badge Ribbon */
      .zff-certs {
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.072);
        border-radius: 20px;
        padding: 14px 18px 15px;
        margin-bottom: 14px;
        box-shadow:
          0 12px 32px -18px rgba(15, 23, 42, 0.068),
          0 1px 3px rgba(15, 23, 42, 0.03),
          inset 0 1px 0 #FFFFFF;
      }
      .zff-certs-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px 14px;
        margin-bottom: 11px;
      }
      .zff-certs-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .zff-claude-ico {
        width: 17px;
        height: 17px;
        color: #C46647;
        flex-shrink: 0;
      }
      .zff-certs-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 16.5px;
        font-weight: 600;
        color: #0F172A;
        margin: 0;
      }
      .zff-certs-meta {
        font-family: var(--font-mono, monospace);
        font-size: 10.6px;
        color: #64748B;
      }
      /* Dual-Flagship (OpenAI Codex + Claude API) + Tactile 3-Card Layered Stack Showcase */
      .zff-certs-showcase {
        display: grid;
        grid-template-columns: minmax(0, 1.18fr) minmax(0, 1.18fr) minmax(0, 0.96fr);
        gap: 12px;
        align-items: stretch;
      }
      .zff-cert-flagship {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 12px 14px;
        border-radius: 16px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.085);
        box-shadow:
          0 10px 26px -16px rgba(15, 23, 42, 0.11),
          0 1px 2px rgba(15, 23, 42, 0.03),
          inset 0 1px 0 #FFFFFF;
        min-width: 0;
        transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
      }
      @media (hover: hover) and (pointer: fine) {
        .zff-cert-flagship:hover {
          transform: translateY(-2px);
          border-color: rgba(37, 99, 235, 0.30) !important;
          box-shadow:
            0 16px 34px -16px rgba(30, 58, 138, 0.16),
            0 2px 6px rgba(15, 23, 42, 0.04),
            inset 0 1px 0 #FFFFFF;
        }
      }
      .zff-flagship-thumb {
        appearance: none;
        position: relative;
        width: 126px;
        height: 94px;
        padding: 0;
        border: 0;
        border-radius: 10.5px;
        overflow: hidden;
        background: #E2E8F0;
        flex-shrink: 0;
        cursor: zoom-in;
        box-shadow:
          0 6px 16px -6px rgba(15, 23, 42, 0.18),
          inset 0 0 0 1px rgba(15, 23, 42, 0.08);
      }
      .zff-flagship-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zff-flagship-thumb:hover img {
        transform: scale(1.045);
      }
      .zff-flagship-body {
        display: flex;
        flex-direction: column;
        gap: 3.5px;
        min-width: 0;
        flex: 1;
      }
      .zff-flagship-kicker-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .zff-cert-vendor {
        font-family: var(--font-mono, monospace);
        font-size: 9.8px;
        font-weight: 700;
        letter-spacing: 0.055em;
        line-height: 1.15;
      }
      .zff-rank-pill {
        font-size: 9.8px;
        font-weight: 650;
        padding: 1.5px 7px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.05);
        color: #334155;
        white-space: nowrap;
      }
      .zff-flagship-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 16px;
        font-weight: 650;
        color: #0F172A;
        line-height: 1.24;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zff-flagship-desc {
        font-size: 11.4px;
        line-height: 1.46;
        color: #475569;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .zff-cert-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
        flex-wrap: nowrap;
      }

      /* Right Column: Tactile 3-Card Layered Stack (+3 Secondary Official Badges) */
      .zff-cert-stack-box {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 11px 14px 11px 13px;
        border-radius: 16px;
        background: linear-gradient(180deg, #F6F9FE 0%, #EEF3FB 100%);
        border: 1px solid rgba(15, 23, 42, 0.075);
        box-shadow: inset 0 1px 0 #FFFFFF;
        min-width: 0;
      }
      .zff-stack-visual {
        position: relative;
        width: 112px;
        height: 86px;
        flex-shrink: 0;
        cursor: pointer;
      }
      .zff-stack-layer {
        position: absolute;
        left: 0;
        bottom: 0;
        width: 92px;
        height: 68px;
        border-radius: 9px;
        overflow: hidden;
        background: #FFFFFF;
        box-shadow:
          0 8px 18px -8px rgba(15, 23, 42, 0.24),
          0 0 0 1.5px #FFFFFF,
          0 0 0 2.5px rgba(15, 23, 42, 0.08);
        transition:
          transform 320ms cubic-bezier(0.22, 1, 0.36, 1),
          opacity 260ms ease,
          box-shadow 260ms ease;
        transform-origin: 50% 90%;
      }
      .zff-stack-layer img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        pointer-events: none;
      }
      .zff-stack-layer[data-depth="0"] {
        z-index: 3;
        transform: translate3d(0px, 0px, 0) rotate(-1.6deg) scale(1);
        opacity: 1;
      }
      .zff-stack-layer[data-depth="1"] {
        z-index: 2;
        transform: translate3d(11px, -7px, 0) rotate(3.6deg) scale(0.95);
        opacity: 0.94;
      }
      .zff-stack-layer[data-depth="2"] {
        z-index: 1;
        transform: translate3d(21px, -14px, 0) rotate(8.2deg) scale(0.90);
        opacity: 0.88;
      }
      @media (hover: hover) and (pointer: fine) {
        .zff-cert-stack-box:hover .zff-stack-layer[data-depth="0"] {
          transform: translate3d(-2px, 1px, 0) rotate(-2.8deg) scale(1.02);
        }
        .zff-cert-stack-box:hover .zff-stack-layer[data-depth="1"] {
          transform: translate3d(13px, -8px, 0) rotate(4.8deg) scale(0.96);
        }
        .zff-cert-stack-box:hover .zff-stack-layer[data-depth="2"] {
          transform: translate3d(25px, -16px, 0) rotate(10.2deg) scale(0.91);
        }
      }
      .zff-stack-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
        flex: 1;
      }
      .zff-stack-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
      }
      .zff-stack-tag {
        font-family: var(--font-mono, monospace);
        font-size: 9.2px;
        font-weight: 700;
        color: #64748B;
        letter-spacing: 0.04em;
        white-space: nowrap;
      }
      .zff-stack-pills {
        display: inline-flex;
        align-items: center;
        gap: 3px;
      }
      .zff-stack-pill {
        appearance: none;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: rgba(255, 255, 255, 0.78);
        color: #475569;
        border-radius: 999px;
        padding: 1px 6.5px;
        font-family: var(--font-mono, monospace);
        font-size: 9.4px;
        font-weight: 600;
        cursor: pointer;
        transition: all 140ms ease;
      }
      .zff-stack-pill[aria-selected="true"] {
        background: #2563EB;
        border-color: #2563EB;
        color: #FFFFFF;
      }
      .zff-cert-name {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 13.8px;
        font-weight: 620;
        color: #0F172A;
        line-height: 1.24;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zff-cert-role {
        font-size: 11px;
        color: #475569;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zff-modal-nav {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .zff-modal-idx {
        font-family: var(--font-mono, monospace);
        font-size: 11.2px;
        font-weight: 650;
        color: #475569;
        min-width: 44px;
        text-align: center;
      }
      .zff-cert-preview-btn {
        appearance: none;
        border: 1px solid rgba(15, 23, 42, 0.10);
        background: #FFFFFF;
        color: #334155;
        border-radius: 999px;
        padding: 2px 8.5px;
        font-family: inherit;
        font-size: 10.8px;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
      }
      .zff-cert-preview-btn:hover {
        border-color: #2563EB;
        color: #1D4ED8;
        background: #EFF6FF;
      }
      .zff-cert-verify-link {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        font-weight: 650;
        color: #2563EB;
        text-decoration: none;
        white-space: nowrap;
      }
      .zff-cert-verify-link:hover {
        text-decoration: underline;
      }

      /* Certificate Full-Resolution Lightbox Modal */
      .zff-cert-modal {
        position: fixed;
        inset: 0;
        z-index: 1200;
        background: rgba(15, 23, 42, 0.56);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .zff-cert-modal.is-open {
        display: flex;
      }
      .zff-cert-dialog {
        width: min(760px, 100%);
        background: #FFFFFF;
        border-radius: 22px;
        padding: 16px 18px 15px;
        box-shadow: 0 28px 70px rgba(15, 23, 42, 0.30), 0 0 0 1px rgba(255, 255, 255, 0.9);
      }
      .zff-cert-dialog-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 11px;
      }
      .zff-cert-dialog-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 17px;
        font-weight: 600;
        color: #0F172A;
        margin: 0;
      }
      .zff-cert-close-btn {
        appearance: none;
        border: 1px solid rgba(15, 23, 42, 0.10);
        background: #F8FAFC;
        color: #334155;
        border-radius: 999px;
        padding: 4px 11px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .zff-cert-close-btn:hover {
        background: #EFF6FF;
        color: #1D4ED8;
      }
      .zff-cert-dialog-frame {
        width: 100%;
        border-radius: 14px;
        overflow: hidden;
        background: #F1F5F9;
        border: 1px solid rgba(15, 23, 42, 0.08);
      }
      .zff-cert-dialog-frame img {
        width: 100%;
        height: auto;
        max-height: 68vh;
        object-fit: contain;
        display: block;
      }
      .zff-cert-dialog-foot {
        margin-top: 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 12px;
        color: #475569;
      }

      /* Bottom Interactive 5-Stage FDE Training & Production Architecture Sandbox */
      .zff-sandbox {
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.075);
        border-radius: 22px;
        padding: 20px 22px;
        box-shadow:
          0 14px 36px -18px rgba(15, 23, 42, 0.075),
          0 2px 6px rgba(15, 23, 42, 0.03),
          inset 0 1px 0 #FFFFFF;
      }

      .zff-sb-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px 16px;
        margin-bottom: 14px;
      }
      .zff-sb-title-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .zff-sb-title {
        font-family: var(--font-serif, 'Newsreader', Georgia, serif);
        font-size: 19px;
        font-weight: 600;
        color: #0F172A;
        margin: 0;
      }
      .zff-sb-sub {
        font-size: 12.3px;
        color: #475569;
        margin: 3px 0 0;
      }

      /* 5-Stage Stepper Rail */
      .zff-stage-rail-wrap {
        width: 100%;
        overflow-x: auto;
        scrollbar-width: none;
        -ms-overflow-style: none;
        margin-bottom: 16px;
      }
      .zff-stage-rail-wrap::-webkit-scrollbar {
        display: none;
      }
      .zff-stage-rail {
        position: relative;
        display: grid;
        grid-template-columns: repeat(5, minmax(168px, 1fr));
        gap: 6px;
        padding: 4px;
        border-radius: 14px;
        background: #EEF2F8;
        border: 1px solid rgba(15, 23, 42, 0.06);
      }
      .zff-stage-tab {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        border-radius: 10px;
        padding: 8px 10px;
        text-align: left;
        font-family: inherit;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        color: #475569;
        transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
      }
      .zff-stage-tab:hover {
        color: #0F172A;
        background: rgba(255, 255, 255, 0.55);
      }
      .zff-stage-tab[aria-selected="true"] {
        background: #FFFFFF;
        color: #0F172A;
        border-color: rgba(37, 99, 235, 0.22);
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.09);
      }
      .zff-stage-tab-lbl {
        font-size: 12.2px;
        font-weight: 620;
        white-space: nowrap;
      }
      .zff-stage-tab[aria-selected="true"] .zff-stage-tab-lbl {
        color: #1D4ED8;
      }
      .zff-stage-tab-dur {
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 600;
        padding: 1.5px 6px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.06);
        color: #475569;
        white-space: nowrap;
      }
      .zff-stage-tab[aria-selected="true"] .zff-stage-tab-dur {
        background: #EFF6FF;
        color: #1D4ED8;
      }

      /* Split Blueprint Stage: Left SVG Schematic (1.18fr) + Right Execution Spec (1fr) */
      .zff-sb-body {
        display: grid;
        grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
        gap: 16px;
        align-items: stretch;
      }

      .zff-svg-pane {
        background: linear-gradient(180deg, #F8FAFF 0%, #F2F6FD 100%);
        border: 1px solid rgba(37, 99, 235, 0.13);
        border-radius: 16px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
      }
      .zff-svg-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .zff-svg-caption {
        font-family: var(--font-mono, monospace);
        font-size: 10.5px;
        font-weight: 600;
        color: #1E3A8A;
        letter-spacing: 0.04em;
      }
      .zff-svg-wrap {
        width: 100%;
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .zff-svg-wrap svg {
        width: 100%;
        height: auto;
        max-height: 256px;
        display: block;
      }
      .zff-svg-foot {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px solid rgba(15, 23, 42, 0.065);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 11.3px;
        color: #475569;
      }

      /* Right Execution Spec Card */
      .zff-spec-pane {
        background: #FAFBFD;
        border: 1px solid rgba(15, 23, 42, 0.068);
        border-radius: 16px;
        padding: 15px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      .zff-spec-title {
        font-size: 15px;
        font-weight: 700;
        color: #0F172A;
        margin: 0;
        line-height: 1.35;
      }
      .zff-pain-box {
        padding: 8px 10px;
        border-radius: 10px;
        background: #EFF6FF;
        border: 1px solid rgba(37, 99, 235, 0.16);
        font-size: 11.8px;
        line-height: 1.52;
        color: #1E3A8A;
      }
      .zff-deliv-list {
        margin: 0;
        padding-left: 16px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 11.9px;
        line-height: 1.52;
        color: #334155;
      }
      .zff-gate-line {
        padding: 7px 10px;
        border-radius: 9px;
        background: #ECFDF5;
        border: 1px solid rgba(5, 150, 105, 0.18);
        font-size: 11.5px;
        line-height: 1.48;
        color: #065F46;
      }
      .zff-prompt-box {
        margin-top: auto;
        padding: 9px 11px;
        border-radius: 11px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.08);
      }
      .zff-prompt-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 4px;
      }
      .zff-prompt-lbl {
        font-family: var(--font-mono, monospace);
        font-size: 10.2px;
        font-weight: 600;
        color: #64748B;
      }
      .zff-copy-sop-btn {
        appearance: none;
        border: 1px solid rgba(37, 99, 235, 0.24);
        background: #EFF6FF;
        color: #1D4ED8;
        border-radius: 6px;
        padding: 2px 8px;
        font-family: inherit;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: background 140ms ease;
      }
      .zff-copy-sop-btn:hover {
        background: #DBEAFE;
      }
      .zff-prompt-code {
        font-size: 11.3px;
        line-height: 1.5;
        color: #334155;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      @media (max-width: 1180px) {
        .zff-certs-showcase {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .zff-cert-stack-box {
          grid-column: 1 / -1;
        }
      }
      @media (max-width: 1060px) {
        .zff-dossier-grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .zff-sb-body {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      @media (max-width: 720px) {
        .zff-certs-showcase {
          grid-template-columns: minmax(0, 1fr);
        }
        .zff-flagship-thumb {
          width: 104px;
          height: 78px;
        }
      }
      @media (max-width: 640px) {
        .zff-card,
        .zff-certs {
          padding: 14px 14px;
        }
        .zff-sandbox {
          padding: 15px 14px;
        }
        .zff-sb-title {
          font-size: 16.5px;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .zff-shell * {
          transition: none !important;
          animation: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== 5 Custom Architectural SVG Blueprints ==================== */
  function buildStageSvg(stageId) {
    if (stageId === 'env') {
      return `
        <svg viewBox="0 0 560 230" fill="none" aria-label="企业网络工程与跨客户端环境落盘架构图">
          <rect x="14" y="20" width="152" height="190" rx="14" fill="#FFFFFF" stroke="#CBD5E1"/>
          <text x="28" y="44" fill="#1E3A8A" font-size="11" font-weight="700">01 · 网络工程基建层</text>
          <rect x="26" y="56" width="128" height="38" rx="8" fill="#EFF6FF" stroke="#93C5FD"/>
          <text x="36" y="73" fill="#1D4ED8" font-size="11" font-weight="700">虚拟网卡 TUN 开启</text>
          <text x="36" y="87" fill="#475569" font-size="9.5">系统代理 OFF · 规则分流</text>
          <rect x="26" y="104" width="128" height="38" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
          <text x="36" y="121" fill="#0F172A" font-size="10.5" font-weight="600">DNS / WebRTC 防泄漏</text>
          <text x="36" y="135" fill="#64748B" font-size="9.5">dns-proxy-guard 链路核验</text>
          <rect x="26" y="152" width="128" height="44" rx="8" fill="#ECFDF5" stroke="#A7F3D0"/>
          <text x="36" y="170" fill="#047857" font-size="10.5" font-weight="700">跨芯片四端安装包</text>
          <text x="36" y="185" fill="#065F46" font-size="9.5">Win x64/ARM · Mac M/Intel</text>

          <path d="M166 115H204" stroke="#2563EB" stroke-width="2" stroke-dasharray="4 3"/>
          <polygon points="204,111 212,115 204,119" fill="#2563EB"/>

          <rect x="214" y="20" width="156" height="190" rx="14" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
          <text x="228" y="44" fill="#1E3A8A" font-size="11" font-weight="700">02 · 客户端无关适配层</text>
          <rect x="228" y="56" width="128" height="28" rx="7" fill="#EFF6FF"/>
          <text x="240" y="74" fill="#1D4ED8" font-size="10.5" font-weight="700">Codex / Claude Code</text>
          <rect x="228" y="90" width="128" height="28" rx="7" fill="#F8FAFC" stroke="#E2E8F0"/>
          <text x="240" y="108" fill="#0F172A" font-size="10.5" font-weight="600">WorkBuddy / 豆包客户端</text>
          <rect x="228" y="124" width="128" height="28" rx="7" fill="#F8FAFC" stroke="#E2E8F0"/>
          <text x="240" y="142" fill="#0F172A" font-size="10.5" font-weight="600">ZFilm Studio 协同台</text>
          <rect x="228" y="160" width="128" height="36" rx="7" fill="#FFFBEB" stroke="#FDE68A"/>
          <text x="238" y="176" fill="#92400E" font-size="10" font-weight="700">目录权限边界隔离</text>
          <text x="238" y="189" fill="#B45309" font-size="9">仅读写当前项目 · 零越权</text>

          <path d="M370 115H406" stroke="#059669" stroke-width="2"/>
          <polygon points="406,111 414,115 406,119" fill="#059669"/>

          <rect x="416" y="38" width="130" height="154" rx="14" fill="#FFFFFF" stroke="#6EE7B7" stroke-width="1.5"/>
          <text x="430" y="62" fill="#065F46" font-size="11" font-weight="700">03 · 落盘验收门禁</text>
          <rect x="428" y="76" width="106" height="46" rx="8" fill="#ECFDF5"/>
          <text x="437" y="95" fill="#047857" font-size="10.5" font-weight="700">00_环境检查.md</text>
          <text x="437" y="111" fill="#065F46" font-size="9.5">绝对路径实写核验 ✓</text>
          <rect x="428" y="132" width="106" height="44" rx="8" fill="#F8FAFC" stroke="#E2E8F0"/>
          <text x="437" y="150" fill="#0F172A" font-size="10" font-weight="600">双主创 Skill 装载</text>
          <text x="437" y="165" fill="#64748B" font-size="9.2">编剧 + 导演包就绪</text>
        </svg>
      `;
    }
    if (stageId === 'arch') {
      return `
        <svg viewBox="0 0 560 230" fill="none" aria-label="标准化九目录工程架构与双层光影规则挂载图">
          <rect x="14" y="18" width="176" height="194" rx="14" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
          <text x="28" y="42" fill="#1E3A8A" font-size="11" font-weight="700">标准项目工程树 (单一真源)</text>
          <rect x="26" y="52" width="152" height="26" rx="6" fill="#EFF6FF"/>
          <text x="35" y="69" fill="#1D4ED8" font-size="10.5" font-weight="700">00_总目录索引.md (总入口)</text>
          <text x="34" y="96" fill="#334155" font-size="10.2" font-weight="600">├─ 项目规则/ (总规则+光影)</text>
          <text x="34" y="116" fill="#334155" font-size="10.2" font-weight="600">├─ 剧本/ (采用稿 + 接续.md)</text>
          <text x="34" y="136" fill="#334155" font-size="10.2" font-weight="600">├─ 资产图/ (角色·场景A/B·道具)</text>
          <text x="34" y="156" fill="#334155" font-size="10.2" font-weight="600">├─ 提示词/ &amp; 视频/ (待验·采用)</text>
          <text x="34" y="176" fill="#334155" font-size="10.2" font-weight="600">└─ 制作台账/ &amp; 剪辑交接/</text>
          <text x="28" y="198" fill="#64748B" font-size="9.2">聊天做决定 · 文件留结果 · 索引找入口</text>

          <path d="M190 86H226" stroke="#2563EB" stroke-width="1.8"/>
          <path d="M190 156H226" stroke="#2563EB" stroke-width="1.8"/>

          <rect x="228" y="22" width="316" height="84" rx="13" fill="#FFFFFF" stroke="#CBD5E1"/>
          <text x="244" y="44" fill="#0F172A" font-size="11.5" font-weight="700">A · 《项目总规则.md》 — 范围与流程契约锁</text>
          <text x="244" y="64" fill="#475569" font-size="10.2">锁定画幅 (9:16/16:9) · 目标模型版本 · 逐字台词与剧情保护项</text>
          <text x="244" y="83" fill="#1D4ED8" font-size="10.2" font-weight="600">角色固定声线 · 命名规范 · 负责人/验收人 · 两段一交付纪律</text>

          <rect x="228" y="118" width="316" height="94" rx="13" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
          <text x="244" y="140" fill="#1E3A8A" font-size="11.5" font-weight="700">B · 《项目光影运镜规则.md》 — 三基线单选挂载</text>
          <rect x="242" y="152" width="88" height="44" rx="8" fill="#F8FAFC" stroke="#CBD5E1"/>
          <text x="256" y="170" fill="#0F172A" font-size="10.2" font-weight="700">女频关系基线</text>
          <text x="252" y="185" fill="#64748B" font-size="9">互动呈现·眼神对位</text>
          <rect x="340" y="152" width="90" height="44" rx="8" fill="#EFF6FF" stroke="#60A5FA"/>
          <text x="355" y="170" fill="#1D4ED8" font-size="10.2" font-weight="700">对白调度基线</text>
          <text x="350" y="185" fill="#1E40AF" font-size="9">停顿反应·稳机位</text>
          <rect x="440" y="152" width="90" height="44" rx="8" fill="#F8FAFC" stroke="#CBD5E1"/>
          <text x="455" y="170" fill="#0F172A" font-size="10.2" font-weight="700">电影叙事基线</text>
          <text x="450" y="185" fill="#64748B" font-size="9">暗部层次·动机推镜</text>
        </svg>
      `;
    }
    if (stageId === 'asset') {
      return `
        <svg viewBox="0 0 560 230" fill="none" aria-label="场景文生优先与真实A图约束反打B图决策树">
          <rect x="16" y="82" width="112" height="64" rx="12" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.5"/>
          <text x="30" y="108" fill="#1E3A8A" font-size="11" font-weight="700">剧本场景拆分</text>
          <text x="28" y="126" fill="#475569" font-size="9.8">是否跨请求复用？</text>

          <path d="M128 96L176 54" stroke="#059669" stroke-width="1.8"/>
          <path d="M128 130L176 162" stroke="#2563EB" stroke-width="1.8"/>

          <rect x="178" y="22" width="172" height="66" rx="12" fill="#ECFDF5" stroke="#6EE7B7" stroke-width="1.4"/>
          <text x="192" y="45" fill="#065F46" font-size="11" font-weight="700">否 → 文字直生视频 (省 60% 生图)</text>
          <text x="192" y="63" fill="#047857" font-size="9.8">短暂过场 / 一次性反打直接写清</text>
          <text x="192" y="77" fill="#047857" font-size="9.8">门窗材质与光源，零缺图卡顿</text>

          <rect x="178" y="124" width="168" height="84" rx="12" fill="#FFFFFF" stroke="#60A5FA" stroke-width="1.4"/>
          <text x="192" y="147" fill="#1D4ED8" font-size="11" font-weight="700">是 → 先锁定真实空间 A 图</text>
          <text x="192" y="165" fill="#334155" font-size="9.8">LOC01_场景_A_v001.png</text>
          <text x="192" y="181" fill="#64748B" font-size="9.5">审定尺度、家具、主光方向后</text>
          <text x="192" y="195" fill="#1E3A8A" font-size="9.5" font-weight="600">负责人标记「已采用」</text>

          <path d="M346 166H386" stroke="#2563EB" stroke-width="1.8"/>
          <polygon points="386,162 394,166 386,170" fill="#2563EB"/>

          <rect x="396" y="22" width="148" height="72" rx="12" fill="#FFFFFF" stroke="#CBD5E1"/>
          <text x="410" y="45" fill="#0F172A" font-size="10.8" font-weight="700">生图通道完全解耦</text>
          <text x="410" y="63" fill="#475569" font-size="9.6">直连 API 或导出标准提示词</text>
          <text x="410" y="78" fill="#64748B" font-size="9.6">员工自选平台出图回收核验</text>

          <rect x="396" y="114" width="148" height="96" rx="12" fill="#EFF6FF" stroke="#3B82F6" stroke-width="1.5"/>
          <text x="408" y="137" fill="#1E3A8A" font-size="10.8" font-weight="700">真实 A 图约束反打 B 图</text>
          <text x="408" y="155" fill="#1D4ED8" font-size="9.6">仅当反打跨段复用时补 B</text>
          <text x="408" y="171" fill="#334155" font-size="9.5">以真实 A 图反推同空间 B 图</text>
          <text x="408" y="189" fill="#047857" font-size="9.5" font-weight="700">✓ 根治盲抽两间不同房间</text>
        </svg>
      `;
    }
    if (stageId === 'batch') {
      return `
        <svg viewBox="0 0 560 230" fill="none" aria-label="双Skill两段式编译与五要素单变量窄修图">
          <rect x="14" y="20" width="532" height="62" rx="12" fill="#FFFFFF" stroke="#CBD5E1"/>
          <text x="28" y="42" fill="#0F172A" font-size="11" font-weight="700">全局分段总索引规划 (全集容量 / 衔接预排，但严禁后台提前写完未来段)</text>
          <rect x="28" y="50" width="98" height="22" rx="6" fill="#2563EB"/>
          <text x="41" y="65" fill="#FFFFFF" font-size="10" font-weight="700">段 01 · 当前编译</text>
          <rect x="134" y="50" width="98" height="22" rx="6" fill="#2563EB"/>
          <text x="147" y="65" fill="#FFFFFF" font-size="10" font-weight="700">段 02 · 当前编译</text>
          <rect x="240" y="50" width="92" height="22" rx="6" fill="#F1F5F9" stroke="#CBD5E1"/>
          <text x="255" y="65" fill="#64748B" font-size="10">段 03 · 待编译</text>
          <rect x="340" y="50" width="92" height="22" rx="6" fill="#F1F5F9" stroke="#CBD5E1"/>
          <text x="355" y="65" fill="#64748B" font-size="10">段 04 · 待编译</text>
          <rect x="440" y="50" width="92" height="22" rx="6" fill="#F1F5F9" stroke="#CBD5E1"/>
          <text x="455" y="65" fill="#64748B" font-size="10">段 05..N 锁定</text>

          <rect x="14" y="98" width="248" height="112" rx="13" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
          <text x="28" y="121" fill="#1E3A8A" font-size="11" font-weight="700">双主创 Skill 独立五栏 .md 交付</text>
          <text x="28" y="141" fill="#334155" font-size="10">1. 角色/场景/素材锁定 (严禁写“同上”)</text>
          <text x="28" y="158" fill="#334155" font-size="10">2. 基础风格 &amp; 3. 运镜与 CUT 时间轴</text>
          <text x="28" y="175" fill="#334155" font-size="10">4. 声音设计 &amp; 5. 画面物理限制</text>
          <text x="28" y="195" fill="#1D4ED8" font-size="9.6" font-weight="600">微表演链：接收 → 意图 → 可见反应 → 余态</text>

          <path d="M262 154H294" stroke="#2563EB" stroke-width="2"/>
          <polygon points="294,150 302,154 294,158" fill="#2563EB"/>

          <rect x="304" y="98" width="242" height="112" rx="13" fill="#EFF6FF" stroke="#3B82F6" stroke-width="1.5"/>
          <text x="318" y="121" fill="#1E3A8A" font-size="11" font-weight="700">五要素单变量窄修 (Delta Lock)</text>
          <text x="318" y="141" fill="#0F172A" font-size="10" font-weight="600">① 基线版本 + ② 精确段号 / CUT / 秒数</text>
          <text x="318" y="158" fill="#0F172A" font-size="10" font-weight="600">③ 可见问题证据 + ④ 单一修改目标</text>
          <rect x="318" y="168" width="214" height="30" rx="7" fill="#ECFDF5" stroke="#6EE7B7"/>
          <text x="328" y="187" fill="#065F46" font-size="10" font-weight="700">⑤ 保护项锁死：台词/光比/骨相零误伤</text>
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 560 230" fill="none" aria-label="飞书1-Base四张逻辑表协同与两段并行交剪辑架构图">
        <rect x="14" y="18" width="256" height="194" rx="14" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
        <text x="28" y="42" fill="#1E3A8A" font-size="11.2" font-weight="700">飞书多维表 · 1 Base × 4 逻辑表同源库</text>
        <rect x="28" y="54" width="108" height="58" rx="9" fill="#EFF6FF" stroke="#93C5FD"/>
        <text x="38" y="75" fill="#1D4ED8" font-size="10.5" font-weight="700">01 项目总览表</text>
        <text x="38" y="92" fill="#475569" font-size="9.2">总索引 · 规则入口</text>
        <rect x="146" y="54" width="110" height="58" rx="9" fill="#F8FAFC" stroke="#CBD5E1"/>
        <text x="156" y="75" fill="#0F172A" font-size="10.5" font-weight="700">02 剧本交付表</text>
        <text x="156" y="92" fill="#475569" font-size="9.2">真实 .md 附件与版本</text>
        <rect x="28" y="122" width="108" height="58" rx="9" fill="#F8FAFC" stroke="#CBD5E1"/>
        <text x="38" y="143" fill="#0F172A" font-size="10.5" font-weight="700">03 共用资产库</text>
        <text x="38" y="160" fill="#475569" font-size="9.2">角色/场景A·B/道具号</text>
        <rect x="146" y="122" width="110" height="58" rx="9" fill="#ECFDF5" stroke="#6EE7B7"/>
        <text x="156" y="143" fill="#065F46" font-size="10.5" font-weight="700">04 段落交付表</text>
        <text x="156" y="160" fill="#047857" font-size="9.2">五栏 .md + 采用成片</text>
        <text x="28" y="198" fill="#1E3A8A" font-size="9.4" font-weight="600">单一发布者顺序写 + 新建修订留旧片 + 读回校验</text>

        <path d="M270 115H308" stroke="#059669" stroke-width="2"/>
        <polygon points="308,111 316,115 308,119" fill="#059669"/>

        <rect x="318" y="20" width="228" height="88" rx="13" fill="#ECFDF5" stroke="#6EE7B7" stroke-width="1.4"/>
        <text x="332" y="44" fill="#065F46" font-size="11" font-weight="700">每 2 段即时交剪辑 (零废片盲猜)</text>
        <text x="332" y="64" fill="#047857" font-size="10">附采用视频版本、入出点、末段真实尾态</text>
        <text x="332" y="82" fill="#065F46" font-size="10" font-weight="600">后期剪辑台立即拼接 01-02 段 ↗</text>

        <rect x="318" y="122" width="228" height="90" rx="13" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4"/>
        <text x="332" y="146" fill="#1E3A8A" font-size="11" font-weight="700">制作组同步并行推进下一批</text>
        <text x="332" y="166" fill="#334155" font-size="10">依据 02 段真实视频尾态续接 03-04 段</text>
        <text x="332" y="186" fill="#2563EB" font-size="10" font-weight="700">120 分钟实训达成全组同标准并行量产</text>
      </svg>
    `;
  }

  /* ==================== Mount Component ==================== */
  function mountZFilmFdeResume(rootSelector = '#zfFdeResumeRoot') {
    if (typeof document === 'undefined') return null;
    injectStyles();
    const root = typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;
    if (!root) return null;

    let activeDomainKey = 'se';
    let activeStageIdx = 0;
    let activeStackPos = 0; // 0..2 among stacked badges (OFFICIAL_CERTS indices 2, 3, 4)
    let activeModalCertIdx = 0;

    const flagshipCerts = OFFICIAL_CERTS.slice(0, 2);
    const stackedCerts = OFFICIAL_CERTS.slice(2);

    root.innerHTML = `
      <div class="zff-shell">
        <!-- Top Row: 3-Column Personal Pedigree, Concise Industry Proof & FDE Positioning -->
        <div class="zff-dossier-grid">
          <!-- Card 1: Academic & Dual-Engineering Pedigree -->
          <article class="zff-card">
            <div class="zff-card-top">
              <span class="zff-kicker">01 · Academic &amp; Engineering</span>
              <span class="zff-badge">科班双工底座</span>
            </div>
            <h3 class="zff-card-title">福建师范大学 · 数字媒体技术（本科）</h3>
            <div class="zff-domain-list" data-ref="domainList"></div>
            <div class="zff-domain-note" data-ref="domainNote"></div>
          </article>

          <!-- Card 2: Concise Entrepreneurship & Live-Action Industry Proof -->
          <article class="zff-card">
            <div class="zff-card-top">
              <span class="zff-kicker">02 · Venture &amp; Track Record</span>
              <span class="zff-badge zff-badge--emerald">创业背书 · 履历存证</span>
            </div>
            <h3 class="zff-card-title">创业背景与早期实拍履历证明</h3>
            <div class="zff-endorse-list">
              <div class="zff-endorse-item">
                <strong>福州市首张外籍青年创业居留许可 · 蚍蜉片场联合创始人</strong>
                <p>2022 年获《中国日报》、央广网、东南网公开报道；联合创立<strong>福州蚍蜉片场</strong>（数千㎡多实景基地），具真实公司创立与团队经营阅历。</p>
              </div>
              <div class="zff-endorse-item">
                <strong>早期商业实拍履历（仅作一线剧组经验存证）</strong>
                <p>曾参与腾讯（和平精英/英雄联盟）、莉莉丝海外（万国觉醒/剑与远征）、圣戈班、福建文旅等实拍制片（合作导演朱敏川、曲宽，含飞来飞去影视制片经历）。<a class="zff-inline-link" href="https://www.xinpianchang.com/u11257154" target="_blank" rel="noopener noreferrer">新片场存证 ↗</a></p>
              </div>
              <div class="zff-endorse-item">
                <strong>主力聚焦：千万播放 AIGC 导演与 19 仓开源系统</strong>
                <p>抖音 @晚上睡不赵 原创 AI 剧集《阿辉·哑月》单集破 <strong>1,026 万播放</strong>（138.9 万获赞），将影视剧组经验彻底工程化为 18 套开源 Skill 与多模工作台。</p>
              </div>
            </div>
          </article>

          <!-- Card 3: Dual-Certified Engineer (OpenAI Codex & Anthropic Claude), FDE & Project Architect -->
          <article class="zff-card">
            <div class="zff-card-top">
              <span class="zff-kicker">03 · Dual-Certified FDE</span>
              <span class="zff-badge">双厂认证 · 驻场赋能</span>
            </div>
            <h3 class="zff-card-title">Codex &amp; Claude 双认证 × FDE 架构师</h3>
            <p class="zff-fde-prose">
              同时持有 <strong>OpenAI Codex 与 Anthropic Claude 四项官方认证</strong>，拒绝空谈概念的 PPT 培训——以 <strong>FDE（前沿部署工程师）+ 项目架构师</strong> 身份直接驻场企业一线：从底层网络工程（TUN 分流与防漏网关）、跨客户端权限部署（Codex / Claude Code / WorkBuddy / 豆包 / ZFilm），到双 Skill 装载与飞书 1-Base 四表协同，帮团队落地<strong>可局部返修、可并行量产</strong>的 AI 视频工业管线。
            </p>
            <div class="zff-fde-matrix">
              <div class="zff-fde-stat">
                <div class="zff-fde-stat-v">120 分钟</div>
                <div class="zff-fde-stat-k">零基础新员工实训上手</div>
              </div>
              <div class="zff-fde-stat">
                <div class="zff-fde-stat-v">1 Base × 4 表</div>
                <div class="zff-fde-stat-k">飞书防覆盖协同架构</div>
              </div>
              <div class="zff-fde-stat">
                <div class="zff-fde-stat-v">2 段 / 批次</div>
                <div class="zff-fde-stat-k">制片与剪辑并行交接</div>
              </div>
              <div class="zff-fde-stat">
                <div class="zff-fde-stat-v">5 项官方认证</div>
                <div class="zff-fde-stat-k">Codex &amp; Claude API 双核</div>
              </div>
            </div>
          </article>
        </div>

        <!-- Dual-Flagship (OpenAI Codex + Building with the Claude API) + Tactile 3-Card Layered Stack -->
        <div class="zff-certs">
          <div class="zff-certs-head">
            <div class="zff-certs-title-row">
              <svg class="zff-claude-ico" style="color:#059669;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9"/>
                <path d="m8.6 12.3 2.3 2.3 4.6-4.8"/>
              </svg>
              <h3 class="zff-certs-title">OpenAI Codex × Anthropic Claude API 双核心官方认证工程师</h3>
              <span class="zff-badge zff-badge--emerald">2 Flagship + 3 Stacked · 5 Badges Verified</span>
            </div>
            <span class="zff-certs-meta">AWARDED TO MARIO ZHAO FAN · OPENAI ACADEMY &amp; CLAUDE ACADEMY (DEC 2026)</span>
          </div>

          <div class="zff-certs-showcase">
            ${flagshipCerts.map((c, idx) => `
              <div class="zff-cert-flagship" style="background:${c.cardBg};border-color:${c.cardBorder};">
                <button type="button" class="zff-flagship-thumb" data-cert-idx="${idx}" aria-label="放大预览 ${esc(c.fullTitle)} 官方证书">
                  <img src="${esc(c.img)}" width="360" height="270" loading="eager" decoding="async" alt="${esc(c.fullTitle)} - Mario Zhao Fan" />
                </button>
                <div class="zff-flagship-body">
                  <div class="zff-flagship-kicker-row">
                    <span class="zff-cert-vendor" style="color:${esc(c.vendorColor)};">${esc(c.vendor)}</span>
                    <span class="zff-rank-pill">${esc(c.rankTag)}</span>
                  </div>
                  <div class="zff-flagship-title" title="${esc(c.fullTitle)}">${esc(c.shortTitle)}</div>
                  <div class="zff-flagship-desc">${esc(c.zhRole)}</div>
                  <div class="zff-cert-actions">
                    <button type="button" class="zff-cert-preview-btn" data-cert-idx="${idx}">查看原件</button>
                    <a class="zff-cert-verify-link" href="${esc(c.verifyUrl)}" target="_blank" rel="noopener noreferrer">${esc(c.verifyLabel)}</a>
                  </div>
                </div>
              </div>
            `).join('')}

            <!-- Right 3rd Column: Tactile 3-Card Layered Stack for Secondary Badges -->
            <div class="zff-cert-stack-box">
              <div class="zff-stack-visual" data-cycle-stack="1" title="点击切换层叠的其余 3 项专项认证">
                ${stackedCerts.map((c, sIdx) => `
                  <div class="zff-stack-layer" data-stack-card="${sIdx}" data-depth="${sIdx}">
                    <img src="${esc(c.img)}" width="280" height="205" loading="eager" decoding="async" alt="${esc(c.fullTitle)}" />
                  </div>
                `).join('')}
              </div>
              <div class="zff-stack-info">
                <div class="zff-stack-head">
                  <span class="zff-stack-tag">+3 专项认证层叠</span>
                  <div class="zff-stack-pills" role="tablist" aria-label="切换其余三项 Claude 官方认证">
                    ${stackedCerts.map((c, sIdx) => `
                      <button type="button" role="tab" class="zff-stack-pill" data-stack-pick="${sIdx}" aria-selected="${sIdx === 0 ? 'true' : 'false'}">${esc(c.pillLabel)}</button>
                    `).join('')}
                  </div>
                </div>
                <div class="zff-cert-name" data-ref="stackTitle"></div>
                <div class="zff-cert-role" data-ref="stackRole"></div>
                <div class="zff-cert-actions">
                  <button type="button" class="zff-cert-preview-btn" data-ref="stackPreviewBtn" data-cert-idx="2">查看原件</button>
                  <a class="zff-cert-verify-link" data-ref="stackVerifyLink" href="#" target="_blank" rel="noopener noreferrer">官网验真 ↗</a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Row: Interactive 5-Stage Enterprise Skill-Driven AI Video Training & Architecture Blueprint -->
        <div class="zff-sandbox">
          <div class="zff-sb-head">
            <div>
              <div class="zff-sb-title-row">
                <h3 class="zff-sb-title">基于 Skill 的企业 AI 视频工业化实训与部署架构沙盘</h3>
                <span class="zff-badge zff-badge--emerald">120 分钟标准驻场 SOP · 五阶闭环</span>
              </div>
              <p class="zff-sb-sub">点选下方任意实训阶段，检视 FDE 驻场工程架构图、解决痛点、验收门禁与可复制企业带教口令</p>
            </div>
            <a class="pill-btn nav-cta" href="#contact">
              <span>预约企业内训 / FDE 架构合作</span>
            </a>
          </div>

          <div class="zff-stage-rail-wrap">
            <div class="zff-stage-rail" role="tablist" aria-label="企业 AI 视频制作 120 分钟实训五阶段" data-ref="stageRail"></div>
          </div>

          <div class="zff-sb-body">
            <div class="zff-svg-pane">
              <div class="zff-svg-top">
                <span class="zff-svg-caption" data-ref="svgCaption"></span>
                <span class="zff-badge" data-ref="svgDuration"></span>
              </div>
              <div class="zff-svg-wrap" data-ref="svgWrap"></div>
              <div class="zff-svg-foot">
                <span>客户端自由选择 · 制作标准全组统一 · 聊天做决定 / 文件留结果 / 索引找入口</span>
                <a href="#skills" style="color:#2563EB;font-weight:600;">查看配套 18 套开源 Skill ↓</a>
              </div>
            </div>

            <div class="zff-spec-pane" data-ref="specPane"></div>
          </div>
        </div>

        <!-- Lightbox Modal for Full-Resolution Official Certificate Inspection (All 5 Badges) -->
        <div class="zff-cert-modal" data-ref="certModal" role="dialog" aria-modal="true" aria-label="官方认证证书原件预览">
          <div class="zff-cert-dialog">
            <div class="zff-cert-dialog-top">
              <h4 class="zff-cert-dialog-title" data-ref="certModalTitle">Official Credential</h4>
              <div class="zff-modal-nav">
                <button type="button" class="zff-cert-close-btn" data-modal-step="-1" aria-label="上一张证书">←</button>
                <span class="zff-modal-idx" data-ref="certModalIdx">01 / 05</span>
                <button type="button" class="zff-cert-close-btn" data-modal-step="1" aria-label="下一张证书">→</button>
                <button type="button" class="zff-cert-close-btn" data-close-cert="1">关闭 ESC</button>
              </div>
            </div>
            <div class="zff-cert-dialog-frame">
              <img data-ref="certModalImg" src="" alt="Claude Academy Official Certificate" />
            </div>
            <div class="zff-cert-dialog-foot">
              <span data-ref="certModalMeta">Presented to MARIO ZHAO FAN · Issued Dec 26, 2026</span>
              <a class="pill-btn primary nav-cta" data-ref="certModalVerify" href="https://academy.claude.com" target="_blank" rel="noopener noreferrer">
                <span>前往 Claude Academy 官网验真 ↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;

    const refs = {
      domainList: root.querySelector('[data-ref="domainList"]'),
      domainNote: root.querySelector('[data-ref="domainNote"]'),
      stageRail: root.querySelector('[data-ref="stageRail"]'),
      svgCaption: root.querySelector('[data-ref="svgCaption"]'),
      svgDuration: root.querySelector('[data-ref="svgDuration"]'),
      svgWrap: root.querySelector('[data-ref="svgWrap"]'),
      specPane: root.querySelector('[data-ref="specPane"]'),
      certModal: root.querySelector('[data-ref="certModal"]'),
      certModalTitle: root.querySelector('[data-ref="certModalTitle"]'),
      certModalIdx: root.querySelector('[data-ref="certModalIdx"]'),
      certModalImg: root.querySelector('[data-ref="certModalImg"]'),
      certModalMeta: root.querySelector('[data-ref="certModalMeta"]'),
      certModalVerify: root.querySelector('[data-ref="certModalVerify"]'),
      stackTitle: root.querySelector('[data-ref="stackTitle"]'),
      stackRole: root.querySelector('[data-ref="stackRole"]'),
      stackPreviewBtn: root.querySelector('[data-ref="stackPreviewBtn"]'),
      stackVerifyLink: root.querySelector('[data-ref="stackVerifyLink"]')
    };

    function renderStackedDeck() {
      const n = stackedCerts.length;
      const curPos = ((activeStackPos % n) + n) % n;
      activeStackPos = curPos;
      const cur = stackedCerts[curPos];
      const globalIdx = 2 + curPos;

      root.querySelectorAll('[data-stack-card]').forEach((el) => {
        const sIdx = Number(el.getAttribute('data-stack-card'));
        const depth = ((sIdx - curPos) % n + n) % n;
        el.setAttribute('data-depth', String(depth));
      });
      root.querySelectorAll('[data-stack-pick]').forEach((btn) => {
        const sIdx = Number(btn.getAttribute('data-stack-pick'));
        btn.setAttribute('aria-selected', sIdx === curPos ? 'true' : 'false');
      });

      if (refs.stackTitle) {
        refs.stackTitle.textContent = cur.shortTitle;
        refs.stackTitle.title = cur.fullTitle;
      }
      if (refs.stackRole) refs.stackRole.textContent = cur.zhRole;
      if (refs.stackPreviewBtn) refs.stackPreviewBtn.setAttribute('data-cert-idx', String(globalIdx));
      if (refs.stackVerifyLink) refs.stackVerifyLink.href = cur.verifyUrl;
    }

    function openCertModal(idx) {
      const total = OFFICIAL_CERTS.length;
      const norm = ((idx % total) + total) % total;
      activeModalCertIdx = norm;
      const c = OFFICIAL_CERTS[norm];
      if (!c || !refs.certModal) return;
      refs.certModalTitle.textContent = `${c.fullTitle}`;
      if (refs.certModalIdx) {
        refs.certModalIdx.textContent = `${String(norm + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
      }
      refs.certModalImg.src = c.img;
      refs.certModalImg.alt = `${c.fullTitle} — MARIO ZHAO FAN`;
      refs.certModalMeta.textContent = c.metaLine;
      refs.certModalVerify.href = c.verifyUrl;
      const span = refs.certModalVerify.querySelector('span');
      if (span) span.textContent = c.modalCta;
      refs.certModal.classList.add('is-open');
    }
    window.zfOpenCertModal = openCertModal;

    function closeCertModal() {
      if (refs.certModal) refs.certModal.classList.remove('is-open');
    }

    function renderDomains() {
      const cur = PEDIGREE_DOMAINS.find((d) => d.key === activeDomainKey) || PEDIGREE_DOMAINS[0];
      refs.domainList.innerHTML = PEDIGREE_DOMAINS.map((d) => `
        <button
          type="button"
          class="zff-domain-btn"
          data-domain-key="${esc(d.key)}"
          data-active="${d.key === cur.key ? '1' : '0'}"
        >
          <span class="zff-domain-head">
            <span class="zff-domain-name">${esc(d.label)}</span>
            <span class="zff-domain-tag">${esc(d.tag)}</span>
          </span>
          <span class="zff-domain-track"><span class="zff-domain-fill" style="width:${d.pct}%;"></span></span>
        </button>
      `).join('');
      refs.domainNote.textContent = cur.detail;
    }

    function renderSandboxStage() {
      const st = FDE_STAGES[clamp(activeStageIdx, 0, FDE_STAGES.length - 1)];
      refs.stageRail.innerHTML = FDE_STAGES.map((item, idx) => `
        <button
          type="button"
          role="tab"
          class="zff-stage-tab"
          data-stage-idx="${idx}"
          aria-selected="${idx === activeStageIdx ? 'true' : 'false'}"
        >
          <span class="zff-stage-tab-lbl">${esc(item.shortTitle)}</span>
          <span class="zff-stage-tab-dur">${esc(item.duration)}</span>
        </button>
      `).join('');

      refs.svgCaption.textContent = `ARCHITECTURE BLUEPRINT · ${st.pillar.toUpperCase()}`;
      refs.svgDuration.textContent = `实训课时 ${st.duration}`;
      refs.svgWrap.innerHTML = buildStageSvg(st.id);

      refs.specPane.innerHTML = `
        <h4 class="zff-spec-title">${esc(st.fullTitle)}</h4>
        <div class="zff-pain-box"><strong>根治痛点：</strong>${esc(st.painPoint)}</div>
        <ul class="zff-deliv-list">
          ${st.deliverables.map((line) => `<li>${esc(line)}</li>`).join('')}
        </ul>
        <div class="zff-gate-line"><strong>✓ 验收门禁：</strong>${esc(st.gate)}</div>
        <div class="zff-prompt-box">
          <div class="zff-prompt-head">
            <span class="zff-prompt-lbl">${esc(st.promptTitle)}</span>
            <button type="button" class="zff-copy-sop-btn" data-copy-sop="1">复制实训口令</button>
          </div>
          <div class="zff-prompt-code">${esc(st.promptText)}</div>
        </div>
      `;
    }

    root.addEventListener('click', (e) => {
      if (refs.certModal && e.target === refs.certModal) {
        closeCertModal();
        return;
      }

      const cycleEl = e.target.closest('[data-cycle-stack]');
      if (cycleEl && root.contains(cycleEl)) {
        activeStackPos = (activeStackPos + 1) % stackedCerts.length;
        renderStackedDeck();
        return;
      }

      const btn = e.target.closest('button');
      if (!btn || !root.contains(btn)) return;

      if (btn.dataset.closeCert) {
        closeCertModal();
        return;
      }

      if (btn.dataset.modalStep) {
        openCertModal(activeModalCertIdx + Number(btn.dataset.modalStep));
        return;
      }

      if (btn.dataset.stackPick !== undefined) {
        activeStackPos = Number(btn.dataset.stackPick);
        renderStackedDeck();
        return;
      }

      if (btn.dataset.certIdx !== undefined) {
        openCertModal(Number(btn.dataset.certIdx));
        return;
      }

      if (btn.dataset.domainKey) {
        activeDomainKey = btn.dataset.domainKey;
        renderDomains();
        return;
      }

      if (btn.dataset.stageIdx !== undefined) {
        activeStageIdx = clamp(Number(btn.dataset.stageIdx), 0, FDE_STAGES.length - 1);
        renderSandboxStage();
        return;
      }

      if (btn.dataset.copySop) {
        const st = FDE_STAGES[clamp(activeStageIdx, 0, FDE_STAGES.length - 1)];
        if (typeof window.zfCopyText === 'function') {
          window.zfCopyText(st.promptText, btn);
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(st.promptText).catch(() => {});
        }
        const orig = btn.textContent;
        btn.textContent = '已复制 ✓';
        setTimeout(() => { btn.textContent = orig; }, 1500);
      }
    });

    root.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const domBtn = e.target.closest('[data-domain-key]');
      if (domBtn && root.contains(domBtn) && domBtn.dataset.domainKey !== activeDomainKey) {
        activeDomainKey = domBtn.dataset.domainKey;
        renderDomains();
        return;
      }
      const stackBtn = e.target.closest('[data-stack-pick]');
      if (stackBtn && root.contains(stackBtn)) {
        const nextPos = Number(stackBtn.dataset.stackPick);
        if (nextPos !== activeStackPos) {
          activeStackPos = nextPos;
          renderStackedDeck();
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!refs.certModal || !refs.certModal.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        closeCertModal();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        openCertModal(activeModalCertIdx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        openCertModal(activeModalCertIdx - 1);
      }
    });

    renderDomains();
    renderStackedDeck();
    renderSandboxStage();
    return { root };
  }

  window.mountZFilmFdeResume = mountZFilmFdeResume;

  function autoMount() {
    if (typeof document !== 'undefined' && document.querySelector('#zfFdeResumeRoot')) {
      mountZFilmFdeResume('#zfFdeResumeRoot');
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoMount, { once: true });
    } else {
      autoMount();
    }
  }
})();
