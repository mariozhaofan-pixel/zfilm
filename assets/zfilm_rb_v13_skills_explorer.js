/*!
 * ZFilm v13.0 — Section 03 Open-Source Ecosystem Interactive Explorer
 * Pure Vanilla ES6 port of ReactBits 3D `Folder` + `RubberSegment` + `FlowingMenu`
 * paired with a Live 3-Stage SVG Skill Architecture Inspector in Daylight Porcelain.
 *
 * Zero dependencies · Zero WebGL canvases · Zero nested backdrop-filter · Zero lingering blur
 * 240Hz sub-stepped demand-driven springs (0% CPU/GPU at rest).
 */
(function () {
  'use strict';

  const STYLE_ID = 'zf-rb-v13-skills-explorer-css';
  const STEP = 1 / 240;
  const TAU = Math.PI * 2;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const isReducedMotion = () =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ==========================================================================
   * 1. Complete Verbatim 18 Open-Source Skills Dataset & 5 Domain Folder Packs
   * ========================================================================== */
  const SKILL_DOMAINS = [
    {
      key: 'directing',
      index: '01',
      tabLabel: '01 · DIRECT',
      shortName: '导演调度',
      fullName: '导演与镜头调度',
      subtitle: '五栏分镜 · 翻唱拆段 · 商业 TVC · 变形',
      count: 4,
      color: '#2563EB',
      rgb: [37, 99, 235],
      icon: 'aperture',
      sheets: [
        { id: '#01', title: 'Seedance 导演', tag: '5-Col CUT' },
        { id: '#02', title: '翻唱表演导演', tag: '≤30s Shots' },
        { id: '#03', title: '单品展示 TVC', tag: '30s Hero' }
      ]
    },
    {
      key: 'story',
      index: '02',
      tabLabel: '02 · STORY',
      shortName: '剧作拉片',
      fullName: '剧作与拉片反推',
      subtitle: '潜台词剧本 · 全帧视锥拉片 · 录屏短片',
      count: 3,
      color: '#4F46E5',
      rgb: [79, 70, 229],
      icon: 'script',
      sheets: [
        { id: '#05', title: '爆款编剧 Skill', tag: 'Screenplay' },
        { id: '#06', title: '全帧反推拉片', tag: 'Full Frame' },
        { id: '#07', title: '恐怖对话引擎', tag: 'UI Film' }
      ]
    },
    {
      key: 'visual',
      index: '03',
      tabLabel: '03 · VISUAL',
      shortName: '视觉一致',
      fullName: '角色与视觉一致',
      subtitle: '十机位锚定 · 四视图定妆 · 资产编译',
      count: 5,
      color: '#1D4ED8',
      rgb: [29, 78, 216],
      icon: 'layers',
      sheets: [
        { id: '#08', title: '十机位一致性', tag: '10 Cams' },
        { id: '#09', title: '四宫格角色板', tag: '4-View Lock' },
        { id: '#10', title: '视觉资产编译', tag: 'Asset Specs' }
      ]
    },
    {
      key: 'post',
      index: '04',
      tabLabel: '04 · POST',
      shortName: '声音调色',
      fullName: '声音·调色与媒体',
      subtitle: 'MAPLE 声音导演 · .cube LUT · 解码',
      count: 3,
      color: '#3B82F6',
      rgb: [59, 130, 246],
      icon: 'wave',
      sheets: [
        { id: '#13', title: 'Slate MAPLE', tag: 'ADR · Foley' },
        { id: '#14', title: '参考色彩 LUT', tag: '.cube LUT' },
        { id: '#15', title: '批量音频解码', tag: 'MP3 Batch' }
      ]
    },
    {
      key: 'ops',
      index: '05',
      tabLabel: '05 · OPS',
      shortName: '发布基建',
      fullName: '发布·维权与基建',
      subtitle: '双画幅封面 · 跨平台维权 · 防漏验收',
      count: 3,
      color: '#1E3A8A',
      rgb: [30, 58, 138],
      icon: 'shield',
      sheets: [
        { id: '#16', title: '抖音双画幅封面', tag: '3:4 + 4:3' },
        { id: '#17', title: '原创维权守护', tag: 'Takedown' },
        { id: '#18', title: 'DNS/WebRTC 防漏', tag: 'Net Audit' }
      ]
    }
  ];

  const DOMAIN_MAP = Object.create(null);
  SKILL_DOMAINS.forEach((d) => {
    DOMAIN_MAP[d.key] = d;
  });

  const SKILLS_DATA = [
    {
      id: '#01',
      cat: 'directing',
      nameZh: '导演 Seedance Prompt',
      slug: 'director-seedance-prompt',
      io: 'Script → 5-Col CUT',
      url: 'https://github.com/mariozhaofan-pixel/director-seedance-prompt',
      desc: '核心导演编译引擎：覆盖导演提案、分镜试戏、成片诊断、角色板预制、微表演与对白动作调度及续写修尾。',
      pipeline: ['剧本/参考片', '试戏与机位光比推导', 'Seedance 五栏分镜提示词'],
      icon: 'aperture'
    },
    {
      id: '#02',
      cat: 'directing',
      nameZh: '翻唱表演导演',
      slug: 'cover-performance-director',
      io: 'Song → ≤30s Shots',
      url: 'https://github.com/mariozhaofan-pixel/cover-performance-director',
      desc: '自动分离歌曲人声与伴奏、识别歌词并按乐句拆分为 ≤30 秒段落，结合角色场景编译清唱、弹唱与翻唱提示词。',
      pipeline: ['完整歌曲音频', '人声伴奏分离+乐句切段', '微表情演唱视频提示词'],
      icon: 'mic'
    },
    {
      id: '#03',
      cat: 'directing',
      nameZh: '单品展示 TVC 导演',
      slug: 'product-showcase-tvc-seedance-prompt',
      io: 'Packshot → 30s TVC',
      url: 'https://github.com/mariozhaofan-pixel/product-showcase-tvc-seedance-prompt',
      desc: '将单张或多角度产品图编译为产品本体绝对主导的 30 秒商业展示型 TVC 提示词，覆盖微距材质与 Hero Shot。',
      pipeline: ['单张/多角度产品图', '材质卖点与手部交互拆解', '30s 商业 Hero TVC'],
      icon: 'cube'
    },
    {
      id: '#04',
      cat: 'directing',
      nameZh: '通用变身与变形导演',
      slug: 'universal-transformation-director',
      io: 'Morph → VFX Sequence',
      url: 'https://github.com/mariozhaofan-pixel/universal-transformation-director',
      desc: '锁定变身前后目标形态参考图，自动匹配机械重组、纳米附着、液态塑形等物理机制拆解连续变形分镜。',
      pipeline: ['前后形态锚定图', '物理变形机制拓扑拆解', '连续 VFX 变形分镜'],
      icon: 'sparkles'
    },
    {
      id: '#05',
      cat: 'story',
      nameZh: '爆款编剧 Skill',
      slug: 'screenplay-generator-skill',
      io: 'Hook → Screenplay',
      url: 'https://github.com/mariozhaofan-pixel/screenplay-generator-skill',
      desc: '将口述创意或大纲发展为可演的中文 Markdown 剧本，聚焦人物动机、反转与表演细节，支持窄修与飞书协同。',
      pipeline: ['创意钩子/大纲', '动机反转与潜台词推演', '标准可演中文剧本'],
      icon: 'script'
    },
    {
      id: '#06',
      cat: 'story',
      nameZh: '视频全帧反推与剧本交付',
      slug: 'video-reverse-storyboard',
      io: 'Full Frame → Script',
      url: 'https://github.com/mariozhaofan-pixel/video-reverse-storyboard',
      desc: '以持久账本全帧审阅画面并完整听析音轨，拒绝抽帧猜测，按摄影机视锥内可见构图还原拉片分镜与标准剧本。',
      pipeline: ['原片视频+全音轨', '持久账本逐帧视锥审阅', '拉片分镜与还原剧本'],
      icon: 'film'
    },
    {
      id: '#07',
      cat: 'story',
      nameZh: '恐怖对话短片引擎',
      slug: 'horror-dialogue',
      io: 'Dialogue → UI Film',
      url: 'https://github.com/mariozhaofan-pixel/horror-dialogue',
      desc: '将对白点子编译为聊天界面、朋友圈、群聊与手机录屏叙事悬疑短片，自带深色界面、打字拟音与本地渲染器。',
      pipeline: ['悬疑对白剧本', '深色聊天UI+打字拟音编排', '本地直出录屏短片'],
      icon: 'chat'
    },
    {
      id: '#08',
      cat: 'visual',
      nameZh: '十机位场景一致性 Skill',
      slug: 'scene-image-consistency-skill',
      io: '2×Anchor → 10 Cams',
      url: 'https://github.com/mariozhaofan-pixel/scene-image-consistency-skill',
      desc: '基于双母图空间锚定与十个独立摄影机视角路由，锁定房间陈设、朝向与光影结构，确保跨镜头环境连续不穿帮。',
      pipeline: ['正反双空间母图', '3D 朝向与陈设坐标锁定', '10 机位零穿帮场景图'],
      icon: 'layers'
    },
    {
      id: '#09',
      cat: 'visual',
      nameZh: '四宫格角色设定板 Skill',
      slug: 'four-grid-character-board',
      io: '4-View Identity Lock',
      url: 'https://github.com/mariozhaofan-pixel/four-grid-character-board',
      desc: '标准化高一致性四宫格角色定妆板工作流：统一中性影棚光比，一次锁定正面/侧颜骨相与正背面全身服装细节。',
      pipeline: ['角色设定描述', '中性影棚光四视图定妆', '骨相与正背服装母板'],
      icon: 'grid'
    },
    {
      id: '#10',
      cat: 'visual',
      nameZh: '剧本视觉资产编译器',
      slug: 'script-visual-asset-compiler',
      io: 'Script → Asset Specs',
      url: 'https://github.com/mariozhaofan-pixel/script-visual-asset-compiler',
      desc: '从分场剧本自动抽取并归并全剧角色、场景与关键道具清单，编译符合定妆与空间一致性规范的视觉资产提示词。',
      pipeline: ['多集分场剧本', '角色/场景/道具实体归并', '标准化资产定妆提示词'],
      icon: 'bolt'
    },
    {
      id: '#11',
      cat: 'visual',
      nameZh: '动漫转写实摄影人像',
      slug: 'anime-to-real',
      io: '2D Cel → Real Portrait',
      url: 'https://github.com/mariozhaofan-pixel/anime-to-real',
      desc: '将二次元或动漫角色转化为真实摄影级头肩肖像，在重建自然皮肤毛发材质的同时精准保留原角色五官辨识度。',
      pipeline: ['二次元角色原画', '五官比例锚定+肤质重建', '真实摄影级人像'],
      icon: 'user'
    },
    {
      id: '#12',
      cat: 'visual',
      nameZh: '宫格拼图与画幅精裁工具',
      slug: 'grid-collage-tool',
      io: 'Multi-Aspect Collage',
      url: 'https://github.com/mariozhaofan-pixel/grid-collage-tool',
      desc: '轻量级桌面拼图与构图裁切工具，支持拖拽多选参考图、自定义宫格布局、画幅焦点微调与高分辨率无损导出。',
      pipeline: ['多张参考原图', '自定义宫格与焦点精裁', '高清无损组合参考板'],
      icon: 'collage'
    },
    {
      id: '#13',
      cat: 'post',
      nameZh: '短片声音导演 · Slate MAPLE',
      slug: 'slate-maple',
      io: 'ADR · Foley · SRT',
      url: 'https://github.com/mariozhaofan-pixel/slate-maple',
      desc: '涵盖叙事留白设计、角色配音 ADR、环境动作拟音、MAPLE 声音总索引、分轨混音及实听校时的无标点 SRT 交付。',
      pipeline: ['粗剪画面/剧本', 'MAPLE留白+ADR+拟音分轨', '混音成片与校时SRT'],
      icon: 'wave'
    },
    {
      id: '#14',
      cat: 'post',
      nameZh: '参考色彩 LUT 生成器',
      slug: 'reference-lut-generator',
      io: 'Ref Frame → .cube LUT',
      url: 'https://github.com/mariozhaofan-pixel/reference-lut-generator',
      desc: '从参考影片或剧照提取色彩影调，自动解算可复用 .cube 3D LUT 并输出参考/原片/效果三栏实片对比包。',
      pipeline: ['参考影片关键帧', '3D 色彩空间映射解算', '.cube LUT + 三栏对比图'],
      icon: 'palette'
    },
    {
      id: '#15',
      cat: 'post',
      nameZh: '离线音频批量解码工具',
      slug: 'mgg-to-mp3',
      io: 'Local Batch Decoder',
      url: 'https://github.com/mariozhaofan-pixel/mgg-to-mp3',
      desc: 'Windows 免安装图形界面批量音频解码转 MP3 实用工具，纯本地离线处理，支持同名防覆盖保护与异常容错跳过。',
      pipeline: ['本地加密音频目录', '离线多线程无损转码', '标准 MP3 素材库'],
      icon: 'cpu'
    },
    {
      id: '#16',
      cat: 'ops',
      nameZh: '抖音发布包与双画幅封面',
      slug: 'douyin-publishing-cover',
      io: '3:4 + 4:3 Dual Cover',
      url: 'https://github.com/mariozhaofan-pixel/douyin-publishing-cover',
      desc: '从剧本、角色资产或成片推导系列视觉识别体系，四轮共创标题简介、Tag 及独立构图的 3:4 与 4:3 双封面。',
      pipeline: ['成片/角色资产', '系列视觉推导+标题Tag', '3:4 与 4:3 独立双封面'],
      icon: 'douyin'
    },
    {
      id: '#17',
      cat: 'ops',
      nameZh: '抖音原创维权守护',
      slug: 'douyin-rights-guard',
      io: 'Evidence & Takedown',
      url: 'https://github.com/mariozhaofan-pixel/douyin-rights-guard',
      desc: '自动化整理原创权属截图，跨抖音、快手、B 站检索搬运侵权，批量生成画面对照证据与标准化维权统计材料。',
      pipeline: ['原创工程权属链', '跨平台搬运检索比对', '标准化侵权举报证据包'],
      icon: 'shield'
    },
    {
      id: '#18',
      cat: 'ops',
      nameZh: 'DNS 与 WebRTC 双项防漏验收',
      slug: 'dns-proxy-guard',
      io: 'DNS / WebRTC Audit',
      url: 'https://github.com/mariozhaofan-pixel/dns-proxy-guard',
      desc: '检测并修复 Clash Verge / Mihomo 环境下的 DNS、WebRTC 与 UDP 泄漏，结合真实出口与连接链核实跨节点分流保护。',
      pipeline: ['代理分流配置', 'DNS/WebRTC/UDP 链路探测', '零泄漏修复与双项验收'],
      icon: 'network'
    }
  ];

  const FILTER_SEGMENTS = [
    { cat: 'all', label: '全部', count: 18 },
    { cat: 'directing', label: '导演调度', count: 4 },
    { cat: 'story', label: '剧作拉片', count: 3 },
    { cat: 'visual', label: '视觉一致', count: 5 },
    { cat: 'post', label: '声音调色', count: 3 },
    { cat: 'ops', label: '发布基建', count: 3 }
  ];

  /* ==========================================================================
   * 2. Self-Contained Monochrome Architectural Vector Icons (1.65px Stroke)
   * ========================================================================== */
  const ICON_PATHS = {
    aperture:
      '<circle cx="12" cy="12" r="9"/><path d="m14.31 8 5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16 3.95 6.06M14.31 16H2.83m13.79-4-5.74 9.94"/>',
    mic:
      '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-3 0h6"/>',
    cube:
      '<path d="m12 2.5 8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3L12 2.5Z"/><path d="m3.5 7.3 8.5 4.8 8.5-4.8M12 12.1v9.4"/>',
    sparkles:
      '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="m18.5 16.5.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z"/>',
    script:
      '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2Z"/><path d="M9 13h6M9 17h4"/>',
    film:
      '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h18M3 16h4M17 8h4M17 16h4"/>',
    chat:
      '<path d="M20 14.5a2.5 2.5 0 0 1-2.5 2.5H8l-4 3.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8Z"/><path d="M8.5 9.5h7M8.5 13h4.5"/>',
    layers:
      '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 4.5 9-4.5"/>',
    grid:
      '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
    bolt:
      '<path d="M13 2 4.5 13.5h6.5L10 22l9.5-11.5h-6.5L13 2Z"/>',
    user:
      '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="10" r="2.6"/><path d="M8 16.5c.9-1.6 2.3-2.4 4-2.4s3.1.8 4 2.4"/>',
    collage:
      '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="M11 4v16M11 11.5h10"/>',
    wave:
      '<path d="M3 12h2.5l2-6 3 12 3-9 2 6 2-3H21"/>',
    palette:
      '<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2.5-1 2.5-2.3 0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.5 0-1.3 1-2.2 2.3-2.2H17a4 4 0 0 0 4-4c0-3.6-4-6.5-9-6.5Z"/>',
    cpu:
      '<rect x="5" y="5" width="14" height="14" rx="2.5"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    douyin:
      '<path d="M14 3v11.2a3.8 3.8 0 1 1-3.2-3.75"/><path d="M14 3c.7 2.6 2.7 4.5 5.3 4.9"/>',
    shield:
      '<path d="M12 3 4.5 6v5.5c0 4.8 3.2 8.9 7.5 10 4.3-1.1 7.5-5.2 7.5-10V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
    network:
      '<circle cx="12" cy="12" r="8.5"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3.5a13 13 0 0 1 3.6 8.5 13 13 0 0 1-3.6 8.5 13 13 0 0 1-3.6-8.5 13 13 0 0 1 3.6-8.5Z"/>',
    search:
      '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    arrowUpRight:
      '<path d="M7 17 17 7M9 7h8v8"/>',
    copy:
      '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 3h9a1.5 1.5 0 0 1 1.5 1.5V5"/>',
    check:
      '<path d="m5 12.5 4.2 4.2L19 7"/>',
    viewFlow:
      '<rect x="3" y="4" width="7.5" height="16" rx="1.8"/><rect x="13.5" y="4" width="7.5" height="16" rx="1.8"/><path d="M5.5 8h2.5M5.5 11.5h2.5M5.5 15h2.5"/>',
    viewGrid:
      '<rect x="3.5" y="4" width="7.2" height="6.8" rx="1.6"/><rect x="13.3" y="4" width="7.2" height="6.8" rx="1.6"/><rect x="3.5" y="13.2" width="7.2" height="6.8" rx="1.6"/><rect x="13.3" y="13.2" width="7.2" height="6.8" rx="1.6"/>',
    chevLeft:
      '<path d="m14.5 6-6 6 6 6"/>',
    chevRight:
      '<path d="m9.5 6 6 6-6 6"/>'
  };

  function renderIconSvg(name, size = 16, cls = 'zf-se-ico') {
    const body = ICON_PATHS[name] || ICON_PATHS.aperture;
    return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function copyWithFeedback(text, btnEl) {
    if (typeof window.zfCopyText === 'function') {
      window.zfCopyText(text, btnEl);
      return;
    }
    const done = () => {
      if (btnEl) {
        btnEl.classList.add('copied-flash');
        setTimeout(() => btnEl.classList.remove('copied-flash'), 1200);
      }
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done).catch(done);
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_e) {}
      done();
    }
  }

  /* ==========================================================================
   * 3. 3D Matrix & Folder Geometry Helpers (Ported 1:1 from ReactBits Folder.jsx)
   * ========================================================================== */
  const mixRgb = (rgb, target, amount) =>
    rgb.map((ch, i) => Math.round(ch + (target[i] - ch) * amount));
  const rgbStr = (rgb) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

  function multiplyMat4(a, b) {
    const out = new Array(16);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[row] * b[col * 4] +
          a[4 + row] * b[col * 4 + 1] +
          a[8 + row] * b[col * 4 + 2] +
          a[12 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  const chainMat4 = (...list) => list.reduce(multiplyMat4);
  const move3d = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const scale2d = (x, y) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  function turnX(deg) {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  }

  function turnY(deg) {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  }

  function turnZ(deg) {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }

  const toCssMatrix = (m) =>
    `matrix3d(${m.map((v) => (Math.abs(v) < 1e-6 ? 0 : Number(v.toFixed(5)))).join(',')})`;

  function measureCompactFolder(scale = 0.57) {
    const w = Math.round(224 * scale); // 128px
    const h = Math.round(156 * scale); // 89px
    const tabH = Math.round(21 * scale); // 12px
    const r = Math.round(13 * scale); // 7px
    const shoulder = Number((tabH * 0.74).toFixed(2));
    const corners = [r, r, r, r];
    const tabW = Math.round(w * 0.44);
    const tabX = Math.round(corners[0] + 3 * scale + shoulder);
    const frontTop = Math.round(tabH + h * 0.28);
    const frontH = tabH + h - frontTop;
    const docW = Math.round(w * 0.55); // 70px
    const docH = Math.round(docW * 1.12); // 78px
    return {
      scale,
      w,
      h,
      tabH,
      totalH: tabH + h,
      r,
      shoulder,
      corners,
      tabW,
      tabX,
      frontTop,
      frontH,
      docW,
      docH,
      depth: Math.round(Math.max(w, h) * 5.2)
    };
  }

  function folderBackPath(g) {
    const { w, h, tabX, tabW, tabH, shoulder } = g;
    const [tl, tr, br, bl] = g.corners;
    const top = tabH;
    const bottom = tabH + h;
    return [
      `M 0 ${top + tl}`,
      `Q 0 ${top} ${tl} ${top}`,
      `L ${(tabX - shoulder).toFixed(2)} ${top}`,
      `C ${tabX} ${top} ${tabX} 0 ${(tabX + shoulder).toFixed(2)} 0`,
      `L ${(tabX + tabW - shoulder).toFixed(2)} 0`,
      `C ${tabX + tabW} 0 ${tabX + tabW} ${top} ${(tabX + tabW + shoulder).toFixed(2)} ${top}`,
      `L ${w - tr} ${top}`,
      `Q ${w} ${top} ${w} ${top + tr}`,
      `L ${w} ${bottom - br}`,
      `Q ${w} ${bottom} ${w - br} ${bottom}`,
      `L ${bl} ${bottom}`,
      `Q 0 ${bottom} 0 ${bottom - bl}`,
      'Z'
    ].join(' ');
  }

  const SHEET_REST = [
    { x: -0.15, rise: 0.01, r: -3.4 },
    { x: 0.0, rise: 0.055, r: 0.6 },
    { x: 0.15, rise: 0.0, r: 3.2 }
  ];

  function placeFolderSheet(rank, phase, g, pointerPx) {
    const base = SHEET_REST[rank] || SHEET_REST[1];
    const floor = g.tabH + g.h - 4 - g.docH / 2;
    if (phase === 'open') {
      const spreadX = (rank - 1) * g.w * 0.27;
      const arcLift = rank === 1 ? g.h * 0.31 : g.h * 0.24;
      const fanTurn = (rank - 1) * 9.5;
      return {
        x: g.w / 2 + spreadX,
        y: floor - arcLift,
        z: rank === 1 ? 11 : 6 + rank,
        r: fanTurn,
        s: 0.97
      };
    }
    const part = phase === 'peek' ? 1.24 : 1;
    const x = g.w / 2 + base.x * g.w * part;
    if (phase === 'rest') {
      return {
        x,
        y: floor - base.rise * g.h,
        z: 3 + rank,
        r: base.r,
        s: 0.93
      };
    }
    // Hover 'peek' with cursor-proximity sheet lift from Folder.jsx
    const near =
      pointerPx != null ? Math.max(0, 1 - Math.abs(pointerPx - x) / (g.w * 0.36)) : 0.4;
    const rise = base.rise + 0.13 + near * near * 0.08;
    return {
      x,
      y: floor - rise * g.h,
      z: 5 + rank,
      r: base.r * 1.65,
      s: 0.955
    };
  }

  function integrateSpring(sp, target, omega, zeta, dt) {
    const k = omega * omega;
    const d = 2 * zeta * omega;
    const steps = Math.max(1, Math.ceil(dt / STEP));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      sp.v += (k * (target - sp.x) - d * sp.v) * h;
      sp.x += sp.v * h;
    }
    if (Math.abs(target - sp.x) <= 0.015 && Math.abs(sp.v) <= 0.04) {
      sp.x = target;
      sp.v = 0;
      return false;
    }
    return true;
  }

  /* ==========================================================================
   * 4. Scoped Daylight Porcelain Stylesheet (Zero backdrop-filter, Zero blur)
   * ========================================================================== */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .zf-se-root {
        --zf-se-ink: #141821;
        --zf-se-ink-sec: #475569;
        --zf-se-ink-muted: #717A8C;
        --zf-se-cobalt: #2563EB;
        --zf-se-sapphire: #1E3A8A;
        --zf-se-surface: linear-gradient(180deg, #FFFFFF 0%, #F7F9FE 100%);
        --zf-se-well: rgba(15, 23, 42, 0.034);
        --zf-se-rim: inset 0 0 0 1px rgba(15, 23, 42, 0.076), inset 0 1px 0 #FFFFFF;
        --zf-se-shadow: 0 20px 44px -24px rgba(15, 23, 42, 0.15), 0 6px 16px -10px rgba(15, 23, 42, 0.065);
        position: relative;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        color: var(--zf-se-ink);
        font-family: var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', system-ui, sans-serif);
      }
      .zf-se-root *, .zf-se-root *::before, .zf-se-root *::after {
        box-sizing: border-box;
      }
      .zf-se-ico {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: middle;
      }

      /* Unified Monochrome Porcelain Icon Tile (.porcelain-tile QA contract) */
      .zf-se-root .porcelain-tile {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: linear-gradient(180deg, #FFFFFF 0%, #F3F6FD 100%);
        border: 1px solid rgba(15, 23, 42, 0.078);
        box-shadow: 0 3px 8px rgba(15, 23, 42, 0.045), inset 0 1px 0 #FFFFFF;
        color: #1E3A8A;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, color 0.18s ease, box-shadow 0.2s ease;
      }

      /* ==================== TIER 1: 5 Tactile 3D ReactBits Folder Packs ==================== */
      .zf-folder-shelf-wrap {
        position: relative;
        width: 100%;
        max-width: 100%;
        margin-bottom: 14px;
      }
      .zf-folder-shelf {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 11px;
        width: 100%;
        max-width: 100%;
      }
      .zf-folder-pack {
        appearance: none;
        position: relative;
        min-width: 0;
        padding: 14px 12px 12px;
        border: 0;
        border-radius: 20px;
        background: var(--zf-se-surface);
        box-shadow: var(--zf-se-rim), var(--zf-se-shadow);
        color: var(--zf-se-ink);
        font: inherit;
        text-align: left;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        outline: none;
        transition: box-shadow 0.24s ease, background 0.22s ease;
      }
      .zf-folder-pack:hover {
        background: linear-gradient(180deg, #FFFFFF 0%, #F2F6FF 100%);
        box-shadow:
          inset 0 0 0 1px rgba(37, 99, 235, 0.22),
          inset 0 1px 0 #FFFFFF,
          0 22px 46px -22px rgba(30, 58, 138, 0.18),
          0 6px 16px -8px rgba(15, 23, 42, 0.07);
      }
      .zf-folder-pack[data-active="true"] {
        background: linear-gradient(180deg, #FFFFFF 0%, #EEF4FF 100%);
        box-shadow:
          inset 0 0 0 1.5px var(--pack-color, #2563EB),
          inset 0 1px 0 #FFFFFF,
          0 22px 46px -20px rgba(37, 99, 235, 0.22),
          0 6px 16px -8px rgba(30, 58, 138, 0.09);
      }
      .zf-folder-pack:focus-visible {
        box-shadow:
          inset 0 0 0 2px var(--zf-se-cobalt),
          0 16px 34px -18px rgba(37, 99, 235, 0.24);
      }

      .zf-pack-top-meta {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .zf-pack-top-meta .porcelain-tile {
        width: 28px;
        height: 28px;
        border-radius: 8px;
      }
      .zf-folder-pack[data-active="true"] .porcelain-tile,
      .zf-folder-pack:hover .porcelain-tile {
        color: var(--pack-color, #2563EB);
        border-color: rgba(37, 99, 235, 0.24);
      }
      .zf-pack-count-pill {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.2px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        padding: 2px 7.5px;
        border-radius: 999px;
        color: var(--pack-color, #2563EB);
        background: rgba(37, 99, 235, 0.08);
        border: 1px solid rgba(37, 99, 235, 0.14);
        transition: background 0.2s ease, color 0.2s ease;
      }
      .zf-folder-pack[data-active="true"] .zf-pack-count-pill {
        background: var(--pack-color, #2563EB);
        color: #FFFFFF;
        border-color: transparent;
      }

      /* 3D Spring-Hinged Folder Stage */
      .zf-folder-stage-box {
        position: relative;
        width: var(--folder-w);
        height: calc(var(--folder-total-h) + 12px);
        padding-top: 10px;
        flex-shrink: 0;
        pointer-events: none;
      }
      .zf-folder-3d {
        position: relative;
        width: var(--folder-w);
        height: var(--folder-total-h);
        perspective: var(--folder-depth);
        perspective-origin: 50% 54%;
        isolation: isolate;
      }
      .zf-folder-layer {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 0 0;
        will-change: transform;
      }
      /* Zero filter:blur() ground shadow — crisp multi-stop radial gradient */
      .zf-folder-ground {
        z-index: 1;
        width: var(--folder-w);
        height: 18px;
        margin-top: -9px;
        border-radius: 50%;
        background: radial-gradient(ellipse at 50% 50%, rgba(15, 23, 42, 0.22) 0%, rgba(15, 23, 42, 0.07) 54%, transparent 76%);
      }
      .zf-folder-back {
        z-index: 4;
        width: var(--folder-w);
        height: var(--folder-total-h);
      }
      .zf-folder-back svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      .zf-folder-tab-lbl {
        position: absolute;
        top: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        height: var(--folder-tab-h);
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 7.4px;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: rgba(255, 255, 255, 0.92);
        white-space: nowrap;
        overflow: hidden;
      }

      /* 3 Miniature Paper Skill Sheets */
      .zf-folder-sheet {
        z-index: 12;
        width: var(--folder-doc-w);
        height: var(--folder-doc-h);
        border-radius: 6px;
        background: linear-gradient(180deg, #FFFFFF 0%, #F6F9FF 100%);
        box-shadow:
          0 0 0 0.6px rgba(15, 23, 42, 0.10),
          0 3px 8px rgba(15, 23, 42, 0.13),
          inset 0 1px 0 #FFFFFF;
        padding: 6px 6.5px;
        display: flex;
        flex-direction: column;
        gap: 3.5px;
        overflow: hidden;
      }
      .zf-sheet-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 3px;
      }
      .zf-sheet-idx {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 7.5px;
        font-weight: 700;
        color: var(--pack-color, #2563EB);
      }
      .zf-sheet-dot {
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: var(--pack-color, #2563EB);
        opacity: 0.55;
      }
      .zf-sheet-title {
        font-size: 8px;
        font-weight: 650;
        line-height: 1.2;
        color: #1E293B;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zf-sheet-line {
        height: 2.6px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.09);
      }
      .zf-sheet-chip {
        margin-top: auto;
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 6.8px;
        font-weight: 600;
        color: var(--pack-color, #2563EB);
        background: rgba(37, 99, 235, 0.08);
        border-radius: 3.5px;
        padding: 1.5px 4px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Front Pocket Flap */
      .zf-folder-front {
        z-index: 40;
        width: var(--folder-w);
        height: var(--folder-front-h);
        border-radius: var(--folder-r);
        background: linear-gradient(
          162deg,
          var(--folder-front-top) 0%,
          var(--folder-base) 50%,
          var(--folder-front-bot) 100%
        );
        box-shadow:
          inset 0 1.2px 0 rgba(255, 255, 255, 0.34),
          inset 0 0 0 1px rgba(15, 23, 42, 0.08),
          0 4px 10px rgba(15, 23, 42, 0.12);
        overflow: hidden;
      }
      .zf-folder-front::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background:
          linear-gradient(180deg, rgba(255, 255, 255, var(--folder-glint, 0)) 0%, transparent 60%),
          rgba(0, 0, 0, var(--folder-dim, 0));
        pointer-events: none;
      }
      .zf-folder-crease {
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 8px;
        height: 1px;
        background: rgba(255, 255, 255, 0.22);
      }

      .zf-pack-caption {
        width: 100%;
        min-width: 0;
        text-align: center;
      }
      .zf-pack-title {
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
        font-size: 14.2px;
        font-weight: 600;
        line-height: 1.28;
        color: var(--zf-se-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zf-pack-sub {
        margin-top: 2px;
        font-size: 10.8px;
        line-height: 1.35;
        color: var(--zf-se-ink-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* ==================== TIER 2: Control Bar (RubberSegment + Search + View) ==================== */
      .zf-se-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        margin-bottom: 14px;
        min-width: 0;
      }
      .zf-rs-scroll-wrap {
        max-width: 100%;
        min-width: 0;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
        -ms-overflow-style: none;
        -webkit-overflow-scrolling: touch;
        border-radius: 13px;
      }
      .zf-rs-scroll-wrap::-webkit-scrollbar {
        display: none;
      }

      /* ReactBits RubberSegment Daylight Porcelain Track */
      .zf-rubber-segment {
        --rs-inset: 3.5px;
        --rs-radius: 13px;
        --rs-thumb-r: 9.5px;
        --rs-h: 39px;
        position: relative;
        display: inline-grid;
        grid-auto-flow: column;
        grid-auto-columns: auto;
        align-items: center;
        padding: var(--rs-inset);
        border-radius: var(--rs-radius);
        background: rgba(15, 23, 42, 0.048);
        box-shadow:
          inset 0 1px 2px rgba(15, 23, 42, 0.05),
          inset 0 0 0 1px rgba(15, 23, 42, 0.065);
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
        touch-action: pan-x pan-y;
      }
      .zf-rs-pill-shadow {
        position: absolute;
        top: var(--rs-inset);
        left: var(--rs-inset);
        height: calc(var(--rs-h) - var(--rs-inset) * 2);
        width: 0;
        border-radius: var(--rs-thumb-r);
        background: #FFFFFF;
        box-shadow:
          0 3px 10px rgba(15, 23, 42, 0.09),
          0 1px 2px rgba(15, 23, 42, 0.04),
          inset 0 0 0 1px rgba(37, 99, 235, 0.14),
          inset 0 1px 0 #FFFFFF;
        pointer-events: none;
        z-index: 1;
        will-change: transform, width;
      }
      .zf-rs-item {
        position: relative;
        z-index: 2;
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: calc(var(--rs-h) - var(--rs-inset) * 2);
        padding: 0 12px;
        margin: 0;
        border: 0;
        border-radius: var(--rs-thumb-r);
        background: none;
        color: var(--zf-se-ink-sec);
        font: inherit;
        font-size: 12.2px;
        font-weight: 560;
        letter-spacing: -0.01em;
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        outline: none;
        transition: color 0.16s ease, transform 0.16s cubic-bezier(0.23, 1, 0.32, 1);
      }
      .zf-rs-item:hover {
        color: var(--zf-se-ink);
      }
      .zf-rs-item[data-pressed] {
        transform: scale(0.96);
      }
      .zf-rs-item[aria-checked="true"] {
        cursor: grab;
      }
      .zf-rubber-segment[data-held] .zf-rs-item {
        cursor: grabbing;
      }
      .zf-rs-item:focus-visible {
        outline: 2px solid var(--zf-se-cobalt);
        outline-offset: 2px;
      }
      .zf-rs-cnt {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.2px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        padding: 2px 5.5px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.06);
        color: var(--zf-se-ink-muted);
      }
      .zf-rs-thumb {
        position: absolute;
        inset: var(--rs-inset);
        z-index: 3;
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: auto;
        pointer-events: none;
        will-change: clip-path;
      }
      .zf-rs-copy {
        color: var(--zf-se-ink) !important;
        font-weight: 640;
      }
      .zf-rs-copy .zf-rs-cnt {
        background: rgba(37, 99, 235, 0.12);
        color: var(--zf-se-cobalt);
      }

      /* Right Controls: Instant Search + View Switcher */
      .zf-se-controls-right {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        flex-wrap: nowrap;
      }
      .zf-se-search-box {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 39px;
        padding: 0 11px 0 12px;
        border-radius: 12px;
        background: #FFFFFF;
        box-shadow:
          inset 0 0 0 1px rgba(15, 23, 42, 0.088),
          0 2px 6px rgba(15, 23, 42, 0.03);
        color: var(--zf-se-ink-muted);
        min-width: 0;
        transition: box-shadow 0.18s ease;
      }
      .zf-se-search-box:focus-within {
        box-shadow:
          inset 0 0 0 1.5px rgba(37, 99, 235, 0.45),
          0 4px 14px rgba(37, 99, 235, 0.09);
        color: var(--zf-se-cobalt);
      }
      .zf-se-search-box input {
        border: 0;
        outline: none;
        background: transparent;
        color: var(--zf-se-ink);
        font-family: inherit;
        font-size: 12.6px;
        width: 178px;
        min-width: 0;
      }
      .zf-se-search-box input::placeholder {
        color: var(--zf-se-ink-muted);
      }
      .zf-se-search-clear {
        appearance: none;
        border: 0;
        background: rgba(15, 23, 42, 0.07);
        color: var(--zf-se-ink-sec);
        width: 18px;
        height: 18px;
        border-radius: 999px;
        font-size: 12px;
        line-height: 1;
        cursor: pointer;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 0;
        flex-shrink: 0;
      }
      .zf-se-search-clear.is-shown {
        display: inline-flex;
      }
      .zf-se-search-clear:hover {
        background: rgba(37, 99, 235, 0.15);
        color: var(--zf-se-cobalt);
      }

      .zf-se-view-toggle {
        display: inline-flex;
        align-items: center;
        padding: 3px;
        height: 39px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.048);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.065);
        flex-shrink: 0;
      }
      .zf-view-btn {
        appearance: none;
        border: 0;
        background: transparent;
        color: var(--zf-se-ink-sec);
        height: 33px;
        padding: 0 10.5px;
        border-radius: 9px;
        font: inherit;
        font-size: 11.8px;
        font-weight: 560;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
        transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
      }
      .zf-view-btn:hover {
        color: var(--zf-se-ink);
      }
      .zf-view-btn[aria-pressed="true"] {
        background: #FFFFFF;
        color: var(--zf-se-ink);
        font-weight: 630;
        box-shadow:
          0 2px 6px rgba(15, 23, 42, 0.07),
          inset 0 0 0 1px rgba(15, 23, 42, 0.06);
      }

      /* ==================== TIER 3: Split FlowingMenu + Live Architecture Inspector ==================== */
      .zf-se-stage {
        display: grid;
        grid-template-columns: minmax(0, 1.06fr) minmax(0, 0.98fr);
        gap: 14px;
        align-items: start;
        width: 100%;
        max-width: 100%;
      }

      /* Left Column: FlowingMenu Daylight Porcelain Panel */
      .zf-flow-panel {
        position: relative;
        min-width: 0;
        border-radius: 22px;
        background: var(--zf-se-surface);
        box-shadow: var(--zf-se-rim), var(--zf-se-shadow);
        overflow: hidden;
      }
      .zf-flow-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 11px 16px;
        border-bottom: 1px solid rgba(15, 23, 42, 0.065);
        background: rgba(248, 250, 255, 0.85);
      }
      .zf-flow-head-title {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.4px;
        font-weight: 650;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--zf-se-ink-muted);
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zf-flow-head-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: var(--zf-se-cobalt);
        flex-shrink: 0;
      }
      .zf-flow-head-stat {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.5px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: var(--zf-se-cobalt);
        white-space: nowrap;
        flex-shrink: 0;
      }

      .zf-flowing-menu-list {
        position: relative;
        max-height: 460px;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 4px 0;
        scroll-behavior: smooth;
      }
      .zf-flowing-menu-list::-webkit-scrollbar {
        width: 6px;
      }
      .zf-flowing-menu-list::-webkit-scrollbar-track {
        background: transparent;
      }
      .zf-flowing-menu-list::-webkit-scrollbar-thumb {
        background: rgba(15, 23, 42, 0.14);
        border-radius: 999px;
      }
      .zf-flowing-menu-list::-webkit-scrollbar-thumb:hover {
        background: rgba(37, 99, 235, 0.36);
      }

      /* Individual Skill Row (<a class="skill-card skill-flow-item">) */
      .zf-se-root .skill-flow-item {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 11px;
        min-height: 62px;
        padding: 10px 15px;
        color: var(--zf-se-ink);
        text-decoration: none;
        overflow: hidden;
        cursor: pointer;
        opacity: 1;
        border-bottom: 1px solid rgba(15, 23, 42, 0.054);
        -webkit-tap-highlight-color: transparent;
        transition: background 0.18s ease;
      }
      .zf-se-root .skill-flow-item:last-of-type {
        border-bottom: 0;
      }
      .zf-se-root .skill-flow-item[data-selected="true"] {
        background: linear-gradient(90deg, rgba(37, 99, 235, 0.068) 0%, rgba(37, 99, 235, 0.018) 100%);
      }
      .zf-se-root .skill-flow-item[data-selected="true"]::before {
        content: '';
        position: absolute;
        left: 0;
        top: 10px;
        bottom: 10px;
        width: 3px;
        border-radius: 0 3px 3px 0;
        background: var(--cat-color, #2563EB);
        z-index: 3;
      }
      .zf-se-root .skill-flow-item:focus-visible {
        outline: 2px solid var(--zf-se-cobalt);
        outline-offset: -3px;
      }

      /* FlowingMenu 240Hz Differential vTop/vBottom Magnetic Spring Band + Marquee */
      .zf-flow-band {
        position: absolute;
        inset: 0;
        z-index: 1;
        overflow: hidden;
        visibility: hidden;
        pointer-events: none;
        background: linear-gradient(90deg, rgba(37, 99, 235, 0.095) 0%, rgba(79, 70, 229, 0.065) 52%, rgba(37, 99, 235, 0.095) 100%);
        box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.18);
        clip-path: inset(50% 6px 50% 6px round 12px);
      }
      .zf-flow-track {
        display: flex;
        align-items: flex-end;
        width: max-content;
        height: 100%;
        padding-bottom: 3px;
        will-change: transform;
      }
      .zf-flow-part {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        gap: 10px;
        padding-right: 18px;
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 9.5px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: rgba(37, 99, 235, 0.22);
        white-space: nowrap;
      }

      .zf-flow-row-left {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .zf-se-root .skill-idx-tag {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.5px;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
        color: var(--zf-se-ink-muted);
        min-width: 24px;
        flex-shrink: 0;
      }
      .zf-se-root .skill-flow-item[data-selected="true"] .skill-idx-tag,
      .zf-se-root .skill-flow-item[data-current] .skill-idx-tag {
        color: var(--cat-color, #2563EB);
      }
      .zf-se-root .skill-flow-item[data-selected="true"] .porcelain-tile,
      .zf-se-root .skill-flow-item[data-current] .porcelain-tile {
        border-color: rgba(37, 99, 235, 0.26);
        color: var(--cat-color, #2563EB);
        transform: translateY(-1px);
      }
      .zf-flow-title-col {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .zf-flow-name-line {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .zf-se-root .skill-name-zh {
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
        font-size: 14.8px;
        font-weight: 600;
        line-height: 1.26;
        color: var(--zf-se-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zf-flow-active-dot {
        width: 5.5px;
        height: 5.5px;
        border-radius: 999px;
        background: var(--cat-color, #2563EB);
        flex-shrink: 0;
        opacity: 0;
        transform: scale(0.5);
        transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .zf-se-root .skill-flow-item[data-selected="true"] .zf-flow-active-dot {
        opacity: 1;
        transform: scale(1);
      }
      .zf-se-root .skill-slug {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.4px;
        color: var(--zf-se-ink-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* Hidden in compact flow row, shown in grid card mode */
      .zf-flow-grid-summary {
        display: none;
        font-size: 12.2px;
        line-height: 1.54;
        color: var(--zf-se-ink-sec);
      }

      .zf-flow-row-right {
        position: relative;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        flex-shrink: 0;
      }
      .zf-se-root .skill-io-pill {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 9.8px;
        font-weight: 600;
        color: var(--cat-color, #2563EB);
        background: rgba(37, 99, 235, 0.08);
        border: 1px solid rgba(37, 99, 235, 0.13);
        padding: 2.5px 8px;
        border-radius: 999px;
        white-space: nowrap;
      }
      .zf-row-gh-pill {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        height: 26px;
        padding: 0 9px;
        border-radius: 999px;
        background: #FFFFFF;
        border: 1px solid rgba(15, 23, 42, 0.10);
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.2px;
        font-weight: 600;
        color: var(--zf-se-ink-sec);
        white-space: nowrap;
        transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease, transform 0.18s ease;
      }
      .zf-row-gh-pill:hover {
        background: var(--zf-se-cobalt);
        border-color: var(--zf-se-cobalt);
        color: #FFFFFF;
        transform: translateY(-1px);
      }

      .zf-skills-empty {
        display: none;
        padding: 28px 18px;
        text-align: center;
        color: var(--zf-se-ink-muted);
        font-size: 13px;
      }
      .zf-skills-empty.is-shown {
        display: block;
      }

      /* Right Column: Sticky Porcelain Live Skill Architecture Inspector */
      .zf-inspector-col {
        position: sticky;
        top: 74px;
        min-width: 0;
      }
      .zf-inspector-card {
        position: relative;
        border-radius: 22px;
        background: var(--zf-se-surface);
        box-shadow: var(--zf-se-rim), var(--zf-se-shadow);
        padding: 18px 19px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        overflow: hidden;
      }
      .zf-insp-body {
        display: flex;
        flex-direction: column;
        gap: 13px;
      }
      @keyframes zfInspSlideIn {
        0% {
          opacity: 0.42;
          transform: translate3d(0, 5px, 0);
        }
        100% {
          opacity: 1;
          transform: none;
        }
      }
      .zf-insp-body.is-updating {
        animation: zfInspSlideIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      .zf-insp-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .zf-insp-badges {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .zf-insp-idx-pill {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.8px;
        font-weight: 700;
        color: #FFFFFF;
        background: var(--insp-accent, #2563EB);
        padding: 2.5px 8.5px;
        border-radius: 999px;
      }
      .zf-insp-cat-pill {
        font-size: 11.2px;
        font-weight: 600;
        color: var(--insp-accent, #2563EB);
        background: rgba(37, 99, 235, 0.085);
        border: 1px solid rgba(37, 99, 235, 0.15);
        padding: 2px 9px;
        border-radius: 999px;
      }
      .zf-insp-mobile-feedback {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10px;
        font-weight: 600;
        color: #059669;
        background: #ECFDF5;
        border: 1px solid rgba(16, 185, 129, 0.26);
        padding: 2px 8px;
        border-radius: 999px;
        opacity: 0;
        transform: translateY(-2px);
        transition: opacity 0.2s ease, transform 0.2s ease;
        pointer-events: none;
      }
      .zf-insp-mobile-feedback.is-shown {
        opacity: 1;
        transform: none;
      }
      .zf-insp-stepper {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .zf-insp-step-btn {
        appearance: none;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid rgba(15, 23, 42, 0.09);
        background: #FFFFFF;
        color: var(--zf-se-ink-sec);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        transition: border-color 0.16s ease, color 0.16s ease, transform 0.16s ease;
      }
      .zf-insp-step-btn:hover {
        border-color: rgba(37, 99, 235, 0.32);
        color: var(--zf-se-cobalt);
      }
      .zf-insp-step-btn:active {
        transform: scale(0.94);
      }

      .zf-insp-identity {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .zf-insp-identity .porcelain-tile {
        width: 44px;
        height: 44px;
        border-radius: 13px;
        color: var(--insp-accent, #1E3A8A);
      }
      .zf-insp-title-wrap {
        min-width: 0;
        flex: 1;
      }
      .zf-insp-title {
        margin: 0;
        font-family: var(--font-serif, 'Newsreader', 'Songti SC', Georgia, serif);
        font-size: 19px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.015em;
        color: var(--zf-se-ink);
      }
      .zf-insp-repo-line {
        margin-top: 3px;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .zf-insp-repo-slug {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 11px;
        color: var(--zf-se-ink-muted);
        word-break: break-all;
      }
      .zf-insp-io-badge {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 10.2px;
        font-weight: 650;
        color: var(--insp-accent, #2563EB);
        background: rgba(37, 99, 235, 0.085);
        padding: 2px 8px;
        border-radius: 6px;
      }

      /* 3-Stage SVG Architecture Pipeline Well */
      .zf-arch-well {
        position: relative;
        border-radius: 16px;
        background: var(--zf-se-well);
        box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.062);
        padding: 11px 12px 10px;
        overflow: hidden;
      }
      .zf-arch-well-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }
      .zf-arch-well-kicker {
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 9.8px;
        font-weight: 650;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--zf-se-ink-muted);
      }
      .zf-arch-live-tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 9.8px;
        font-weight: 600;
        color: #059669;
      }
      .zf-arch-live-dot {
        width: 5.5px;
        height: 5.5px;
        border-radius: 999px;
        background: #10B981;
      }
      .zf-arch-svg {
        display: block;
        width: 100%;
        height: auto;
      }
      .zf-arch-svg--mobile {
        display: none;
      }
      @keyframes zfPipePulseH1 {
        0%   { transform: translateX(0); opacity: 0; }
        18%  { opacity: 1; }
        82%  { opacity: 1; }
        100% { transform: translateX(30px); opacity: 0; }
      }
      @keyframes zfPipePulseV1 {
        0%   { transform: translateY(0); opacity: 0; }
        20%  { opacity: 1; }
        80%  { opacity: 1; }
        100% { transform: translateY(18px); opacity: 0; }
      }
      .zf-pipe-signal-h {
        animation: zfPipePulseH1 1.75s cubic-bezier(0.36, 0, 0.24, 1) infinite;
      }
      .zf-pipe-signal-h--delay {
        animation-delay: 0.85s;
      }
      .zf-pipe-signal-v {
        animation: zfPipePulseV1 1.75s cubic-bezier(0.36, 0, 0.24, 1) infinite;
      }
      .zf-pipe-signal-v--delay {
        animation-delay: 0.85s;
      }

      .zf-insp-desc {
        margin: 0;
        font-size: 13px;
        line-height: 1.64;
        color: var(--zf-se-ink-sec);
      }

      /* Copyable CLI Box + Primary CTA */
      .zf-cli-box {
        appearance: none;
        width: 100%;
        border: 1px solid rgba(15, 23, 42, 0.085);
        border-radius: 12px;
        background: #F8FAFF;
        padding: 9px 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        cursor: pointer;
        text-align: left;
        color: var(--zf-se-ink);
        transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
      }
      .zf-cli-box:hover {
        background: #FFFFFF;
        border-color: rgba(37, 99, 235, 0.30);
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.07);
      }
      .zf-cli-box.copied-flash {
        border-color: rgba(16, 185, 129, 0.45) !important;
        background: #ECFDF5 !important;
      }
      .zf-cli-code {
        min-width: 0;
        flex: 1;
        font-family: var(--font-mono, 'JetBrains Mono', monospace);
        font-size: 11.2px;
        color: #1E293B;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .zf-cli-prompt {
        color: var(--zf-se-cobalt);
        font-weight: 700;
        margin-right: 6px;
      }
      .zf-cli-copy-tag {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        font-size: 11.2px;
        font-weight: 600;
        color: var(--zf-se-cobalt);
        background: rgba(37, 99, 235, 0.085);
        padding: 3.5px 8.5px;
        border-radius: 7px;
      }

      .zf-insp-actions {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .zf-insp-cta {
        flex: 1;
        min-height: 40px;
        padding: 9px 16px;
        border-radius: 12px;
        background: linear-gradient(180deg, #2563EB 0%, #1D4ED8 100%);
        border: 1px solid rgba(29, 78, 216, 0.92);
        box-shadow:
          0 8px 20px -6px rgba(37, 99, 235, 0.34),
          inset 0 1px 0 rgba(255, 255, 255, 0.28);
        color: #FFFFFF;
        font-size: 13px;
        font-weight: 600;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease, background 0.18s ease;
      }
      .zf-insp-cta:hover {
        background: linear-gradient(180deg, #2B6BF3 0%, #1E40AF 100%);
        color: #FFFFFF;
        transform: translateY(-1px);
        box-shadow:
          0 12px 24px -6px rgba(37, 99, 235, 0.42),
          inset 0 1px 0 rgba(255, 255, 255, 0.35);
      }
      .zf-insp-cta:active {
        transform: scale(0.985);
      }

      /* ==================== Compact Grid View Mode ([data-view="grid"]) ==================== */
      .zf-se-stage[data-view="grid"] {
        grid-template-columns: minmax(0, 1fr);
      }
      .zf-se-stage[data-view="grid"] .zf-inspector-col {
        position: static;
        order: -1;
      }
      @media (min-width: 920px) {
        .zf-se-stage[data-view="grid"] .zf-insp-body {
          display: grid;
          grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
          gap: 12px 18px;
          align-items: center;
        }
        .zf-se-stage[data-view="grid"] .zf-arch-well {
          grid-column: 2;
          grid-row: 1 / span 4;
        }
        .zf-se-stage[data-view="grid"] .zf-insp-identity,
        .zf-se-stage[data-view="grid"] .zf-insp-desc,
        .zf-se-stage[data-view="grid"] .zf-cli-box,
        .zf-se-stage[data-view="grid"] .zf-insp-actions {
          grid-column: 1;
        }
      }
      .zf-se-stage[data-view="grid"] .zf-flow-band {
        display: none !important;
      }
      .zf-se-stage[data-view="grid"] .zf-flowing-menu-list {
        max-height: none;
        overflow: visible;
        padding: 13px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 11px;
      }
      .zf-se-stage[data-view="grid"] .skill-flow-item {
        flex-direction: column;
        align-items: stretch;
        justify-content: space-between;
        gap: 9px;
        padding: 14px 15px;
        border-radius: 16px;
        border: 1px solid rgba(15, 23, 42, 0.072);
        background: #FFFFFF;
        box-shadow: 0 6px 18px -10px rgba(15, 23, 42, 0.08), inset 0 1px 0 #FFFFFF;
      }
      .zf-se-stage[data-view="grid"] .skill-flow-item[data-selected="true"] {
        border-color: var(--cat-color, #2563EB);
        background: linear-gradient(180deg, #FFFFFF 0%, #F4F8FF 100%);
      }
      .zf-se-stage[data-view="grid"] .skill-flow-item[data-selected="true"]::before {
        display: none;
      }
      .zf-se-stage[data-view="grid"] .zf-flow-grid-summary {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .zf-se-stage[data-view="grid"] .zf-flow-row-right {
        justify-content: space-between;
        width: 100%;
        padding-top: 4px;
        border-top: 1px solid rgba(15, 23, 42, 0.055);
      }

      /* ==================== Responsive Breakpoints (1024 / 860 / 640 / 360) ==================== */
      @media (max-width: 1060px) {
        .zf-folder-shelf {
          display: flex;
          overflow-x: auto;
          overflow-y: hidden;
          gap: 10px;
          padding: 2px 2px 6px;
          scroll-snap-type: x proximity;
          scrollbar-width: none;
          -ms-overflow-style: none;
          -webkit-overflow-scrolling: touch;
        }
        .zf-folder-shelf::-webkit-scrollbar {
          display: none;
        }
        .zf-folder-pack {
          flex: 0 0 166px;
          scroll-snap-align: start;
        }
        .zf-se-stage[data-view="grid"] .zf-flowing-menu-list {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 860px) {
        .zf-se-controls {
          flex-direction: column;
          align-items: stretch;
          gap: 9px;
        }
        .zf-se-controls-right {
          width: 100%;
          justify-content: space-between;
        }
        .zf-se-search-box {
          flex: 1 1 auto;
          height: 42px;
        }
        /* Strict >= 16px on mobile to prevent iOS Safari tap-zoom! */
        .zf-se-search-box input {
          width: 100%;
          font-size: 16px !important;
        }
        .zf-se-view-toggle {
          height: 42px;
        }
        .zf-view-btn {
          height: 36px;
          padding: 0 9.5px;
        }
        .zf-view-btn-txt {
          display: none;
        }
        /* Mobile Master-Detail: Compact Inspector Card directly ABOVE FlowingMenu list */
        .zf-se-stage {
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
        }
        .zf-inspector-col {
          position: static;
          order: -1;
        }
        .zf-flowing-menu-list {
          max-height: 390px;
        }
      }

      @media (max-width: 560px) {
        .zf-folder-pack {
          flex: 0 0 148px;
          padding: 12px 10px 10px;
        }
        .zf-inspector-card {
          padding: 15px 14px;
          gap: 12px;
        }
        .zf-insp-title {
          font-size: 17.2px;
        }
        .zf-arch-svg--desktop {
          display: none;
        }
        .zf-arch-svg--mobile {
          display: block;
        }
        .zf-se-root .skill-flow-item {
          padding: 10px 12px;
          gap: 8px;
        }
        .zf-se-root .skill-io-pill {
          display: none;
        }
        .zf-se-stage[data-view="grid"] .skill-io-pill {
          display: inline-flex;
        }
        .zf-se-stage[data-view="grid"] .zf-flowing-menu-list {
          grid-template-columns: minmax(0, 1fr);
          padding: 10px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .zf-se-root *, .zf-se-root *::before, .zf-se-root *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
        .zf-pipe-signal-h,
        .zf-pipe-signal-v {
          animation: none !important;
          opacity: 1 !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==========================================================================
   * 5. 3-Stage SVG Architecture Pipeline Diagram Builder (Desktop + Mobile)
   * ========================================================================== */
  function estimateVisualUnits(str) {
    let u = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      u += s.charCodeAt(i) > 255 ? 1.02 : 0.58;
    }
    return Math.max(1, u);
  }

  function fitSvgFontSize(str, maxWidthPx, basePx = 12.2, minPx = 9.6) {
    const units = estimateVisualUnits(str);
    const ideal = maxWidthPx / units;
    return Number(clamp(ideal, minPx, basePx).toFixed(2));
  }

  function buildPipelineSvgMarkup(skill, domain) {
    const [stage1, stage2, stage3] = skill.pipeline;
    const accent = domain ? domain.color : '#2563EB';
    const uid = skill.slug.replace(/[^a-z0-9]/gi, '');
    const fs1 = fitSvgFontSize(stage1, 146, 12.4, 9.8);
    const fs2 = fitSvgFontSize(stage2, 146, 12.2, 9.8);
    const fs3 = fitSvgFontSize(stage3, 146, 12.2, 9.8);
    const mfs1 = fitSvgFontSize(stage1, 204, 12.5, 10.2);
    const mfs2 = fitSvgFontSize(stage2, 198, 12.4, 10.2);
    const mfs3 = fitSvgFontSize(stage3, 200, 12.4, 10.2);

    // Desktop Horizontal SVG (588 x 116) + Mobile Vertical SVG (308 x 188)
    return `
      <svg class="zf-arch-svg zf-arch-svg--desktop" viewBox="0 0 588 116" role="img" aria-label="${escapeHtml(skill.nameZh)} 三阶段编译架构图">
        <defs>
          <linearGradient id="zfNodeBg_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#F6F9FF"/>
          </linearGradient>
          <linearGradient id="zfCoreBg_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#EEF4FF"/>
          </linearGradient>
        </defs>

        <!-- Node 1: INPUT -->
        <g transform="translate(4, 8)">
          <rect width="170" height="100" rx="13" fill="url(#zfNodeBg_${uid})" stroke="rgba(15,23,42,0.10)" stroke-width="1"/>
          <rect x="12" y="12" width="66" height="18" rx="5" fill="rgba(15,23,42,0.055)"/>
          <text x="45" y="24.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#475569">01 · INPUT</text>
          <text x="13" y="55" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${fs1}" font-weight="650" fill="#141821">${escapeHtml(stage1)}</text>
          <text x="13" y="76" font-family="JetBrains Mono, monospace" font-size="9.2" fill="#717A8C">Raw Source Context</text>
          <line x1="13" y1="88" x2="78" y2="88" stroke="${accent}" stroke-opacity="0.28" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Connector 1 -> 2 with animated signal dot -->
        <g transform="translate(174, 58)">
          <line x1="2" y1="0" x2="31" y2="0" stroke="rgba(37,99,235,0.28)" stroke-width="1.6" stroke-dasharray="3 3"/>
          <path d="M 27 -4 L 33 0 L 27 4" fill="none" stroke="${accent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="zf-pipe-signal-h" cx="3" cy="0" r="3.2" fill="${accent}"/>
        </g>

        <!-- Node 2: COMPILER / ENGINE -->
        <g transform="translate(209, 8)">
          <rect width="170" height="100" rx="13" fill="url(#zfCoreBg_${uid})" stroke="${accent}" stroke-opacity="0.42" stroke-width="1.3"/>
          <rect x="12" y="12" width="86" height="18" rx="5" fill="${accent}" fill-opacity="0.12"/>
          <text x="55" y="24.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="${accent}">02 · COMPILER</text>
          <text x="13" y="55" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${fs2}" font-weight="650" fill="#141821">${escapeHtml(stage2)}</text>
          <text x="13" y="76" font-family="JetBrains Mono, monospace" font-size="9.2" fill="${accent}">${escapeHtml(skill.id)} Rule Engine</text>
          <line x1="13" y1="88" x2="116" y2="88" stroke="${accent}" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Connector 2 -> 3 with animated signal dot -->
        <g transform="translate(379, 58)">
          <line x1="2" y1="0" x2="31" y2="0" stroke="rgba(37,99,235,0.28)" stroke-width="1.6" stroke-dasharray="3 3"/>
          <path d="M 27 -4 L 33 0 L 27 4" fill="none" stroke="${accent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="zf-pipe-signal-h zf-pipe-signal-h--delay" cx="3" cy="0" r="3.2" fill="#10B981"/>
        </g>

        <!-- Node 3: DELIVERABLE -->
        <g transform="translate(414, 8)">
          <rect width="170" height="100" rx="13" fill="url(#zfNodeBg_${uid})" stroke="rgba(16,185,129,0.34)" stroke-width="1.15"/>
          <rect x="12" y="12" width="78" height="18" rx="5" fill="rgba(16,185,129,0.11)"/>
          <text x="51" y="24.5" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#059669">03 · OUTPUT</text>
          <text x="13" y="55" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${fs3}" font-weight="650" fill="#141821">${escapeHtml(stage3)}</text>
          <text x="13" y="76" font-family="JetBrains Mono, monospace" font-size="9.2" fill="#059669">${escapeHtml(skill.io)}</text>
          <line x1="13" y1="88" x2="102" y2="88" stroke="#10B981" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>
        </g>
      </svg>

      <svg class="zf-arch-svg zf-arch-svg--mobile" viewBox="0 0 308 188" role="img" aria-label="${escapeHtml(skill.nameZh)} 三阶段编译架构图">
        <g transform="translate(4, 4)">
          <rect width="300" height="46" rx="11" fill="#FFFFFF" stroke="rgba(15,23,42,0.10)" stroke-width="1"/>
          <rect x="10" y="14" width="60" height="18" rx="5" fill="rgba(15,23,42,0.06)"/>
          <text x="40" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.8" font-weight="700" fill="#475569">01 INPUT</text>
          <text x="80" y="27.5" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${mfs1}" font-weight="650" fill="#141821">${escapeHtml(stage1)}</text>
        </g>

        <g transform="translate(154, 50)">
          <line x1="0" y1="1" x2="0" y2="19" stroke="rgba(37,99,235,0.32)" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>
          <path d="M -3.5 16 L 0 20.5 L 3.5 16" fill="none" stroke="${accent}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="zf-pipe-signal-v" cx="0" cy="2" r="2.8" fill="${accent}"/>
        </g>

        <g transform="translate(4, 71)">
          <rect width="300" height="46" rx="11" fill="#F4F8FF" stroke="${accent}" stroke-opacity="0.42" stroke-width="1.2"/>
          <rect x="10" y="14" width="68" height="18" rx="5" fill="${accent}" fill-opacity="0.13"/>
          <text x="44" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.8" font-weight="700" fill="${accent}">02 ENGINE</text>
          <text x="86" y="27.5" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${mfs2}" font-weight="650" fill="#141821">${escapeHtml(stage2)}</text>
        </g>

        <g transform="translate(154, 117)">
          <line x1="0" y1="1" x2="0" y2="19" stroke="rgba(16,185,129,0.36)" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>
          <path d="M -3.5 16 L 0 20.5 L 3.5 16" fill="none" stroke="#059669" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="zf-pipe-signal-v zf-pipe-signal-v--delay" cx="0" cy="2" r="2.8" fill="#10B981"/>
        </g>

        <g transform="translate(4, 138)">
          <rect width="300" height="46" rx="11" fill="#FFFFFF" stroke="rgba(16,185,129,0.36)" stroke-width="1.15"/>
          <rect x="10" y="14" width="66" height="18" rx="5" fill="rgba(16,185,129,0.12)"/>
          <text x="43" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.8" font-weight="700" fill="#059669">03 OUTPUT</text>
          <text x="84" y="27.5" font-family="PingFang SC, Plus Jakarta Sans, sans-serif" font-size="${mfs3}" font-weight="650" fill="#141821">${escapeHtml(stage3)}</text>
        </g>
      </svg>
    `;
  }

  /* ==========================================================================
   * 6. Tier 1 Controller — 5 Spring-Hinged 3D ReactBits Folders
   * ========================================================================== */
  function createFolderPackEngine(packBtn, domain, folderGeo) {
    const groundEl = packBtn.querySelector('.zf-folder-ground');
    const backEl = packBtn.querySelector('.zf-folder-back');
    const frontEl = packBtn.querySelector('.zf-folder-front');
    const sheetEls = Array.from(packBtn.querySelectorAll('.zf-folder-sheet'));

    const sp = (x) => ({ x, v: 0 });
    const state = {
      raf: 0,
      last: 0,
      open: false,
      hovered: false,
      pressed: false,
      px: 0,
      py: 0,
      frontAngle: sp(0), // 0 rest, -16 peek, -54 open
      rx: sp(0),
      ry: sp(0),
      lift: sp(0),
      squash: sp(1),
      sheets: [0, 1, 2].map((rank) => {
        const init = placeFolderSheet(rank, 'rest', folderGeo, null);
        return {
          x: sp(init.x),
          y: sp(init.y),
          z: sp(init.z),
          r: sp(init.r),
          s: sp(init.s)
        };
      })
    };

    function writeDom() {
      const { w, h, tabH, frontH, docW, docH } = folderGeo;
      const pivotX = w / 2;
      const pivotY = tabH + h / 2;
      const theta = state.frontAngle.x;
      const rad = (theta * Math.PI) / 180;
      const zoom = (1 + state.lift.x * 0.015) * state.squash.x;

      const desk = chainMat4(
        move3d(pivotX, pivotY, 0),
        turnX(state.rx.x),
        turnY(state.ry.x),
        scale2d(zoom, zoom),
        move3d(-pivotX, -pivotY, 0)
      );

      if (backEl) backEl.style.transform = toCssMatrix(desk);
      if (groundEl) {
        groundEl.style.transform = toCssMatrix(multiplyMat4(desk, move3d(0, tabH + h, 0)));
        groundEl.style.opacity = (0.72 + state.lift.x * 0.22).toFixed(3);
      }

      const frontMat = chainMat4(
        desk,
        move3d(0, tabH + h, 2),
        turnX(theta),
        move3d(0, -frontH, 0)
      );
      const facing = Math.sin(rad) * 0.5 + Math.cos(rad) * 0.86;
      const light = facing / 0.86;
      const glint = clamp((light - 1) * 0.9, 0, 0.18);
      const dim = clamp((1 - light) * 0.22, 0, 0.36);

      if (frontEl) {
        frontEl.style.transform = toCssMatrix(frontMat);
        frontEl.style.setProperty('--folder-glint', glint.toFixed(3));
        frontEl.style.setProperty('--folder-dim', dim.toFixed(3));
      }

      state.sheets.forEach((sh, idx) => {
        const el = sheetEls[idx];
        if (!el) return;
        const m = chainMat4(
          desk,
          move3d(sh.x.x, sh.y.x, sh.z.x),
          turnZ(sh.r.x),
          scale2d(sh.s.x, sh.s.x),
          move3d(-docW / 2, -docH / 2, 0)
        );
        el.style.transform = toCssMatrix(m);
        el.style.zIndex = String(10 + idx);
      });
    }

    function snapAll() {
      const phase = state.open ? 'open' : state.hovered ? 'peek' : 'rest';
      const targetAngle = state.open ? -54 : state.hovered ? -16 : 0;
      state.frontAngle.x = targetAngle;
      state.frontAngle.v = 0;
      state.rx.x = 0;
      state.rx.v = 0;
      state.ry.x = 0;
      state.ry.v = 0;
      state.lift.x = state.hovered && !state.open ? 1 : 0;
      state.lift.v = 0;
      state.squash.x = 1;
      state.squash.v = 0;
      state.sheets.forEach((sh, idx) => {
        const t = placeFolderSheet(idx, phase, folderGeo, null);
        sh.x.x = t.x; sh.x.v = 0;
        sh.y.x = t.y; sh.y.v = 0;
        sh.z.x = t.z; sh.z.v = 0;
        sh.r.x = t.r; sh.r.v = 0;
        sh.s.x = t.s; sh.s.v = 0;
      });
      writeDom();
    }

    function frame(now) {
      state.raf = 0;
      if (isReducedMotion()) {
        snapAll();
        return;
      }
      const dt = state.last ? Math.min(0.05, (now - state.last) / 1000) : 1 / 60;
      state.last = now;

      const phase = state.open ? 'open' : state.hovered ? 'peek' : 'rest';
      const targetAngle = state.open ? -54 : state.hovered ? -16 : 0;
      const frontOmega = TAU * 2.15;
      const sheetOmega = TAU * 2.25;
      const softOmega = TAU * 1.7;
      const zeta = 0.74;

      let busy = false;
      busy = integrateSpring(state.frontAngle, targetAngle, frontOmega, zeta, dt) || busy;
      if (state.frontAngle.x > 0) {
        state.frontAngle.x = 0;
        state.frontAngle.v *= -0.3;
      }
      busy = integrateSpring(state.rx, state.hovered ? -state.py * 4.2 : 0, softOmega, 0.95, dt) || busy;
      busy = integrateSpring(state.ry, state.hovered ? state.px * 5.2 : 0, softOmega, 0.95, dt) || busy;
      busy = integrateSpring(state.lift, state.hovered && !state.open ? 1 : 0, softOmega, 0.95, dt) || busy;
      busy = integrateSpring(state.squash, state.pressed ? 0.972 : 1, TAU * 3.2, 0.65, dt) || busy;

      const pointerPx = state.hovered ? ((state.px + 1) * 0.5) * folderGeo.w : null;
      state.sheets.forEach((sh, idx) => {
        const t = placeFolderSheet(idx, phase, folderGeo, pointerPx);
        busy = integrateSpring(sh.x, t.x, sheetOmega, zeta, dt) || busy;
        busy = integrateSpring(sh.y, t.y, sheetOmega, zeta, dt) || busy;
        busy = integrateSpring(sh.z, t.z, sheetOmega, 0.9, dt) || busy;
        busy = integrateSpring(sh.r, t.r, sheetOmega, zeta, dt) || busy;
        busy = integrateSpring(sh.s, t.s, sheetOmega, 0.88, dt) || busy;
      });

      writeDom();
      if (busy) {
        state.raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
      }
    }

    function wake() {
      if (isReducedMotion()) {
        snapAll();
        return;
      }
      if (!state.raf) state.raf = requestAnimationFrame(frame);
    }

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = packBtn.getBoundingClientRect();
      state.px = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1.2, 1.2);
      state.py = clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1.2, 1.2);
      state.hovered = true;
      wake();
    };
    const onPointerLeave = (e) => {
      if (e.pointerType === 'touch') return;
      state.hovered = false;
      state.pressed = false;
      wake();
    };
    const onPointerDown = (e) => {
      if (e.button > 0) return;
      state.pressed = true;
      wake();
    };
    const onPointerUp = () => {
      if (!state.pressed) return;
      state.pressed = false;
      wake();
    };

    packBtn.addEventListener('pointermove', onPointerMove, { passive: true });
    packBtn.addEventListener('pointerleave', onPointerLeave, { passive: true });
    packBtn.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });

    snapAll();

    return {
      key: domain.key,
      el: packBtn,
      setOpen(flag) {
        const next = Boolean(flag);
        packBtn.setAttribute('data-active', next ? 'true' : 'false');
        packBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
        if (state.open === next) return;
        state.open = next;
        wake();
      },
      destroy() {
        cancelAnimationFrame(state.raf);
        packBtn.removeEventListener('pointermove', onPointerMove);
        packBtn.removeEventListener('pointerleave', onPointerLeave);
        packBtn.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      }
    };
  }

  /* ==========================================================================
   * 7. Tier 2 Controller — ReactBits RubberSegment Elastic Pill Filter
   * ========================================================================== */
  function createRubberSegmentController(trackEl, scrollWrapEl, onSelectCat) {
    const inset = 3.5;
    const stretch = 96;
    const squash = 3.5;
    const RUBBER = 0.55;
    const DEADZONE = 4;
    const FLICK = 110;

    const pillShadowEl = trackEl.querySelector('.zf-rs-pill-shadow');
    const thumbOverlayEl = trackEl.querySelector('.zf-rs-thumb');
    const btnEls = Array.from(trackEl.querySelectorAll('.filter-tab'));
    const cats = btnEls.map((b) => b.getAttribute('data-cat') || 'all');

    const edgeL = { x: 0, v: 0, target: 0, omega: 24, zeta: 1 };
    const edgeR = { x: 0, v: 0, target: 0, omega: 24, zeta: 1 };
    let innerW = 0;
    let slots = [];
    let currentIdx = 0;
    let raf = 0;
    let lastTs = 0;
    let handoffTimer = 0;
    let squashTimer = 0;
    let dragState = null;
    let suppressClickUntil = 0;

    const rubber = (over, dim) => (over * dim * RUBBER) / (dim + RUBBER * Math.abs(over));
    const project = (v) => {
      const d = 1 - 0.1 * Math.pow(0.05, 0.75);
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

    function paintThumb() {
      const l = Math.max(0, edgeL.x);
      const r = Math.min(innerW, Math.max(l, edgeR.x));
      if (pillShadowEl) {
        pillShadowEl.style.transform = `translate3d(${l.toFixed(2)}px, 0, 0)`;
        pillShadowEl.style.width = `${Math.max(0, r - l).toFixed(2)}px`;
      }
      if (thumbOverlayEl) {
        const rightInset = Math.max(0, innerW - r);
        thumbOverlayEl.style.clipPath = `inset(0 ${rightInset.toFixed(2)}px 0 ${l.toFixed(2)}px round 9.5px)`;
      }
    }

    function stepFrame(now) {
      raf = 0;
      if (dragState && dragState.live) return;
      const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60;
      lastTs = now;

      let busy = false;
      busy = integrateSpring(edgeL, edgeL.target, edgeL.omega, edgeL.zeta, dt) || busy;
      busy = integrateSpring(edgeR, edgeR.target, edgeR.omega, edgeR.zeta, dt) || busy;
      paintThumb();

      if (busy) {
        raf = requestAnimationFrame(stepFrame);
      } else {
        lastTs = 0;
      }
    }

    function wake() {
      if (!raf) raf = requestAnimationFrame(stepFrame);
    }

    function jumpTo(idx) {
      const s = slots[idx];
      if (!s) return;
      clearTimeout(handoffTimer);
      clearTimeout(squashTimer);
      cancelAnimationFrame(raf);
      raf = 0;
      lastTs = 0;
      edgeL.x = edgeL.target = s.l;
      edgeR.x = edgeR.target = s.r;
      edgeL.v = edgeR.v = 0;
      paintThumb();
    }

    function measure() {
      innerW = Math.max(0, trackEl.offsetWidth - inset * 2);
      slots = btnEls.map((el) => {
        const l = el.offsetLeft - inset;
        const r = l + el.offsetWidth;
        return { l, r };
      });
      if (!dragState) jumpTo(currentIdx);
    }

    function syncAriaAndScroll(idx, centerScroll) {
      btnEls.forEach((b, i) => {
        const on = i === idx;
        b.classList.toggle('active', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
      });
      if (centerScroll && scrollWrapEl && scrollWrapEl.scrollWidth > scrollWrapEl.clientWidth + 4) {
        const targetBtn = btnEls[idx];
        if (targetBtn) {
          const left = Math.max(
            0,
            targetBtn.offsetLeft - (scrollWrapEl.clientWidth - targetBtn.offsetWidth) * 0.5
          );
          scrollWrapEl.scrollTo({
            left,
            behavior: isReducedMotion() ? 'auto' : 'smooth'
          });
        }
      }
    }

    function land(toIdx, vel, isFlick, withSquash) {
      const b = slots[toIdx];
      if (!b) return;
      clearTimeout(handoffTimer);
      clearTimeout(squashTimer);
      if (isReducedMotion()) {
        jumpTo(toIdx);
        return;
      }
      const curMid = (edgeL.x + edgeR.x) * 0.5;
      const dstMid = (b.l + b.r) * 0.5;
      const dir = Math.sign(dstMid - curMid) || 1;
      const lead = dir > 0 ? edgeR : edgeL;
      const leadTo = dir > 0 ? b.r : b.l;
      const trail = dir > 0 ? edgeL : edgeR;
      const trailTo = dir > 0 ? b.l : b.r;

      if (vel != null) {
        const clampedV = clamp(vel, -1800, 1800);
        lead.v = clampedV;
        trail.v = clampedV * 0.75;
      }
      lead.omega = isFlick ? 19 : 23;
      lead.zeta = isFlick ? 0.78 : 0.96;
      lead.target = leadTo;

      trail.omega = 22;
      trail.zeta = 0.95;
      if (withSquash && squash > 0) {
        trail.target = trailTo + dir * squash;
        squashTimer = setTimeout(() => {
          trail.omega = 30;
          trail.zeta = 1;
          trail.target = trailTo;
          wake();
        }, 125);
      } else {
        trail.target = trailTo;
      }
      wake();
    }

    function travel(fromIdx, toIdx) {
      const a = slots[fromIdx];
      const b = slots[toIdx];
      if (!a || !b) return;
      clearTimeout(handoffTimer);
      clearTimeout(squashTimer);
      if (isReducedMotion() || fromIdx === toIdx) {
        jumpTo(toIdx);
        return;
      }
      const u = stretch / (100 * Math.sqrt(Math.abs(toIdx - fromIdx) || 1));
      edgeL.omega = 26;
      edgeR.omega = 26;
      edgeL.zeta = 0.96;
      edgeR.zeta = 0.96;
      edgeL.target = b.l + (Math.min(a.l, b.l) - b.l) * u;
      edgeR.target = b.r + (Math.max(a.r, b.r) - b.r) * u;
      wake();
      handoffTimer = setTimeout(() => {
        land(toIdx, null, false, true);
      }, 105);
    }

    function selectIndex(nextIdx, emitChange, centerScroll) {
      const bounded = clamp(nextIdx, 0, cats.length - 1);
      const prev = currentIdx;
      currentIdx = bounded;
      syncAriaAndScroll(bounded, centerScroll);
      if (prev !== bounded) {
        travel(prev, bounded);
      } else {
        land(bounded, null, false, false);
      }
      if (emitChange) onSelectCat(cats[bounded]);
    }

    const localX = (e) => {
      const rect = trackEl.getBoundingClientRect();
      return e.clientX - rect.left - inset;
    };

    btnEls.forEach((btn, i) => {
      btn.addEventListener('pointerdown', (e) => {
        // On touch devices let horizontal scroll rail pan smoothly; clicks still trigger cleanly
        if (e.pointerType === 'touch' || e.button !== 0 || dragState) return;
        const x = localX(e);
        const onThumb = x >= edgeL.x - 2 && x <= edgeR.x + 2;
        dragState = {
          id: e.pointerId,
          x0: x,
          slot: i,
          onThumb,
          live: false,
          offset: 0,
          w: Math.max(24, edgeR.x - edgeL.x),
          hist: [[e.timeStamp, x]]
        };
        if (onThumb) {
          try {
            trackEl.setPointerCapture(e.pointerId);
          } catch (_err) {}
          clearTimeout(handoffTimer);
          clearTimeout(squashTimer);
        } else if (!isReducedMotion()) {
          btn.setAttribute('data-pressed', '');
        }
      });

      btn.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          return;
        }
        if (i !== currentIdx) {
          selectIndex(i, true, true);
        }
      });

      btn.addEventListener('keydown', (e) => {
        const last = cats.length - 1;
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = clamp(currentIdx + 1, 0, last);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = clamp(currentIdx - 1, 0, last);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = last;
        if (next === null) return;
        e.preventDefault();
        if (next !== currentIdx) {
          selectIndex(next, true, true);
          btnEls[next].focus();
        }
      });
    });

    const onTrackPointerMove = (e) => {
      if (!dragState || e.pointerId !== dragState.id || !dragState.onThumb) return;
      const x = localX(e);
      dragState.hist.push([e.timeStamp, x]);
      if (dragState.hist.length > 8) dragState.hist.shift();
      if (!dragState.live) {
        if (Math.abs(x - dragState.x0) < DEADZONE) return;
        dragState.live = true;
        dragState.offset = dragState.x0 - edgeL.x;
        dragState.w = Math.max(24, edgeR.x - edgeL.x);
        trackEl.setAttribute('data-held', '');
        cancelAnimationFrame(raf);
        raf = 0;
      }
      const l = x - dragState.offset;
      const maxL = Math.max(0, innerW - dragState.w);
      if (isReducedMotion()) {
        const c = clamp(l, 0, maxL);
        edgeL.x = c;
        edgeR.x = c + dragState.w;
      } else if (l < 0) {
        edgeL.x = 0;
        edgeR.x = dragState.w - rubber(-l, dragState.w);
      } else if (l > maxL) {
        edgeR.x = innerW;
        edgeL.x = maxL + rubber(l - maxL, dragState.w);
      } else {
        edgeL.x = l;
        edgeR.x = l + dragState.w;
      }
      paintThumb();
    };

    const finishDrag = (e, cancelled) => {
      if (!dragState || (e && e.pointerId !== dragState.id)) return;
      const d = dragState;
      dragState = null;
      trackEl.removeAttribute('data-held');
      btnEls.forEach((b) => b.removeAttribute('data-pressed'));
      if (!d.live) return;
      suppressClickUntil = performance.now() + 90;
      if (cancelled) {
        land(currentIdx, null, false, false);
        return;
      }
      const v = velocityOf(d.hist, e.timeStamp);
      const isFlick = Math.abs(v) > FLICK;
      let to = nearestSlot((edgeL.x + edgeR.x) * 0.5 + project(v));
      if (isFlick && to === currentIdx) {
        to = clamp(to + Math.sign(v), 0, cats.length - 1);
      }
      const changed = to !== currentIdx;
      currentIdx = to;
      syncAriaAndScroll(to, true);
      land(to, v, isFlick, isFlick);
      if (changed) onSelectCat(cats[to]);
    };

    trackEl.addEventListener('pointermove', onTrackPointerMove);
    trackEl.addEventListener('pointerup', (e) => finishDrag(e, false));
    trackEl.addEventListener('pointercancel', (e) => finishDrag(e, true));
    trackEl.addEventListener('lostpointercapture', (e) => finishDrag(e, true));

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(trackEl);
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure).catch(() => {});
    }
    measure();
    requestAnimationFrame(measure);

    return {
      setCategory(catKey, centerScroll = true) {
        const idx = Math.max(0, cats.indexOf(catKey));
        if (idx === currentIdx) {
          syncAriaAndScroll(idx, centerScroll);
          return;
        }
        selectIndex(idx, false, centerScroll);
      },
      measure,
      destroy() {
        clearTimeout(handoffTimer);
        clearTimeout(squashTimer);
        cancelAnimationFrame(raf);
        if (ro) ro.disconnect();
      }
    };
  }

  /* ==========================================================================
   * 8. Tier 3A Controller — FlowingMenu 240Hz Differential Band + Marquee
   * ========================================================================== */
  function createFlowingMenuController(listEl, itemEls, getViewMode, onHoverSelect) {
    const settings = {
      speed: 44,
      followCursor: 0.38,
      duration: 0.44,
      stretch: 0.56,
      magnet: 0.22,
      bandInset: 5,
      bandRadius: 12
    };

    const rows = itemEls.map((el) => ({
      item: el,
      band: el.querySelector('.zf-flow-band'),
      track: el.querySelector('.zf-flow-track')
    }));
    const marquees = rows.map(() => ({ x: 0, part: 0, spin: 0, covered: false }));
    let metrics = rows.map(() => null);

    const band = {
      top: 0,
      bottom: 0,
      vTop: 0,
      vBottom: 0,
      toTop: 0,
      toBottom: 0,
      lead: 1,
      shown: false,
      index: -1,
      rest: 0
    };
    const cursor = { x: 0, y: null, t: 0, vx: 0 };
    let raf = 0;
    let lastTs = 0;

    const insetFor = (h) => Math.min(settings.bandInset, Math.max(0, h * 0.5 - 2));

    function markRows() {
      rows.forEach((r, idx) => {
        if (idx === band.index) r.item.setAttribute('data-current', '');
        else r.item.removeAttribute('data-current');
      });
    }

    function paint() {
      const isGrid = getViewMode() === 'grid';
      const height = Math.max(0, band.bottom - band.top);
      rows.forEach((row, index) => {
        const m = metrics[index];
        const state = marquees[index];
        state.covered = false;
        if (!row.band) return;
        if (isGrid || !m || !band.shown) {
          row.band.style.visibility = 'hidden';
          return;
        }
        const from = Math.max(band.top, m.top);
        const to = Math.min(band.bottom, m.top + m.height);
        if (to - from < 0.3) {
          row.band.style.visibility = 'hidden';
        } else {
          const side = insetFor(m.height);
          const radius = Math.min(
            settings.bandRadius,
            height * 0.5,
            Math.max(0, row.item.clientWidth * 0.5 - side)
          );
          row.band.style.visibility = 'visible';
          row.band.style.clipPath = `inset(${(band.top - m.top).toFixed(2)}px ${side}px ${(m.top + m.height - band.bottom).toFixed(2)}px ${side}px round ${radius.toFixed(2)}px)`;
          state.covered = (to - from) / Math.max(1, m.height) > 0.05;
        }
        if (row.track) {
          row.track.style.transform = `translate3d(${state.x.toFixed(2)}px, 0, 0)`;
        }
      });
    }

    function frame(now) {
      raf = 0;
      if (getViewMode() === 'grid') {
        band.shown = false;
        band.index = -1;
        paint();
        return;
      }
      const reduced = isReducedMotion();
      const elapsed = lastTs ? clamp((now - lastTs) / 1000, 0, 1 / 20) : 1 / 60;
      lastTs = now;
      let busy = false;

      if (band.shown) {
        const current = band.index >= 0 ? metrics[band.index] : null;
        if (current) {
          const inset = insetFor(current.height);
          const lean =
            cursor.y === null || reduced
              ? 0
              : clamp(
                  (cursor.y - (current.top + current.height * 0.5)) * settings.magnet,
                  -current.height * 0.26,
                  current.height * 0.26
                );
          band.toTop = current.top + inset + lean;
          band.toBottom = current.top + current.height - inset + lean;
        } else {
          band.toTop = band.toBottom = band.rest;
        }

        const gap = (band.toTop + band.toBottom) * 0.5 - (band.top + band.bottom) * 0.5;
        if (Math.abs(gap) > 2) band.lead = gap > 0 ? 1 : -1;

        if (reduced) {
          band.top = band.toTop;
          band.bottom = band.toBottom;
          band.vTop = band.vBottom = 0;
        } else {
          const omega = TAU / settings.duration;
          const fast = omega * (1 + 1.1 * settings.stretch);
          const slow = omega * (1 - 0.4 * settings.stretch);
          const zeta = 1 - 0.28 * settings.stretch;
          const wTop = band.lead > 0 ? slow : fast;
          const wBottom = band.lead > 0 ? fast : slow;
          const steps = Math.max(1, Math.ceil(elapsed / STEP));
          const dt = elapsed / steps;
          for (let i = 0; i < steps; i++) {
            band.vTop += (-wTop * wTop * (band.top - band.toTop) - 2 * zeta * wTop * band.vTop) * dt;
            band.vBottom +=
              (-wBottom * wBottom * (band.bottom - band.toBottom) - 2 * zeta * wBottom * band.vBottom) * dt;
            band.top += band.vTop * dt;
            band.bottom += band.vBottom * dt;
            if (band.bottom < band.top) {
              const mid = (band.top + band.bottom) * 0.5;
              const v = (band.vTop + band.vBottom) * 0.5;
              band.top = band.bottom = mid;
              band.vTop = band.vBottom = v;
            }
          }
        }

        const resting =
          Math.abs(band.top - band.toTop) < 0.12 &&
          Math.abs(band.bottom - band.toBottom) < 0.12 &&
          Math.abs(band.vTop) < 2 &&
          Math.abs(band.vBottom) < 2;
        if (resting) {
          band.top = band.toTop;
          band.bottom = band.toBottom;
          band.vTop = band.vBottom = 0;
          if (band.index < 0 && band.bottom - band.top < 0.5) band.shown = false;
        } else {
          busy = true;
        }
      }

      cursor.vx *= Math.exp(-elapsed / 0.28);
      const push = clamp(cursor.vx * settings.followCursor * 0.52, -1200, 1200);

      marquees.forEach((st, idx) => {
        const goal = st.covered ? 1 : 0;
        st.spin += (goal - st.spin) * (1 - Math.exp(-elapsed / 0.32));
        if (Math.abs(goal - st.spin) < 0.003) st.spin = goal;
        if (!st.covered && st.spin === 0) return;
        if (reduced || st.part <= 0) return;
        busy = true;
        const dir = idx % 2 ? 1 : -1;
        st.x += (dir * settings.speed + push) * st.spin * elapsed;
        st.x = (((st.x % st.part) + st.part) % st.part) - st.part;
      });

      paint();
      if (busy) {
        raf = requestAnimationFrame(frame);
      } else {
        lastTs = 0;
      }
    }

    function kick() {
      if (raf || getViewMode() === 'grid') return;
      lastTs = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function goTo(index, from) {
      const m = metrics[index];
      if (!m || getViewMode() === 'grid') return;
      const inset = insetFor(m.height);
      const top = m.top + inset;
      const bottom = m.top + m.height - inset;
      if (!band.shown) {
        const start = from === 'bottom' ? bottom : from === 'center' ? (top + bottom) * 0.5 : top;
        band.top = band.bottom = start;
        band.vTop = band.vBottom = 0;
        band.shown = true;
      }
      const shift = (top + bottom) * 0.5 - (band.top + band.bottom) * 0.5;
      band.lead = Math.abs(shift) > 0.5 ? (shift > 0 ? 1 : -1) : from === 'bottom' ? -1 : 1;
      band.toTop = top;
      band.toBottom = bottom;
      band.index = index;
      markRows();
      kick();
    }

    function release(toward) {
      if (!band.shown) return;
      const point =
        toward === 'top'
          ? band.toTop
          : toward === 'bottom'
            ? band.toBottom
            : (band.toTop + band.toBottom) * 0.5;
      band.lead = toward === 'top' ? -1 : 1;
      band.rest = point;
      band.toTop = band.toBottom = point;
      band.index = -1;
      cursor.y = null;
      markRows();
      kick();
    }

    function measure() {
      metrics = rows.map((row, idx) => {
        if (!row.item || row.item.style.display === 'none') return null;
        const partEl = row.track ? row.track.firstElementChild : null;
        const pw = partEl ? partEl.offsetWidth : 0;
        if (pw > 0) {
          marquees[idx].part = pw;
          marquees[idx].x = (((marquees[idx].x % pw) + pw) % pw) - pw;
        }
        return {
          top: row.item.offsetTop,
          height: row.item.offsetHeight
        };
      });
      if (band.shown && band.index >= 0) {
        const m = metrics[band.index];
        if (!m) {
          band.shown = false;
          band.index = -1;
          markRows();
        } else {
          const inset = insetFor(m.height);
          band.toTop = m.top + inset;
          band.toBottom = m.top + m.height - inset;
        }
      }
      paint();
    }

    const rowAtClientY = (clientY) => {
      const rect = listEl.getBoundingClientRect();
      const y = clientY - rect.top + listEl.scrollTop;
      return metrics.findIndex((m) => m && y >= m.top && y < m.top + m.height);
    };

    const halfOf = (clientY, index) => {
      const m = metrics[index];
      if (!m) return 'top';
      const rect = listEl.getBoundingClientRect();
      const y = clientY - rect.top + listEl.scrollTop;
      return y - m.top < m.height * 0.5 ? 'top' : 'bottom';
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || getViewMode() === 'grid') return;
      const now = performance.now();
      const gap = (now - cursor.t) / 1000;
      if (gap > 0 && gap < 0.1) {
        const inst = (e.clientX - cursor.x) / gap;
        cursor.vx += (inst - cursor.vx) * (1 - Math.exp(-gap / 0.08));
      }
      cursor.x = e.clientX;
      cursor.t = now;
      const rect = listEl.getBoundingClientRect();
      cursor.y = e.clientY - rect.top + listEl.scrollTop;
      const index = rowAtClientY(e.clientY);
      if (index >= 0 && index !== band.index) {
        goTo(index, halfOf(e.clientY, index));
        onHoverSelect(index);
      } else {
        kick();
      }
    };

    const onPointerLeave = (e) => {
      if (e.pointerType === 'touch' || band.index < 0) return;
      const rect = listEl.getBoundingClientRect();
      if (e.clientY <= rect.top) release('top');
      else if (e.clientY >= rect.bottom) release('bottom');
      else release(halfOf(e.clientY, band.index));
    };

    listEl.addEventListener('pointermove', onPointerMove, { passive: true });
    listEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

    rows.forEach((row, idx) => {
      row.item.addEventListener('focus', () => {
        onHoverSelect(idx);
        if (row.item.matches(':focus-visible')) {
          goTo(idx, 'center');
        }
      });
      row.item.addEventListener('blur', (e) => {
        if (e.relatedTarget && listEl.contains(e.relatedTarget)) return;
        release('bottom');
      });
    });

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(listEl);
    }
    measure();
    requestAnimationFrame(measure);

    return {
      measure,
      release: () => release('center'),
      destroy() {
        cancelAnimationFrame(raf);
        listEl.removeEventListener('pointermove', onPointerMove);
        listEl.removeEventListener('pointerleave', onPointerLeave);
        if (ro) ro.disconnect();
      }
    };
  }

  /* ==========================================================================
   * 9. Main Mount Entry — window.mountZFilmSkillsExplorer
   * ========================================================================== */
  function resolveHostNode(rootSelector) {
    if (rootSelector && typeof rootSelector === 'object' && rootSelector.nodeType === 1) {
      return rootSelector;
    }
    const sel = typeof rootSelector === 'string' ? rootSelector : '#zfSkillsExplorerRoot';
    let host = document.querySelector(sel);
    if (host) return host;

    // Graceful fallback if #skills section exists without #zfSkillsExplorerRoot placeholder
    const skillsSec = document.getElementById('skills');
    if (!skillsSec) return null;
    host = document.createElement('div');
    host.id = 'zfSkillsExplorerRoot';
    const secBar = skillsSec.querySelector('.sec-bar');
    if (secBar && secBar.nextSibling) {
      skillsSec.insertBefore(host, secBar.nextSibling);
    } else {
      skillsSec.appendChild(host);
    }
    return host;
  }

  function mountZFilmSkillsExplorer(rootSelector = '#zfSkillsExplorerRoot') {
    if (typeof document === 'undefined') return null;
    injectStyles();

    const host = resolveHostNode(rootSelector);
    if (!host) return null;
    if (host.dataset.zfSkillsMounted === '1' && host._zfSkillsInstance) {
      return host._zfSkillsInstance;
    }

    // Clean any legacy siblings inside #skills so #skillFilterBar, #skillInlineSearch, and #skillsGrid remain strictly unique
    const parentSec = host.closest('#skills');
    if (parentSec) {
      parentSec
        .querySelectorAll('.skills-toolbar, #skillsGrid, #skillsEmptyHint')
        .forEach((legacyEl) => {
          if (!host.contains(legacyEl)) legacyEl.remove();
        });
    }

    const folderGeo = measureCompactFolder(0.57);
    const backSvgPath = folderBackPath(folderGeo);

    // Build Tier 1: 5 Tactile 3D Folder Packs HTML
    const foldersHtml = SKILL_DOMAINS.map((d) => {
      const insideTop = rgbStr(mixRgb(d.rgb, [0, 0, 0], 0.08));
      const insideBot = rgbStr(mixRgb(d.rgb, [0, 0, 0], 0.20));
      const frontTop = rgbStr(mixRgb(d.rgb, [255, 255, 255], 0.14));
      const frontBase = rgbStr(d.rgb);
      const frontBot = rgbStr(mixRgb(d.rgb, [0, 0, 0], 0.08));
      const gradId = `zfFolderBackGrad_${d.key}`;

      const sheetsHtml = d.sheets
        .map(
          (sh) => `
          <div class="zf-folder-layer zf-folder-sheet" aria-hidden="true">
            <div class="zf-sheet-top">
              <span class="zf-sheet-idx">${escapeHtml(sh.id)}</span>
              <span class="zf-sheet-dot"></span>
            </div>
            <div class="zf-sheet-title">${escapeHtml(sh.title)}</div>
            <span class="zf-sheet-line" style="width:90%"></span>
            <span class="zf-sheet-line" style="width:72%"></span>
            <span class="zf-sheet-chip">${escapeHtml(sh.tag)}</span>
          </div>`
        )
        .join('');

      return `
        <button
          type="button"
          class="zf-folder-pack"
          data-folder-cat="${d.key}"
          data-active="false"
          aria-pressed="false"
          aria-label="${escapeHtml(d.fullName)} (${d.count} Skills) — 点击展开文件夹并筛选"
          style="
            --pack-color:${d.color};
            --folder-w:${folderGeo.w}px;
            --folder-h:${folderGeo.h}px;
            --folder-tab-h:${folderGeo.tabH}px;
            --folder-total-h:${folderGeo.totalH}px;
            --folder-front-h:${folderGeo.frontH}px;
            --folder-r:${folderGeo.r}px;
            --folder-doc-w:${folderGeo.docW}px;
            --folder-doc-h:${folderGeo.docH}px;
            --folder-depth:${folderGeo.depth}px;
            --folder-front-top:${frontTop};
            --folder-base:${frontBase};
            --folder-front-bot:${frontBot};
          "
        >
          <div class="zf-pack-top-meta">
            <span class="porcelain-tile">${renderIconSvg(d.icon, 14.5)}</span>
            <span class="zf-pack-count-pill">${d.count} Skills</span>
          </div>

          <div class="zf-folder-stage-box" aria-hidden="true">
            <div class="zf-folder-3d">
              <span class="zf-folder-layer zf-folder-ground"></span>
              <div class="zf-folder-layer zf-folder-back">
                <svg viewBox="0 0 ${folderGeo.w} ${folderGeo.totalH}">
                  <defs>
                    <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="${insideTop}"/>
                      <stop offset="100%" stop-color="${insideBot}"/>
                    </linearGradient>
                  </defs>
                  <path d="${backSvgPath}" fill="url(#${gradId})"/>
                  <path d="${backSvgPath}" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="0.9"/>
                </svg>
                <span class="zf-folder-tab-lbl" style="left:${folderGeo.tabX}px;width:${folderGeo.tabW}px;">${escapeHtml(d.tabLabel)}</span>
              </div>
              ${sheetsHtml}
              <div class="zf-folder-layer zf-folder-front">
                <span class="zf-folder-crease"></span>
              </div>
            </div>
          </div>

          <div class="zf-pack-caption">
            <div class="zf-pack-title">${escapeHtml(d.fullName)}</div>
            <div class="zf-pack-sub">${escapeHtml(d.subtitle)}</div>
          </div>
        </button>
      `;
    }).join('');

    // Build Tier 2: RubberSegment (#skillFilterBar) + Search (#skillInlineSearch) + View Mode
    const rsButtonsHtml = FILTER_SEGMENTS.map(
      (seg, idx) => `
      <button
        type="button"
        role="radio"
        aria-checked="${idx === 0 ? 'true' : 'false'}"
        tabindex="${idx === 0 ? '0' : '-1'}"
        class="zf-rs-item filter-tab${idx === 0 ? ' active' : ''}"
        data-cat="${seg.cat}"
      >
        <span>${escapeHtml(seg.label)}</span>
        <span class="zf-rs-cnt filter-cnt">${seg.count}</span>
      </button>`
    ).join('');

    // NOTE: Thumb mirror copies intentionally omit .filter-tab and data-cat so QA locators match strictly 1 button!
    const rsThumbCopiesHtml = FILTER_SEGMENTS.map(
      (seg) => `
      <span class="zf-rs-item zf-rs-copy">
        <span>${escapeHtml(seg.label)}</span>
        <span class="zf-rs-cnt">${seg.count}</span>
      </span>`
    ).join('');

    // Build Tier 3A: All 18 Semantic <a class="skill-card skill-flow-item"> inside #skillsGrid
    const flowItemsHtml = SKILLS_DATA.map((sk, idx) => {
      const dom = DOMAIN_MAP[sk.cat];
      const catColor = dom ? dom.color : '#2563EB';
      const marqueeText = `${sk.id} · ${sk.io} · ${sk.pipeline.join(' → ')} · ${sk.slug}`;
      return `
        <a
          class="skill-card skill-flow-item"
          data-cat="${sk.cat}"
          data-skill-id="${sk.id}"
          data-skill-index="${idx}"
          data-selected="${idx === 0 ? 'true' : 'false'}"
          href="${sk.url}"
          target="_blank"
          rel="noopener noreferrer"
          style="--cat-color:${catColor};"
        >
          <div class="zf-flow-band" aria-hidden="true">
            <div class="zf-flow-track">
              <span class="zf-flow-part">${escapeHtml(marqueeText)}</span>
              <span class="zf-flow-part">${escapeHtml(marqueeText)}</span>
              <span class="zf-flow-part">${escapeHtml(marqueeText)}</span>
            </div>
          </div>

          <div class="zf-flow-row-left">
            <span class="skill-idx-tag">${escapeHtml(sk.id)}</span>
            <span class="porcelain-tile">${renderIconSvg(sk.icon, 16)}</span>
            <div class="zf-flow-title-col">
              <div class="zf-flow-name-line">
                <span class="skill-name-zh">${escapeHtml(sk.nameZh)}</span>
                <span class="zf-flow-active-dot" aria-hidden="true"></span>
              </div>
              <span class="skill-slug">${escapeHtml(sk.slug)}</span>
            </div>
          </div>

          <p class="zf-flow-grid-summary skill-summary">${escapeHtml(sk.desc)}</p>

          <div class="zf-flow-row-right">
            <span class="skill-io-pill">${escapeHtml(sk.io)}</span>
            <span class="zf-row-gh-pill" data-open-gh="1" title="在新标签页打开 GitHub 仓库">
              <span>GitHub</span>
              ${renderIconSvg('arrowUpRight', 11.5)}
            </span>
          </div>
        </a>
      `;
    }).join('');

    host.className = 'zf-se-root';
    host.innerHTML = `
      <!-- Tier 1: 5 Tactile 3D Spring-Hinged ReactBits Folder Skill Packs -->
      <div class="zf-folder-shelf-wrap">
        <div class="zf-folder-shelf" role="group" aria-label="五大开源 Skill 领域 3D 文件夹">
          ${foldersHtml}
        </div>
      </div>

      <!-- Tier 2: RubberSegment Elastic Filter + Instant Search + View Switcher -->
      <div class="zf-se-controls">
        <div class="zf-rs-scroll-wrap">
          <div
            id="skillFilterBar"
            class="zf-rubber-segment"
            role="radiogroup"
            aria-label="按领域筛选 18 项开源 Skill"
          >
            <div class="zf-rs-pill-shadow" aria-hidden="true"></div>
            ${rsButtonsHtml}
            <div class="zf-rs-thumb" aria-hidden="true">
              ${rsThumbCopiesHtml}
            </div>
          </div>
        </div>

        <div class="zf-se-controls-right">
          <label class="zf-se-search-box" aria-label="即时检索公开 Skill">
            ${renderIconSvg('search', 14)}
            <input
              type="text"
              id="skillInlineSearch"
              placeholder="检索 18 项 Skill、仓库或 I/O..."
              autocomplete="off"
            />
            <button type="button" class="zf-se-search-clear" aria-label="清空检索词">×</button>
          </label>

          <div class="zf-se-view-toggle" role="group" aria-label="切换展台视图模式">
            <button type="button" class="zf-view-btn" data-view-btn="flow" aria-pressed="true" title="流式交互展台">
              ${renderIconSvg('viewFlow', 14)}
              <span class="zf-view-btn-txt">流式交互展台</span>
            </button>
            <button type="button" class="zf-view-btn" data-view-btn="grid" aria-pressed="false" title="紧凑索引卡片">
              ${renderIconSvg('viewGrid', 14)}
              <span class="zf-view-btn-txt">紧凑索引卡片</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Tier 3: Split FlowingMenu + Sticky Live Skill Architecture Inspector -->
      <div class="zf-se-stage" data-view="flow">
        <div class="zf-flow-panel">
          <div class="zf-flow-panel-head">
            <span class="zf-flow-head-title">
              <span class="zf-flow-head-dot" aria-hidden="true"></span>
              <span>FlowingMenu · Hover or Tap to Inspect</span>
            </span>
            <span class="zf-flow-head-stat" id="zfSkillsCountStat">18 / 18 Skills</span>
          </div>

          <div id="skillsGrid" class="zf-flowing-menu-list" role="region" aria-label="18 项开源 Skill 列表">
            ${flowItemsHtml}
            <div class="zf-skills-empty" id="skillsEmptyHint">
              未检索到匹配的开源 Skill，请尝试其他关键词或切换至「全部 18」。
            </div>
          </div>
        </div>

        <aside class="zf-inspector-col" aria-label="实时 Skill 架构透视器">
          <div class="zf-inspector-card">
            <div class="zf-insp-topbar">
              <div class="zf-insp-badges">
                <span class="zf-insp-idx-pill" data-insp="idx">#01</span>
                <span class="zf-insp-cat-pill" data-insp="cat">导演与镜头调度</span>
                <span class="zf-insp-mobile-feedback" data-insp="feedback">已切换预览</span>
              </div>
              <div class="zf-insp-stepper">
                <button type="button" class="zf-insp-step-btn" data-insp-step="-1" aria-label="查看上一项 Skill">
                  ${renderIconSvg('chevLeft', 14)}
                </button>
                <button type="button" class="zf-insp-step-btn" data-insp-step="1" aria-label="查看下一项 Skill">
                  ${renderIconSvg('chevRight', 14)}
                </button>
              </div>
            </div>

            <div class="zf-insp-body" data-insp="body">
              <div class="zf-insp-identity">
                <span class="porcelain-tile" data-insp="icon">${renderIconSvg('aperture', 20)}</span>
                <div class="zf-insp-title-wrap">
                  <h3 class="zf-insp-title" data-insp="title">导演 Seedance Prompt</h3>
                  <div class="zf-insp-repo-line">
                    <span class="zf-insp-repo-slug" data-insp="slug">mariozhaofan-pixel/director-seedance-prompt</span>
                    <span class="zf-insp-io-badge" data-insp="io">Script → 5-Col CUT</span>
                  </div>
                </div>
              </div>

              <div class="zf-arch-well">
                <div class="zf-arch-well-head">
                  <span class="zf-arch-well-kicker">3-Stage Compiler Pipeline Architecture</span>
                  <span class="zf-arch-live-tag"><span class="zf-arch-live-dot"></span>Ready</span>
                </div>
                <div data-insp="pipeline"></div>
              </div>

              <p class="zf-insp-desc" data-insp="desc"></p>

              <button type="button" class="zf-cli-box" data-insp="cli-btn" title="点击复制 git clone 命令">
                <span class="zf-cli-code">
                  <span class="zf-cli-prompt">$</span><span data-insp="cli-text"></span>
                </span>
                <span class="zf-cli-copy-tag">
                  ${renderIconSvg('copy', 12.5)}
                  <span data-insp="cli-lbl">复制命令</span>
                </span>
              </button>

              <div class="zf-insp-actions">
                <a
                  class="zf-insp-cta"
                  data-insp="repo-link"
                  href="https://github.com/mariozhaofan-pixel/director-seedance-prompt"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>打开 GitHub 开源仓库</span>
                  ${renderIconSvg('arrowUpRight', 15)}
                </a>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    // Query mounted elements
    const folderShelfEl = host.querySelector('.zf-folder-shelf');
    const packBtns = Array.from(host.querySelectorAll('.zf-folder-pack'));
    const rsScrollWrap = host.querySelector('.zf-rs-scroll-wrap');
    const filterBarEl = host.querySelector('#skillFilterBar');
    const searchInputEl = host.querySelector('#skillInlineSearch');
    const searchClearBtn = host.querySelector('.zf-se-search-clear');
    const viewBtns = Array.from(host.querySelectorAll('[data-view-btn]'));
    const stageEl = host.querySelector('.zf-se-stage');
    const listEl = host.querySelector('#skillsGrid');
    const itemEls = Array.from(listEl.querySelectorAll('.skill-card'));
    const emptyEl = host.querySelector('#skillsEmptyHint');
    const countStatEl = host.querySelector('#zfSkillsCountStat');

    // Inspector refs
    const inspCardEl = host.querySelector('.zf-inspector-card');
    const inspBodyEl = host.querySelector('[data-insp="body"]');
    const inspIdxEl = host.querySelector('[data-insp="idx"]');
    const inspCatEl = host.querySelector('[data-insp="cat"]');
    const inspFeedbackEl = host.querySelector('[data-insp="feedback"]');
    const inspIconEl = host.querySelector('[data-insp="icon"]');
    const inspTitleEl = host.querySelector('[data-insp="title"]');
    const inspSlugEl = host.querySelector('[data-insp="slug"]');
    const inspIoEl = host.querySelector('[data-insp="io"]');
    const inspPipelineEl = host.querySelector('[data-insp="pipeline"]');
    const inspDescEl = host.querySelector('[data-insp="desc"]');
    const inspCliBtn = host.querySelector('[data-insp="cli-btn"]');
    const inspCliTextEl = host.querySelector('[data-insp="cli-text"]');
    const inspCliLblEl = host.querySelector('[data-insp="cli-lbl"]');
    const inspRepoLinkEl = host.querySelector('[data-insp="repo-link"]');
    const inspStepBtns = Array.from(host.querySelectorAll('[data-insp-step]'));

    // Explorer State
    let activeCat = 'all';
    let viewMode = 'flow';
    let selectedIdx = 0;
    let feedbackTimer = 0;
    let animTimer = 0;

    // Instantiate Tier 1 3D Folder Engines
    const folderEngines = packBtns.map((btn, i) =>
      createFolderPackEngine(btn, SKILL_DOMAINS[i], folderGeo)
    );

    function renderInspector(skillIdx, options = {}) {
      const idx = clamp(skillIdx, 0, SKILLS_DATA.length - 1);
      const changed = idx !== selectedIdx;
      selectedIdx = idx;
      const skill = SKILLS_DATA[idx];
      const domain = DOMAIN_MAP[skill.cat];
      const accent = domain ? domain.color : '#2563EB';

      itemEls.forEach((el, i) => {
        el.setAttribute('data-selected', i === idx ? 'true' : 'false');
      });

      inspCardEl.style.setProperty('--insp-accent', accent);
      inspIdxEl.textContent = skill.id;
      inspCatEl.textContent = domain ? domain.fullName : skill.cat;
      inspIconEl.innerHTML = renderIconSvg(skill.icon, 20);
      inspTitleEl.textContent = skill.nameZh;
      inspSlugEl.textContent = `mariozhaofan-pixel/${skill.slug}`;
      inspIoEl.textContent = skill.io;
      inspPipelineEl.innerHTML = buildPipelineSvgMarkup(skill, domain);
      inspDescEl.textContent = skill.desc;

      const cloneCmd = `git clone https://github.com/mariozhaofan-pixel/${skill.slug}.git`;
      inspCliTextEl.textContent = cloneCmd;
      inspCliBtn.dataset.cloneCmd = cloneCmd;
      inspRepoLinkEl.href = skill.url;

      if (changed && options.animate !== false && !isReducedMotion()) {
        clearTimeout(animTimer);
        inspBodyEl.classList.remove('is-updating');
        void inspBodyEl.offsetWidth;
        inspBodyEl.classList.add('is-updating');
        animTimer = setTimeout(() => {
          inspBodyEl.classList.remove('is-updating');
        }, 260);
      }

      if (options.mobileTapFeedback && window.innerWidth <= 860) {
        clearTimeout(feedbackTimer);
        inspFeedbackEl.textContent = `已载入 ${skill.id}`;
        inspFeedbackEl.classList.add('is-shown');
        feedbackTimer = setTimeout(() => {
          inspFeedbackEl.classList.remove('is-shown');
        }, 1600);

        const rect = inspCardEl.getBoundingClientRect();
        if (rect.top < 62) {
          const targetY = window.scrollY + rect.top - 72;
          window.scrollTo({
            top: Math.max(0, targetY),
            behavior: isReducedMotion() ? 'auto' : 'smooth'
          });
        }
      }
    }

    function getVisibleIndices() {
      const out = [];
      itemEls.forEach((el, i) => {
        if (el.style.display !== 'none') out.push(i);
      });
      return out;
    }

    function syncFoldersUI(catKey, scrollFolderShelf) {
      folderEngines.forEach((eng) => {
        const isOpen = catKey !== 'all' && eng.key === catKey;
        eng.setOpen(isOpen);
        if (isOpen && scrollFolderShelf && folderShelfEl.scrollWidth > folderShelfEl.clientWidth + 4) {
          const left = Math.max(
            0,
            eng.el.offsetLeft - (folderShelfEl.clientWidth - eng.el.offsetWidth) * 0.5
          );
          folderShelfEl.scrollTo({
            left,
            behavior: isReducedMotion() ? 'auto' : 'smooth'
          });
        }
      });
    }

    let flowingMenu = null;
    let rubberSegment = null;

    function applyFilters(source) {
      const query = (searchInputEl.value || '').trim().toLowerCase();
      searchClearBtn.classList.toggle('is-shown', query.length > 0);

      let shownCount = 0;
      let firstVisibleIdx = -1;

      itemEls.forEach((el, i) => {
        const sk = SKILLS_DATA[i];
        const catOk = activeCat === 'all' || sk.cat === activeCat;
        const hay =
          `${sk.id} ${sk.nameZh} ${sk.slug} ${sk.io} ${sk.desc} ${sk.pipeline.join(' ')}`.toLowerCase();
        const textOk = !query || hay.includes(query);

        if (catOk && textOk) {
          el.style.display = 'flex';
          if (firstVisibleIdx < 0) firstVisibleIdx = i;
          shownCount++;
        } else {
          el.style.display = 'none';
        }
      });

      emptyEl.classList.toggle('is-shown', shownCount === 0);
      countStatEl.textContent = `${shownCount} / ${SKILLS_DATA.length} Skills`;

      if (listEl) listEl.scrollTop = 0;
      if (flowingMenu) {
        flowingMenu.release();
        flowingMenu.measure();
      }

      // Auto-select first matching skill into Inspector if current selection is filtered out or category switched
      if (firstVisibleIdx >= 0) {
        const curHidden = itemEls[selectedIdx] && itemEls[selectedIdx].style.display === 'none';
        if (curHidden || source === 'category') {
          renderInspector(firstVisibleIdx, { animate: true });
        }
      }
    }

    function setCategory(nextCat, origin) {
      activeCat = nextCat || 'all';
      syncFoldersUI(activeCat, origin !== 'folder');
      if (rubberSegment && origin !== 'segment') {
        rubberSegment.setCategory(activeCat, true);
      }
      applyFilters('category');
    }

    // Bind Tier 1 Folder clicks (clicking open folder resets back to 'all' 18!)
    packBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-folder-cat') || 'all';
        const next = activeCat === cat ? 'all' : cat;
        setCategory(next, 'folder');
      });
    });

    // Instantiate Tier 2 RubberSegment
    rubberSegment = createRubberSegmentController(filterBarEl, rsScrollWrap, (cat) => {
      setCategory(cat, 'segment');
    });

    // Bind Tier 2 Search & View Mode
    searchInputEl.addEventListener('input', () => applyFilters('search'));
    searchClearBtn.addEventListener('click', () => {
      searchInputEl.value = '';
      applyFilters('search');
      searchInputEl.focus();
    });

    viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextView = btn.getAttribute('data-view-btn') || 'flow';
        if (nextView === viewMode) return;
        viewMode = nextView;
        stageEl.setAttribute('data-view', viewMode);
        viewBtns.forEach((b) =>
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false')
        );
        if (flowingMenu) flowingMenu.measure();
      });
    });

    // Instantiate Tier 3A FlowingMenu
    flowingMenu = createFlowingMenuController(
      listEl,
      itemEls,
      () => viewMode,
      (hoverIdx) => {
        renderInspector(hoverIdx, { animate: true });
      }
    );

    // Bind Row clicks: clicking GitHub pill or modifier-click opens GitHub; clicking row body selects/previews in Inspector
    itemEls.forEach((el, idx) => {
      el.addEventListener('click', (e) => {
        const ghPill = e.target && e.target.closest && e.target.closest('[data-open-gh]');
        if (ghPill || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
          return; // Let native <a target="_blank"> open GitHub repo directly
        }
        e.preventDefault();
        renderInspector(idx, { animate: true, mobileTapFeedback: true });
      });
    });

    // Bind Inspector CLI Copy & Prev/Next steppers
    inspCliBtn.addEventListener('click', () => {
      const cmd = inspCliBtn.dataset.cloneCmd || '';
      if (!cmd) return;
      copyWithFeedback(cmd, inspCliBtn);
      const prevTxt = inspCliLblEl.textContent;
      inspCliLblEl.textContent = '已复制 ✓';
      setTimeout(() => {
        inspCliLblEl.textContent = prevTxt === '已复制 ✓' ? '复制命令' : prevTxt;
      }, 1300);
    });

    inspStepBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.getAttribute('data-insp-step') || 1);
        const vis = getVisibleIndices();
        if (!vis.length) return;
        const pos = Math.max(0, vis.indexOf(selectedIdx));
        const nextPos = ((pos + delta) % vis.length + vis.length) % vis.length;
        const nextIdx = vis[nextPos];
        renderInspector(nextIdx, { animate: true });
        const rowEl = itemEls[nextIdx];
        if (rowEl && viewMode === 'flow') {
          const rTop = rowEl.offsetTop;
          const rBot = rTop + rowEl.offsetHeight;
          if (rTop < listEl.scrollTop || rBot > listEl.scrollTop + listEl.clientHeight) {
            listEl.scrollTo({
              top: Math.max(0, rTop - listEl.clientHeight * 0.35),
              behavior: isReducedMotion() ? 'auto' : 'smooth'
            });
          }
        }
      });
    });

    // Initial Inspector render (#01)
    renderInspector(0, { animate: false });

    const api = {
      root: host,
      setCategory: (cat) => setCategory(cat, 'api'),
      selectSkill: (idx) => renderInspector(idx, { animate: true }),
      destroy() {
        clearTimeout(feedbackTimer);
        clearTimeout(animTimer);
        folderEngines.forEach((f) => f.destroy());
        if (rubberSegment) rubberSegment.destroy();
        if (flowingMenu) flowingMenu.destroy();
        delete host.dataset.zfSkillsMounted;
        delete host._zfSkillsInstance;
      }
    };

    host.dataset.zfSkillsMounted = '1';
    host._zfSkillsInstance = api;
    return api;
  }

  window.mountZFilmSkillsExplorer = mountZFilmSkillsExplorer;

  if (typeof document !== 'undefined') {
    const autoBoot = () => {
      if (document.getElementById('zfSkillsExplorerRoot')) {
        mountZFilmSkillsExplorer('#zfSkillsExplorerRoot');
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoBoot, { once: true });
    } else {
      autoBoot();
    }
  }
})();
