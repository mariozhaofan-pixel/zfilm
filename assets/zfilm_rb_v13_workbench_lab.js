/*!
 * ZFilm v13.0 — Section 02 Playable Interactive Workbench Sandbox
 * Authentic Vanilla ES6 port of ReactBits Stepper + AgentRelay + RewriteDiff
 * Unified Daylight Porcelain aesthetic · Zero dependencies · Zero idle loops · 144 FPS
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-workbench-lab-css';

  const SPRING_LINEAR =
    'linear(0, 0.0603, 0.2033, 0.3821, 0.5633, 0.7258, 0.8584, 0.9574, 1.0242, 1.0634, 1.0809, 1.0828, 1.0747, 1.0613, 1.046, 1.0313, 1.0186, 1.0085, 1.0012, 0.9965, 0.994, 0.9931, 0.9933, 0.9941, 0.9953, 0.9966, 0.9978, 0.9988, 1)';
  const SETTLE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const PULSE_SEGMENTS = [0.36, 0.22, 0.11, 0.04];

  function getSpringTiming() {
    if (
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('transition-timing-function', 'linear(0, 1)')
    ) {
      return SPRING_LINEAR;
    }
    return 'cubic-bezier(0.34, 1.4, 0.64, 1)';
  }

  function isReducedMotion() {
    return Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  // 4 AgentRelay Optical Router Nodes (rendered in exact canonical order 1..4)
  const AGENTS = [
    {
      id: 'astra-director',
      name: 'Astra 6.3 · 主编导',
      task: '五栏分镜与物理机位 · /v1/responses',
      color: '#2563EB',
      stageIndex: 1,
      iconSvg:
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3v5.8M19.8 7.5l-5 2.9M19.8 16.5l-5-2.9M12 21v-5.8M4.2 16.5l5-2.9M4.2 7.5l5 2.9"/></svg>'
    },
    {
      id: 'opus-roundtable',
      name: 'Opus 5.5 · 联席圆桌',
      task: 'FTR 潜台词博弈与表演试戏',
      color: '#1E3A8A',
      stageIndex: 0,
      iconSvg:
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v1a4.5 4.5 0 0 1-4.5 4.5H8l-3.2 2.4V13A4.5 4.5 0 0 1 4 9.5z"/><path d="M15.5 10.5H16a4 4 0 0 1 4 4v.8a3.8 3.8 0 0 1-1.6 3.1V20l-2.6-1.7h-2.3a4 4 0 0 1-3.7-2.5"/></svg>'
    },
    {
      id: 'cv-identity-lock',
      name: '6-Layer CV · 视觉锁',
      task: '三格定妆板正面小头自动遮挡',
      color: '#0369A1',
      stageIndex: 2,
      iconSvg:
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M10 4v16M10 12h11"/><circle cx="6.5" cy="9.2" r="1.4"/><path d="M4.8 14.2c.5-1.1 2.9-1.1 3.4 0"/></svg>'
    },
    {
      id: 'gpt54-fast-audit',
      name: 'GPT-5.4 · 日免速审',
      task: '1,100万/日 免费规则校验与维基同步',
      color: '#0F766E',
      stageIndex: 3,
      iconSvg:
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3.2v5.4c0 4.6-2.9 7.9-7 9.4-4.1-1.5-7-4.8-7-9.4V6.2L12 3z"/><path d="m8.8 12.2 2.2 2.2 4.4-4.5"/></svg>'
    }
  ];

  // 4 Synced Pipeline Stages + Playable Film Narrow-Edit Scenarios
  const STAGES = [
    {
      stepNum: '01',
      stepTitle: '01 潜台词与剧作反转',
      agentId: 'opus-roundtable',
      scenarioCode: 'SCENARIO 01',
      scenarioTitle: 'FTR 潜台词窄修',
      invariantLock: '已锁定不变量：35mm 暖钨丝台灯光比 · 门框逆光站位与雨声底噪',
      telemetry: {
        latency: 'TTFT 182ms · 双席试戏直出',
        cache: '5m 共享前缀缓存 · 命中 86%',
        lock: '场次光比锁定 · 仅覆写动作台词'
      },
      original:
        '[场 07 · 旅馆前台 · 夜] 35mm 暖钨丝台灯斜照木纹桌面，林晚站在柜台侧影里，“你别走，再给我一次机会”——周野停在门框逆光处，窗外雨声低沉持续。',
      suggestion:
        '[场 07 · 旅馆前台 · 夜] 35mm 暖钨丝台灯斜照木纹桌面，林晚站在柜台侧影里，“把旅馆黄铜钥匙推回桌面半寸，指尖抵住木纹裂口停顿两秒，没有抬头”——周野停在门框逆光处，窗外雨声低沉持续。'
    },
    {
      stepNum: '02',
      stepTitle: '02 双模圆桌五栏分镜',
      agentId: 'astra-director',
      scenarioCode: 'SCENARIO 02',
      scenarioTitle: '换装不改骨相与光比',
      invariantLock: '已锁定不变量：[@女主四视图 · 侧颜骨相锚] · 40mm 变形宽银幕冷蓝轮廓光',
      telemetry: {
        latency: 'TTFT 165ms · 五栏分镜流式',
        cache: '5m 共享前缀缓存 · 命中 84%',
        lock: '侧颜骨相锚锁定 · 其余 CUT 零重算'
      },
      original:
        '[CUT04 · 近景] [@女主四视图 · 侧颜骨相锚] 40mm 变形宽银幕侧逆冷蓝轮廓光，女主身着米白粗针毛衣立于霓虹雨檐下，平视镜头，冷雨丝划过景深。',
      suggestion:
        '[CUT04 · 近景] [@女主四视图 · 侧颜骨相锚] 40mm 变形宽银幕侧逆冷蓝轮廓光，女主身着哑黑防风风衣（肩线雨珠高光）立于霓虹雨檐下，迎风微侧颌定格 1.5s，冷雨丝划过景深。'
    },
    {
      stepNum: '03',
      stepTitle: '03 六层CV角色防漂移',
      agentId: 'cv-identity-lock',
      scenarioCode: 'SCENARIO 03',
      scenarioTitle: '六层 CV 多参考防串染',
      invariantLock: '已锁定不变量：中性影棚顶光比 · 角色五官比例与服装版型拓扑',
      telemetry: {
        latency: 'Local 18ms · OpenCV 六层遮挡',
        cache: '5m 共享前缀缓存 · 资产指纹复用',
        lock: '正面小头已遮挡 · 杜绝多头串染'
      },
      original:
        '[资产路由 · 角色一致性锁] 参考源输入：直接混传整张四宫格设定板；材质渲染约束：泛光平涂，固定中性影棚顶光比与焦段透视。',
      suggestion:
        '[资产路由 · 角色一致性锁] 参考源输入：六层 CV 自动遮挡正面小头 + 拆分为 [@面部母图] 与 [@全身姿态参考]；材质渲染约束：保留皮肤毛孔与衣褶物理重力，固定中性影棚顶光比与焦段透视。'
    },
    {
      stepNum: '04',
      stepTitle: '04 单变量精确窄修 v1→v2',
      agentId: 'gpt54-fast-audit',
      scenarioCode: 'SCENARIO 04',
      scenarioTitle: '180° 轴线与景别修正',
      invariantLock: '已锁定不变量：主光方向与视线落点 · 上下镜头动作接点与环境音轨',
      telemetry: {
        latency: 'TTFT 92ms · 1,100万/日 免费速审',
        cache: '5m 共享前缀缓存 · 命中 91%',
        lock: '段落级 v1→v2 覆写 · 邻镜 100% 保留'
      },
      original:
        '[CUT11 · 双人对话反打] 保持主光方向与人物视线落点不变，景别与机位执行：画面简单放大裁切 + 磨皮柔光；衔接上一镜尾帧动作与室内雨声底噪。',
      suggestion:
        '[CUT11 · 双人对话反打] 保持主光方向与人物视线落点不变，景别与机位执行：摄影机沿 180° 轴线左移 35° 重架越肩反打 + 前景虚化肩廓遮挡；衔接上一镜尾帧动作与室内雨声底噪。'
    }
  ];

  /**
   * Authentic ReactBits RewriteDiff token-level LCS diff engine,
   * enhanced with CJK grapheme awareness & short-bridge coalescing (< 3 semantic chars)
   * so Chinese film scripts & English/numeric technical tokens diff at clean phrase boundaries.
   */
  function tokenizePrompt(text) {
    return (
      String(text || '').match(
        /\s+|\[@[^\]]+\]|[\p{Script=Han}]|[A-Za-z0-9_]+(?:[.'’-][A-Za-z0-9_]+)*°?|[^\s]/gu
      ) || []
    );
  }

  function countSemanticChars(str) {
    const m = String(str || '').match(/[\p{L}\p{N}]/gu);
    return m ? m.length : 0;
  }

  function compareDiff(original, suggestion) {
    const a = tokenizePrompt(original);
    const b = tokenizePrompt(suggestion);
    const rawParts = [];

    const pushRaw = (before, after) => {
      if (!before && !after) return;
      const changed = before !== after;
      const last = rawParts[rawParts.length - 1];
      if (last && last.changed === changed) {
        last.before += before;
        last.after += after;
      } else {
        rawParts.push({ before, after, changed });
      }
    };

    let i = 0;
    let j = 0;
    let m = a.length;
    let n = b.length;

    while (i < m && j < n && a[i] === b[j]) {
      i++;
      j++;
    }
    if (i > 0) pushRaw(a.slice(0, i).join(''), b.slice(0, j).join(''));

    while (m > i && n > j && a[m - 1] === b[n - 1]) {
      m--;
      n--;
    }

    const cols = n - j + 1;
    const rows = m - i + 1;
    if (rows * cols > 1000000 || i === m || j === n) {
      if (i < m || j < n) pushRaw(a.slice(i, m).join(''), b.slice(j, n).join(''));
    } else {
      const lengths = new Uint32Array(rows * cols);
      const at = (x, y) => (m - x) * cols + (n - y);
      for (let x = m - 1; x >= i; x--) {
        for (let y = n - 1; y >= j; y--) {
          lengths[at(x, y)] =
            a[x] === b[y]
              ? 1 + lengths[at(x + 1, y + 1)]
              : Math.max(lengths[at(x + 1, y)], lengths[at(x, y + 1)]);
        }
      }
      while (i < m || j < n) {
        if (i < m && j < n && a[i] === b[j]) {
          pushRaw(a[i++], b[j++]);
        } else if (j === n || (i < m && lengths[at(i + 1, j)] >= lengths[at(i, j + 1)])) {
          pushRaw(a[i++], '');
        } else {
          pushRaw('', b[j++]);
        }
      }
    }

    if (m < a.length) pushRaw(a.slice(m).join(''), b.slice(n).join(''));

    // Coalesce tiny accidental single-char bridges (< 3 semantic chars) between two changed hunks
    const coalesced = [];
    for (let k = 0; k < rawParts.length; k++) {
      const cur = rawParts[k];
      const prev = coalesced[coalesced.length - 1];
      if (
        !cur.changed &&
        prev &&
        prev.changed &&
        k + 1 < rawParts.length &&
        rawParts[k + 1].changed &&
        countSemanticChars(cur.before) < 3
      ) {
        const nxt = rawParts[k + 1];
        prev.before += cur.before + nxt.before;
        prev.after += cur.after + nxt.after;
        k++;
      } else if (prev && prev.changed === cur.changed) {
        prev.before += cur.before;
        prev.after += cur.after;
      } else {
        coalesced.push({ before: cur.before, after: cur.after, changed: cur.changed });
      }
    }

    let count = 0;
    const parts = coalesced.map((p) => ({
      before: p.before,
      after: p.after,
      id: p.changed ? count++ : -1
    }));

    return { parts, count };
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .zfwl-shell {
        --zfwl-surface: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        --zfwl-panel: linear-gradient(180deg, #FFFFFF 0%, #F9FBFF 100%);
        --zfwl-well: rgba(15, 23, 42, 0.036);
        --zfwl-well-edge: rgba(15, 23, 42, 0.064);
        --zfwl-rim: rgba(15, 23, 42, 0.078);
        --zfwl-ink: #141821;
        --zfwl-ink-2: #475569;
        --zfwl-muted: #717A8C;
        --zfwl-cobalt: #2563EB;
        --zfwl-sapphire: #1E3A8A;
        --zfwl-emerald: #10B981;
        position: relative;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        padding: 22px 24px 24px;
        border-radius: 26px;
        background: var(--zfwl-surface);
        box-shadow:
          inset 0 0 0 1px var(--zfwl-rim),
          inset 0 1px 0 #FFFFFF,
          0 20px 44px -24px rgba(15, 23, 42, 0.16),
          0 6px 16px -10px rgba(15, 23, 42, 0.07);
        color: var(--zfwl-ink);
        font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif);
        overflow: hidden;
      }

      /* Top Header Row */
      .zfwl-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 14px 20px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .zfwl-header-copy {
        min-width: 0;
        flex: 1 1 420px;
      }
      .zfwl-title-row {
        display: flex;
        align-items: baseline;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 5px;
      }
      .zfwl-sec-index {
        font-family: var(--font-mono, 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
        font-size: 10.5px;
        font-weight: 650;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        color: var(--zfwl-cobalt);
      }
      .zfwl-heading {
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', 'Noto Serif SC', Georgia, serif);
        font-size: clamp(20px, 2.2vw, 25px);
        font-weight: 600;
        line-height: 1.22;
        letter-spacing: -0.02em;
        color: var(--zfwl-ink);
        margin: 0;
      }
      .zfwl-subtitle {
        margin: 0;
        font-size: 13px;
        line-height: 1.58;
        color: var(--zfwl-ink-2);
        max-width: 720px;
      }
      .zfwl-cta-group {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        flex-shrink: 0;
      }
      /* Zero nested backdrop-filter inside workbench cards for locked 144 FPS */
      .zfwl-cta-group .pill-btn {
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
      :where(.zfwl-cta-group .pill-btn) {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 6.5px 13px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #FFFFFF;
        color: #141821;
        font-size: 12.2px;
        font-weight: 560;
        text-decoration: none;
        white-space: nowrap;
        cursor: pointer;
      }
      :where(.zfwl-cta-group .pill-btn.primary) {
        background: linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%);
        border-color: rgba(29, 78, 216, 0.9);
        color: #FFFFFF;
      }

      /* ==================== ReactBits Stepper Track (Daylight Porcelain) ==================== */
      .zfwl-stepper {
        --stepper-well: rgba(15, 23, 42, 0.038);
        --stepper-tile: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        --stepper-tile-edge: rgba(37, 99, 235, 0.16);
        --stepper-tile-highlight: #FFFFFF;
        --stepper-tile-shadow: 0 6px 14px -6px rgba(15, 23, 42, 0.16), 0 1px 3px rgba(15, 23, 42, 0.05);
        --stepper-ink: #141821;
        --stepper-muted: #64748B;
        --stepper-faint: rgba(15, 23, 42, 0.16);
        --stepper-solid: #2563EB;
        --stepper-solid-ink: #FFFFFF;
        position: relative;
        width: 100%;
        min-width: 0;
        margin-bottom: 16px;
      }
      .zfwl-stepper .stepper__track {
        position: relative;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 4px;
        padding: 4px;
        border-radius: 16px;
        background: var(--stepper-well);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.06);
        box-sizing: border-box;
      }
      .zfwl-stepper .stepper__glider {
        position: absolute;
        top: 0;
        left: 0;
        z-index: 0;
        border-radius: 12px;
        background: var(--stepper-tile);
        box-shadow:
          inset 0 0 0 1px var(--stepper-tile-edge),
          inset 0 1px 0 var(--stepper-tile-highlight),
          var(--stepper-tile-shadow);
        opacity: 1;
        pointer-events: none;
        will-change: transform, width, height;
      }
      .zfwl-stepper .stepper__segment {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 8px;
        min-width: 0;
        min-height: 42px;
        padding: 6px 11px;
        box-sizing: border-box;
        border: 0;
        border-radius: 12px;
        background: transparent;
        color: var(--stepper-muted);
        font-family: inherit;
        text-align: left;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
        transition: background-color 0.18s ease, color 0.18s ease;
      }
      .zfwl-stepper .stepper__segment:hover {
        background: rgba(15, 23, 42, 0.026);
      }
      .zfwl-stepper .stepper__segment[data-active='true']:hover {
        background: transparent;
      }
      .zfwl-stepper .stepper__segment:focus-visible {
        outline: 2px solid rgba(37, 99, 235, 0.45);
        outline-offset: 2px;
      }
      .zfwl-stepper .stepper__badge {
        display: grid;
        flex: none;
        place-items: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        box-shadow: inset 0 0 0 1px var(--stepper-faint);
        background: rgba(255, 255, 255, 0.72);
        color: var(--stepper-muted);
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        transition: background-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
      }
      .zfwl-stepper .stepper__badge[data-status='active'] {
        background: rgba(37, 99, 235, 0.1);
        box-shadow: inset 0 0 0 1.5px var(--zfwl-cobalt);
        color: var(--zfwl-cobalt);
      }
      .zfwl-stepper .stepper__badge[data-status='complete'] {
        background: var(--stepper-solid);
        box-shadow: 0 2px 6px rgba(37, 99, 235, 0.26);
        color: var(--stepper-solid-ink);
      }
      .zfwl-stepper .stepper__check {
        display: grid;
        place-items: center;
        width: 13px;
        height: 13px;
      }
      .zfwl-stepper .stepper__title {
        min-width: 0;
        font-size: 12.6px;
        font-weight: 600;
        line-height: 1.3;
        letter-spacing: -0.01em;
        color: var(--stepper-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        transition: color 0.18s ease;
      }
      .zfwl-stepper .stepper__segment[data-active='true'] .stepper__title {
        color: var(--zfwl-sapphire);
      }
      .zfwl-stepper .stepper__title[data-status='complete'] {
        color: var(--stepper-ink);
      }

      /* ==================== 2-Column Interactive Sandbox Grid ==================== */
      .zfwl-sandbox-grid {
        display: grid;
        grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
        gap: 16px;
        align-items: stretch;
        min-width: 0;
      }
      .zfwl-col-card {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
        max-width: 100%;
        padding: 15px 16px 16px;
        border-radius: 20px;
        background: var(--zfwl-well);
        box-shadow:
          inset 0 0 0 1px var(--zfwl-well-edge),
          inset 0 1px 0 rgba(255, 255, 255, 0.72);
        box-sizing: border-box;
      }
      .zfwl-panel-kicker-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 12px;
      }
      .zfwl-panel-kicker {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 650;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--zfwl-muted);
      }
      .zfwl-panel-status {
        display: inline-flex;
        align-items: center;
        gap: 5.5px;
        padding: 2.5px 9px;
        border-radius: 999px;
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.075);
        font-size: 11.2px;
        font-weight: 560;
        color: var(--zfwl-ink-2);
      }
      .zfwl-panel-status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--zfwl-emerald);
        box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.18);
        flex-shrink: 0;
      }

      /* ==================== Authentic ReactBits AgentRelay ==================== */
      .zfwl-shell .agent-relay {
        --ar-card: #FFFFFF;
        --ar-fg: #141821;
        --ar-mute: #64748B;
        --ar-tint: #2563EB;
        --ar-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.078),
          0 2px 6px rgba(15, 23, 42, 0.045);
        color: var(--ar-fg);
        display: flex;
        align-items: center;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        font-size: 13.5px;
        letter-spacing: -0.015em;
        padding: 2px 0 6px;
      }
      .zfwl-shell .agent-relay__source-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        flex-shrink: 0;
        gap: 7px;
      }
      .zfwl-shell .agent-relay__source {
        position: relative;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 56px;
        height: 56px;
        border-radius: 18px;
        box-shadow: var(--ar-shadow);
        background: linear-gradient(180deg, #FFFFFF 0%, #F5F8FE 100%);
        color: var(--ar-tint);
      }
      .zfwl-shell .agent-relay__label {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10.5px;
        line-height: 1.2;
        font-weight: 600;
        letter-spacing: 0.02em;
        white-space: nowrap;
        color: var(--ar-mute);
      }
      .zfwl-shell .agent-relay__wires {
        display: block;
        flex: 1 1 56px;
        min-width: 28px;
        max-width: 112px;
        height: 262px;
      }
      .zfwl-shell .agent-relay__list {
        display: grid;
        flex: 1 1 220px;
        min-width: 0;
        gap: 10px;
      }
      .zfwl-shell .agent-relay__option {
        display: flex;
        align-items: center;
        min-width: 0;
        width: 100%;
        height: 58px;
        gap: 9px;
        padding: 5px 12px 5px 6px;
        box-sizing: border-box;
        color: inherit;
        background: var(--ar-card);
        border: 0;
        box-shadow: var(--ar-shadow);
        border-radius: 16px;
        font: inherit;
        letter-spacing: inherit;
        text-align: left;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .zfwl-shell .agent-relay__option:enabled:hover {
        background: #F8FAFF;
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.22),
          0 4px 10px rgba(30, 58, 138, 0.06);
      }
      .zfwl-shell .agent-relay__option[aria-checked='true'] {
        background: linear-gradient(180deg, #F4F8FF 0%, #ECF3FF 100%);
        box-shadow:
          inset 0 0 0 1.5px rgba(37, 99, 235, 0.34),
          0 6px 14px -6px rgba(37, 99, 235, 0.18);
      }
      .zfwl-shell .agent-relay__option:focus-visible {
        outline: 2px solid rgba(37, 99, 235, 0.45);
        outline-offset: 2px;
      }
      .zfwl-shell .agent-relay__mark {
        display: grid;
        place-items: center;
        width: 42px;
        height: 42px;
        border-radius: 12px;
        color: var(--ar-tint);
        background: rgba(37, 99, 235, 0.09);
        flex-shrink: 0;
      }
      .zfwl-shell .agent-relay__option[aria-checked='true'] .agent-relay__mark {
        background: var(--ar-tint);
        color: #FFFFFF;
        box-shadow: 0 4px 10px -3px rgba(37, 99, 235, 0.4);
      }
      .zfwl-shell .agent-relay__text {
        min-width: 0;
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .zfwl-shell .agent-relay__name {
        font-size: 13px;
        line-height: 1.25;
        font-weight: 650;
        color: #141821;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zfwl-shell .agent-relay__task {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        font-size: 11.3px;
        font-weight: 450;
        line-height: 1.28;
        color: var(--ar-mute);
        margin-top: 2px;
      }
      .zfwl-shell .agent-relay__indicator {
        margin-left: auto;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--ar-tint);
        opacity: 0;
        transform: scale(0.4);
        flex-shrink: 0;
      }
      .zfwl-shell .agent-relay__option[aria-checked='true'] .agent-relay__indicator {
        opacity: 1;
        transform: scale(1);
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
      }

      /* Telemetry Strip below AgentRelay */
      .zfwl-telemetry-strip {
        margin-top: 12px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .zfwl-tele-cell {
        min-width: 0;
        padding: 8px 10px;
        border-radius: 12px;
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.068);
      }
      .zfwl-tele-k {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 9.8px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--zfwl-muted);
        margin-bottom: 2px;
      }
      .zfwl-tele-v {
        font-size: 11.5px;
        font-weight: 600;
        line-height: 1.35;
        color: var(--zfwl-ink);
        font-variant-numeric: tabular-nums;
        overflow-wrap: anywhere;
      }

      /* ==================== Authentic ReactBits RewriteDiff ==================== */
      .zfwl-shell .rewrite-diff {
        --rd-radius: 18px;
        --rd-inner: 13px;
        --rd-bg: linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 100%);
        --rd-ink: #141821;
        --rd-soft: #F3F6FC;
        --rd-muted: #64748B;
        --rd-added: #066A46;
        --rd-added-bg: rgba(16, 185, 129, 0.13);
        --rd-removed: #B4232C;
        --rd-removed-bg: rgba(225, 29, 72, 0.1);
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        flex: 1 1 auto;
        padding: 12px;
        border-radius: var(--rd-radius);
        background: var(--rd-bg);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.078),
          inset 0 1px 0 #FFFFFF,
          0 8px 20px -12px rgba(15, 23, 42, 0.14);
        color: var(--rd-ink);
      }
      .zfwl-shell .rewrite-diff__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 2px 4px 10px;
      }
      .zfwl-shell .rewrite-diff__heading-group {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .zfwl-shell .rewrite-diff__heading {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
        font-size: 14.5px;
        font-weight: 650;
        letter-spacing: -0.015em;
        color: var(--rd-ink);
      }
      .zfwl-diff-version-tags {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        flex-wrap: wrap;
        font-size: 11px;
        font-weight: 540;
        color: var(--rd-muted);
      }
      .zfwl-vtag-v1 {
        padding: 1px 6px;
        border-radius: 5px;
        background: var(--rd-removed-bg);
        color: var(--rd-removed);
        font-weight: 600;
      }
      .zfwl-vtag-v2 {
        padding: 1px 6px;
        border-radius: 5px;
        background: var(--rd-added-bg);
        color: var(--rd-added);
        font-weight: 600;
      }
      .zfwl-shell .rewrite-diff__pager {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 11px;
        background: var(--rd-soft);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.065);
        color: var(--rd-ink);
        flex-shrink: 0;
      }
      .zfwl-shell .rewrite-diff__position {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11.8px;
        line-height: 18px;
        font-weight: 650;
        min-width: 42px;
        text-align: center;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
        color: var(--zfwl-sapphire);
      }
      .zfwl-shell .rewrite-diff__tap {
        box-sizing: border-box;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        border: 0;
        margin: 0;
        font-family: inherit;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        font-weight: 600;
        letter-spacing: -0.01em;
        font-size: 12.6px;
        /* NOTE: Strictly zero CSS filter properties so getComputedStyle(el).filter === 'none' always */
        transition: background-color 160ms ease, color 160ms ease, transform 150ms ease, box-shadow 160ms ease;
      }
      .zfwl-shell .rewrite-diff__tap:focus-visible {
        outline: 2px solid rgba(37, 99, 235, 0.48);
        outline-offset: 2px;
      }
      .zfwl-shell .rewrite-diff__nav {
        background: transparent;
        border-radius: 9px;
        color: var(--zfwl-ink-2);
        width: 28px;
        height: 28px;
        padding: 0;
        font-size: 11.5px;
      }
      .zfwl-shell .rewrite-diff__nav:hover {
        background: #FFFFFF;
        color: var(--zfwl-cobalt);
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
      }

      .zfwl-diff-invariant-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 7px 11px;
        margin-bottom: 9px;
        border-radius: 10px;
        background: rgba(37, 99, 235, 0.055);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.13);
        font-size: 11.5px;
        line-height: 1.4;
        color: var(--zfwl-sapphire);
      }
      .zfwl-diff-hunk-badge {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10.8px;
        font-weight: 650;
        padding: 1.5px 7.5px;
        border-radius: 999px;
        background: #FFFFFF;
        color: var(--zfwl-cobalt);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.2);
        white-space: nowrap;
      }
      .zfwl-diff-hunk-badge[data-complete='true'] {
        background: #ECFDF5;
        color: #065F46;
        box-shadow: inset 0 0 0 1px rgba(16, 185, 129, 0.32);
      }

      .zfwl-shell .rewrite-diff__text {
        flex: 1 1 auto;
        padding: 14px 15px;
        box-sizing: border-box;
        font-size: 14px;
        line-height: 1.92;
        letter-spacing: -0.01em;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        background: #FFFFFF;
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.072);
        border-radius: var(--rd-inner);
        color: #1E293B;
      }
      .zfwl-shell .rewrite-diff__word {
        display: inline;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .zfwl-shell .rewrite-diff__word.is-accepted {
        color: #065F46;
        background: rgba(16, 185, 129, 0.11);
        padding: 1.5px 5px;
        border-radius: 5px;
        font-weight: 560;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }
      .zfwl-shell .rewrite-diff__word.is-rejected {
        color: #334155;
        background: rgba(15, 23, 42, 0.055);
        padding: 1.5px 5px;
        border-radius: 5px;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }
      .zfwl-shell .rewrite-diff__change {
        box-sizing: border-box;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        padding: 1px 2px;
        border: 0;
        margin: 0 2px;
        font-family: inherit;
        display: inline;
        vertical-align: baseline;
        line-height: 1.75;
        color: inherit;
        font-size: inherit;
        font-weight: inherit;
        letter-spacing: inherit;
        text-align: left;
        overflow-wrap: anywhere;
        background: transparent;
        border-radius: 6px;
        opacity: 0.86;
        transition: opacity 150ms ease, box-shadow 150ms ease;
      }
      .zfwl-shell .rewrite-diff__change[aria-pressed='true'] {
        opacity: 1;
        box-shadow: 0 2px 0 0 var(--zfwl-cobalt);
      }
      .zfwl-shell .rewrite-diff__change:focus-visible {
        outline: 2px solid rgba(37, 99, 235, 0.45);
        outline-offset: 2px;
      }
      .zfwl-shell .rewrite-diff__removed {
        color: var(--rd-removed);
        background: var(--rd-removed-bg);
        padding: 2px 5px;
        border-radius: 5px;
        text-decoration: line-through;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }
      .zfwl-shell .rewrite-diff__inserted {
        color: var(--rd-added);
        background: var(--rd-added-bg);
        padding: 2px 6px;
        border-radius: 5px;
        font-weight: 570;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }

      .zfwl-shell .rewrite-diff__actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 7px;
        flex-wrap: wrap;
        padding-top: 10px;
      }
      .zfwl-shell .rewrite-diff__undo {
        background: transparent;
        border-radius: 10px;
        padding: 0 10px;
        height: 36px;
        margin-right: auto;
        color: var(--rd-muted);
      }
      .zfwl-shell .rewrite-diff__undo:not(:disabled):hover {
        background: var(--rd-soft);
        color: var(--rd-ink);
      }
      .zfwl-shell .rewrite-diff__undo:disabled {
        opacity: 0.42;
        cursor: default;
      }
      .zfwl-shell .rewrite-diff__reject {
        background: #FFFFFF;
        color: var(--rd-ink);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.11),
          0 1px 2px rgba(15, 23, 42, 0.05);
        height: 36px;
        border-radius: 11px;
        padding: 0 13px;
      }
      .zfwl-shell .rewrite-diff__reject:hover {
        background: #FFF1F2;
        color: #9F1239;
        box-shadow: inset 0 0 0 1px rgba(225, 29, 72, 0.28);
      }
      .zfwl-shell .rewrite-diff__accept {
        background: linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%);
        color: #FFFFFF;
        box-shadow:
          0 4px 12px -4px rgba(37, 99, 235, 0.42),
          inset 0 1px 0 rgba(255, 255, 255, 0.28);
        height: 36px;
        border-radius: 11px;
        padding: 0 14px;
      }
      .zfwl-shell .rewrite-diff__accept:hover {
        background: linear-gradient(180deg, #1D4ED8 0%, #1E3A8A 100%);
      }
      .zfwl-shell .rewrite-diff__reset {
        background: #FFFFFF;
        color: var(--zfwl-sapphire);
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.24),
          0 2px 6px rgba(37, 99, 235, 0.08);
        height: 36px;
        border-radius: 11px;
        padding: 0 13px;
      }
      .zfwl-shell .rewrite-diff__reset:hover {
        background: #EFF6FF;
      }
      .zfwl-complete-note {
        font-size: 12px;
        font-weight: 600;
        color: #065F46;
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }

      @media (prefers-reduced-motion: no-preference) {
        .zfwl-shell .agent-relay__source,
        .zfwl-shell .agent-relay__mark,
        .zfwl-shell .agent-relay__option,
        .zfwl-shell .agent-relay__indicator {
          transition:
            background-color 0.22s ease,
            color 0.22s ease,
            box-shadow 0.22s ease,
            transform 0.24s cubic-bezier(0.15, 0.8, 0.2, 1.3),
            opacity 0.2s ease;
        }
        .zfwl-shell .agent-relay__option:enabled:active,
        .zfwl-shell .rewrite-diff__tap:not(:disabled):active {
          transform: scale(0.97);
        }
      }

      /* Tablet & Mobile Responsive Breakpoints (Strict docW === vw, Zero Overflow) */
      @media (max-width: 959px) {
        .zfwl-sandbox-grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .zfwl-stepper .stepper__track {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 600px) {
        .zfwl-shell {
          padding: 16px 14px 16px;
          border-radius: 22px;
        }
        .zfwl-col-card {
          padding: 12px 11px 13px;
          border-radius: 17px;
        }
        .zfwl-stepper .stepper__segment {
          padding: 6px 8px;
          gap: 6px;
        }
        .zfwl-stepper .stepper__title {
          font-size: 11.8px;
          white-space: normal;
          line-height: 1.25;
        }
        .zfwl-shell .agent-relay__source {
          width: 44px;
          height: 44px;
          border-radius: 14px;
        }
        .zfwl-shell .agent-relay__source svg {
          width: 22px;
          height: 22px;
        }
        .zfwl-shell .agent-relay__label {
          font-size: 9.2px;
        }
        .zfwl-shell .agent-relay__wires {
          flex: 0 0 32px;
          min-width: 24px;
        }
        .zfwl-shell .agent-relay__option {
          padding: 4px 8px 4px 5px;
          gap: 7px;
        }
        .zfwl-shell .agent-relay__mark {
          width: 34px;
          height: 34px;
          border-radius: 10px;
        }
        .zfwl-shell .agent-relay__name {
          font-size: 12.2px;
        }
        .zfwl-shell .agent-relay__task {
          font-size: 10.6px;
        }
        .zfwl-telemetry-strip {
          grid-template-columns: minmax(0, 1fr);
          gap: 6px;
        }
        .zfwl-tele-cell {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          padding: 7px 10px;
        }
        .zfwl-tele-k {
          margin-bottom: 0;
          flex-shrink: 0;
        }
        .zfwl-tele-v {
          text-align: right;
        }
        .zfwl-shell .rewrite-diff {
          padding: 10px;
        }
        .zfwl-shell .rewrite-diff__text {
          padding: 11px 12px;
          font-size: 13.2px;
          line-height: 1.82;
        }
        .zfwl-shell .rewrite-diff__actions {
          gap: 6px;
        }
        .zfwl-shell .rewrite-diff__reject,
        .zfwl-shell .rewrite-diff__accept {
          flex: 1 1 auto;
          padding: 0 10px;
          font-size: 12px;
        }
        .zfwl-shell .rewrite-diff__undo {
          padding: 0 8px;
          font-size: 12px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .zfwl-shell *,
        .zfwl-shell *::before,
        .zfwl-shell *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
          filter: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createCheckSvg() {
    return (
      '<span class="stepper__check" aria-hidden="true">' +
      '<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4.2 10.4l3.7 3.8 7.9-8.2"/>' +
      '</svg>' +
      '</span>'
    );
  }

  function wirePath(index, step, height, total) {
    const y = index * step + height / 2;
    const mid = total / 2;
    return `M0 ${mid} C68 ${mid} 52 ${y} 120 ${y}`;
  }

  function bindMaintenanceBridge(cardBtn, cardDot, cardLbl) {
    if (!cardBtn) return null;
    const syncFromGlobalOrNav = () => {
      const navBtn = document.getElementById('navStudioBtn');
      const isMaint = navBtn
        ? navBtn.classList.contains('is-maint')
        : Boolean(window.__ZFILM_MAINTENANCE__ && window.__ZFILM_MAINTENANCE__.active);
      cardBtn.classList.toggle('primary', !isMaint);
      cardBtn.classList.toggle('is-maint', isMaint);
      if (cardDot) cardDot.classList.toggle('maint', isMaint);
      if (cardLbl) cardLbl.textContent = isMaint ? '在线创作台维护中' : '进入在线创作台';
    };

    syncFromGlobalOrNav();

    cardBtn.addEventListener('click', (e) => {
      if (!cardBtn.classList.contains('is-maint') || e.defaultPrevented) return;
      e.preventDefault();
      const navBtn = document.getElementById('navStudioBtn');
      if (navBtn && navBtn !== cardBtn) {
        navBtn.click();
        return;
      }
      const wrap = document.getElementById('maintNoticeWrap');
      if (wrap) {
        wrap.classList.add('active');
        wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    const navBtn = document.getElementById('navStudioBtn');
    if (navBtn && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(syncFromGlobalOrNav);
      mo.observe(navBtn, { attributes: true, attributeFilter: ['class'] });
      return mo;
    }
    return null;
  }

  function mountZFilmWorkbenchLab(rootSelector = '#zfWorkbenchLabRoot') {
    if (typeof document === 'undefined') return null;
    const root =
      typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;
    if (!root) return null;

    if (typeof root.__zfwlCleanup === 'function') {
      root.__zfwlCleanup();
    }

    injectStyles();

    // Precompute diffs & per-scenario interactive state
    const scenarioStates = STAGES.map((stage) => {
      const { parts, count } = compareDiff(stage.original, stage.suggestion);
      return {
        parts,
        count,
        history: [],
        activeEditId: count > 0 ? 0 : -1,
        lastDecidedId: -1
      };
    });

    let activeStageIdx = 0;
    let gliderPlaced = false;
    let runningRelayAnims = [];
    const badgeWasComplete = [false, false, false, false];

    const AR_HEIGHT = 58;
    const AR_GAP = 10;
    const AR_STEP = AR_HEIGHT + AR_GAP;
    const AR_TOTAL = AGENTS.length * AR_STEP - AR_GAP; // 262

    // Build initial static shell HTML
    root.innerHTML = `
      <div class="zfwl-shell">
        <div class="zfwl-header">
          <div class="zfwl-header-copy">
            <div class="zfwl-title-row">
              <span class="sec-index zfwl-sec-index">02 / Interactive Workbench Sandbox</span>
              <h2 class="sec-heading zfwl-heading">晚上睡不赵 · ZFilm 影视创作台</h2>
            </div>
            <p class="zfwl-subtitle">亲自点击路由节点与采纳/驳回局部改戏 Diff，体验“改一处绝不推翻已过审镜头”的制片管线</p>
          </div>
          <div class="zfwl-cta-group">
            <a id="cardStudioBtn" class="pill-btn primary nav-cta" href="/studio"><span id="cardStudioDot" class="live-dot"></span><span id="cardStudioLabel">进入在线创作台</span></a>
            <a class="pill-btn nav-cta" href="https://github.com/mariozhaofan-pixel/zfilm" target="_blank" rel="noopener noreferrer"><span>开源仓 zfilm</span> ↗</a>
          </div>
        </div>

        <div class="stepper stepper--horizontal zfwl-stepper" role="navigation" aria-label="ZFilm 四阶制片管线">
          <div class="stepper__track" data-zfwl-track>
            <span class="stepper__glider" data-zfwl-glider aria-hidden="true"></span>
            ${STAGES.map(
              (st, idx) => `
              <button
                type="button"
                class="stepper__segment"
                data-zfwl-stage="${idx}"
                data-status="${idx === 0 ? 'active' : 'upcoming'}"
                data-active="${idx === 0 ? 'true' : 'false'}"
                aria-current="${idx === 0 ? 'step' : 'false'}"
                aria-label="Step ${idx + 1}: ${escapeHtml(st.stepTitle)}"
              >
                <span class="stepper__badge" data-zfwl-badge="${idx}" data-status="${idx === 0 ? 'active' : 'upcoming'}">${idx + 1}</span>
                <span class="stepper__title" data-zfwl-stitle="${idx}" data-status="${idx === 0 ? 'active' : 'upcoming'}">${escapeHtml(st.stepTitle)}</span>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <div class="zfwl-sandbox-grid">
          <div class="zfwl-col-card">
            <div>
              <div class="zfwl-panel-kicker-row">
                <span class="zfwl-panel-kicker">Optical Agent Router · 多模制片路由</span>
                <span class="zfwl-panel-status"><span class="zfwl-panel-status-dot"></span><span>单变量隔离调度</span></span>
              </div>

              <div class="agent-relay" data-zfwl-relay role="radiogroup" aria-label="ZFilm 路由节点选择">
                <div class="agent-relay__source-wrap">
                  <div class="agent-relay__source" data-zfwl-hub-box>
                    <svg data-zfwl-hub-svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                      <path d="M14 14C14 3 19 1 22 4C26 8 20 14 14 14Z" transform="rotate(0 14 14)" />
                      <path d="M14 14C14 3 19 1 22 4C26 8 20 14 14 14Z" transform="rotate(90 14 14)" />
                      <path d="M14 14C14 3 19 1 22 4C26 8 20 14 14 14Z" transform="rotate(180 14 14)" />
                      <path d="M14 14C14 3 19 1 22 4C26 8 20 14 14 14Z" transform="rotate(270 14 14)" />
                    </svg>
                  </div>
                  <span class="agent-relay__label">ZFilm Router</span>
                </div>

                <svg
                  class="agent-relay__wires"
                  viewBox="0 0 120 ${AR_TOTAL}"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  fill="none"
                >
                  ${AGENTS.map(
                    (ag, idx) =>
                      `<path d="${wirePath(idx, AR_STEP, AR_HEIGHT, AR_TOTAL)}" stroke="currentColor" opacity="0.15" stroke-width="1.4" vector-effect="non-scaling-stroke" />`
                  ).join('')}
                  <g data-zfwl-active-wire-group stroke="var(--ar-tint)" stroke-width="1.75" stroke-linecap="round">
                    <path data-zfwl-active-wire d="" opacity="0.86" vector-effect="non-scaling-stroke" />
                    <g data-zfwl-pulse-group>
                      ${PULSE_SEGMENTS.map(
                        (len, idx) =>
                          `<path d="" pathLength="1" ${idx === 3 ? 'stroke="#FFFFFF"' : ''} stroke-opacity="${idx === 3 ? '0.94' : (0.34 + idx * 0.25).toFixed(2)}" stroke-width="${(4 - idx * 0.62).toFixed(2)}" stroke-dasharray="${len} 2" stroke-dashoffset="0.45" opacity="0" vector-effect="non-scaling-stroke" />`
                      ).join('')}
                    </g>
                  </g>
                </svg>

                <div class="agent-relay__list">
                  ${AGENTS.map(
                    (ag, idx) => `
                    <button
                      type="button"
                      role="radio"
                      class="agent-relay__option"
                      data-zfwl-agent="${escapeHtml(ag.id)}"
                      data-zfwl-agent-idx="${idx}"
                      aria-checked="false"
                      tabindex="-1"
                      style="--ar-tint: ${ag.color};"
                    >
                      <span class="agent-relay__mark" data-zfwl-mark="${idx}" aria-hidden="true">${ag.iconSvg}</span>
                      <span class="agent-relay__text">
                        <span class="agent-relay__name">${escapeHtml(ag.name)}</span>
                        <span class="agent-relay__task">${escapeHtml(ag.task)}</span>
                      </span>
                      <span class="agent-relay__indicator" aria-hidden="true"></span>
                    </button>
                  `
                  ).join('')}
                </div>
              </div>
            </div>

            <div class="zfwl-telemetry-strip" aria-live="polite">
              <div class="zfwl-tele-cell">
                <div class="zfwl-tele-k">Route Latency</div>
                <div class="zfwl-tele-v" data-zfwl-tele-latency></div>
              </div>
              <div class="zfwl-tele-cell">
                <div class="zfwl-tele-k">Cache Strategy</div>
                <div class="zfwl-tele-v" data-zfwl-tele-cache></div>
              </div>
              <div class="zfwl-tele-cell">
                <div class="zfwl-tele-k">Deliverable Lock</div>
                <div class="zfwl-tele-v" data-zfwl-tele-lock></div>
              </div>
            </div>
          </div>

          <div class="zfwl-col-card">
            <div class="zfwl-panel-kicker-row">
              <span class="zfwl-panel-kicker">Playable Narrow-Edit Diff · 局部窄修审阅</span>
              <span class="zfwl-panel-status"><span>点击高亮词块或下方按钮直接试审</span></span>
            </div>

            <div class="rewrite-diff" data-zfwl-diff role="group" aria-label="v1 原版镜头/台词 vs v2 单变量窄修建议">
              <div>
                <div class="rewrite-diff__header">
                  <div class="rewrite-diff__heading-group">
                    <span class="rewrite-diff__heading" data-zfwl-diff-heading role="status"></span>
                    <span class="zfwl-diff-version-tags">
                      <span class="zfwl-vtag-v1">v1 原版镜头/台词</span>
                      <span aria-hidden="true">→</span>
                      <span class="zfwl-vtag-v2">v2 单变量窄修建议</span>
                    </span>
                  </div>
                  <div class="rewrite-diff__pager" role="group" aria-label="演练场景切换">
                    <button type="button" class="rewrite-diff__tap rewrite-diff__nav" data-zfwl-scen-prev aria-label="上一演练场景">◀</button>
                    <span class="rewrite-diff__position" data-zfwl-scen-pos aria-live="polite">1 / 4</span>
                    <button type="button" class="rewrite-diff__tap rewrite-diff__nav" data-zfwl-scen-next aria-label="下一演练场景">▶</button>
                  </div>
                </div>

                <div class="zfwl-diff-invariant-bar">
                  <span data-zfwl-invariant></span>
                  <span class="zfwl-diff-hunk-badge" data-zfwl-hunk-badge></span>
                </div>

                <div class="rewrite-diff__text" data-zfwl-diff-text></div>
              </div>

              <div class="rewrite-diff__actions" data-zfwl-diff-actions></div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Query references
    const trackEl = root.querySelector('[data-zfwl-track]');
    const gliderEl = root.querySelector('[data-zfwl-glider]');
    const stageBtns = Array.from(root.querySelectorAll('[data-zfwl-stage]'));
    const badgeEls = Array.from(root.querySelectorAll('[data-zfwl-badge]'));
    const stageTitleEls = Array.from(root.querySelectorAll('[data-zfwl-stitle]'));

    const relayEl = root.querySelector('[data-zfwl-relay]');
    const hubSvg = root.querySelector('[data-zfwl-hub-svg]');
    const activeWireEl = root.querySelector('[data-zfwl-active-wire]');
    const pulseGroupEl = root.querySelector('[data-zfwl-pulse-group]');
    const pulsePaths = pulseGroupEl ? Array.from(pulseGroupEl.querySelectorAll('path')) : [];
    const agentBtns = Array.from(root.querySelectorAll('[data-zfwl-agent]'));
    const markEls = Array.from(root.querySelectorAll('[data-zfwl-mark]'));

    const teleLatencyEl = root.querySelector('[data-zfwl-tele-latency]');
    const teleCacheEl = root.querySelector('[data-zfwl-tele-cache]');
    const teleLockEl = root.querySelector('[data-zfwl-tele-lock]');

    const diffRootEl = root.querySelector('[data-zfwl-diff]');
    const diffHeadingEl = root.querySelector('[data-zfwl-diff-heading]');
    const scenPrevBtn = root.querySelector('[data-zfwl-scen-prev]');
    const scenNextBtn = root.querySelector('[data-zfwl-scen-next]');
    const scenPosEl = root.querySelector('[data-zfwl-scen-pos]');
    const invariantEl = root.querySelector('[data-zfwl-invariant]');
    const hunkBadgeEl = root.querySelector('[data-zfwl-hunk-badge]');
    const diffTextEl = root.querySelector('[data-zfwl-diff-text]');
    const diffActionsEl = root.querySelector('[data-zfwl-diff-actions]');

    const maintObserver = bindMaintenanceBridge(
      root.querySelector('#cardStudioBtn'),
      root.querySelector('#cardStudioDot'),
      root.querySelector('#cardStudioLabel')
    );

    function getPendingIds(stState) {
      const decided = new Set(stState.history.map((h) => h.id));
      const list = [];
      for (let i = 0; i < stState.count; i++) {
        if (!decided.has(i)) list.push(i);
      }
      return list;
    }

    function isStageScenarioComplete(idx) {
      const stState = scenarioStates[idx];
      return stState.count > 0 && stState.history.length >= stState.count;
    }

    function placeStepperGlider(animate) {
      const seg = stageBtns[activeStageIdx];
      if (!seg || !gliderEl) return;
      const shouldAnim = Boolean(animate && !isReducedMotion());
      const spring = getSpringTiming();
      gliderEl.style.transition = shouldAnim
        ? `transform 520ms ${spring}, width 520ms ${spring}, height 520ms ${spring}`
        : 'none';
      gliderEl.style.transform = `translate3d(${seg.offsetLeft}px, ${seg.offsetTop}px, 0)`;
      gliderEl.style.width = `${seg.offsetWidth}px`;
      gliderEl.style.height = `${seg.offsetHeight}px`;
    }

    function updateStepperUI(animateGlider) {
      stageBtns.forEach((btn, idx) => {
        const isActive = idx === activeStageIdx;
        const isComplete = isStageScenarioComplete(idx) || idx < activeStageIdx;
        const status = isComplete ? 'complete' : isActive ? 'active' : 'upcoming';

        btn.setAttribute('data-status', status);
        btn.setAttribute('data-active', isActive ? 'true' : 'false');
        if (isActive) {
          btn.setAttribute('aria-current', 'step');
        } else {
          btn.removeAttribute('aria-current');
        }

        const badge = badgeEls[idx];
        const stitle = stageTitleEls[idx];
        if (stitle) stitle.setAttribute('data-status', status);

        if (badge) {
          badge.setAttribute('data-status', status);
          if (status === 'complete') {
            if (!badgeWasComplete[idx]) {
              badge.innerHTML = createCheckSvg();
              const checkPath = badge.querySelector('path');
              if (
                checkPath &&
                typeof checkPath.animate === 'function' &&
                !isReducedMotion()
              ) {
                checkPath.style.strokeDasharray = '24';
                checkPath.animate([{ strokeDashoffset: 24 }, { strokeDashoffset: 0 }], {
                  duration: 360,
                  easing: SETTLE_EASE
                });
              }
              badgeWasComplete[idx] = true;
            }
          } else {
            badgeWasComplete[idx] = false;
            badge.textContent = String(idx + 1);
          }
        }
      });

      placeStepperGlider(animateGlider);
    }

    function cancelRelayAnimations() {
      while (runningRelayAnims.length) {
        const anim = runningRelayAnims.pop();
        if (anim && typeof anim.cancel === 'function') {
          try {
            anim.cancel();
          } catch (_) {
            /* ignore */
          }
        }
      }
    }

    function updateAgentRelayUI(animatePulse) {
      const stage = STAGES[activeStageIdx];
      const agentIdx = AGENTS.findIndex((a) => a.id === stage.agentId);
      const selectedAgent = AGENTS[agentIdx] || AGENTS[0];
      const resolvedIdx = agentIdx >= 0 ? agentIdx : 0;

      if (relayEl) {
        relayEl.style.setProperty('--ar-tint', selectedAgent.color);
      }

      const d = wirePath(resolvedIdx, AR_STEP, AR_HEIGHT, AR_TOTAL);
      if (activeWireEl) activeWireEl.setAttribute('d', d);
      pulsePaths.forEach((p) => p.setAttribute('d', d));

      agentBtns.forEach((btn, idx) => {
        const checked = idx === resolvedIdx;
        btn.setAttribute('aria-checked', checked ? 'true' : 'false');
        btn.tabIndex = checked ? 0 : -1;
      });

      if (teleLatencyEl) teleLatencyEl.textContent = stage.telemetry.latency;
      if (teleCacheEl) teleCacheEl.textContent = stage.telemetry.cache;
      if (teleLockEl) teleLockEl.textContent = stage.telemetry.lock;

      cancelRelayAnimations();

      if (animatePulse && !isReducedMotion()) {
        const ms = 720;
        pulsePaths.forEach((pathEl, idx) => {
          if (typeof pathEl.animate !== 'function') return;
          const len = PULSE_SEGMENTS[idx];
          const anim = pathEl.animate(
            [
              { strokeDashoffset: String(0.08 + len), opacity: 0 },
              { strokeDashoffset: String(len - 0.31), opacity: 1, offset: 0.26 },
              { strokeDashoffset: String(len - 0.94), opacity: 1, offset: 0.72 },
              { strokeDashoffset: String(len - 1.42), opacity: 0 }
            ],
            { duration: ms, easing: 'cubic-bezier(.36,0,.26,1)' }
          );
          runningRelayAnims.push(anim);
        });

        if (hubSvg && typeof hubSvg.animate === 'function') {
          runningRelayAnims.push(
            hubSvg.animate(
              [{ transform: 'rotate(0deg)' }, { transform: 'rotate(90deg)' }],
              { duration: ms * 0.84, easing: 'cubic-bezier(.2,.82,.22,1)' }
            )
          );
        }

        const targetMark = markEls[resolvedIdx];
        if (targetMark && typeof targetMark.animate === 'function') {
          runningRelayAnims.push(
            targetMark.animate(
              [
                { transform: 'scale(1)' },
                { transform: 'scale(0.9)', offset: 0.28 },
                { transform: 'scale(1.09)', offset: 0.58 },
                { transform: 'scale(1)' }
              ],
              { delay: ms * 0.5, duration: ms * 0.63 }
            )
          );
        }
      }
    }

    function renderRewriteDiff(animateLastDecision) {
      const stage = STAGES[activeStageIdx];
      const stState = scenarioStates[activeStageIdx];
      const decisions = new Map(stState.history.map((h) => [h.id, h.accept]));
      const pending = getPendingIds(stState);
      const complete = pending.length === 0;

      if (!complete && !pending.includes(stState.activeEditId)) {
        stState.activeEditId = pending[0];
      }

      if (scenPosEl) {
        scenPosEl.textContent = `${activeStageIdx + 1} / ${STAGES.length}`;
      }

      if (diffHeadingEl) {
        const iconSvg = complete
          ? '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="m6.6 10.2 2.3 2.4 4.6-4.8"/></svg>'
          : '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#2563EB" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.8 3.4a2.1 2.1 0 0 1 3 3L7.6 15.6 3.5 16.5l.9-4.1 9.4-9z"/></svg>';
        diffHeadingEl.innerHTML = `${iconSvg}<span>${escapeHtml(stage.scenarioCode)} · ${escapeHtml(stage.scenarioTitle)}</span>`;
      }

      if (invariantEl) {
        invariantEl.textContent = stage.invariantLock;
      }

      if (hunkBadgeEl) {
        if (complete) {
          hunkBadgeEl.setAttribute('data-complete', 'true');
          const acceptedCnt = stState.history.filter((h) => h.accept).length;
          hunkBadgeEl.textContent = `✓ 已审毕 (${acceptedCnt}/${stState.count} 处采纳 v2)`;
        } else {
          hunkBadgeEl.setAttribute('data-complete', 'false');
          const posInPending = Math.max(0, pending.indexOf(stState.activeEditId)) + 1;
          hunkBadgeEl.textContent =
            pending.length > 1
              ? `待审改动 ${posInPending} / ${pending.length}`
              : `待审改动 1 处`;
        }
      }

      // Render token-level diff parts
      if (diffTextEl) {
        const frag = document.createDocumentFragment();
        stState.parts.forEach((part) => {
          if (part.id === -1) {
            const span = document.createElement('span');
            span.className = 'rewrite-diff__word';
            span.textContent = part.before;
            frag.appendChild(span);
            return;
          }

          const chosen = decisions.get(part.id);
          if (chosen !== undefined) {
            const span = document.createElement('span');
            span.className = `rewrite-diff__word ${chosen ? 'is-accepted' : 'is-rejected'}`;
            span.textContent = chosen ? part.after : part.before;
            frag.appendChild(span);

            // Clean GPU-only opacity + translateY settle (strictly NEVER filter: blur)
            if (
              animateLastDecision &&
              stState.lastDecidedId === part.id &&
              typeof span.animate === 'function' &&
              !isReducedMotion()
            ) {
              span.animate(
                [
                  { opacity: 0.28, transform: `translate3d(0, ${chosen ? '3px' : '-3px'}, 0)` },
                  { opacity: 1, transform: 'translate3d(0, 0, 0)' }
                ],
                { duration: 240, easing: SETTLE_EASE }
              );
            }
            return;
          }

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'rewrite-diff__change';
          btn.setAttribute('data-edit', String(part.id));
          const isPressed = part.id === stState.activeEditId;
          btn.setAttribute('aria-pressed', isPressed ? 'true' : 'false');
          const del = part.before.trim();
          const ins = part.after.trim();
          btn.setAttribute(
            'aria-label',
            del && ins ? `替换 ${del} 为 ${ins}` : del ? `删除 ${del}` : `新增 ${ins}`
          );

          if (del || (!del && part.before)) {
            const remSpan = document.createElement('span');
            remSpan.className = 'rewrite-diff__removed';
            remSpan.textContent = del || '␣';
            btn.appendChild(remSpan);
          }
          if (part.before && part.after) {
            btn.appendChild(document.createTextNode(' '));
          }
          if (ins || (!ins && part.after)) {
            const insSpan = document.createElement('span');
            insSpan.className = 'rewrite-diff__inserted';
            insSpan.textContent = ins || '␣';
            btn.appendChild(insSpan);
          }

          btn.addEventListener('click', () => {
            if (stState.activeEditId === part.id) return;
            stState.activeEditId = part.id;
            stState.lastDecidedId = -1;
            renderRewriteDiff(false);
          });

          frag.appendChild(btn);
        });

        diffTextEl.innerHTML = '';
        diffTextEl.appendChild(frag);
      }

      // Render action controls
      if (diffActionsEl) {
        if (!complete) {
          diffActionsEl.innerHTML = `
            <button type="button" class="rewrite-diff__tap rewrite-diff__undo" data-zfwl-act="undo" ${stState.history.length === 0 ? 'disabled' : ''}>撤销 Undo ↶</button>
            <button type="button" class="rewrite-diff__tap rewrite-diff__reject" data-zfwl-act="reject">保留原版 Reject ✕</button>
            <button type="button" class="rewrite-diff__tap rewrite-diff__accept" data-zfwl-act="accept">采纳窄修 Accept ✓</button>
          `;
        } else {
          diffActionsEl.innerHTML = `
            <span class="zfwl-complete-note">✓ 本镜窄修已定稿，已过审邻镜零扰动</span>
            <button type="button" class="rewrite-diff__tap rewrite-diff__undo" data-zfwl-act="undo">撤销 Undo ↶</button>
            <button type="button" class="rewrite-diff__tap rewrite-diff__reset" data-zfwl-act="reset">重置本镜演练</button>
          `;
        }
      }
    }

    function selectStage(nextIdx, triggerPulse = true) {
      const clamped = ((nextIdx % STAGES.length) + STAGES.length) % STAGES.length;
      if (clamped === activeStageIdx && gliderPlaced) return;
      activeStageIdx = clamped;
      updateStepperUI(gliderPlaced);
      updateAgentRelayUI(triggerPulse && gliderPlaced);
      renderRewriteDiff(false);
    }

    function decideCurrentHunk(accept) {
      const stState = scenarioStates[activeStageIdx];
      const pending = getPendingIds(stState);
      if (!pending.length) return;
      const targetId = pending.includes(stState.activeEditId) ? stState.activeEditId : pending[0];
      const idxInPending = pending.indexOf(targetId);
      stState.history.push({ id: targetId, accept: Boolean(accept) });
      stState.lastDecidedId = targetId;
      const remaining = getPendingIds(stState);
      stState.activeEditId = remaining.length
        ? remaining[Math.min(idxInPending, remaining.length - 1)]
        : -1;
      renderRewriteDiff(true);
      updateStepperUI(false);
    }

    function undoLastDecision() {
      const stState = scenarioStates[activeStageIdx];
      if (!stState.history.length) return;
      const last = stState.history.pop();
      stState.activeEditId = last.id;
      stState.lastDecidedId = -1;
      renderRewriteDiff(false);
      updateStepperUI(false);
    }

    function resetCurrentScenario() {
      const stState = scenarioStates[activeStageIdx];
      stState.history = [];
      stState.activeEditId = stState.count > 0 ? 0 : -1;
      stState.lastDecidedId = -1;
      renderRewriteDiff(false);
      updateStepperUI(false);
    }

    // Event bindings: Stepper stages
    stageBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => selectStage(idx, true));
    });

    // Event bindings: AgentRelay radio buttons + keyboard roving tabindex
    agentBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const ag = AGENTS[idx];
        if (ag) selectStage(ag.stageIndex, true);
      });
      btn.addEventListener('keydown', (e) => {
        const keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const delta = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
        const nextAgentIdx =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? AGENTS.length - 1
              : (idx + delta + AGENTS.length) % AGENTS.length;
        const nextBtn = agentBtns[nextAgentIdx];
        if (nextBtn) nextBtn.focus();
        selectStage(AGENTS[nextAgentIdx].stageIndex, true);
      });
    });

    // Event bindings: Scenario pager (◀ 1 / 4 ▶)
    if (scenPrevBtn) {
      scenPrevBtn.addEventListener('click', () => selectStage(activeStageIdx - 1, true));
    }
    if (scenNextBtn) {
      scenNextBtn.addEventListener('click', () => selectStage(activeStageIdx + 1, true));
    }

    // Event bindings: RewriteDiff actions delegation + keyboard hunk navigation
    if (diffActionsEl) {
      diffActionsEl.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-zfwl-act]');
        if (!actBtn || actBtn.disabled) return;
        const act = actBtn.getAttribute('data-zfwl-act');
        if (act === 'accept') decideCurrentHunk(true);
        else if (act === 'reject') decideCurrentHunk(false);
        else if (act === 'undo') undoLastDecision();
        else if (act === 'reset') resetCurrentScenario();
      });
    }

    if (diffRootEl) {
      diffRootEl.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const stState = scenarioStates[activeStageIdx];
        const pending = getPendingIds(stState);
        if (pending.length < 2) return;
        e.preventDefault();
        const curPos = Math.max(0, pending.indexOf(stState.activeEditId));
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        stState.activeEditId = pending[(curPos + dir + pending.length) % pending.length];
        stState.lastDecidedId = -1;
        renderRewriteDiff(false);
      });
    }

    // Initial synchronous render (zero layout jump, zero lingering blur)
    updateStepperUI(false);
    updateAgentRelayUI(false);
    renderRewriteDiff(false);
    gliderPlaced = true;

    let resizeObs = null;
    if (trackEl && typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => placeStepperGlider(false));
      resizeObs.observe(trackEl);
    } else {
      window.addEventListener('resize', () => placeStepperGlider(false), { passive: true });
    }

    root.__zfwlCleanup = () => {
      cancelRelayAnimations();
      if (resizeObs) resizeObs.disconnect();
      if (maintObserver) maintObserver.disconnect();
    };

    return root;
  }

  window.mountZFilmWorkbenchLab = mountZFilmWorkbenchLab;

  function autoMount() {
    if (document.querySelector('#zfWorkbenchLabRoot')) {
      mountZFilmWorkbenchLab('#zfWorkbenchLabRoot');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount, { once: true });
  } else {
    autoMount();
  }
})();
