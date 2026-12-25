/*!
 * ZFilm v13.0 — Works RubberSegment & Director Axioms AccordionGallery
 * Pure zero-dependency Vanilla ES6 port of ReactBits:
 *   Part A: Micro/RubberSegment -> #workTrackBar elastic stretch-and-squash spring pill
 *   Part B: Components/AccordionGallery -> #zfAxiomsAccordionRoot 4-panel Director Axioms stage
 * Aesthetic: Unified Daylight Porcelain (theme="light"), 240Hz demand-driven springs (0% idle CPU),
 * zero nested backdrop-filter, zero filter:blur().
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-works-axioms-css';

  const AXIOMS_DATA = [
    {
      idx: '01',
      titleSegs: ['单变量', '精确窄修'],
      titleFull: '单变量精确窄修',
      tag: 'Single-Var Delta Lock',
      chip: 'v1 → v2 局部锁定',
      copy: '换装则严守骨相与光线，改词则保留动作因果，绝不无故推翻已过审镜头。',
      svg: `
        <svg class="axiom-ag__svg" viewBox="0 0 480 142" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="01 单变量精确窄修工程锁定图解">
          <rect x="8" y="10" width="176" height="56" rx="9" fill="#FFFFFF" stroke="#DCE5F4" stroke-width="1.15"/>
          <circle cx="33" cy="38" r="13" fill="#F2F6FE" stroke="#1E3A8A" stroke-width="1.25"/>
          <line x1="33" y1="22" x2="33" y2="54" stroke="#2563EB" stroke-width="1" stroke-dasharray="2 2"/>
          <line x1="17" y1="38" x2="49" y2="38" stroke="#2563EB" stroke-width="1" stroke-dasharray="2 2"/>
          <circle cx="28.5" cy="35" r="1.4" fill="#1E3A8A"/>
          <circle cx="37.5" cy="35" r="1.4" fill="#1E3A8A"/>
          <path d="M29.5 43.5C31.5 45 34.5 45 36.5 43.5" stroke="#1E3A8A" stroke-width="1.2" stroke-linecap="round"/>
          <text x="55" y="34" fill="#141821" font-size="12.2" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">骨相 Lock ✓</text>
          <rect x="135" y="21" width="39" height="17" rx="8.5" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="0.9"/>
          <text x="154.5" y="33" text-anchor="middle" fill="#059669" font-size="9.5" font-weight="700" font-family="'JetBrains Mono', monospace">LOCK</text>
          <text x="53" y="52" fill="#64748B" font-size="9.2" font-family="'JetBrains Mono', 'PingFang SC', monospace">五官比例 · 视线轴冻结</text>

          <rect x="8" y="76" width="176" height="56" rx="9" fill="#FFFFFF" stroke="#DCE5F4" stroke-width="1.15"/>
          <circle cx="33" cy="104" r="13" fill="#F2F6FE" stroke="#1E3A8A" stroke-width="1.25"/>
          <path d="M26 109L33 95L40 109H26Z" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.15" stroke-linejoin="round"/>
          <text x="55" y="100" fill="#141821" font-size="12.2" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">35mm 光比 Lock ✓</text>
          <rect x="151" y="87" width="23" height="17" rx="8.5" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="0.9"/>
          <text x="162.5" y="99" text-anchor="middle" fill="#059669" font-size="10" font-weight="700" font-family="'JetBrains Mono', monospace">✓</text>
          <text x="53" y="118" fill="#64748B" font-size="9.2" font-family="'JetBrains Mono', 'PingFang SC', monospace">Key:Fill 3:1 · 焦段锁定</text>

          <line x1="197" y1="14" x2="197" y2="128" stroke="#93C5FD" stroke-width="1.2" stroke-dasharray="3.5 3.5"/>
          <circle cx="197" cy="71" r="9" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.15"/>
          <text x="197" y="74.5" text-anchor="middle" fill="#2563EB" font-size="10" font-weight="700" font-family="'JetBrains Mono', monospace">Δ</text>

          <rect x="211" y="10" width="261" height="122" rx="10" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.3"/>
          <path d="M211.6 20C211.6 14.8 215.8 10.6 221 10.6H462C467.2 10.6 471.4 14.8 471.4 20V38H211.6V20Z" fill="#EFF6FF"/>
          <line x1="211.6" y1="38" x2="471.4" y2="38" stroke="#BFDBFE" stroke-width="1"/>
          <text x="223" y="28.5" fill="#1E3A8A" font-size="11.8" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">Δ 服装/台词局部替换</text>
          <rect x="404" y="15.5" width="58" height="17" rx="8.5" fill="#2563EB"/>
          <text x="433" y="27.5" text-anchor="middle" fill="#FFFFFF" font-size="10.2" font-weight="700" font-family="'JetBrains Mono', monospace">v1→v2</text>

          <rect x="223" y="48" width="96" height="44" rx="7" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1"/>
          <text x="233" y="64" fill="#64748B" font-size="9.8" font-weight="600" font-family="'JetBrains Mono', monospace">v1 · 已过审</text>
          <text x="233" y="81" fill="#64748B" font-size="10.8" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">旧装束 / 原词</text>

          <path d="M326 70H352M347 65L353 70L347 75" stroke="#2563EB" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>

          <rect x="360" y="48" width="100" height="44" rx="7" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2"/>
          <text x="370" y="64" fill="#2563EB" font-size="9.8" font-weight="700" font-family="'JetBrains Mono', monospace">v2 · 精确窄修</text>
          <text x="370" y="81" fill="#1E3A8A" font-size="10.8" font-weight="600" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">新装 / 保留因果</text>

          <rect x="223" y="102" width="54" height="19" rx="5" fill="#F1F5F9"/>
          <text x="250" y="115" text-anchor="middle" fill="#64748B" font-size="9.4" font-family="'JetBrains Mono', monospace">CUT01 ✓</text>
          <rect x="283" y="102" width="54" height="19" rx="5" fill="#F1F5F9"/>
          <text x="310" y="115" text-anchor="middle" fill="#64748B" font-size="9.4" font-family="'JetBrains Mono', monospace">CUT02 ✓</text>
          <rect x="343" y="102" width="58" height="19" rx="5" fill="#DBEAFE" stroke="#2563EB" stroke-width="1"/>
          <text x="372" y="115" text-anchor="middle" fill="#1E3A8A" font-size="9.4" font-weight="700" font-family="'JetBrains Mono', monospace">CUT03 Δ</text>
          <rect x="407" y="102" width="53" height="19" rx="5" fill="#F1F5F9"/>
          <text x="433.5" y="115" text-anchor="middle" fill="#64748B" font-size="9.4" font-family="'JetBrains Mono', monospace">CUT04 ✓</text>
        </svg>
      `
    },
    {
      idx: '02',
      titleSegs: ['参考图', '职责解耦'],
      titleFull: '参考图职责解耦',
      tag: 'Isolated Ref Routing',
      chip: '3-Lane 零串染路由',
      copy: '严格隔离面部、服装姿态与空间环境参考职责，从源头切断多图混取漂移。',
      svg: `
        <svg class="axiom-ag__svg" viewBox="0 0 480 142" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="02 参考图职责解耦三通道隔离路由图解">
          <rect x="8" y="11" width="168" height="34" rx="8" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="1.2"/>
          <rect x="15" y="18" width="19" height="20" rx="5" fill="#EFF6FF"/>
          <text x="24.5" y="31.5" text-anchor="middle" fill="#2563EB" font-size="10.2" font-weight="700" font-family="'JetBrains Mono', monospace">R1</text>
          <text x="41" y="32.5" fill="#141821" font-size="11.8" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', sans-serif">[@面部母图]</text>
          <text x="168" y="32" text-anchor="end" fill="#2563EB" font-size="9.5" font-weight="600" font-family="system-ui, 'PingFang SC', sans-serif">仅取骨相</text>

          <rect x="8" y="54" width="168" height="34" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.15"/>
          <rect x="15" y="61" width="19" height="20" rx="5" fill="#F1F5F9"/>
          <text x="24.5" y="74.5" text-anchor="middle" fill="#1E3A8A" font-size="10.2" font-weight="700" font-family="'JetBrains Mono', monospace">R2</text>
          <text x="41" y="75.5" fill="#141821" font-size="11.8" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', sans-serif">[@服装姿态]</text>
          <text x="168" y="75" text-anchor="end" fill="#1E3A8A" font-size="9.5" font-weight="600" font-family="system-ui, 'PingFang SC', sans-serif">CV遮头</text>

          <rect x="8" y="97" width="168" height="34" rx="8" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.15"/>
          <rect x="15" y="104" width="19" height="20" rx="5" fill="#F1F5F9"/>
          <text x="24.5" y="117.5" text-anchor="middle" fill="#475569" font-size="10.2" font-weight="700" font-family="'JetBrains Mono', monospace">R3</text>
          <text x="41" y="118.5" fill="#141821" font-size="11.8" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', sans-serif">[@空间锚点]</text>
          <text x="168" y="118" text-anchor="end" fill="#64748B" font-size="9.5" font-weight="600" font-family="system-ui, 'PingFang SC', sans-serif">3D朝向</text>

          <path d="M176 28C215 28 242 42 288 42" stroke="#2563EB" stroke-width="1.75" stroke-linecap="round"/>
          <circle cx="288" cy="42" r="3" fill="#2563EB"/>

          <line x1="184" y1="49.5" x2="278" y2="49.5" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3.5 3"/>
          <rect x="206" y="42.5" width="52" height="14" rx="7" fill="#F8FAFC" stroke="#DCE5F4" stroke-width="0.9"/>
          <text x="232" y="52.3" text-anchor="middle" fill="#64748B" font-size="8.6" font-family="'JetBrains Mono', 'PingFang SC', monospace">⊘ 禁跨轨</text>

          <path d="M176 71H288" stroke="#1E3A8A" stroke-width="1.75" stroke-linecap="round"/>
          <circle cx="288" cy="71" r="3" fill="#1E3A8A"/>

          <line x1="184" y1="92.5" x2="278" y2="92.5" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3.5 3"/>
          <rect x="206" y="85.5" width="52" height="14" rx="7" fill="#F8FAFC" stroke="#DCE5F4" stroke-width="0.9"/>
          <text x="232" y="95.3" text-anchor="middle" fill="#64748B" font-size="8.6" font-family="'JetBrains Mono', 'PingFang SC', monospace">⊘ 零混取</text>

          <path d="M176 114C215 114 242 100 288 100" stroke="#475569" stroke-width="1.75" stroke-linecap="round"/>
          <circle cx="288" cy="100" r="3" fill="#475569"/>

          <rect x="292" y="12" width="180" height="118" rx="10" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.3"/>
          <rect x="303" y="21" width="158" height="20" rx="6" fill="#EFF6FF"/>
          <text x="382" y="34.5" text-anchor="middle" fill="#2563EB" font-size="9.6" font-weight="700" font-family="'JetBrains Mono', monospace">ZERO-BLEED ROUTER</text>
          <text x="382" y="60" text-anchor="middle" fill="#141821" font-size="13" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">零串染隔离编译器</text>

          <rect x="304" y="71" width="156" height="48" rx="7" fill="#F8FAFF" stroke="#E2E8F5" stroke-width="1"/>
          <text x="314" y="87" fill="#1E3A8A" font-size="10.2" font-weight="600" font-family="system-ui, 'PingFang SC', sans-serif">✓ 面部骨相零漂移</text>
          <text x="314" y="102" fill="#1E3A8A" font-size="10.2" font-weight="600" font-family="system-ui, 'PingFang SC', sans-serif">✓ 服装光影不串脸</text>
          <text x="314" y="116" fill="#475569" font-size="9.6" font-family="'JetBrains Mono', 'PingFang SC', monospace">ID ⊥ POSE ⊥ SPACE</text>
        </svg>
      `
    },
    {
      idx: '03',
      titleSegs: ['物理透视', '高于磨皮'],
      titleFull: '物理透视高于磨皮',
      tag: '180° Axis & Occlusion',
      chip: '180° 轴线与前景遮挡',
      copy: '区分画面裁切与重架摄影机位，优先修正遮挡关系、视线轴线与真实光比。',
      svg: `
        <svg class="axiom-ag__svg" viewBox="0 0 480 142" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="03 物理透视高于磨皮 180度摄影机轴线与前景遮挡图解">
          <rect x="8" y="10" width="310" height="122" rx="10" fill="#FFFFFF" stroke="#DCE5F4" stroke-width="1.15"/>
          <rect x="14" y="15" width="298" height="26" rx="6" fill="#F8FAFC"/>
          <text x="163" y="31.5" text-anchor="middle" fill="#94A3B8" font-size="9.6" font-weight="600" font-family="'JetBrains Mono', 'PingFang SC', monospace">✕ 越轴禁区 (Cross-Axis Forbidden Zone)</text>

          <path d="M74 114L104 51L146 51Z" fill="#2563EB" fill-opacity="0.09" stroke="#93C5FD" stroke-width="1"/>
          <path d="M252 114L180 51L222 51Z" fill="#1E3A8A" fill-opacity="0.08" stroke="#93C5FD" stroke-width="1"/>

          <line x1="22" y1="51" x2="304" y2="51" stroke="#2563EB" stroke-width="1.5" stroke-dasharray="5 3"/>
          <text x="163" y="47" text-anchor="middle" fill="#2563EB" font-size="9.6" font-weight="700" font-family="'JetBrains Mono', monospace">Camera A/B 180° Axis</text>

          <circle cx="104" cy="51" r="7.5" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="1.6"/>
          <text x="104" y="54.2" text-anchor="middle" fill="#1E3A8A" font-size="8.8" font-weight="700" font-family="'JetBrains Mono', monospace">A</text>
          <circle cx="222" cy="51" r="7.5" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="1.6"/>
          <text x="222" y="54.2" text-anchor="middle" fill="#1E3A8A" font-size="8.8" font-weight="700" font-family="'JetBrains Mono', monospace">B</text>

          <rect x="114" y="72" width="98" height="19" rx="5" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.15"/>
          <text x="163" y="84.8" text-anchor="middle" fill="#1E3A8A" font-size="10.2" font-weight="700" font-family="system-ui, 'PingFang SC', sans-serif">前景遮挡层 (Z0)</text>

          <rect x="44" y="104" width="62" height="21" rx="6" fill="#1E3A8A"/>
          <text x="75" y="118" text-anchor="middle" fill="#FFFFFF" font-size="9.6" font-weight="700" font-family="'JetBrains Mono', monospace">Cam A 35</text>

          <rect x="220" y="104" width="62" height="21" rx="6" fill="#2563EB"/>
          <text x="251" y="118" text-anchor="middle" fill="#FFFFFF" font-size="9.6" font-weight="700" font-family="'JetBrains Mono', monospace">Cam B 50</text>

          <rect x="330" y="10" width="142" height="36" rx="8" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.2"/>
          <text x="341" y="25.5" fill="#2563EB" font-size="9.4" font-weight="700" font-family="'JetBrains Mono', monospace">P1 · OCCLUSION</text>
          <text x="341" y="39.5" fill="#141821" font-size="11.2" font-weight="700" font-family="system-ui, 'PingFang SC', sans-serif">空间遮挡与重架机位</text>

          <rect x="330" y="53" width="142" height="36" rx="8" fill="#FFFFFF" stroke="#DCE5F4" stroke-width="1.15"/>
          <text x="341" y="68.5" fill="#1E3A8A" font-size="9.4" font-weight="700" font-family="'JetBrains Mono', monospace">P2 · EYELINE</text>
          <text x="341" y="82.5" fill="#141821" font-size="11.2" font-weight="700" font-family="system-ui, 'PingFang SC', sans-serif">视线轴线与真实光比</text>

          <rect x="330" y="96" width="142" height="36" rx="8" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
          <text x="341" y="111.5" fill="#94A3B8" font-size="9.4" font-weight="600" font-family="'JetBrains Mono', monospace">REJECTED ✕</text>
          <text x="341" y="125.5" fill="#64748B" font-size="11" font-family="system-ui, 'PingFang SC', sans-serif">拒绝塑料感伪磨皮</text>
        </svg>
      `
    },
    {
      idx: '04',
      titleSegs: ['同素材', '成片率选型'],
      titleFull: '同素材成片率选型',
      tag: 'Empirical Pass-Rate',
      chip: '动作自洽 92% · 返修 -64%',
      copy: '拒绝脱离场景的空洞跑分，在真实剧集素材上按动作自洽度与返修工时选型。',
      svg: `
        <svg class="axiom-ag__svg" viewBox="0 0 480 142" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="04 同素材成片率选型 动作自洽度92%与返修工时-64%横向对比图">
          <defs>
            <linearGradient id="zfAgBarCobalt4" x1="150" y1="0" x2="394" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#1E3A8A"/>
              <stop offset="100%" stop-color="#2563EB"/>
            </linearGradient>
          </defs>
          <rect x="8" y="10" width="464" height="122" rx="10" fill="#FFFFFF" stroke="#DCE5F4" stroke-width="1.15"/>

          <text x="22" y="29" fill="#64748B" font-size="9.8" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', monospace">REAL EPISODE FOOTAGE BENCHMARK · 同组真实剧集素材实测</text>
          <rect x="366" y="17" width="94" height="17" rx="8.5" fill="#EFF6FF"/>
          <text x="413" y="28.8" text-anchor="middle" fill="#2563EB" font-size="9.4" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', monospace">一次过审实测</text>
          <line x1="22" y1="38" x2="458" y2="38" stroke="#EEF2F9" stroke-width="1"/>

          <text x="22" y="59" fill="#141821" font-size="12.4" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">动作自洽度</text>
          <text x="22" y="73.5" fill="#64748B" font-size="9.5" font-family="system-ui, 'PingFang SC', sans-serif">物理因果 · 表演连续</text>

          <rect x="144" y="51" width="246" height="17" rx="8.5" fill="#EEF3FC"/>
          <rect x="144" y="51" width="226.3" height="17" rx="8.5" fill="url(#zfAgBarCobalt4)"/>
          <line x1="286" y1="47" x2="286" y2="72" stroke="#94A3B8" stroke-width="1.1" stroke-dasharray="2.5 2"/>
          <text x="286" y="45" text-anchor="middle" fill="#94A3B8" font-size="8.4" font-family="'JetBrains Mono', 'PingFang SC', monospace">跑分均值58%</text>

          <rect x="400" y="47.5" width="58" height="24" rx="7" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1"/>
          <text x="429" y="63.8" text-anchor="middle" fill="#2563EB" font-size="13.5" font-weight="800" font-family="'JetBrains Mono', monospace">92%</text>

          <text x="22" y="102" fill="#141821" font-size="12.4" font-weight="700" font-family="system-ui, -apple-system, 'PingFang SC', sans-serif">返修工时</text>
          <text x="22" y="116.5" fill="#64748B" font-size="9.5" font-family="'JetBrains Mono', 'PingFang SC', monospace">单集 3.6h → 1.3h</text>

          <rect x="144" y="94" width="246" height="17" rx="8.5" fill="#EEF3FC"/>
          <rect x="232.5" y="94" width="157.5" height="17" rx="8.5" fill="#DBEAFE" fill-opacity="0.48" stroke="#60A5FA" stroke-width="1" stroke-dasharray="3.5 2.5"/>
          <rect x="144" y="94" width="88.5" height="17" rx="8.5" fill="#1E3A8A"/>
          <text x="311" y="105.8" text-anchor="middle" fill="#2563EB" font-size="9.2" font-weight="700" font-family="'JetBrains Mono', 'PingFang SC', monospace">省去 64% 废片返工</text>

          <rect x="400" y="90.5" width="58" height="24" rx="7" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="1"/>
          <text x="429" y="106.8" text-anchor="middle" fill="#059669" font-size="13.2" font-weight="800" font-family="'JetBrains Mono', monospace">-64%</text>
        </svg>
      `
    }
  ];

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* ==================== Part A: ReactBits RubberSegment on #workTrackBar ==================== */
      #workTrackBar.zf-rs-upgraded {
        --rs-track: rgba(226, 235, 249, 0.88);
        --rs-thumb: #FFFFFF;
        --rs-ink: #475569;
        --rs-ink-active: #141821;
        --rs-inset: 3.5px;
        --rs-ease-out: cubic-bezier(0.23, 1, 0.32, 1);

        position: relative !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 2px !important;
        flex-wrap: nowrap !important;
        max-width: 100% !important;
        padding: var(--rs-inset) !important;
        border-radius: 999px !important;
        background: var(--rs-track) !important;
        border: 1px solid rgba(15, 23, 42, 0.072) !important;
        box-shadow:
          inset 0 1px 2px rgba(15, 23, 42, 0.055),
          inset 0 0 0 1px rgba(255, 255, 255, 0.55) !important;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        isolation: isolate;
      }

      #workTrackBar.zf-rs-upgraded > #workTrackGlider,
      #workTrackBar.zf-rs-upgraded > .filter-glider:not(.zf-rs-pill) {
        display: none !important;
      }

      #workTrackBar.zf-rs-upgraded .zf-rs-pill {
        position: absolute;
        top: var(--rs-inset);
        bottom: var(--rs-inset);
        left: var(--rs-inset);
        width: 0;
        border-radius: 999px;
        background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFF 100%);
        box-shadow:
          0 4px 12px -2px rgba(15, 23, 42, 0.10),
          0 1px 3px rgba(15, 23, 42, 0.05),
          inset 0 0 0 1px rgba(37, 99, 235, 0.15),
          inset 0 1px 0 #FFFFFF;
        pointer-events: none !important;
        z-index: 0;
        transform: translate3d(0, 0, 0);
        will-change: transform, width;
      }

      #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack] {
        position: relative;
        z-index: 1;
        color: var(--rs-ink) !important;
        font-weight: 600 !important;
        letter-spacing: -0.01em !important;
        background: transparent !important;
        cursor: pointer;
        outline: none;
        transition:
          color 160ms ease,
          opacity 160ms ease,
          transform 160ms var(--rs-ease-out);
      }

      #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack] .filter-cnt {
        color: #64748B !important;
        background: rgba(15, 23, 42, 0.058) !important;
        transition: background 160ms ease, color 160ms ease;
      }

      #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack].active {
        cursor: grab;
      }

      #workTrackBar.zf-rs-upgraded[data-rs-held],
      #workTrackBar.zf-rs-upgraded[data-rs-held] .filter-tab[data-wtrack] {
        cursor: grabbing !important;
      }

      #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack][data-rs-pressed] {
        transform: scale(0.965);
      }

      #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack]:focus-visible {
        box-shadow: 0 0 0 2px #2563EB;
      }

      @media (hover: hover) and (pointer: fine) {
        #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack]:not(.active):hover {
          color: #1E293B !important;
        }
      }

      /* Clipped Active-Ink Mirror Overlay (Authentic RubberSegment opaque thumb + clip-path wipe) */
      #workTrackBar.zf-rs-upgraded .zf-rs-overlay {
        position: absolute;
        top: var(--rs-inset);
        bottom: var(--rs-inset);
        left: var(--rs-inset);
        background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFF 100%);
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.16),
          inset 0 1px 0 #FFFFFF;
        pointer-events: none !important;
        z-index: 2;
        overflow: hidden;
        will-change: clip-path;
      }

      #workTrackBar.zf-rs-upgraded .zf-rs-copy {
        position: absolute;
        top: 0;
        bottom: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4.5px;
        padding: 0;
        white-space: nowrap;
        font-family: var(--font-sans, inherit);
        font-size: 11.9px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: var(--rs-ink-active);
        pointer-events: none !important;
      }

      #workTrackBar.zf-rs-upgraded .zf-rs-copy .filter-cnt {
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 650;
        color: #2563EB !important;
        background: rgba(37, 99, 235, 0.115) !important;
        padding: 0 5.5px;
        border-radius: 999px;
      }

      @media (max-width: 400px) {
        #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack] {
          padding: 5.5px 9.5px !important;
          font-size: 11.3px !important;
        }
        #workTrackBar.zf-rs-upgraded .zf-rs-copy {
          font-size: 11.3px;
        }
      }

      /* ==================== Part B: ReactBits AccordionGallery Director Axioms Stage ==================== */
      #zfAxiomsAccordionRoot {
        display: block !important;
        position: relative;
        width: 100%;
        max-width: 100%;
        margin-top: 14px;
        padding: 0 !important;
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }

      .zf-ag-shell {
        width: 100%;
        max-width: 100%;
      }

      .zf-ag-eyebrow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 9px;
        padding: 0 2px;
      }

      .zf-ag-eyebrow-left {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      .zf-ag-kicker {
        font-family: var(--font-mono, monospace);
        font-size: 10.2px;
        font-weight: 650;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #2563EB;
        background: rgba(37, 99, 235, 0.085);
        padding: 2px 8px;
        border-radius: 999px;
      }

      .zf-ag-heading {
        font-family: var(--font-serif, Georgia, serif);
        font-size: 14.5px;
        font-weight: 600;
        color: #141821;
      }

      .zf-ag-hint {
        font-family: var(--font-mono, monospace);
        font-size: 10.2px;
        color: #717A8C;
      }

      /* ReactBits AccordionGallery Horizontal Stage (> 768px) */
      .zf-ag-stage {
        --ag-gap: 11px;
        --ag-radius: 18px;
        --ag-open-inner-w: 520px;

        display: flex;
        flex-direction: row;
        gap: var(--ag-gap);
        width: 100%;
        max-width: 100%;
        height: 326px;
        perspective: 1400px;
        perspective-origin: 50% 50%;
      }

      .zf-ag-panel {
        position: relative;
        flex: 1 1 0%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        border-radius: var(--ag-radius);
        cursor: pointer;
        outline: none;
        text-align: left;
        background: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.076),
          inset 0 1px 0 #FFFFFF,
          0 14px 32px -22px rgba(15, 23, 42, 0.14),
          0 4px 12px -8px rgba(15, 23, 42, 0.06);
        transform-origin: center center;
        -webkit-tap-highlight-color: transparent;
        transition: box-shadow 220ms ease, background 220ms ease;
      }

      .zf-ag-panel:hover {
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.20),
          inset 0 1px 0 #FFFFFF,
          0 18px 38px -22px rgba(30, 58, 138, 0.16);
      }

      .zf-ag-panel.ag-panel--active {
        cursor: default;
        background: linear-gradient(180deg, #FFFFFF 0%, #F6F9FF 100%);
        box-shadow:
          inset 0 0 0 1.25px rgba(37, 99, 235, 0.26),
          inset 0 1px 0 #FFFFFF,
          0 20px 44px -24px rgba(15, 23, 42, 0.17),
          0 6px 16px -10px rgba(37, 99, 235, 0.10);
      }

      .zf-ag-panel:focus-visible {
        box-shadow:
          0 0 0 2px #2563EB,
          inset 0 0 0 1px rgba(37, 99, 235, 0.35),
          0 18px 38px -22px rgba(30, 58, 138, 0.18);
      }

      .axiom-ag__inner {
        position: relative;
        width: 100%;
        height: 100%;
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-width: 0;
      }

      /* Header (Shared in Collapsed & Expanded States) */
      .axiom-ag__header {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        flex-shrink: 0;
      }

      .axiom-ag__top-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .axiom-ag__idx {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-family: var(--font-mono, monospace);
        font-size: 10.8px;
        font-weight: 700;
        letter-spacing: 0.04em;
        height: 22px;
        padding: 0 8px;
        border-radius: 7px;
        color: #2563EB;
        background: rgba(37, 99, 235, 0.088);
        transition: background 200ms ease, color 200ms ease, box-shadow 200ms ease;
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__idx {
        color: #FFFFFF;
        background: #2563EB;
        box-shadow: 0 3px 10px rgba(37, 99, 235, 0.24);
      }

      .axiom-ag__chevron {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: #717A8C;
        background: rgba(15, 23, 42, 0.036);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.06);
        transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), color 180ms ease, background 180ms ease;
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__chevron {
        color: #2563EB;
        background: rgba(37, 99, 235, 0.09);
        transform: rotate(90deg);
      }

      .axiom-ag__title-wrap {
        display: flex;
        flex-direction: column;
        gap: 2.5px;
        min-width: 0;
      }

      .axiom-ag__title {
        font-family: var(--font-serif, Georgia, serif);
        font-size: clamp(14.5px, 1.32vw, 17.5px);
        font-weight: 650;
        line-height: 1.28;
        letter-spacing: -0.015em;
        color: #141821;
        margin: 0;
        word-break: keep-all;
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__title {
        font-size: clamp(16px, 1.48vw, 19px);
        color: #0F172A;
      }

      .axiom-ag__t-seg {
        display: inline-block;
      }

      .axiom-ag__tag {
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 560;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: #717A8C;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        transition: color 200ms ease;
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__tag {
        color: #2563EB;
      }

      /* Collapsed Architectural Micro-Preview (Desktop Inactive Panels) */
      .axiom-ag__collapsed-preview {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        pointer-events: none;
        transition: opacity 180ms ease, transform 220ms ease;
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__collapsed-preview {
        opacity: 0 !important;
        transform: translate3d(0, 8px, 0);
      }

      .axiom-ag__chip {
        display: inline-flex;
        align-items: center;
        align-self: flex-start;
        max-width: 100%;
        font-family: var(--font-mono, monospace);
        font-size: 10px;
        font-weight: 600;
        color: #1E3A8A;
        background: rgba(37, 99, 235, 0.072);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.14);
        padding: 3px 8.5px;
        border-radius: 7px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .axiom-ag__rail-ticks {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .axiom-ag__rail-ticks span {
        height: 2.5px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.11);
        flex: 1;
      }

      .axiom-ag__rail-ticks span.is-accent {
        flex: 1.8;
        background: rgba(37, 99, 235, 0.42);
      }

      /* Expanded Content Stage (SVG Engineering Schematic + Verbatim Rule Copy) */
      .axiom-ag__drawer {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        margin-top: 10px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
      }

      .axiom-ag__drawer-inner {
        width: var(--ag-open-inner-w, 100%);
        max-width: none;
        display: flex;
        flex-direction: column;
        gap: 10px;
        opacity: 0;
        pointer-events: none;
        transform: translate3d(-10px, 0, 0);
      }

      .zf-ag-panel.ag-panel--active .axiom-ag__drawer-inner {
        opacity: 1;
        pointer-events: auto;
        transform: translate3d(0, 0, 0);
      }

      .axiom-ag__visual {
        position: relative;
        width: 100%;
        border-radius: 13px;
        padding: 6px 8px;
        background:
          radial-gradient(rgba(30, 58, 138, 0.065) 1px, transparent 1px) 0 0 / 16px 16px,
          linear-gradient(180deg, #F5F8FE 0%, #EDF3FC 100%);
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.068),
          inset 0 1px 2px rgba(15, 23, 42, 0.03);
        overflow: hidden;
      }

      .axiom-ag__svg {
        display: block;
        width: 100%;
        height: auto;
        max-height: 146px;
        user-select: none;
      }

      .axiom-ag__copy-row {
        display: flex;
        align-items: stretch;
        gap: 10px;
        padding: 1px 2px 0;
      }

      .axiom-ag__bar {
        flex: 0 0 3px;
        width: 3px;
        border-radius: 3px;
        background: #2563EB;
      }

      .axiom-ag__copy {
        margin: 0;
        font-family: var(--font-sans, sans-serif);
        font-size: 12.8px;
        font-weight: 510;
        line-height: 1.56;
        color: #334155;
      }

      /* ==================== Mobile & Tablet (<= 768px): Vertical Tap-to-Expand Accordion ==================== */
      @media (max-width: 768px) {
        .zf-ag-hint {
          display: none;
        }

        .zf-ag-stage,
        .zf-ag-stage.zf-ag--vertical {
          flex-direction: column !important;
          height: auto !important;
          perspective: none !important;
          gap: 9px;
        }

        .zf-ag-panel {
          flex: none !important;
          width: 100% !important;
          max-width: 100% !important;
          transform: none !important;
          border-radius: 16px;
        }

        .axiom-ag__inner {
          padding: 13px 14px;
          height: auto;
        }

        .axiom-ag__header {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .axiom-ag__top-row {
          display: contents;
        }

        .axiom-ag__idx {
          order: 1;
          flex-shrink: 0;
        }

        .axiom-ag__title-wrap {
          order: 2;
          flex: 1 1 auto;
          min-width: 0;
        }

        .axiom-ag__title,
        .zf-ag-panel.ag-panel--active .axiom-ag__title {
          font-size: 15.2px;
        }

        .axiom-ag__chevron {
          order: 3;
        }

        .zf-ag-panel.ag-panel--active .axiom-ag__chevron {
          transform: rotate(90deg);
        }

        .axiom-ag__collapsed-preview {
          display: none !important;
        }

        .axiom-ag__drawer {
          display: grid;
          grid-template-rows: 0fr;
          margin-top: 0;
          transition:
            grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1),
            margin-top 280ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        .zf-ag-panel.ag-panel--active .axiom-ag__drawer {
          grid-template-rows: 1fr;
          margin-top: 11px;
        }

        .axiom-ag__drawer-inner {
          width: 100% !important;
          min-height: 0;
          overflow: hidden;
          transform: none !important;
          opacity: 0 !important;
          transition: opacity 220ms ease;
        }

        .zf-ag-panel.ag-panel--active .axiom-ag__drawer-inner {
          opacity: 1 !important;
        }

        .axiom-ag__visual {
          padding: 6px;
        }

        .axiom-ag__svg {
          max-height: none;
        }

        .axiom-ag__copy {
          font-size: 12.5px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        #workTrackBar.zf-rs-upgraded .filter-tab[data-wtrack],
        .zf-ag-panel,
        .axiom-ag__chevron,
        .axiom-ag__drawer,
        .axiom-ag__drawer-inner,
        .axiom-ag__collapsed-preview {
          transition: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== Shared Math & 240Hz Spring Helpers ==================== */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const FIXED_DT = 1 / 240;

  // Cubic-bezier(0.23, 1, 0.32, 1) evaluator for RubberSegment's initial 190ms dilation phase
  function cubicBezierEaseOut(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // Newton-Raphson solve x(u) = t for P1=(0.23, 1.0), P2=(0.32, 1.0)
    const cx = 3 * 0.23;
    const bx = 3 * (0.32 - 0.23) - cx;
    const ax = 1 - cx - bx;
    let u = t;
    for (let k = 0; k < 5; k++) {
      const x = ((ax * u + bx) * u + cx) * u - t;
      if (Math.abs(x) < 1e-5) break;
      const dx = (3 * ax * u + 2 * bx) * u + cx;
      if (Math.abs(dx) < 1e-5) break;
      u -= x / dx;
    }
    u = clamp(u, 0, 1);
    const cy = 3 * 1.0;
    const by = 3 * (1.0 - 1.0) - cy;
    const ay = 1 - cy - by;
    return ((ay * u + by) * u + cy) * u;
  }

  function makeSpringParams(durationSec, bounce) {
    const T = Math.max(0.08, durationSec);
    const omega = (2 * Math.PI) / T;
    const zeta = Math.max(0.15, 1 - clamp(bounce || 0, 0, 0.85));
    return {
      k: omega * omega,
      c: 2 * zeta * omega
    };
  }

  /* ==================== Part A: ReactBits RubberSegment Enhancer (#workTrackBar) ==================== */
  function mountZFilmWorkTrackRubberSegment(targetSelector = '#workTrackBar', options = {}) {
    injectStyles();
    const track =
      typeof targetSelector === 'string' ? document.querySelector(targetSelector) : targetSelector;
    if (!track) return null;
    if (track._zfRubberSegmentInstance) {
      track._zfRubberSegmentInstance.measure();
      return track._zfRubberSegmentInstance;
    }

    const buttons = Array.from(track.querySelectorAll('[data-wtrack]'));
    if (buttons.length < 2) return null;

    const cfg = {
      stretch: options.stretch ?? 96,
      squash: options.squash ?? 3.5,
      speed: options.speed ?? 1,
      glide: options.glide ?? 75
    };

    const DILATE = 0.19 / cfg.speed;
    const HANDOFF = 0.105 / cfg.speed;
    const FLICK = 110;
    const MAX_VELOCITY = 2000;
    const DEADZONE = 4;
    const RUBBER = 0.55;

    const SPRING_UI = makeSpringParams(0.3 / cfg.speed, 0);
    const SPRING_MOMENTUM = makeSpringParams(0.4 / cfg.speed, 0.2);
    const SPRING_RELAX = makeSpringParams(0.16 / cfg.speed, 0);

    const mqlReduced = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : { matches: false };

    track.classList.add('zf-rs-upgraded');

    // Create physical porcelain thumb pill (z-index: 0) + clipped active-copy mirror overlay (z-index: 2)
    const pill = document.createElement('div');
    pill.className = 'zf-rs-pill';
    pill.setAttribute('aria-hidden', 'true');

    const overlay = document.createElement('div');
    overlay.className = 'zf-rs-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    const copies = buttons.map((btn) => {
      const span = document.createElement('span');
      span.className = 'zf-rs-copy';
      // Clone inner nodes safely while stripping any IDs to avoid duplicate ID collisions
      const cloneFrag = btn.cloneNode(true);
      cloneFrag.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
      span.innerHTML = cloneFrag.innerHTML;
      overlay.appendChild(span);
      return span;
    });

    track.insertBefore(pill, track.firstChild);
    track.appendChild(overlay);

    // Ensure global window.zfSwitchWorksTrack helper always works even if host HTML relies on button clicks
    if (typeof window.zfSwitchWorksTrack !== 'function') {
      window.zfSwitchWorksTrack = function (trackKey) {
        const btn = track.querySelector(`[data-wtrack="${trackKey}"]`);
        if (btn) btn.click();
      };
    }

    const findActiveIndex = () => {
      const idx = buttons.findIndex((b) => b.classList.contains('active'));
      return idx >= 0 ? idx : 0;
    };

    let committed = findActiveIndex();
    let slots = buttons.map(() => ({ l: 0, r: 0 }));
    let innerW = 0;
    let insetPx = 3.5;

    // Independent 1D edge physics state (edgeL & edgeR) matching RubberSegment.jsx
    const makeEdge = () => ({
      x: 0,
      v: 0,
      mode: 'idle', // 'idle' | 'tween' | 'spring'
      from: 0,
      to: 0,
      t: 0,
      dur: DILATE,
      spring: SPRING_UI,
      nextTo: null,
      nextSpring: null
    });

    const edgeL = makeEdge();
    const edgeR = makeEdge();
    let handoffTimer = 0;
    let gen = 0;
    let rafId = 0;
    let lastTs = 0;
    let accum = 0;
    let drag = null;
    let suppressNextClickAnim = false;
    let blockPostDragTrustedClick = false;
    let blockClickResetTimer = 0;

    const rubber = (over, dim) => (over * dim * RUBBER) / (Math.max(1, dim) + RUBBER * Math.abs(over));
    const project = (v, glide) => {
      const d = 1 - 0.1 * Math.pow(0.05, glide / 100);
      return ((v / 1000) * d) / (1 - d);
    };
    const velocityOf = (hist, now) => {
      const recent = hist.filter(([t]) => now - t <= 100);
      if (recent.length < 2) return 0;
      const [t0, x0] = recent[0];
      const [t1, x1] = recent[recent.length - 1];
      return t1 - t0 >= 8 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
    };
    const nearestSlot = (x) => {
      let best = 0;
      for (let i = 1; i < slots.length; i++) {
        const midI = (slots[i].l + slots[i].r) * 0.5;
        const midB = (slots[best].l + slots[best].r) * 0.5;
        if (Math.abs(midI - x) < Math.abs(midB - x)) best = i;
      }
      return best;
    };

    function renderThumb() {
      const l = edgeL.x;
      const r = Math.max(l, edgeR.x);
      const w = Math.max(0, r - l);
      pill.style.transform = `translate3d(${l.toFixed(2)}px, 0, 0)`;
      pill.style.width = `${w.toFixed(2)}px`;
      const clipRight = Math.max(0, innerW - r);
      const clipLeft = Math.max(0, l);
      overlay.style.clipPath = `inset(0 ${clipRight.toFixed(2)}px 0 ${clipLeft.toFixed(2)}px round 999px)`;
    }

    function stopPhysics() {
      if (handoffTimer) {
        clearTimeout(handoffTimer);
        handoffTimer = 0;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      edgeL.mode = 'idle';
      edgeR.mode = 'idle';
      edgeL.v = 0;
      edgeR.v = 0;
      edgeL.nextTo = null;
      edgeR.nextTo = null;
    }

    function jumpTo(idx) {
      const s = slots[idx];
      if (!s) return;
      stopPhysics();
      gen += 1;
      edgeL.x = s.l;
      edgeR.x = s.r;
      edgeL.to = s.l;
      edgeR.to = s.r;
      renderThumb();
    }

    function stepEdge(edge, dt) {
      if (edge.mode === 'idle') return false;
      if (edge.mode === 'tween') {
        const prevX = edge.x;
        edge.t += dt;
        const p = clamp(edge.t / Math.max(0.001, edge.dur), 0, 1);
        const eased = cubicBezierEaseOut(p);
        edge.x = edge.from + (edge.to - edge.from) * eased;
        edge.v = (edge.x - prevX) / dt;
        if (p >= 1) {
          edge.x = edge.to;
          edge.v = 0;
          edge.mode = 'idle';
          return false;
        }
        return true;
      }
      if (edge.mode === 'spring') {
        const disp = edge.x - edge.to;
        const acc = -edge.spring.k * disp - edge.spring.c * edge.v;
        edge.v += acc * dt;
        edge.x += edge.v * dt;
        if (Math.abs(edge.x - edge.to) < 0.08 && Math.abs(edge.v) < 0.6) {
          edge.x = edge.to;
          if (edge.nextTo !== null) {
            edge.to = edge.nextTo;
            edge.spring = edge.nextSpring || SPRING_RELAX;
            edge.nextTo = null;
            edge.nextSpring = null;
            return true;
          }
          edge.v = 0;
          edge.mode = 'idle';
          return false;
        }
        return true;
      }
      return false;
    }

    function tick(now) {
      if (document.hidden) {
        jumpTo(committed);
        return;
      }
      const frameDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      accum += frameDt;

      let active = edgeL.mode !== 'idle' || edgeR.mode !== 'idle';
      while (accum >= FIXED_DT) {
        const aL = stepEdge(edgeL, FIXED_DT);
        const aR = stepEdge(edgeR, FIXED_DT);
        active = aL || aR;
        accum -= FIXED_DT;
      }

      renderThumb();
      if (active) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }

    function ensureLoop() {
      if (rafId) return;
      lastTs = performance.now();
      accum = 0;
      rafId = requestAnimationFrame(tick);
    }

    function startTween(edge, target, dur) {
      edge.from = edge.x;
      edge.to = target;
      edge.t = 0;
      edge.dur = dur;
      edge.nextTo = null;
      edge.nextSpring = null;
      edge.mode = 'tween';
    }

    function startSpring(edge, target, springParams, explicitVelocity, relaxTarget) {
      edge.to = target;
      edge.spring = springParams;
      if (explicitVelocity !== null && explicitVelocity !== undefined) {
        edge.v = clamp(explicitVelocity, -MAX_VELOCITY, MAX_VELOCITY);
      } else {
        edge.v = clamp(edge.v, -MAX_VELOCITY, MAX_VELOCITY);
      }
      if (relaxTarget !== undefined && relaxTarget !== null) {
        edge.nextTo = relaxTarget;
        edge.nextSpring = SPRING_RELAX;
      } else {
        edge.nextTo = null;
        edge.nextSpring = null;
      }
      edge.mode = 'spring';
    }

    function land(to, v, isFlick, withSquash) {
      const b = slots[to];
      if (!b) return;
      if (mqlReduced.matches) {
        jumpTo(to);
        return;
      }
      gen += 1;
      const curCenter = (edgeL.x + edgeR.x) * 0.5;
      const targetCenter = (b.l + b.r) * 0.5;
      const dir = Math.sign(targetCenter - curCenter) || 1;
      const lead = dir > 0 ? edgeR : edgeL;
      const leadTo = dir > 0 ? b.r : b.l;
      const trail = dir > 0 ? edgeL : edgeR;
      const trailTo = dir > 0 ? b.l : b.r;

      startSpring(lead, leadTo, isFlick ? SPRING_MOMENTUM : SPRING_UI, v, null);
      if (!withSquash || cfg.squash <= 0) {
        startSpring(trail, trailTo, SPRING_UI, v, null);
      } else {
        startSpring(trail, trailTo + dir * cfg.squash, SPRING_UI, v, trailTo);
      }
      ensureLoop();
    }

    function travel(from, to) {
      const a = slots[from];
      const b = slots[to];
      if (!a || !b) return;
      if (handoffTimer) {
        clearTimeout(handoffTimer);
        handoffTimer = 0;
      }
      const g = ++gen;
      if (mqlReduced.matches) {
        jumpTo(to);
        return;
      }
      const u = cfg.stretch / (100 * Math.sqrt(Math.abs(to - from) || 1));
      startTween(edgeL, b.l + (Math.min(a.l, b.l) - b.l) * u, DILATE);
      startTween(edgeR, b.r + (Math.max(a.r, b.r) - b.r) * u, DILATE);
      ensureLoop();
      handoffTimer = window.setTimeout(() => {
        handoffTimer = 0;
        if (gen === g) land(to, null, false, true);
      }, HANDOFF * 1000);
    }

    function measure() {
      const cs = getComputedStyle(track);
      insetPx = parseFloat(cs.paddingLeft) || 3.5;
      slots = buttons.map((btn, i) => {
        const l = Math.max(0, btn.offsetLeft - insetPx);
        const w = btn.offsetWidth;
        const r = l + w;
        if (copies[i]) {
          copies[i].style.left = `${l.toFixed(2)}px`;
          copies[i].style.width = `${w.toFixed(2)}px`;
        }
        return { l, r };
      });
      const lastR = slots.length ? slots[slots.length - 1].r : 0;
      innerW = Math.max(lastR, track.scrollWidth - insetPx * 2);
      overlay.style.width = `${innerW.toFixed(2)}px`;
      if (!drag && edgeL.mode === 'idle' && edgeR.mode === 'idle') {
        committed = findActiveIndex();
        jumpTo(committed);
      } else {
        renderThumb();
      }
    }

    function localX(e) {
      const rect = track.getBoundingClientRect();
      const borderL = track.clientLeft || 0;
      return e.clientX - rect.left - borderL + track.scrollLeft - insetPx;
    }

    function triggerHostTrackSwitch(toIdx) {
      const targetBtn = buttons[toIdx];
      if (!targetBtn) return;
      const trackKey = targetBtn.getAttribute('data-wtrack') || 'aigc';
      suppressNextClickAnim = true;
      try {
        if (!targetBtn.classList.contains('active')) {
          targetBtn.click();
        }
        if (!targetBtn.classList.contains('active') && typeof window.zfSwitchWorksTrack === 'function') {
          window.zfSwitchWorksTrack(trackKey);
        }
      } finally {
        window.setTimeout(() => {
          suppressNextClickAnim = false;
        }, 40);
      }
    }

    // Swallow browser's synthetic post-drag click on the pointer-captured source button
    track.addEventListener(
      'click',
      (ev) => {
        if (blockPostDragTrustedClick && ev.isTrusted) {
          blockPostDragTrustedClick = false;
          if (blockClickResetTimer) {
            clearTimeout(blockClickResetTimer);
            blockClickResetTimer = 0;
          }
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
        }
      },
      true
    );

    buttons.forEach((btn, i) => {
      btn.addEventListener('pointerdown', (e) => {
        if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
        measure();
        const x = localX(e);
        const onThumb = x >= edgeL.x - 2 && x <= edgeR.x + 2;
        drag = {
          id: e.pointerId,
          x0: x,
          slot: i,
          btn,
          onThumb,
          live: false,
          offset: 0,
          w: 0,
          hist: [[e.timeStamp, x]]
        };
        if (onThumb) {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (_) {}
          stopPhysics();
          gen += 1;
        } else if (!mqlReduced.matches) {
          btn.dataset.rsPressed = '';
        }
      });

      btn.addEventListener('click', () => {
        if (suppressNextClickAnim) return;
        const trackKey = btn.getAttribute('data-wtrack') || 'aigc';
        // Queue microtask so host page's click handler runs first
        queueMicrotask(() => {
          if (!btn.classList.contains('active') && typeof window.zfSwitchWorksTrack === 'function') {
            window.zfSwitchWorksTrack(trackKey);
          }
          const nextIdx = i;
          if (nextIdx !== committed) {
            const from = committed;
            committed = nextIdx;
            travel(from, nextIdx);
          }
        });
      });

      btn.addEventListener('keydown', (e) => {
        const last = buttons.length - 1;
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = clamp(committed + 1, 0, last);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = clamp(committed - 1, 0, last);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = last;
        if (next === null) return;
        e.preventDefault();
        if (next === committed) return;
        const from = committed;
        committed = next;
        travel(from, next);
        triggerHostTrackSwitch(next);
        buttons[next].focus();
      });
    });

    const onPointerMove = (e) => {
      if (!drag || e.pointerId !== drag.id || !drag.onThumb) return;
      const x = localX(e);
      drag.hist.push([e.timeStamp, x]);
      if (drag.hist.length > 8) drag.hist.shift();
      if (!drag.live) {
        if (Math.abs(x - drag.x0) < DEADZONE) return;
        drag.live = true;
        drag.offset = drag.x0 - edgeL.x;
        drag.w = Math.max(24, edgeR.x - edgeL.x);
        track.dataset.rsHeld = '';
      }
      const l = x - drag.offset;
      const maxL = Math.max(0, innerW - drag.w);
      if (mqlReduced.matches) {
        const c = clamp(l, 0, maxL);
        edgeL.x = c;
        edgeR.x = c + drag.w;
      } else if (l < 0) {
        edgeL.x = 0;
        edgeR.x = drag.w - rubber(-l, drag.w);
      } else if (l > maxL) {
        edgeR.x = innerW;
        edgeL.x = maxL + rubber(l - maxL, drag.w);
      } else {
        edgeL.x = l;
        edgeR.x = l + drag.w;
      }
      renderThumb();
    };

    const releaseDrag = () => {
      const d = drag;
      drag = null;
      delete track.dataset.rsHeld;
      if (d && d.btn) delete d.btn.dataset.rsPressed;
      return d;
    };

    const onPointerUp = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = releaseDrag();
      if (!d.live) {
        if (d.onThumb) {
          if (mqlReduced.matches) jumpTo(committed);
          else land(committed, null, false, false);
        }
        return;
      }
      // Prevent trailing native click on captured button from reverting our drag switch
      blockPostDragTrustedClick = true;
      if (blockClickResetTimer) clearTimeout(blockClickResetTimer);
      blockClickResetTimer = window.setTimeout(() => {
        blockPostDragTrustedClick = false;
        blockClickResetTimer = 0;
      }, 90);

      const v = velocityOf(d.hist, e.timeStamp);
      const isFlick = Math.abs(v) > FLICK;
      const midProjected = (edgeL.x + edgeR.x) * 0.5 + project(v, cfg.glide);
      let to = nearestSlot(midProjected);
      if (isFlick && to === committed) {
        to = clamp(to + Math.sign(v), 0, buttons.length - 1);
      }
      const prev = committed;
      committed = to;
      if (mqlReduced.matches) jumpTo(to);
      else land(to, v, isFlick, isFlick);
      if (to !== prev) {
        triggerHostTrackSwitch(to);
      }
    };

    const onPointerCancel = (e) => {
      if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      const d = releaseDrag();
      if (d && d.onThumb) {
        if (mqlReduced.matches) jumpTo(committed);
        else land(committed, null, false, false);
      }
    };

    track.addEventListener('pointermove', onPointerMove);
    track.addEventListener('pointerup', onPointerUp);
    track.addEventListener('pointercancel', onPointerCancel);
    track.addEventListener('lostpointercapture', onPointerCancel);

    // Watch external programmatic track switches (e.g. CardNav drawer calling zfSwitchWorksTrack('xpc'))
    const classObserver = new MutationObserver(() => {
      if (drag || suppressNextClickAnim) return;
      const extIdx = findActiveIndex();
      if (extIdx !== committed) {
        const from = committed;
        committed = extIdx;
        travel(from, extIdx);
      }
    });
    buttons.forEach((btn) =>
      classObserver.observe(btn, { attributes: true, attributeFilter: ['class'] })
    );

    let ro = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => measure());
      ro.observe(track);
    } else {
      window.addEventListener('resize', measure, { passive: true });
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }

    measure();
    requestAnimationFrame(measure);

    const api = {
      track,
      measure,
      select(trackKeyOrIdx) {
        const idx =
          typeof trackKeyOrIdx === 'number'
            ? clamp(trackKeyOrIdx, 0, buttons.length - 1)
            : buttons.findIndex((b) => b.getAttribute('data-wtrack') === trackKeyOrIdx);
        if (idx >= 0 && idx !== committed) {
          const from = committed;
          committed = idx;
          travel(from, idx);
          triggerHostTrackSwitch(idx);
        }
      },
      destroy() {
        stopPhysics();
        classObserver.disconnect();
        if (ro) ro.disconnect();
        pill.remove();
        overlay.remove();
        track.classList.remove('zf-rs-upgraded');
        delete track._zfRubberSegmentInstance;
      }
    };
    track._zfRubberSegmentInstance = api;
    return api;
  }

  /* ==================== Part B: ReactBits AccordionGallery Director Axioms Stage ==================== */
  function mountZFilmAxiomsAccordion(rootSelector = '#zfAxiomsAccordionRoot', options = {}) {
    injectStyles();

    let root =
      typeof rootSelector === 'string' ? document.querySelector(rootSelector) : rootSelector;

    // Replace legacy flat 4-column .axioms-ribbon / #axiomsTrueFocusWrap if #zfAxiomsAccordionRoot isn't yet present
    const legacyRibbon =
      document.getElementById('axiomsTrueFocusWrap') || document.querySelector('.axioms-ribbon');

    if (!root && legacyRibbon) {
      root = document.createElement('div');
      root.id = 'zfAxiomsAccordionRoot';
      legacyRibbon.replaceWith(root);
    } else if (root && legacyRibbon && legacyRibbon !== root) {
      legacyRibbon.remove();
    }

    if (!root) return null;
    if (root._zfAxiomsAccordionInstance) {
      root._zfAxiomsAccordionInstance.measure();
      return root._zfAxiomsAccordionInstance;
    }

    const count = AXIOMS_DATA.length;
    const expandRatio = clamp(options.expandRatio ?? 0.46, 0.25, 0.85);
    // Active panel flex-grow ~3.2 against inactive 1.0 on desktop (>768px)
    const activeGrow = options.activeGrow ?? 3.2;
    const gap = options.gap ?? 11;
    const tiltDeg = options.tilt ?? 2.0;

    const mqlReduced = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : { matches: false };

    let activeIdx = clamp(options.defaultIndex ?? 0, 0, count - 1);
    let isVertical = window.innerWidth <= 768;

    root.setAttribute('data-expand-ratio', String(expandRatio));
    root.innerHTML = `
      <div class="zf-ag-shell">
        <div class="zf-ag-eyebrow">
          <div class="zf-ag-eyebrow-left">
            <span class="zf-ag-kicker">Delivery Axioms · 01–04</span>
            <span class="zf-ag-heading">四条剧集制片交付底线</span>
          </div>
          <span class="zf-ag-hint">悬停、点击或按 ← → 展开工程图解</span>
        </div>
        <div class="zf-ag-stage${isVertical ? ' zf-ag--vertical' : ''}" role="region" aria-label="四条交付底线交互手风琴图解"></div>
      </div>
    `;

    const stage = root.querySelector('.zf-ag-stage');

    const panelStates = AXIOMS_DATA.map((item, i) => {
      const isAct = i === activeIdx;
      const panel = document.createElement('div');
      panel.className = 'zf-ag-panel ag-panel axiom-cell' + (isAct ? ' ag-panel--active' : '');
      panel.setAttribute('data-axiom-idx', String(i));
      panel.setAttribute('data-axiom-panel', String(i));
      panel.setAttribute('role', 'button');
      panel.setAttribute('tabindex', '0');
      panel.setAttribute('aria-expanded', isAct ? 'true' : 'false');
      if (isAct) panel.setAttribute('aria-current', 'true');
      panel.setAttribute('aria-label', `${item.idx} ${item.titleFull} — ${item.tag}`);

      panel.innerHTML = `
        <div class="axiom-ag__inner">
          <div class="axiom-ag__header">
            <div class="axiom-ag__top-row">
              <span class="axiom-ag__idx">${item.idx}</span>
              <span class="axiom-ag__chevron" aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m9 6 6 6-6 6"/>
                </svg>
              </span>
            </div>
            <div class="axiom-ag__title-wrap">
              <h3 class="axiom-ag__title"><span class="axiom-ag__t-seg">${item.titleSegs[0]}</span><span class="axiom-ag__t-seg">${item.titleSegs[1]}</span></h3>
              <span class="axiom-ag__tag">${item.tag}</span>
            </div>
          </div>

          <div class="axiom-ag__collapsed-preview" aria-hidden="true">
            <span class="axiom-ag__chip">${item.chip}</span>
            <div class="axiom-ag__rail-ticks">
              <span class="${i === 0 ? 'is-accent' : ''}"></span>
              <span class="${i === 1 ? 'is-accent' : ''}"></span>
              <span class="${i === 2 ? 'is-accent' : ''}"></span>
              <span class="${i === 3 ? 'is-accent' : ''}"></span>
            </div>
          </div>

          <div class="axiom-ag__drawer">
            <div class="axiom-ag__drawer-inner">
              <div class="axiom-ag__visual">${item.svg}</div>
              <div class="axiom-ag__copy-row">
                <span class="axiom-ag__bar" aria-hidden="true"></span>
                <p class="axiom-ag__copy">${item.copy}</p>
              </div>
            </div>
          </div>
        </div>
      `;

      stage.appendChild(panel);

      return {
        el: panel,
        drawerInner: panel.querySelector('.axiom-ag__drawer-inner'),
        collapsedPreview: panel.querySelector('.axiom-ag__collapsed-preview'),
        grow: isAct ? activeGrow : 1,
        growV: 0,
        targetGrow: isAct ? activeGrow : 1,
        rot: isAct ? 0 : i < activeIdx ? tiltDeg : -tiltDeg,
        rotV: 0,
        targetRot: isAct ? 0 : i < activeIdx ? tiltDeg : -tiltDeg,
        reveal: isAct ? 1 : 0,
        revealV: 0,
        targetReveal: isAct ? 1 : 0
      };
    });

    // Critically-damped / smooth architectural 240Hz spring (~0.46s perceptual settle, 0% idle CPU)
    const PANEL_SPRING = makeSpringParams(0.46, 0.04);
    let rafId = 0;
    let lastTs = 0;
    let accum = 0;
    let inView = true;

    function applyPanelDOM(snap) {
      for (let i = 0; i < count; i++) {
        const st = panelStates[i];
        const isAct = i === activeIdx;
        if (isVertical) {
          st.el.style.flexGrow = '';
          st.el.style.transform = '';
          st.drawerInner.style.opacity = '';
          st.drawerInner.style.transform = '';
          st.collapsedPreview.style.opacity = '';
          continue;
        }
        if (snap) {
          st.grow = st.targetGrow;
          st.growV = 0;
          st.rot = mqlReduced.matches ? 0 : st.targetRot;
          st.rotV = 0;
          st.reveal = st.targetReveal;
          st.revealV = 0;
        }
        st.el.style.flexGrow = st.grow.toFixed(4);
        if (mqlReduced.matches || Math.abs(st.rot) < 0.03) {
          st.el.style.transform = 'none';
        } else {
          st.el.style.transform = `rotateY(${st.rot.toFixed(2)}deg)`;
        }
        const op = clamp(st.reveal, 0, 1);
        const shiftX = mqlReduced.matches ? 0 : (1 - op) * (i < activeIdx ? 12 : -12);
        st.drawerInner.style.opacity = op.toFixed(3);
        st.drawerInner.style.transform =
          Math.abs(shiftX) < 0.08 ? 'none' : `translate3d(${shiftX.toFixed(2)}px, 0, 0)`;
        st.collapsedPreview.style.opacity = clamp(1 - op * 1.45, 0, 1).toFixed(3);
        st.drawerInner.style.pointerEvents = isAct ? 'auto' : 'none';
      }
    }

    function stepScalar(val, vel, target, dt) {
      const disp = val - target;
      const acc = -PANEL_SPRING.k * disp - PANEL_SPRING.c * vel;
      const nextV = vel + acc * dt;
      const nextX = val + nextV * dt;
      if (Math.abs(nextX - target) < 0.0025 && Math.abs(nextV) < 0.008) {
        return [target, 0, false];
      }
      return [nextX, nextV, true];
    }

    function tick(now) {
      if (document.hidden || !inView || isVertical || mqlReduced.matches) {
        rafId = 0;
        applyPanelDOM(true);
        return;
      }
      const frameDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      accum += frameDt;

      let moving = false;
      while (accum >= FIXED_DT) {
        moving = false;
        for (let i = 0; i < count; i++) {
          const st = panelStates[i];
          let m1, m2, m3;
          [st.grow, st.growV, m1] = stepScalar(st.grow, st.growV, st.targetGrow, FIXED_DT);
          [st.rot, st.rotV, m2] = stepScalar(st.rot, st.rotV, st.targetRot, FIXED_DT);
          [st.reveal, st.revealV, m3] = stepScalar(st.reveal, st.revealV, st.targetReveal, FIXED_DT);
          if (m1 || m2 || m3) moving = true;
        }
        accum -= FIXED_DT;
      }

      applyPanelDOM(false);
      if (moving) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        applyPanelDOM(true);
      }
    }

    function setActive(nextIdx, animate = true) {
      const clamped = clamp(nextIdx, 0, count - 1);
      const changed = clamped !== activeIdx;
      activeIdx = clamped;

      for (let i = 0; i < count; i++) {
        const isAct = i === activeIdx;
        const st = panelStates[i];
        st.el.classList.toggle('ag-panel--active', isAct);
        st.el.setAttribute('aria-expanded', isAct ? 'true' : 'false');
        if (isAct) st.el.setAttribute('aria-current', 'true');
        else st.el.removeAttribute('aria-current');

        st.targetGrow = isAct ? activeGrow : 1;
        st.targetRot = isAct ? 0 : i < activeIdx ? tiltDeg : -tiltDeg;
        st.targetReveal = isAct ? 1 : 0;
      }

      if (isVertical || !animate || mqlReduced.matches || !inView) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        applyPanelDOM(true);
        return;
      }

      if (changed && !rafId) {
        lastTs = performance.now();
        accum = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    function measure() {
      const nextVertical = window.innerWidth <= 768;
      const modeChanged = nextVertical !== isVertical;
      isVertical = nextVertical;
      stage.classList.toggle('zf-ag--vertical', isVertical);

      if (!isVertical) {
        const totalW = stage.clientWidth || root.clientWidth || 960;
        const usableW = Math.max(280, totalW - gap * (count - 1));
        const openPanelW = usableW * (activeGrow / (activeGrow + (count - 1)));
        const innerW = Math.max(220, Math.round(openPanelW - 36));
        stage.style.setProperty('--ag-open-inner-w', `${innerW}px`);
      } else {
        stage.style.removeProperty('--ag-open-inner-w');
      }

      if (modeChanged || !rafId) {
        applyPanelDOM(true);
      }
    }

    const canHover = () =>
      !isVertical &&
      (!window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches);

    panelStates.forEach((st, i) => {
      st.el.addEventListener('mouseenter', () => {
        if (canHover()) setActive(i, true);
      });
      st.el.addEventListener('click', () => {
        setActive(i, true);
      });
      st.el.addEventListener('focus', () => {
        setActive(i, true);
      });
      st.el.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (i + 1) % count;
          setActive(next, true);
          panelStates[next].el.focus({ preventScroll: true });
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = (i - 1 + count) % count;
          setActive(prev, true);
          panelStates[prev].el.focus({ preventScroll: true });
        } else if (e.key === 'Home') {
          e.preventDefault();
          setActive(0, true);
          panelStates[0].el.focus({ preventScroll: true });
        } else if (e.key === 'End') {
          e.preventDefault();
          setActive(count - 1, true);
          panelStates[count - 1].el.focus({ preventScroll: true });
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActive(i, true);
        }
      });
    });

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            inView = en.isIntersecting;
            if (!inView && rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
              applyPanelDOM(true);
            }
          });
        },
        { threshold: 0.02 }
      );
      io.observe(root);
    }

    let ro = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => measure());
      ro.observe(root);
    } else {
      window.addEventListener('resize', measure, { passive: true });
    }

    if (mqlReduced.addEventListener) {
      mqlReduced.addEventListener('change', () => applyPanelDOM(true));
    }

    measure();
    applyPanelDOM(true);

    const api = {
      root,
      stage,
      getActiveIndex: () => activeIdx,
      setActive: (idx) => setActive(idx, true),
      measure,
      destroy() {
        if (rafId) cancelAnimationFrame(rafId);
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        delete root._zfAxiomsAccordionInstance;
      }
    };
    root._zfAxiomsAccordionInstance = api;
    return api;
  }

  /* ==================== Unified Public Entry Point ==================== */
  function mountZFilmWorksAxioms(options = {}) {
    injectStyles();
    const trackSegment = mountZFilmWorkTrackRubberSegment(
      options.trackSelector || '#workTrackBar',
      options.trackOptions || {}
    );
    const axiomsAccordion = mountZFilmAxiomsAccordion(
      options.axiomsSelector || '#zfAxiomsAccordionRoot',
      options.axiomsOptions || {}
    );
    return {
      trackSegment,
      axiomsAccordion,
      refresh() {
        if (trackSegment) trackSegment.measure();
        if (axiomsAccordion) axiomsAccordion.measure();
      },
      destroy() {
        if (trackSegment) trackSegment.destroy();
        if (axiomsAccordion) axiomsAccordion.destroy();
      }
    };
  }

  window.mountZFilmWorkTrackRubberSegment = mountZFilmWorkTrackRubberSegment;
  window.mountZFilmAxiomsAccordion = mountZFilmAxiomsAccordion;
  window.mountZFilmWorksAxioms = mountZFilmWorksAxioms;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountZFilmWorksAxioms(), { once: true });
  } else {
    mountZFilmWorksAxioms();
  }
})();
