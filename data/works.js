// Bilingual content & asset registry for Lawrence — Studio.
// Keep URLs here so the portfolio can move from localhost to published demos.

export const i18n = {
  zh: {
    skip: '跳到正文',
    nav: {
      works: '作品',
      experiments: '实验视频',
      skills: '技能与提示词',
      about: '关于',
      contact: '联系',
    },
    theme: { light: '浅色', dark: '深色', ariaLight: '切换到浅色模式', ariaDark: '切换到深色模式' },
    langToggle: 'EN',
    langAria: 'Switch to English',
    hero: {
      titleHtml: '超越画面，<br>探索思想<span class="hero-period">。</span>',
      subtitle: 'Beyond the Frame.',
      desc: 'Where storytelling, psychology, art and technology converge.',
      cta: '探索作品',
      figcaption: '极光雪境 · 舷窗实录',
    },
    works: {
      title: '交互作品',
      subtitle: '从私人舷窗俯瞰微观世界，在宣纸上触碰东方风景。',
      previewBtn: '在线体验',
    },
    experiments: {
      title: '视频与创意实验',
      subtitle: '从实时画面到制作笔记。',
      playLabel: '播放 30 秒实录',
      videoError: '暂时无法播放实录。可点击画面重试。',
      detailLink: '了解详情',
    },
    skillsSection: {
      title: '技能资产与提示词',
      subtitle: '把工作流沉淀为可复用的 Skill 与双语 Prompt，直接查看或一键复制。',
      skillsHeading: '核心技能资产 · Skill Assets',
      promptsHeading: '可复用提示词 · Prompt Library',
      copy: '复制提示词',
      copied: '已复制',
    },
    about: {
      title: 'My Philosophy',
      lead: '让知识拥有画面，让思考产生回响。',
      paragraphs: [
        '我相信，创作的意义不只是传递信息，而是改变人们观察世界的方式。',
        '从认知心理学到个人成长，从人工智能到数字艺术，我始终在探索知识、技术与人类体验之间的联系。我试图通过电影化的视觉语言、富有逻辑的叙事和不断迭代的技术，将抽象而复杂的知识转化为能够被看见、被理解、被感受的故事。',
        '人工智能拓展创作的边界，而独立思考决定创作的灵魂。技术是工具，审美是语言，思想才是作品的内核。',
        '我不希望自己的作品仅仅被观看，更希望它能够成为某个人重新认识自己、理解世界的起点。',
      ],
      mottoEn: 'Create to inspire. Explore to understand.',
      mottoZh: '为启发而创作，为理解而探索。',
      pillars: [
        { title: '实时图形', desc: '用 GLSL 塑造光、材质与空间。' },
        { title: '程序化设计', desc: '让地形、植被和天气从规则中生长。' },
        { title: '交互原型', desc: '与 AI 协作，将视觉想法迭代成可玩的体验。' },
      ],
    },
    footer: {
      title: '开源与联系',
      license: '作品集网页与 Microcosm 均采用 MIT 开源许可。',
      pending: '待更新',
    },
    modal: {
      openNew: '新标签页打开',
      closeAria: '关闭预览',
      retry: '重试连接',
      still: '查看静帧',
      loading: '正在连接作品…',
      timeout: '预览加载超时。',
      unavailable: '暂时无法连接到作品。',
      viewingStill: '正在查看作品静帧。',
      hintLocal: (host) => `此体验由本机 ${host} 提供。若画面未显示，请启动对应服务后重试。`,
      hintRemote: '若嵌入画面未显示，可在新标签页中打开。',
    },
  },
  en: {
    skip: 'Skip to content',
    nav: {
      works: 'Works',
      experiments: 'Experiments',
      skills: 'Skills & Prompts',
      about: 'About',
      contact: 'Contact',
    },
    theme: { light: 'Light', dark: 'Dark', ariaLight: 'Switch to light mode', ariaDark: 'Switch to dark mode' },
    langToggle: '中文',
    langAria: '切换为中文',
    hero: {
      titleHtml: 'Beyond<br>the Frame<span class="hero-period">.</span>',
      subtitle: '超越画面，探索思想。',
      desc: 'Where storytelling, psychology, art and technology converge.',
      cta: 'Explore Works',
      figcaption: 'Aurora Wonderland · Cabin Window Capture',
    },
    works: {
      title: 'Interactive Works',
      subtitle: 'Peer into miniature worlds through a cabin window and explore living landscapes on paper.',
      previewBtn: 'Launch Live',
    },
    experiments: {
      title: 'Video & Experiments',
      subtitle: 'From real-time captures to technical notes.',
      playLabel: 'Play 30s Showcase',
      videoError: 'Unable to play video right now. Click to retry.',
      detailLink: 'Learn more',
    },
    skillsSection: {
      title: 'Skills & Prompts',
      subtitle: 'Reusable multi-agent skills and bilingual prompts ready to inspect or copy.',
      skillsHeading: 'Core Skill Assets',
      promptsHeading: 'Bilingual Prompt Library',
      copy: 'Copy Prompt',
      copied: 'Copied',
    },
    about: {
      title: 'My Philosophy',
      lead: 'Give knowledge a frame; let thought resonate.',
      paragraphs: [
        'I believe creation is not merely about transmitting information, but about transforming how people see the world.',
        'From cognitive psychology to personal growth, from artificial intelligence to digital art, I explore the bridge between knowledge, technology, and human experience. Through cinematic visual language, structured storytelling, and iterative engineering, I turn abstract ideas into stories that can be seen, understood, and felt.',
        'AI expands the boundary of creation, while independent thinking defines its soul. Technology is the tool, aesthetics is the language, and thought is the core of every work.',
        'I hope my work is never just watched—but becomes a starting point for someone to rediscover themselves and understand the world.',
      ],
      mottoEn: 'Create to inspire. Explore to understand.',
      mottoZh: '为启发而创作，为理解而探索。',
      pillars: [
        { title: 'Real-Time Graphics', desc: 'Shaping light, materials, and depth with GLSL.' },
        { title: 'Procedural Systems', desc: 'Growing terrain, foliage, clouds, and weather from rules.' },
        { title: 'Interactive Prototyping', desc: 'Iterating visual concepts with AI into playable experiences.' },
      ],
    },
    footer: {
      title: 'Open Source & Contact',
      license: 'Portfolio and Project Microcosm are open-sourced under the MIT License.',
      pending: 'Soon',
    },
    modal: {
      openNew: 'Open in new tab',
      closeAria: 'Close preview',
      retry: 'Retry',
      still: 'View still',
      loading: 'Connecting to live world…',
      timeout: 'Preview timed out.',
      unavailable: 'Unable to reach live preview.',
      viewingStill: 'Viewing still preview.',
      hintLocal: (host) => `Served locally at ${host}. Start the local server if the frame is blank.`,
      hintRemote: 'If the embed does not appear, open it in a new tab.',
    },
  },
};

export const works = [
  {
    title: { zh: 'MICROCOSM · 私人飞机舷窗版', en: 'MICROCOSM · Private Cabin Window' },
    description: {
      zh: '透过光线步进渲染的舷窗，俯瞰四个完全程序化生成的世界。拉动遮光板，在极光、城市、秋林和海域之间切换。',
      en: 'Look through a raymarched PBR cabin window onto four 100% procedural worlds. Pull the interactive shade to transition across aurora, midnight city, autumn, and rose sea.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL'],
    previewUrl: './works/cabin/',
    image: './assets/microcosm-cabin.webp',
    imageAlt: { zh: '夜幕下的曼哈顿，从私人飞机舷窗俯瞰', en: 'Midnight Manhattan seen through a private-jet cabin window' },
  },
  {
    title: { zh: 'ORIENTAL SCROLL · 东方纸上画卷', en: 'ORIENTAL SCROLL · 东方纸上画卷' },
    description: {
      zh: '四幅完全由代码绘成的东方风景，在白底方幅中缓缓展开。轻点江南春水，耙出枯山水砂纹，拨开青绿山岚，或让浮世绘海面亮起渔火。',
      en: 'Four fully procedural paintings on paper. Ripple a Jiangnan canal, rake a Zen garden, part the mist over mineral-green peaks, or light a fishing lantern among woodblock waves.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Procedural Ink', 'Interactive Art'],
    previewUrl: './works/gallery/',
    image: './assets/oriental-scroll.webp',
    imageAlt: { zh: '烟雨江南画幅，白墙黛瓦沿青瓷色水道排开', en: 'Misty Jiangnan, with white-walled houses along a celadon canal' },
  },
];

export const showcase = {
  title: { zh: 'Project Microcosm 30s 实录展示', en: 'Project Microcosm 30s Showcase' },
  description: {
    zh: '从极光雪境，经午夜之城，飞到深秋秘境与瑰粉海境。',
    en: 'A 60fps Retina capture flying from Aurora Wonderland through Midnight City, Autumn Reverie, and Rose Whispers.',
  },
  videoUrl: './assets/microcosm-showcase-30s.mp4',
  fallbackVideoUrl: './assets/microcosm-showcase-30s.mp4',
  poster: './assets/microcosm-video.webp',
};

export const experiments = [
  {
    type: { zh: 'GLSL / 交互', en: 'GLSL / Interaction' },
    title: { zh: '舷窗与遮光板', en: 'Raymarched Cabin & Shade' },
    description: {
      zh: '用光线步进实时描绘舷窗的深度、倒角与光照，让遮光板参与场景转场。',
      en: 'Real-time raymarched bezel depth, chiaroscuro rim lighting, and physics-damped shade transitions.',
    },
    url: null,
  },
  {
    type: { zh: 'WebGL / 材质', en: 'WebGL / Material' },
    title: { zh: '水彩纸与自然毛边', en: 'Watercolor Deckle-Edge' },
    description: {
      zh: '用程序化笔触和边缘遮罩，探索水彩在纸上的颗粒、留白与渗色。',
      en: 'Multi-octave fBm edge masking that dissolves the 3D viewport organically into gallery paper.',
    },
    url: null,
  },
];

export const skills = [
  {
    id: 'codex-collab',
    category: { zh: 'Multi-Agent 工作流', en: 'Multi-Agent Workflow' },
    name: { zh: 'codex-collab · 四元协同流水线', en: 'codex-collab · Orchestrator-First' },
    summary: {
      zh: '由 Antigravity 统筹审美与架构、Codex 负责工程落地、Obsidian 沉淀知识与复盘的 AI 协同开发技能。',
      en: 'Orchestrator-First collaboration uniting Antigravity (planning & art direction), Codex (builder), and Obsidian (persistent memory).',
    },
    tags: ['Antigravity', 'Codex CLI', 'Obsidian Vault'],
  },
  {
    id: 'deterministic-capture',
    category: { zh: '自动化录制与 QA', en: 'Capture & Visual QA' },
    name: { zh: '60fps 逐帧录制 & Playwright QA', en: '60fps Capture & Playwright QA' },
    summary: {
      zh: '用虚拟时钟步进 + 无头 Chrome 完成零掉帧 Retina 60fps 实录，并自动校验零报错与交互状态。',
      en: 'Deterministic virtual-clock 60fps Retina video capture and headless Chrome verification for zero-error releases.',
    },
    tags: ['Playwright', 'FFmpeg', '60fps'],
  },
  {
    id: 'microcosm-shaders',
    category: { zh: '零素材 3D 引擎', en: 'Zero-Asset 3D Engine' },
    name: { zh: 'Procedural WebGL2 & GLSL', en: 'Procedural WebGL2 & GLSL' },
    summary: {
      zh: '不依赖任何外部图片或模型，纯代码生成体积云穿云尾流、Lamb-Oseen 翼尖涡、Art Deco 建筑与水彩纸缘。',
      en: 'Zero external visual assets: Lamb-Oseen wingtip vortices, volumetric clouds, Art Deco cities, and deckle-edge masks in code.',
    },
    tags: ['Three.js', 'GLSL', 'Procedural'],
  },
];

export const prompts = [
  {
    id: 'prompt-microcosm-cabin',
    title: {
      zh: 'Project Microcosm · 私人飞机舷窗版提示词',
      en: 'Project Microcosm · Private Cabin Window Prompt',
    },
    subtitle: {
      zh: '适合生成 100% 程序化 WebGL2 俯瞰微观世界 + 3D 光线步进舷窗交互体验',
      en: 'Full specification for a zero-asset Three.js + GLSL 4-world aerial experience inside a raymarched cabin window',
    },
    tags: ['Three.js', 'WebGL2', 'Raymarching'],
    prompt: {
      zh: `用纯 Three.js + WebGL2 + GLSL（零外部图片/模型/音频素材）构建一个名为「PROJECT MICROCOSM」的离线可运行网页体验：
1. 视野与布局：全屏渲染一个真实的 3D 光线步进（Raymarched）私人飞机客舱弧形舷窗，支持鼠标轻微视差与可下拉/拉起的实体遮光板；遮光板拉下再拉起或点击底部液态玻璃胶囊按钮「下一目的地」可切换世界；左侧为极简衬线体导航与文案，右侧为航电仪表与气象遥测。
2. 四个无缝无限滚动的俯瞰微观世界：
   - 01 极光圣诞雪境（Aurora Wonderland）：北欧雪原、半冰封河流、暖光木屋、松林与多层极光幕。
   - 02 圣诞午夜之城（Midnight Manhattan）：1930s Art Deco 阶梯摩天楼、随机暖光窗户、高架列车与出租车。
   - 03 深秋秘境（Autumn Reverie）：枫红/金黄农田、蜿蜒河流、木桥、农舍炊烟与落叶。
   - 04 瑰粉海境（Rose Whispers）：粉玫色海沟与浅滩、珊瑚岛屿、灯塔与航船尾波。
3. 共享核心系统：
   - 体积云与穿云尾流（CloudSystem）：飞机穿过云层时基于 Lamb-Oseen 涡旋推开云团并留下 3.2 秒渐隐尾流。
   - 居中巡航飞机（AircraftSystem）：开场随镜头缓推同步入场，支持点击飞机/建筑灯光/水面波纹/云团交互。
4. 工程要求：单一 WebGLRenderer 复用上下文、450ms 平滑交叉淡入、WebGL 上下文丢失恢复、零控制台报错。`,
      en: `Build an offline-ready procedural web experience named "PROJECT MICROCOSM" using pure Three.js + WebGL2 + GLSL with zero external visual assets:
1. Cabin Window & HUD: Full-viewport 3D raymarched PBR private-jet cabin window with pointer parallax, adaptive light/dark cabin lighting per world, and an interactive solid pull-down window shade. Pulling the shade down and up—or clicking the bottom Liquid Glass pill button—switches destinations.
2. Four Seamless Top-Down Worlds:
   - 01 Aurora Wonderland: Nordic snowfields, partially frozen river, warm-lit cabins, pine clusters, and layered aurora curtains.
   - 02 Midnight Manhattan: 1930s Art Deco stepped towers, organic randomized emissive windows, elevated train, and vintage cabs.
   - 03 Autumn Reverie: Patchwork harvest fields, diagonal river, timber bridge, chimney smoke, and drifting leaves.
   - 04 Rose Whispers: Rose-plum ocean trench, peach lagoons, palm islands, rotating lighthouse beam, and sailboat wakes.
3. Core Systems:
   - Volumetric Cumulus & Wingtip Wake: Cloud shader reacts to aircraft trail with Lamb-Oseen vortices and SE ground shadows.
   - Optical-Axis Aircraft: Synced descent zoom (0.92 -> 1.30) with interactive clicks on plane, clouds, water, and city windows.
4. Quality: Single shared WebGLRenderer, 450ms crossfade, WebGL context-loss recovery, zero console errors.`,
    },
  },
  {
    id: 'prompt-microcosm-white',
    title: {
      zh: 'Project Microcosm · 纯白画廊版提示词',
      en: 'Project Microcosm · White Gallery Edition Prompt',
    },
    subtitle: {
      zh: '极简美术馆白底 + 1:1 水彩毛边画幅，专注世界本身的视觉呈现',
      en: 'Minimalist pure-white gallery layout with a 1:1 square canvas and organic watercolor deckle-edge mask',
    },
    tags: ['Gallery UI', 'Deckle-Edge', 'GLSL'],
    prompt: {
      zh: `基于 Project Microcosm 的四个程序化 3D 世界，制作一个「纯白极简画廊版」：
1. 页面背景为纯白（#FFFFFF），采用居中三段式布局：顶部极简横排文字导航（极光雪境 / 午夜之城 / 深秋秘境 / 瑰粉海境，激活态带 1px 下划线）、中间严格 1:1 正方形画布、底部居中衬线体中文标题 + 大写英文副标题 + 一句话诗意注解。
2. 启用 EdgeMaskSystem：用多八度 fBm 噪声在画布四边生成自然水彩毛边遮罩，将纸张底色设为纯白 vec3(1.0)，让三维世界边缘柔和融入白色背景，无任何硬边框或投影。
3. 保留全部交互（点击水面波纹、点击树林落叶、点击城市建筑开关灯、点击飞机转向、点击云团消散）。`,
      en: `Create a "Minimalist White Gallery Edition" of Project Microcosm:
1. Pure white background (#FFFFFF) with a centered 3-tier layout: minimal horizontal top navigation with 1px active underline, a strict 1:1 square WebGL stage in the center, and a centered serif title + tracked uppercase subtitle + one-line poetic caption below.
2. Enable EdgeMaskSystem: multi-octave fBm watercolor deckle-edge shader blending all four borders seamlessly into pure white vec3(1.0) with no hard borders or drop shadows.
3. Preserve all world interactions (water ripples, autumn leaf bursts, building window light toggles, aircraft bank/steer, and cloud dispersion).`,
    },
  },
  {
    id: 'prompt-vibecoding-workflow',
    title: {
      zh: 'VibeCoding · 多 Agent 协同与自检提示词',
      en: 'VibeCoding · Multi-Agent Build & QA Prompt',
    },
    subtitle: {
      zh: '让主控 Agent 统筹审美与拆解、Codex 执行编码、Playwright 自动截图验收的工作流模板',
      en: 'Workflow prompt for Orchestrator + Codex Builder + Playwright headless visual & console verification',
    },
    tags: ['Codex', 'Playwright', 'VibeCoding'],
    prompt: {
      zh: `你作为 Orchestrator 负责审美定调与任务拆解，调用 Codex 执行具体实现：
1. 先明确核心视觉基准与技术约束（零外部依赖 / 响应式 / 深浅双模或指定配色 / 无控制台报错）。
2. 将代码实现拆分为清晰模块（index.html / styles.css / app.js / data/*.js），要求代码简洁无冗余。
3. 实现完成后启动本地 HTTP 服务，使用 Playwright（headless Chrome）验证：
   - 页面无 pageerror 与 console.error；
   - 关键交互（主题切换、弹窗预览、导航跳转、复制按钮）全部可触发且状态正确；
   - 桌面端与移动端均无横向溢出或元素遮挡。`,
      en: `Act as the Orchestrator for art direction and task decomposition, and delegate implementation to Codex:
1. Define clear visual benchmarks and constraints upfront (zero external CDN dependencies, responsive layout, dual light/dark themes, zero console errors).
2. Structure code cleanly into modular files (index.html, styles.css, app.js, data/*.js) without boilerplate.
3. After implementation, serve locally and run Playwright (headless Chrome) verification:
   - Confirm zero pageerror and zero console.error;
   - Verify all core interactions (theme toggle, language switch, preview modal, copy buttons);
   - Check both desktop and mobile viewports for zero horizontal overflow.`,
    },
  },
];

// Add your public profile URLs or a mailto: address to activate these links.
export const contacts = [
  { label: { zh: 'GitHub', en: 'GitHub' }, url: 'https://github.com/liuzhenhua718-cmd/lawrence-studio' },
  { label: { zh: '小红书 / VibeCoding大赏', en: 'Xiaohongshu / VibeCoding' }, url: null },
  { label: { zh: 'Email', en: 'Email' }, url: null },
];
