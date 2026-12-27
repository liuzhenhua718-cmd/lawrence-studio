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
      previewBtn: '站内交互体验',
      mediaBadge: '点击直接交互',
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
      license: '© 2026 Lawrence · 保留所有权利，未经书面授权禁止复制、嵌入或商用。',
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
      previewBtn: 'Interact Live',
      mediaBadge: 'Click to Interact',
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
      license: '© 2026 Lawrence · All Rights Reserved. Unauthorized copying, framing, or commercial use is prohibited.',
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
    title: { zh: 'MICROCOSM · 纯白画廊版', en: 'MICROCOSM · White Gallery Edition' },
    description: {
      zh: '把四个世界展成 1:1 的水彩画幅。用程序化笔触和自然毛边，保留纸面质感。',
      en: 'Presents the four procedural worlds inside a 1:1 minimalist gallery canvas with organic watercolor deckle-edge dissolve into pure white.',
    },
    tags: ['Three.js', 'Procedural Design'],
    previewUrl: './works/microcosm-gallery/',
    image: './assets/microcosm-gallery.webp',
    imageAlt: { zh: '纯白画廊版深秋秘境，飞机正穿过云层', en: 'White Gallery Autumn Reverie with the miniature plane piercing a cloud' },
  },
  {
    title: { zh: 'ORIENTAL SCROLL · 东方纸上画卷', en: 'ORIENTAL SCROLL · 东方纸上画卷' },
    description: {
      zh: '四幅完全由代码绘成的东方动态长卷，在宣纸方幅中缓缓展开。听江南春雨点亮轩窗暖灯，看曲水兰亭双燕穿梭，拨开千里青绿山岚，或在浮世绘靛蓝海潮间轻点木刻水纹。',
      en: 'Four fully procedural Eastern paintings on Xuan paper. Listen to spring rain in Misty Jiangnan, watch swallows glide through The Scholar\'s Garden, part mist over Verdant Mountains, or ripple woodblock waves in Ukiyo-e Tides.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Procedural Ink', 'Web Audio'],
    previewUrl: './works/gallery/',
    image: './assets/oriental-scroll.webp',
    imageAlt: { zh: '烟雨江南画幅，白墙黛瓦、石拱桥与油纸伞行人沿青瓷色水道排开', en: 'Misty Jiangnan with white-walled houses, stone arch bridge, and oiled-paper umbrellas along a celadon canal' },
  },
  {
    title: { zh: 'A LAMP FULL OF STARS · 一盏装着宇宙的灯', en: 'A LAMP FULL OF STARS · 一盏装着宇宙的灯' },
    description: {
      zh: '深靛蓝丹宁星盘上的 3D 褶皱铃兰灯。拉动弹性丝线点亮星雨，诗句逐行淡出；轻点夜空切换交织螺旋星流，伴随程序化玻璃风铃声景。',
      en: 'A 3D hollow pleated bell lamp on indigo denim astrolabe cloth. Pull the elastic silk cord to spill stars into still water, watch the verse dissolve line-by-line, and tap the sky to weave a double-helix shower.',
    },
    tags: ['Canvas 2D', '3D Geometry', 'Web Audio', 'Single-File'],
    previewUrl: './works/lamp-of-stars/',
    image: './assets/lamp-of-stars-card.webp',
    imageAlt: { zh: '一盏装着宇宙的灯点亮后，繁星从 3D 褶皱灯罩倾泻落入靛蓝水面', en: 'A Lamp Full of Stars lit with cascading stars pouring from the pleated bell shade into indigo water' },
  },
  {
    title: { zh: 'A RECORD OF TIDES · 潮汐唱片', en: 'A RECORD OF TIDES · 潮汐唱片' },
    description: {
      zh: '古籍星图铜版画上的 3D 浮世绘潮汐黑胶。落针唤起立体涌浪与孔雀绿透光，支持 360° 裸眼 3D 视差、四源水波干涉、正反搓碟、定潮巡航与外圈月相寻潮，潮落星图重现并以最后一滴水收束。',
      en: 'A 3D sculpted ocean vinyl set inside an antique celestial sea chart. Drop the tonearm to raise layered Ukiyo-e waves with 3D gaze parallax, 4-source ripple interference, bidirectional platter scratching, locked-groove tide cruise, outer lunar-phase seeking, and a pure-fluid Web Audio surf soundscape.',
    },
    tags: ['WebGL2 / GLSL', 'Canvas 2D', 'Web Audio', 'Single-File'],
    previewUrl: './works/record-of-tides/',
    image: './assets/record-of-tides-card.webp',
    imageAlt: { zh: '潮汐唱片满潮瞬间，立体浮世绘巨浪与白沫从古籍星图黑胶中涌起', en: 'A Record of Tides at peak tide with 3D sculpted waves and breaking foam rising from an engraved celestial vinyl' },
  },
  {
    title: { zh: 'UKIYO · 一窗浮世', en: 'UKIYO · Beyond the Window' },
    description: {
      zh: '一扇黑漆和室原木圆窗，窗外四个 100% 纯代码绘成的浮世绘 2.5D 微观世界。推开透光和纸障子，一键从观窗丝滑入画，在雪落京都、樱吹雪、枫月物语与神奈川潮生之间拨云见景、放灯、召萤、唤风，并聆听程序化风铃与四季声景。',
      en: 'A hinoki round window inside a Kuro-Urushi washitsu framing four 100% procedural 2.5D Ukiyo-e worlds. Slide open the washi shoji, glide seamlessly into Kyoto snow, Sakura valley, Autumn moon, and Kanagawa tides to part Rimpa clouds, float lanterns, summon fireflies, and stir waves with procedural Web Audio.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Procedural Ukiyo-e', 'Web Audio'],
    previewUrl: './works/ukiyo/',
    image: './assets/ukiyo-card.webp',
    imageAlt: { zh: '一窗浮世开窗瞬间，透过日式原木圆窗望见神奈川巨浪、夫婦岩与江户硝子风铃', en: 'UKIYO Beyond the Window with the shoji open onto Kanagawa waves, Meoto Iwa rocks, and a hand-blown glass furin chime' },
  },
  {
    title: { zh: 'THE BORROWED LIGHT · 借光的月亮', en: 'THE BORROWED LIGHT · 借光的月亮' },
    description: {
      zh: '悬浮于银河深空的 4.6MB 单文件 3D 神话立体书。围绕底边物理阅读架轴实现 0°–65° 俯仰调节与四层模切纸景折展，完整演算从暗月渡脊、食既超新星爆发与震震余波、到生光钻戒与照岸归卷的日全食宇宙史诗。',
      en: 'A 4.6MB single-file 3D mythological pop-up codex floating in deep space. Features a 0°–65° physical lectern pitch axis, 4-layer folding paper relief, interactive ocean ripples and observatory lantern, and a full solar-eclipse arc from supernova shockwaves and seismic aftershocks to the Diamond Ring finale.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Single-File', '3D Pop-Up'],
    previewUrl: './works/borrowed-light/',
    image: './assets/borrowed-light-card.webp',
    imageAlt: { zh: '借光的月亮生光瞬间，蓝金立体书上暗月绽放钻石环耀斑，照亮海龙巨浪与崖顶观测台', en: 'The Borrowed Light at Third Contact with a luminous Diamond Ring eclipse illuminating the 3D sea dragon and cliffside observatory' },
  },
  {
    title: { zh: 'MIDNIGHT ENIGMA · 午夜迷踪', en: 'MIDNIGHT ENIGMA · 1936 Spatial Noir' },
    description: {
      zh: '1936 年纽约 Dark Deco 四幕空间重建交互电影。基于 Depth Anything 3 深度估计与法线泊松重建，一镜穿越顶楼事务所、暴雨曼哈顿大道、梅瑟巷手电重光照与午夜爵士俱乐部；涵盖多分支闪电、台灯密信水印、车载警用频段、3D 柱廊转场、红滤镜隐形密文、3-9-6 铜锁推门与留声机三段熄灯聚光灯终幕。',
      en: 'A 4-act 1936 New York Dark Deco interactive spatial film built with Depth Anything 3 metric depth, normal-guided Poisson reconstruction, and custom GLSL relighting. Glide from a penthouse office through rain-soaked Manhattan, a flashlight-lit brick alley with a 3D crimson door, into The Midnight Club with red-string deduction and a three-tier blackout spotlight finale.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Depth Anything 3', 'Web Audio'],
    previewUrl: './works/midnight-enigma/',
    image: './assets/midnight-enigma-card.webp',
    imageAlt: { zh: '午夜迷踪第一幕顶楼事务所，多分支闪电劈开 1936 曼哈顿天际线与侦探剪影', en: 'Midnight Enigma Act I penthouse overlooking 1936 Manhattan as forked lightning splits the storm sky behind the detective' },
  },
  {
    title: { zh: 'COSMOGRAPHIA IV · 时间的遗物', en: 'COSMOGRAPHIA IV · The Relic of Time' },
    description: {
      zh: '悬浮于铜版画苍穹的 3D 巴洛克天文沙漏。双玻璃腔内封存可交互的月球土星、昼夜古港与三桅帆船；支持 180° 手轮翻转流沙成城、红宝石杆冰晶冻结时间、细颈黑洞引力回溯、借星引航，以及正反双面蓝宝石镂空天文钟表机芯。',
      en: 'A 3D baroque astronomical hourglass suspended in an engraved celestial vault. Two glass chambers house an interactive Moon & Saturn, day/night harbor city, and sailing galleon—with a 180° brass handwheel, ruby frost-freeze brake, black-hole time rewind, Star Voyage, and dual-sided openwork horological movement.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Steep POM', 'Web Audio'],
    previewUrl: './works/relic-of-time/',
    image: './assets/relic-of-time-card.webp',
    imageAlt: { zh: '时间的遗物巴洛克天文沙漏全景，上腔悬月与土星环，下腔海港古城在金色朝霞中亮起', en: 'The Relic of Time baroque astronomical hourglass framing the ringed Moon above and classical coastal harbor below' },
  },
  {
    title: { zh: 'MIDNIGHT EXPRESS · 零点特快', en: 'MIDNIGHT EXPRESS · 1936 Temporal Noir' },
    description: {
      zh: '1936 年纽约 Dark Deco 宇宙第二章四幕空间重建交互电影。从暴雨零点站台提灯照票、掠过前景侦探肩头登车，穿过熄灯手电与红镜寻迹的无尽走廊，拨转 0-1-2 黄铜密码锁步入 0 号包厢；亲手旋转 58° 微距怀表在 00:00 冻结整座曼哈顿暴雨并触发 -1.5× 雨滴倒流，最终在终点密室完成双气压阀泄压与齿轮退栓破封。',
      en: 'Chapter II of the 1936 New York Dark Deco spatial film universe. Inspect a watermarked midnight pass on a rain-drenched platform, glide past the foreground detective into a blackout corridor lit by a 3D red-lens flashlight, unlock Compartment No. 0 (0-1-2), hand-turn a 58° macro brass watch to freeze Manhattan at 00:00 or reverse rain at -1.5×, and breach the Terminus Vault.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Depth Anything 3', 'Web Audio'],
    previewUrl: './works/midnight-express/',
    image: './assets/midnight-express-card.webp',
    imageAlt: { zh: '零点特快第三幕普尔曼包厢，黄铜怀表停在 00:00 冻结窗外 1936 曼哈顿暴雨与分叉闪电', en: 'Midnight Express Act III Pullman compartment as the brass pocket watch freezes 1936 Manhattan rain and forked lightning at 00:00' },
  },
  {
    title: { zh: 'COSMOGRAPHIA V · 沉钟', en: 'COSMOGRAPHIA V · The Bell Beneath the Sea' },
    description: {
      zh: '悬浮于体积云与星图穹顶之间的海底机械天文钟罩。拉动流苏蓄力驱动月球撞壁鸣钟，触发破晓金波、拍岸退潮与银鱼游弋；潮落步入三帆穿梭的圣城港口，登阶推开西门进入中殿，敲击祭台小钟欣赏玫瑰窗彩光、水镜折射与程序化管风琴声景。',
      en: 'A submerged mechanical astronomical bell suspended amid volumetric clouds and a celestial vault. Pull the silk tassel to swing the moon into the glass rim, triggering golden shockwaves, ebbing tides, and silver fish; enter the harbor port with three rigged galleons, climb to the Gothic nave, and ring the altar bell for rose-window light refraction, mirror reflections, and synthesized Web Audio.',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Single-File', 'Web Audio'],
    previewUrl: './works/sunken-bell/',
    image: './assets/sunken-bell-card.webp',
    imageAlt: { zh: '沉钟 COSMOGRAPHIA V 全景，金色机械天文钟罩内潮落露出圣城、帆船与极光穹顶', en: 'COSMOGRAPHIA V The Bell Beneath the Sea showing the gilded astronomical glass bell, ebbing harbor citadel, sailing ships, and aurora sky' },
  },
];

export const showcases = [
  {
    id: 'microcosm',
    tabLabel: { zh: '01 · Project Microcosm', en: '01 · Project Microcosm' },
    title: { zh: 'Project Microcosm 30s 实录展示', en: 'Project Microcosm 30s Showcase' },
    description: {
      zh: '从极光雪境，经午夜之城，飞到深秋秘境与瑰粉海境。',
      en: 'A 60fps Retina capture flying from Aurora Wonderland through Midnight City, Autumn Reverie, and Rose Whispers.',
    },
    videoUrl: './assets/microcosm-showcase-30s.mp4',
    fallbackVideoUrl: './assets/microcosm-showcase-30s.mp4',
    poster: './assets/microcosm-video.webp',
    playLabel: { zh: '播放 30 秒实录', en: 'Play 30s Showcase' },
    portrait: false,
  },
  {
    id: 'lamp-of-stars',
    tabLabel: { zh: '02 · 一盏装着宇宙的灯', en: '02 · A Lamp Full of Stars' },
    title: { zh: '一盏装着宇宙的灯 · 竖屏交互实录', en: 'A Lamp Full of Stars · Interactive Capture' },
    description: {
      zh: '拉动丝线展开 3D 褶皱星灯，诗句逐行隐去，点击夜空切换交织螺旋星雨，伴随程序化风铃与入水声景。',
      en: 'Pull the silk cord to unfold the 3D pleated bell lamp, watch the letterpress verse dissolve line-by-line, and tap the sky to weave a double-helix star shower with procedural wind-chimes.',
    },
    videoUrl: './assets/lamp-of-stars-showcase.mp4',
    fallbackVideoUrl: './assets/lamp-of-stars-showcase.mp4',
    poster: './assets/lamp-of-stars-video.webp',
    playLabel: { zh: '播放 31 秒实录', en: 'Play 31s Capture' },
    portrait: true,
  },
  {
    id: 'oriental-scroll',
    tabLabel: { zh: '03 · 东方纸上画卷', en: '03 · Oriental Scroll' },
    title: { zh: '东方纸上画卷 · 四卷交互实录', en: 'Oriental Scroll · 4 Worlds Capture' },
    description: {
      zh: '一镜浏览烟雨江南、曲水兰亭、千里青绿与浮世绘海潮，体验宣纸飞白边缘与程序化水墨光影。',
      en: 'A 24s capture across Misty Jiangnan, The Scholar\'s Garden, Verdant Mountains, and Ukiyo-e Tides with procedural Xuan-paper deckle masking.',
    },
    videoUrl: './assets/oriental-scroll-showcase.mp4',
    fallbackVideoUrl: './assets/oriental-scroll-showcase.mp4',
    poster: './assets/oriental-scroll-video.webp',
    playLabel: { zh: '播放 24 秒实录', en: 'Play 24s Showcase' },
    portrait: false,
  },
  {
    id: 'record-of-tides',
    tabLabel: { zh: '04 · 潮汐唱片', en: '04 · A Record of Tides' },
    title: { zh: '潮汐唱片 · 60fps 全特效交互实录', en: 'A Record of Tides · 60fps Full Showcase' },
    description: {
      zh: '一镜展现落针起巨浪、定潮巡航、360° 裸眼 3D 视差、四源涟漪干涉、正反搓碟、外圈月相寻潮，以及退潮星图与最后一滴水收尾。',
      en: 'A 33s 60fps capture showcasing tonearm peak-tide surge, locked-groove cruise, 360° 3D parallax, 4-source ripple interference, bidirectional scratching, astrolabe lunar-phase seeking, and the seabed star-chart finale.',
    },
    videoUrl: './assets/record-of-tides-showcase.mp4',
    fallbackVideoUrl: './assets/record-of-tides-showcase.mp4',
    poster: './assets/record-of-tides-video.webp',
    playLabel: { zh: '播放 33 秒实录', en: 'Play 33s Showcase' },
    portrait: false,
  },
  {
    id: 'ukiyo',
    tabLabel: { zh: '05 · 一窗浮世', en: '05 · UKIYO' },
    title: { zh: '一窗浮世 · 60fps 丝滑交互实录', en: 'UKIYO · 60fps Silk-Smooth Showcase' },
    description: {
      zh: '100% 站点原生风铃与四季声景实录：推开和纸障子、观窗丝滑入画、拨开琳派金霞见五重塔、京都运河放水灯、秋庭驻足定格与怒涛一镜归室合障。',
      en: 'A 57s 60fps capture with 100% procedural site audio: sliding shoji open, zero-flash Enter-Mode unfold, parting Rimpa clouds over Sakura Valley, floating Kyoto canal lanterns, Autumn freeze-frame, and a seamless return-to-window finale.',
    },
    videoUrl: './assets/ukiyo-showcase.mp4',
    fallbackVideoUrl: './assets/ukiyo-showcase.mp4',
    poster: './assets/ukiyo-video.webp',
    playLabel: { zh: '播放 57 秒实录', en: 'Play 57s Showcase' },
    portrait: false,
  },
  {
    id: 'borrowed-light',
    tabLabel: { zh: '06 · 借光的月亮', en: '06 · The Borrowed Light' },
    title: { zh: '借光的月亮 · 60fps 交互与宇宙纵深实录', en: 'The Borrowed Light · 60fps Interactive Capture' },
    description: {
      zh: '零文字叠加、零后期特效的 60fps 实录：360° 宇宙纵深拖拽缩放、食既超新星爆发与地震余波、微距海面涟漪与观测台暖灯、0°–65° 阅读架物理仰角滑块与纸景折展，搭配真实鼠标交互声与宇宙冲击波音效。',
      en: 'A 54s 60fps live capture with tactile mouse & supernova shockwave audio: 360° deep-space zoom, totality supernova & seismic aftershocks, macro ocean ripples and lantern, 0°–65° lectern pitch slider, and pop-up paper folding.',
    },
    videoUrl: './assets/borrowed-light-showcase.mp4',
    fallbackVideoUrl: './assets/borrowed-light-showcase.mp4',
    poster: './assets/borrowed-light-video.webp',
    playLabel: { zh: '播放 54 秒实录', en: 'Play 54s Showcase' },
    portrait: false,
  },
  {
    id: 'midnight-enigma',
    tabLabel: { zh: '07 · 午夜迷踪', en: '07 · Midnight Enigma' },
    title: { zh: '午夜迷踪 · 60fps 全四幕无缝闭环交互实录', en: 'Midnight Enigma · 60fps 4-Act Loop Showcase' },
    description: {
      zh: '纯环境雨雷声与真实交互点击音效的 60fps 一镜到底：0.55 秒闪电劈开主标题、顶楼大幅左右 3D 视差横扫、密信显影与破窗入雨夜、3D 柱廊转场、手电红光扫墙显密文、密码锁推朱红门与留声机三段熄灯，最终点击 Return Above 超光速倒穿四幕无缝回片头。',
      en: 'A 63s 60fps one-take capture with pure rain/thunder ambience and tactile click foley: 0.55s forked lightning hook, sweeping penthouse 3D parallax, UV watermark letter, window dive into Rain Avenue, fluted column wipe, flashlight & red-lens alley clues, brass deadbolt crimson door, blackout spotlight finale, and a hyperspace Return Above seamless loop.',
    },
    videoUrl: './assets/midnight-enigma-showcase.mp4',
    fallbackVideoUrl: './assets/midnight-enigma-showcase.mp4',
    poster: './assets/midnight-enigma-video.webp',
    playLabel: { zh: '播放 63 秒实录', en: 'Play 63s Showcase' },
    portrait: false,
  },
  {
    id: 'relic-of-time',
    tabLabel: { zh: '08 · 时间的遗物', en: '08 · Relic of Time' },
    title: { zh: '时间的遗物 · 60fps 2K 电影级交互实录', en: 'The Relic of Time · 60fps Cinematic Showcase' },
    description: {
      zh: '纯站点原生机械音效的 60fps 一镜展示：细颈触发黑洞时间回溯、3.6× 月球土星与夜港双钟楼灯塔微距、借星引航黄金星船、1×→4× 变速翻转流沙、红宝石杆冰晶冻结子弹时间环视，以及正反镂空天文钟摆轮特写。',
      en: 'A 76s 60fps capture with native Web Audio foley: black-hole time rewind hook, 3.6× Moon/Saturn & night harbor macros, Celestial Argo star-ship, 1×–4× tempo sand cascade, ruby frost-freeze bullet-time orbit, and front/rear openwork horological movement.',
    },
    videoUrl: './assets/relic-of-time-showcase.mp4',
    fallbackVideoUrl: './assets/relic-of-time-showcase.mp4',
    poster: './assets/relic-of-time-video.webp',
    playLabel: { zh: '播放 76 秒实录', en: 'Play 76s Showcase' },
    portrait: false,
  },
  {
    id: 'midnight-express',
    tabLabel: { zh: '09 · 零点特快', en: '09 · Midnight Express' },
    title: { zh: '零点特快 · 60fps 全四幕暗黑悬疑交互实录', en: 'Midnight Express · 60fps 4-Act Director Cut' },
    description: {
      zh: '42 秒 60fps 全四幕导演剪辑一镜到底：暴雨站台闪电破晓与提灯照票、掠过侦探肩头登车、走廊熄灯手电红镜寻迹与 0-1-2 密码锁推门、灭灯 UV 线索、亲手拖转怀表 3× 狂飙并在 00:00 冻结曼哈顿暴雨、怀表盖光圈转场、终点密室双气压阀泄压与齿轮退栓破封回环。',
      en: 'A 42s 60fps 4-act director cut: stormy platform lightning & watermarked pass, shoulder-pass boarding, blackout corridor with 3D red-lens flashlight & 0-1-2 brass lock, UV desk clue, hand-turned watch 3× overdrive to 00:00 Manhattan bullet-time freeze, watch-lid iris cut, and dual-valve Terminus Vault breach.',
    },
    videoUrl: './assets/midnight-express-showcase.mp4',
    fallbackVideoUrl: './assets/midnight-express-showcase.mp4',
    poster: './assets/midnight-express-video.webp',
    playLabel: { zh: '播放 42 秒实录', en: 'Play 42s Showcase' },
    portrait: false,
  },
  {
    id: 'sunken-bell',
    tabLabel: { zh: '10 · 沉钟', en: '10 · Sunken Bell' },
    title: { zh: '沉钟 · 60fps 全幕交互实录', en: 'The Bell Beneath the Sea · 60fps Showcase' },
    description: {
      zh: '62 秒 60fps 实录一镜到底：从体积云星图钟外拉开流苏蓄力敲响主钟、月汐退潮露出三帆圣城，到沿着桥阶推开教堂橡木门进入中殿、敲击祭台小钟唤起玫瑰窗三波光影与水镜折射，最后循声重返极光漫天的钟外全景。',
      en: 'A 62s 60fps one-take capture: pull the weighted tassel to strike the gilded astronomical bell, watch tides ebb to reveal the three-galleon harbor citadel, climb the steps through the oak doors into the Gothic nave, strike the altar bell for three-pulse rose-window light waves and floor reflections, and return outside under glowing auroras.',
    },
    videoUrl: './assets/sunken-bell-showcase.mp4',
    fallbackVideoUrl: './assets/sunken-bell-showcase.mp4',
    poster: './assets/sunken-bell-video.webp',
    playLabel: { zh: '播放 62 秒实录', en: 'Play 62s Showcase' },
    portrait: false,
  },
];

export const showcase = showcases[0];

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

export const featuredSkill = {
  badge: { zh: 'FLAGSHIP SKILL · V2.0.0', en: 'FLAGSHIP SKILL · V2.0.0' },
  title: { zh: 'LAWRENCE Art Director · 个人艺术总监', en: 'LAWRENCE Art Director · Creative Intelligence System' },
  motto: 'Art first. Engineering serves imagination.',
  summary: {
    zh: '将模糊的审美预期转化为可执行的艺术方向。通过自适应选择题、主动视觉研究、七套风格规范与真实画面审查，帮助 Agent 创作具有独立审美与交互表达的作品。',
    en: 'Turn visual intentions into actionable art direction through adaptive creator questions, independent research, seven style profiles and evidence-based visual review.',
  },
  description: {
    zh: '高级感究竟来自哪里？LAWRENCE Art Director 从 LAWRENCE STUDIO 的原创数字艺术实验出发，将构图、材质、光影、空间与交互中的审美判断转化为可复用工作流。它不限制创作者的风格，而是引导 Agent 理解目标、研究参考、提出原创方向，并在实际制作中不断验证和修正。',
    en: 'A reusable creative workflow distilled from LAWRENCE STUDIO\'s interactive art experiments. Rather than imposing a fixed style, it helps agents understand artistic goals, research references, propose original directions and refine actual visual results.',
  },
  pillars: [
    {
      num: '01',
      title: { zh: '创作者预期与选择题', en: 'Adaptive Creator Intake' },
      desc: {
        zh: '针对未知体验提出 3–6 道具体选择题（支持部分作答与授权委托），不重复询问已知需求，将意图沉淀为决策记录。',
        en: 'Asks 3–6 tailored choice questions for meaningful unknowns, honoring explicit constraints and delegated decisions.',
      },
    },
    {
      num: '02',
      title: { zh: '自主视觉研究与模板探索', en: 'Independent Visual Research' },
      desc: {
        zh: '主动检索艺术史、工艺与可运行模板，核实来源、许可与真实视觉证据，绝不以搜索标题代替看图。',
        en: 'Researches art history, craft references and viable templates while verifying real visual evidence and licenses.',
      },
    },
    {
      num: '03',
      title: { zh: '七套艺术风格体系', en: 'Seven Style Profiles' },
      desc: {
        zh: '涵盖宇宙志、午夜美学、东方诗意、手绘世界、编辑拼贴、电影动效与微观世界；面对陌生风格可新建 Profile。',
        en: 'Cosmographia, Dark Deco, Eastern Poetry, Painterly Worlds, Editorial Collage, Cinematic Motion & Microcosm — expandable on demand.',
      },
    },
    {
      num: '04',
      title: { zh: '审美诊断与闭环复检', en: 'Diagnostic Review & Iteration' },
      desc: {
        zh: '基于真实截图或录屏对比定位 1–3 个最影响质感的问题，保留已认可部分，局部精修并在同机位下复检。',
        en: 'Inspects real screenshots or playback to diagnose top visual issues, refine surgically and re-verify under matched framing.',
      },
    },
  ],
  install: {
    zh: '下载完整文件夹放入 ~/.agents/skills/ 或项目 .agents/skills/（不支持原生 Skill 的 Agent 可直接读取 SKILL.md），在新会话中调用：',
    en: 'Place the full folder into ~/.agents/skills/ or project .agents/skills/ (or have any file-capable agent read SKILL.md), then invoke:',
  },
  invokeSample: {
    zh: '调用 lawrence-art-director Skill。我想创作一个能够操纵四季的微观机械世界，先通过选择题明确我的预期，再主动研究视觉参考并输出艺术指导方案。',
    en: 'Use the lawrence-art-director skill. Create an interactive miniature mechanical world responding to the seasons—clarify my expectations first, research references, and output an executable art brief.',
  },
  tags: ['Agent Skill', 'Art Direction', 'Vibe Coding', 'Visual QA', '7 Style Profiles', '24 Eval Scenarios'],
  links: {
    github: 'https://github.com/liuzhenhua718-cmd/lawrence-studio/tree/main/skills/lawrence-art-director',
    guideZh: 'https://github.com/liuzhenhua718-cmd/lawrence-studio/blob/main/skills/lawrence-art-director/README.md',
    guideEn: 'https://github.com/liuzhenhua718-cmd/lawrence-studio/blob/main/skills/lawrence-art-director/README.en.md',
    download: './assets/lawrence-art-director-v2.0.0.zip',
  },
  cta: {
    github: { zh: '查看 GitHub 源文件', en: 'View GitHub Source' },
    guide: { zh: '阅读完整使用指南', en: 'Read Full Guide' },
    download: { zh: '免费下载完整 Skill (ZIP)', en: 'Download Full Skill (ZIP)' },
    copyCmd: { zh: '复制调用示例', en: 'Copy Invoke Example' },
    copied: { zh: '已复制', en: 'Copied' },
  },
};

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
    id: 'prompt-relic-of-time',
    title: {
      zh: '时间的遗物 · COSMOGRAPHIA IV 提示词',
      en: 'COSMOGRAPHIA IV · The Relic of Time Prompt',
    },
    subtitle: {
      zh: 'Three.js + WebGL2 / GLSL + 高度场巴洛克浮雕 + 离线单文件天文沙漏微观宇宙',
      en: 'Single-file Three.js + GLSL baroque astronomical hourglass with sculpted relief, POM shaders, dual chamber worlds & Web Audio horology',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Steep POM', 'Web Audio'],
    prompt: {
      zh: `用 Three.js + WebGL2 / GLSL + Web Audio API（支持 esbuild 打包为单个离线 Relic.html）构建暗夜铜版画美学的 3D 巴洛克天文沙漏交互网站《时间的遗物 · COSMOGRAPHIA IV》：
1. 巴洛克铸铜雕花与双面天文钟表机构：
   - 基于 1px 原生分辨率高度场与防穿孔泛洪算法雕刻立体卷草轮廓，配合 8 步 Steep Parallax Occlusion Mapping（POM）、5 步高度场自阴影与贴合真实表面 Z(X,Y) 的半嵌入式 3D 槽纹涡卷（ornaments.js）。
   - 顶部双面机械天文钟：正面配备 1024px 象牙罗马表盘、6 点位嵌入式小秒盘（5Hz 跳秒）、烤蓝钢指针与动态投影、以及弧面蓝宝石表镜反光；背面全镂空展示摆轮、阿基米德蓝钢游丝呼吸振动、黄金夹板与红宝石轴承。
2. 双腔折射玻璃与微缩世界：
   - 离屏 HalfFloatType 内腔渲染 + 4-tap RGSS 次像素抗锯齿与色散玻璃壳；上腔悬置环形山明暗调校的铜版月球、带卡西尼/恩克缝与行星投影的土星及三层刻度星环；下腔构筑可随时间流逝沉降化金砂又在 180° 翻转后重塑升起的古典海港城邦（柱廊神庙、帕特农山墙、旋转双钟楼灯塔、三桅帆船与次表面透光海浪）。
3. 核心物理交互与宇宙特效：
   - 轻点细颈（R）：触发黑洞引力透镜、多普勒红移/蓝移吸积盘与星尘冲击波，将时间倒流回起点。
   - 轻触左红宝石杆（Space）：发射各向异性折射冰晶震荡波冻结时间（再次轻触以暖琥珀波纹解冻），冻结态可 360° 自由环视金砂瀑布。
   - 摇动右黄铜手轮 / 右侧倍速盘（1× / 2× / 4× / 8×）：驱动沙漏 180° 翻转与流沙入海；轻点月球（M）切换月相并唤醒星座；轻点古城（L）切换昼夜灯火；轻点帆船（S）展开「借星引航」黄金星座星船。
   - 全程纯瞬态 Web Audio 合成机械棘轮、钟鸣、冰晶锁止与引力波低频，无背景持续嗡鸣。`,
      en: `Build a standalone offline-packaged 3D baroque astronomical hourglass interactive artwork named "COSMOGRAPHIA IV · The Relic of Time" using Three.js + WebGL2 / GLSL + Web Audio API:
1. Sculpted Baroque Bronze Relief & Dual-Sided Horology:
   - Carve a native 1px heightfield mesh with flood-fill pinhole closing, 8-step Steep Parallax Occlusion Mapping (POM), 5-step heightfield raymarched self-shadowing, and surface-conforming 3D fluted bronze volutes & ruby cabochons.
   - Crown clock features a 1024px Roman ivory dial, recessed 6-o'clock 5Hz small-seconds sub-dial, blued-steel hands with analytic cast shadows, and domed sapphire crystal on the front; flip 180° to reveal an openwork rear movement with ruby jewel bearings, an oscillating balance wheel, and a breathing blued-steel hairspring.
2. Dual-Chamber Refractive Glass & Miniature Worlds:
   - Render the interior into a HalfFloat offscreen buffer with 4-tap RGSS sub-pixel AA and dispersive crown glass. The upper bulb frames a crisp copperplate Moon and ringed Saturn (with Cassini/Encke divisions and ring shadows); the lower bulb houses a classical coastal harbor city with a Parthenon temple, rotating twin-belfry lighthouse, rigged galleon, and subsurface-lit waves that erode into 14,500 golden sand grains and rise reborn on flip.
3. Tactile Physics & Celestial Effects:
   - Hourglass Neck (R): Triggers a relativistic black-hole gravitational lens, Doppler accretion disk, and shockwave time rewind.
   - Ruby Brake Lever (Space): Emits a refractive frost-crystal shock-ripple to freeze time mid-cascade (warm amber thaw on release) for 360° bullet-time inspection.
   - Brass Handwheel & Tempo Dial (1×/2×/4×/8×), Moon Phase (M), Night Harbor (L), and Celestial Argo Star-Ship (S), paired with clean transient Web Audio foley (zero background hum).`,
    },
  },
  {
    id: 'prompt-midnight-express',
    title: {
      zh: '零点特快 · MIDNIGHT EXPRESS 提示词',
      en: 'MIDNIGHT EXPRESS · 1936 Temporal Noir Interactive Film Prompt',
    },
    subtitle: {
      zh: 'Three.js + Depth Anything 3 + 自定义 GLSL 暗黑悬疑重光照与时间操控引擎：四幕 1936 午夜列车交互电影',
      en: '4-act 1936 New York Dark Deco temporal noir web film combining Depth Anything 3 spatial meshes, custom GLSL relighting, and interactive pocket-watch time manipulation',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Depth Anything 3', 'Web Audio'],
    prompt: {
      zh: `用 Three.js + WebGL2 / GLSL + Depth Anything 3 空间深度/法线重建管线 + Web Audio API 构建四幕 1936 纽约 Dark Deco 暗黑悬疑时间交互电影网页《零点特快 · MIDNIGHT EXPRESS》：
1. 四幕沉浸式空间叙事与电影转场：
   - 第一幕零点站台：3 层暴雨粒子 + 镜头折射水痕 + 丁达尔机车头灯光束，前景湿雨侦探 35mm 浅景深追焦；点击车票用提灯照出暗记（CAR 0 · LOCK 0-1-2），剪票登车后镜头物理掠过侦探肩头，伴随蒸汽滚幕切入车厢。
   - 第二幕无尽走廊：顶灯闪烁熄灭后 3D 手电光锥与浮尘切开黑影，支持红镜切换显现暗记；点击 0 号门拨转 0-1-2 三轮黄铜密码锁，胡桃木门扇自然敞开并经 35mm 柔焦高光浮现转场步入包厢。
   - 第三幕窗外夜城：极高明暗反差车厢与 1936 曼哈顿暴雨夜景；关银行家台灯显现桌面 UV 隐形频率，点击 3D 黄铜怀表俯冲 58° 微距特写，亲手拖转分针实现 +3.0× 加速、00:00 子弹时间冻结（暴雨与闪电凝固，支持大视差 3D 环视）及 -1.5× 雨滴倒流；随后经怀表雕花盖黄铜光圈转场进入第四幕。
   - 第四幕终点密门：三段式物理机械解锁——先后点击左右黄铜气压阀泄压喷汽、三转中央压力手轮驱动行星齿轮迸发火花退栓、点击亮起的彩绘玻璃破封回归 00:00 零点循环。
2. 视觉与性能标准：
   - 启动阶段 GPU 全量预热四幕着色器与贴图，深黑曜石胶片调色、35mm 暗角与细颗粒，全程 60fps 零报错。`,
      en: `Build a 4-act 1936 New York Dark Deco temporal-noir interactive spatial web film named "MIDNIGHT EXPRESS" using Three.js + WebGL2 / GLSL + Depth Anything 3 spatial reconstruction + procedural Web Audio API:
1. Four Continuous Cinematic Acts & Custom Transitions:
   - Act I (The Last Platform): 3-layer downpour, refractive camera-lens water streaks, Tyndall locomotive headlight cones, and 35mm shallow DoF locked onto a foreground rain-soaked detective; inspect the lantern-lit ticket watermark (CAR 0 · LOCK 0-1-2), punch to board, glide physically past the detective's shoulder, and transition via rolling train steam.
   - Act II (The Endless Corridor): Overhead chandeliers flicker out into blackout darkness lit by a 3D volumetric flashlight cone and floating dust motes; toggle Red Lens to uncover hidden ciphers, dial the 0-1-2 brass tumbler lock, and cross the swinging walnut doorway via a 35mm luma-emergence focus rack.
   - Act III (Beyond The Glass): High-contrast chiaroscuro Pullman cabin framing stormy 1936 Manhattan; toggle the Banker's Lamp off to reveal UV desk ink (1200 kHz), dive into a 58° macro brass pocket watch, and hand-turn the minute hand for +3.0× overdrive, 00:00 bullet-time freeze with 3D orbital parallax, and -1.5× upward rain reversal; exit through an engraved watch-lid brass iris wipe.
   - Act IV (The Terminus Vault): 3-stage mechanical ritual—vent dual brass pressure valves with steam jets, turn the central pressure wheel 3× to drive planetary gears and spark-retracting deadbolts, and breach the glowing stained-glass seal back into the 00:00 loop.
2. Visual & Engineering Standard:
   - GPU shader/texture pre-warming at boot, obsidian-noir film shoulder grading, 35mm grain and vignette, locked 60fps with zero console or WebGL errors.`,
    },
  },
  {
    id: 'prompt-midnight-enigma',
    title: {
      zh: '午夜迷踪 · MIDNIGHT ENIGMA 提示词',
      en: 'MIDNIGHT ENIGMA · 1936 Spatial Noir Interactive Film Prompt',
    },
    subtitle: {
      zh: 'Three.js + Depth Anything 3 + 法线泊松空间重建 + 自定义 GLSL 实时重光照四幕 1936 Dark Deco 侦探交互电影',
      en: '4-act 1936 New York Dark Deco interactive spatial web film combining Depth Anything 3 metric depth, normal-guided Poisson meshes, and real-time GLSL relighting',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Depth Anything 3', 'Web Audio'],
    prompt: {
      zh: `用 Three.js + WebGL2 / GLSL + 空间深度/法线重建管线（Depth Anything 3 线性深度 + 法线引导泊松优化 + 深度不连续切分与背景补全）+ Web Audio API 构建四幕 1936 纽约 Dark Deco 侦探交互电影网页《午夜迷踪 · MIDNIGHT ENIGMA》：
1. 四幕连续滚动透视摄影机与空间转场：
   - 第一幕顶楼事务所：3D 重建曼哈顿 Art Deco 天际线与扫射探照灯，鼠标大幅左右视差分层；支持点夜空触发多分支分形闪电、关台灯显现摩天楼秘密灯塔、开蜡封信件手电照出隐形水印、拉动百叶窗，向下滚动直接破窗冲入雨夜。
   - 第二幕雨夜曼哈顿大道：镜头雨滴折射（Rain-on-Lens）、湿沥青反射涟漪、点击 1936 老爷车调谐 936 kHz 警用波段、点亮爵士霓虹招牌；滚至转角触发 3D 槽纹 Art Deco 石柱遮挡横切（Scissor Wipe）进入第三幕。
   - 第三幕梅瑟巷与朱红门：真实三维手电筒位置、法线漫反射与距离衰减重光照，扫墙显影暗朱红线索；支持徕卡闪光抓拍、切换红色滤镜显现隐形密文、右键熄灭手电触发暗影注视，拨动 3-9-6 黄铜密码锁推开真实铰链朱红门并涌出三道暖金体积光。
   - 第四幕午夜俱乐部：点击大钢琴与复古话筒、展开底部案件档案连红线推导真相、右键倒转 78 转黑胶、左键停针触发后/中/前三段式熄灯与舞台顶光聚光灯，亮起终幕主标题与可接听响铃电话的结案档案；点击 Return Above 高速倒穿四幕无缝回归第一幕开场。
2. 声画标准与性能：
   - 高定暗午夜蓝 + 复古钨金 + 暗朱红焦点调色，35mm 电影胶片颗粒与暗角后期，全流程稳定 60fps、零控制台与 WebGL 报错。`,
      en: `Build a 4-act 1936 New York Dark Deco interactive spatial web film named "MIDNIGHT ENIGMA" using Three.js + WebGL2 / GLSL + a metric-depth & normal-guided spatial reconstruction pipeline (Depth Anything 3 linear depth, normal-refined screened Poisson meshes, discontinuity splitting & background hole fill) + procedural Web Audio API:
1. Four Continuous Scroll-Driven Spatial Acts & Transitions:
   - Act I (Penthouse Office): Reconstructed 3D Art Deco Manhattan skyline with sweeping searchlights and wide multi-layer pointer parallax; click the sky for multi-branch fractal lightning, toggle the banker's lamp to reveal a distant skyscraper beacon, open the wax-sealed letter to uncover a lamp-lit watermark cipher, rattle the Venetian blinds, and scroll straight through the panoramic glass into the storm.
   - Act II (Rain Avenue): Screen rain-on-lens refraction droplets, wet asphalt click ripples, clickable 1936 sedan tuning a 936 kHz NYPD radio band, flickering jazz marquee, and a 3D fluted Art Deco column scissor-wipe transition into Mercer Alley.
   - Act III (Mercer Alley & Crimson Door): True 3D flashlight relighting with camera-space surface normals and falloff revealing hidden crimson wall markings; Leica flash photography, red-lens hidden blood-ink cipher, right-click torch-off dark watcher reveal, and a 3-9-6 brass deadbolt unlocking a hinged 3D crimson door pouring warm golden god-rays.
   - Act IV (The Midnight Club): Interactive grand piano and ribbon microphone, bottom red-string deduction case file, right-click reverse 78 RPM platter, left-click gramophone stop triggering a 3-tier blackout and overhead spotlight finale with an answerable ringing phone dossier, plus a Return Above warp back to Act I.
2. Visual & Engineering Quality:
   - Tailored midnight-navy, tungsten-gold, and crimson focal palette with 35mm film grain/vignette post-processing, locked 60fps, and zero console or WebGL errors.`,
    },
  },
  {
    id: 'prompt-borrowed-light',
    title: {
      zh: '借光的月亮 · The Borrowed Light 提示词',
      en: 'The Borrowed Light · 3D Mythological Eclipse Book Prompt',
    },
    subtitle: {
      zh: '4.6MB 单文件 Three.js + 自定义 GLSL 3D 神话立体书：物理阅读架俯仰（0°–65°）、四层纸景折展、超新星爆发与地震余波及宇宙纵深变焦',
      en: 'Single-file Three.js + GLSL 3D pop-up codex featuring physical lectern pitch (0°–65°), 4-layer paper relief, supernova shockwaves & seismic aftershocks, and deep-cosmos zoom',
    },
    tags: ['Three.js', 'WebGL2 / GLSL', 'Single-File', '3D Pop-Up'],
    prompt: {
      zh: `用纯 HTML + CSS + Three.js + 自定义 GLSL 着色器（单个独立 HTML 文件，零 Unity / 零 UE / 零外部模型贴图，双击浏览器即可离线运行）构建悬浮于深空的 3D 神话立体书《借光的月亮 · The Borrowed Light》：
1. 美术基调与宇宙纵深：
   - 中世纪手抄本《宇宙志》× 神圣教堂明暗对比，主色调为深靛蓝（Lapis）、做旧 24K 金箔与象牙星光。
   - 程序化多层银河星云、视差星场、带光环行星与环绕书本的雕花黄铜浑天仪星环；滚轮支持从 0.7× 宇宙全景直潜至 1.6× 书页微距。
   - 左页为 3D 浮雕海龙与蓝金浪涌，右页为悬崖圆顶观测台，书脊上方悬浮带小行星碎石环的暗月与烈日。
2. 物理姿态与交互机制：
   - 阅读架物理俯仰（Pitch）：以书本近端底边（X 轴）为物理旋转支点，提供 0°–65° 黄铜仰角滑块（默认 35°），锁定 0° Yaw/Roll 对称，确保书页与内部四层立体纸景刚体随动、零穿模。
   - 支持「收纸景 / 展纸景」平滑折展、左键 360° 拖拽环看、滚轮无级变焦；点击海面触发发光同心波纹，点击崖顶观测台点亮暖金灯火。
3. 核心日全食演出序列与超新星余波：
   - 时间轴驱动完整天文叙事：静卷 → 暗月离槽渡脊 → 食既（自动触发超新星爆裂）→ 全食日冕 → 生光（钻石环耀斑）→ 复光与照岸 → 归卷复原。
   - 自定义 GLSL 实现 54 束等离子光矛、双棱镜横向镜头耀斑、外扩冲击波扫过书页，并叠加 0.36s / 0.78s 两道延迟震颤余波与镜头微震，稳定 60fps 零控制台报错。`,
      en: `Build a standalone offline single-file 3D mythological pop-up codex named "The Borrowed Light" using pure HTML + CSS + Three.js + custom GLSL shaders (zero Unity/UE, zero external models or textures):
1. Sacred Aesthetic & Deep Cosmos:
   - Medieval "Cosmographia" illuminated manuscript meets chiaroscuro sacred architecture in deep lapis indigo, burnished 24k gold leaf, and ivory starlight.
   - Procedural multi-layer Milky Way nebula, parallax starfield, ringed planets, and engraved brass armillary rings encircling the floating book; wheel zoom spans smoothly from 0.7× deep cosmos to 1.6× page macro.
   - Left page sculpts a 3D sea dragon and sapphire waves; right page holds a cliffside domed observatory; an asteroid-ringed dark moon and blazing sun hover above the spine.
2. Physical Lectern Pitch & Tactile Interactions:
   - Pivot the entire book around its near bottom edge (X-axis) via a 0°–65° brass pitch slider (default 35°) with locked 0° Yaw/Roll symmetry so all 4 pop-up relief layers stay rigid with zero clipping.
   - Support smooth paper fold/unfold, 360° orbit drag, infinite zoom, clicking the ocean for glowing concentric ripples, and clicking the observatory to kindle its warm lantern.
3. Solar Eclipse Timeline & Supernova Aftershocks:
   - Animate the full celestial arc: Quiet Folio → Approach → Second Contact (automatic Supernova burst) → Totality Corona → Third Contact (Diamond Ring) → Shore Illuminated → Return to the Mold.
   - Render 54 GLSL plasma spears, anamorphic dual-prism flares, page-sweeping shockwaves, and dual delayed seismic tremors (0.36s & 0.78s) at a clean 60fps with zero console errors.`,
    },
  },
  {
    id: 'prompt-record-of-tides',
    title: {
      zh: '潮汐唱片 · A Record of Tides 提示词',
      en: 'A Record of Tides · 3D Engraved Ocean Vinyl Prompt',
    },
    subtitle: {
      zh: '单文件 WebGL2 + Canvas 2D + Web Audio 交互黑胶艺术装置：真透视 3D 涌浪、四源涟漪干涉、正反搓碟、月相星盘寻潮与纯流体海浪声景',
      en: 'Single-file WebGL2 + Canvas 2D + Web Audio interactive vinyl featuring 3D perspective waves, 4-source ripples, bidirectional scratching, lunar-phase seeking & pure-fluid surf audio',
    },
    tags: ['WebGL2 / GLSL', 'Canvas 2D', 'Web Audio', 'Single-File'],
    prompt: {
      zh: `用纯 HTML + CSS + WebGL2 / GLSL + Canvas 2D + Web Audio API（离线单文件可直接运行，零外部 CDN 依赖）构建一个名为「潮汐唱片 · A Record of Tides」的交互式宇宙志艺术黑胶网页：
1. 古典海图版画与响应式构图：
   - 深普鲁士蓝铜版海图底板（四边巴洛克海洋纹饰框、日月星轨、远景礁石海岸线），横屏桌面与平板横屏采用左文右盘（左侧《Cosmographia | 宇宙志》主标题《潮汐唱片 / A Record of Tides》与极简底栏，右侧大尺度黑胶与精密黄铜唱臂）；手机与平板竖屏自动切换上盘下文，主标题始终单行且不遮挡唱片。
   - 外圈配置做旧黄铜盘缘（带随视角与转速流动的各向异性旋转高光）以及 7 阶月相星盘刻度（点击任意月相可直接驱动唱臂寻潮至对应潮位）。
2. WebGL2 真透视 3D 涌浪与无穿帮边缘：
   - 高密极坐标网格（420×76+5）驱动高度场浮雕与真透视投影，集成 5-tap 定向自阴影、浪背孔雀绿次表面透光、浮世绘云母光泽（kirazuri mica sheen）与溢出盘缘的悬挑投影 pass。
   - 在退潮前平滑回收破浪裙边并令非破浪区边缘高度渐归于零，杜绝退潮时的边缘缝隙或悬空碎片；退潮后无缝显现盘底深蓝星图、星座连线与中心金点。
3. 多维触控物理交互：
   - 支持点击/沿唱臂弧线拖拽唱针调节潮位、点击「定潮巡航」锁定满潮永恒涌浪、全画幅 3D 视差（gaze）、水面四源多波干涉涟漪（pulses[4]）、正反双向拨动搓碟（离心流体剪切扭转 fluidTwist 与惯性滑行 coast），以及片尾唱针复位时针尖凝结「最后一滴」落水泛起金色圆环涟漪。
4. 纯流体 Web Audio 海洋声景：
   - 实时合成无嗡鸣、无干沙嘶声、无合成水珠感的真实近海声景（82Hz 高通去低频闷响、215Hz 去箱音、1550Hz 柔滑上限）：包含双波列远海呼吸涌浪、随潮峰与搓碟速度联动的重拍岸浪、近景纯流体水花泼溅回流、机械落针咔哒声与片尾清冽落水余韵，支持一键静音与键盘快捷键。`,
      en: `Build an offline single-file interactive vinyl artwork named "A Record of Tides" using pure HTML + CSS + WebGL2 / GLSL + Canvas 2D + Web Audio API (zero external CDN dependencies):
1. Antique Celestial Folio & Responsive Composition:
   - Frame a deep Prussian-blue copperplate sea chart with botanical marine borders, sun/moon arcs, and coastal rocks. Use editorial left-copy / right-platter layout on desktop & tablet landscape, switching to upper-platter / lower-copy on phones & tablet portrait so the single-line title never overlaps the record.
   - Surround the vinyl with an antiqued machined brass bezel featuring rotating anisotropic glint and 7 clickable outer lunar-phase astrolabe marks that smoothly seek the tonearm to the matching tide stage.
2. WebGL2 Perspective 3D Waves & Seamless Rim Physics:
   - Render a dense polar mesh (420×76+5) with true perspective projection, 5-tap directional self-shadowing, subsurface peacock-malachite translucency, kirazuri mica sheen, and an overhang cast-shadow pass.
   - Retract breaking crests smoothly before ebb and taper non-breaking rim elevation to zero at r -> 1.0 to eliminate rim seams; reveal an engraved seabed star chart with constellations as waves subside.
3. Rich Tactile Physics & Interactions:
   - Support tonearm arc dragging, locked-groove endless peak-tide cruise, full-folio 3D gaze parallax, 4-source simultaneous water ripple interference (pulses[4]), clockwise/counter-clockwise vinyl scratching with fluid shear twist & coast momentum, and a final droplet falling from the lifted needle onto the center star chart.
4. Pure-Fluid Web Audio Ocean Soundscape:
   - Synthesize a clean, realistic coastal soundscape (82Hz HP, 215Hz anti-mud dip, 1550Hz silk LP—zero drone hum, zero static hiss, zero tonal blips): dual-train rolling ocean swell, dynamic shore-break crashes, close-up pure-fluid shore splashing, tactile mechanical needle clicks, and a crystalline final droplet chime.`,
    },
  },
  {
    id: 'prompt-lamp-of-stars',
    title: {
      zh: '一盏装着宇宙的灯 · A Lamp Full of Stars 提示词',
      en: 'A Lamp Full of Stars · Celestial Denim Lamp Prompt',
    },
    subtitle: {
      zh: '单文件 Canvas 2D + Web Audio 竖屏交互艺术装置：3D 褶皱星灯、逐行隐现诗文、螺旋星雨切换与神秘夜空风铃',
      en: 'Single-file Canvas 2D + Web Audio vertical artwork with 3D hollow bell lamp, line-by-line verse fade, spiral meteor toggle & nocturnal wind-chimes',
    },
    tags: ['Canvas 2D', '3D Geometry', 'Web Audio', 'Single-File'],
    prompt: {
      zh: `用纯 HTML + CSS + Canvas 2D + Web Audio API（离线单文件可直接运行，零外部 CDN 依赖）构建一个名为「一盏装着宇宙的灯 · A Lamp Full of Stars」的竖屏交互艺术网页：
1. 画幅与星盘构图：
   - 严格锁定 849:1024 竖屏天体星盘画幅（宽屏桌面居中呈微圆角深蓝画框，移动端全屏贴合并适配安全区），深靛蓝斜纹丹宁布底衬托四向星芒与四角金色星座，无多余外框与冗余文字。
   - 诗句 "Pull the quiet thread, / and watch the pleated dusk unfold — / a small universe spilling softly / into still indigo water. / — A Lamp Full of Stars" 以复古凸版印刷质感置于灯下星环上方：开灯后自上而下逐行慢散淡出，关灯且水面平息后自上而下逐行浮现。
2. 真 3D 中空褶皱铃兰灯与弹性拉绳：
   - 48 条透视褶皱肋线构成 S 形曲面灯罩与螺旋焰形顶饰；严格分层遮挡（深蓝中空内壁与反向旋转隐藏星穹 → 泪滴玻璃暖光灯泡 → 前层外褶裙边），并对所有落星施加前缘波浪边物理裁剪，杜绝穿帮。
   - 右侧弹性丝线与菱形坠采用双曲正切（Math.tanh）阻尼拉伸、单调向下悬链线与速度惯性摆尾；支持向下拖拽或点击开关，以及 Space / Enter 快捷控制。
3. 双态星雨与水镜涟漪：
   - 默认态：3 股 120° 交织天文螺旋星带自中空灯腔内部 C1 连续滑出（上大下小渐收、八芒金银主星 + 细碎星尘 + 平滑二次样条尾迹），落入靛蓝水池激起同心波纹与抛物飞沫；鼠标轻拂可扰动星雨风场。
   - 螺旋态：开灯后点击画面空白处（或按 S 键），星雨平滑收束并舒展为双股 3D 交织螺旋慢落流（保留全部金银青星色与微星细节），点击处绽开轻星纹涟漪；再点一次平滑散回自然星雨。
4. 神秘夜空声景（Web Audio API 实时合成）：
   - 采用 D# 小九和声星夜音阶与 3.2s 玻璃堂混响：拉动开伞瞬间叠合伞骨滑升摩擦、布穹撑开气声与双声卡扣，随即渐起空灵风铃与微颤玻璃夜息；主星出灯触发柔铃、入水触发贴水微滴与低八度水底铃韵；关灯同步触发收褶与落扣声，右下角提供克制静音开关（M 键）。`,
      en: `Build an offline single-file vertical interactive artwork named "A Lamp Full of Stars" using pure HTML + CSS + Canvas 2D + Web Audio API (zero external CDN dependencies):
1. Aspect-Locked Celestial Stage & Letterpress Verse:
   - Lock stage strictly to 849:1024 portrait ratio (gallery-framed on desktop, safe-area fitted on mobile) over a deep indigo denim astrolabe chart with 4 cardinal cross-stars and corner gold constellations.
   - Render the distressed letterpress verse ("Pull the quiet thread, / and watch the pleated dusk unfold — / a small universe spilling softly / into still indigo water. / — A Lamp Full of Stars") between the pull fob and inner star ring; dissolve line-by-line top-down when lit, and re-emerge line-by-line once closed and settled.
2. True 3D Hollow Pleated Bell Lamp & Elastic Silk Pull-Cord:
   - Construct a 48-rib S-curve pleated bell shade with twisted finial and strict 3D depth sorting (counter-rotating dark hollow vault & hidden interior stars → teardrop glass bulb → scalloped front rim clip mask so falling stars never clip the front skirt).
   - Implement a supple elastic pull-cord using smooth Math.tanh stretch, monotonic downward catenary curves, and velocity-driven sway lag; support drag-to-pull, click, and Space/Enter keys.
3. Dual-Mode Star Shower & Indigo Water Pool:
   - Default Shower: 3 braided 120° spiral ribbons emerge C1-smoothly from inside the hollow cavity (tapering top-to-bottom with gold/silver compass jewels, stardust, and midpoint spline trails), splashing into concentric ripples on the indigo pool; pointer movement adds local wind waft.
   - Spiral Mode: Click/tap the open sky (or press S) while lit to smoothly morph into a slow, airy, intertwined 3D double-helix star current preserving all original colors and micro-star details, with a subtle star-ripple at the click point.
4. Mysterious Nocturnal Web Audio Soundscape:
   - Synthesize a unified D# minor-9th celestial voice with 3.2s glass-hall reverb: tactile pleated canopy unfurl/fold foley and latch clicks synced to geometry, eerie singing-glass night breath, wind-chime gusts, synchronized star-release chimes, and whisper-soft tuned water-kiss droplets, plus a discreet mute toggle (M key).`,
    },
  },
  {
    id: 'prompt-oriental-scroll',
    title: {
      zh: 'ORIENTAL SCROLL · 东方纸上画卷提示词',
      en: 'ORIENTAL SCROLL · Eastern Ink-Wash Scroll Prompt',
    },
    subtitle: {
      zh: '纯代码生成 2.5D 东方动态画卷（烟雨江南 / 曲水兰亭 / 千里青绿 / 浮世绘海潮）+ 宣纸飞白边缘与程序化听雨声景',
      en: 'Zero-asset Three.js + GLSL 2.5D painterly scroll featuring 4 Eastern worlds, Xuan-paper deckle masking, and Web Audio rain soundscape',
    },
    tags: ['Three.js', 'Painterly NPR', 'GLSL', 'Web Audio'],
    prompt: {
      zh: `用纯 Three.js + WebGL2 + GLSL + Canvas2D + Web Audio API（严格 Zero External Visual/Audio Assets，零外部图片、模型、音频文件）构建一个名为「东方纸上画卷 · ORIENTAL SCROLL」的离线可运行 2.5D 动态东方艺术画廊网页：
1. 版式与空间形式：
   - 宣纸暖白底色（#F3F0E6），极简居中三段式布局：顶部横排四卷切换导航（带朱砂红激活下划线）、中央严格 1:1 正方形 WebGL 画幅、底部居中宋刻衬线体中文标题 + 朱砂印章 + 英文副标题 + 诗意注解。
   - 正交高位斜俯瞰视角（仰角 44°–46°），连续无缝循环地形推进（PERIOD = 2.4）；使用 EdgeMaskSystem 程序化生成干笔飞白与宣纸渗透毛边，使画幅四边无缝融入网页宣纸背景，无矩形画布色差。
2. 四幅完全程序化的东方动态长卷：
   - 01 烟雨江南（Misty Jiangnan）：青瓷绿河道（#82B4AC）与宽窄支流变化、粉墙黛瓦（#293B40）马头墙古镇、石拱桥与近似圆形的水面倒影、桥头垂柳、杏花/墨竹/芭蕉、乌篷船摇橹与人字形尾波、参数化油纸伞行人、临水轩窗暖灯与碎金倒影、淡墨炊烟、三层烟雨与白鹭盘旋。
   - 02 曲水兰亭（The Scholar's Garden）：宋明江南私家园林、云墙月洞门、太湖石、红枫与荷塘锦鲤、双燕掠水穿梭。
   - 03 千里青绿（Verdant Mountains）：北宋青绿山水矿物石青/石绿设色层峦、古亭飞瀑、翡翠江面与仙鹤编队。
   - 04 浮世绘海潮（Ukiyo-e Tides）：葛饰北斋风格三层木版套色直立 C 形巨浪爪沫、靛蓝渐变（ぼかし）海面、礁石鸟居古松、渔船与海鸥。
3. 隐藏式诗意微交互与程序化声景：
   - 烟雨江南支持：轻点水面起墨韵涟漪、轻点临水轩窗缓亮暖灯并映出水面碎金倒影、轻点屋檐触发局部滴雨、轻点古桥唤出撑伞行人、轻点乌篷船转向、拖动垂柳联动风场（柳枝/雨丝/花瓣/炊烟/伞面）；右下角提供克制的「听雨 / 静音」按钮，用 Web Audio API 实时合成柔和春雨、微风、水声与摇橹声（默认静音）。
4. 工程与性能标准：
   - 单一 WebGLRenderer 复用上下文、场景实例缓存池与后台预编译（prewarm）、0.85s 宣纸水墨晕染丝滑转场（支持随时打断切换）、稳定 60 FPS、零控制台报错与零 WebGL 警告。`,
      en: `Build an offline-ready 2.5D interactive Eastern art gallery named "ORIENTAL SCROLL" using pure Three.js + WebGL2 + GLSL + procedural CanvasTexture + Web Audio API with strictly Zero External Visual/Audio Assets:
1. Layout & Composition:
   - Warm Xuan-paper backdrop (#F3F0E6) with a centered 3-tier museum layout: minimal horizontal 4-scroll nav with vermilion active underline, strict 1:1 square WebGL stage in the center, and serif title + red seal stamp + uppercase subtitle + poetic caption below.
   - 44°–46° oblique orthographic camera with continuous seamless terrain scrolling (PERIOD = 2.4), framed by a procedural feibai dry-brush deckle-edge mask (EdgeMaskSystem) that dissolves seamlessly into the page paper with zero rectangular seam.
2. Four Procedural Eastern Worlds:
   - 01 Misty Jiangnan: Celadon-jade canal (#82B4AC) with natural bends/inlets, white-plaster & charcoal Dai-tile (#293B40) horse-head gable town, stone arch bridge with circular water reflection, weeping willows, apricot blossoms, ink bamboo & plantains, sculling wupeng boats with V-shaped Kelvin wakes, parametric oil-paper umbrella walkers, warm tea-lamp windows with shattered-gold reflections, curling cooking smoke, stratified mist, and circling egrets.
   - 02 The Scholar's Garden: Classical Jiangnan courtyard with wave-coping cloud walls, moon gates, Taihu rocks, red maples, lotus koi pond, and darting swallows.
   - 03 Verdant Mountains: Song mineral malachite & azurite layered peaks, cliffside pavilion waterfall, jade river, and crane formations.
   - 04 Ukiyo-e Tides: Hokusai-style 3-pass woodblock C-shaped claw waves, Prussian-blue bokashi horizon, torii pine islets, fishing skiffs, and gulls.
3. Poetic Micro-Interactions & Procedural Soundscape:
   - In Jiangnan: tap water for ink ripples, tap waterside lattice windows to glow warm tea lamps + shattered-gold river reflections, tap eaves for local rain-drip bursts, tap bridges to summon an umbrella walker, tap boats to turn, and drag willows to shift the local wind field (swaying willows, rain slant, falling petals, smoke & umbrellas). Include a discreet "Listen to Rain / Mute" toggle (off by default) powered by Web Audio API synthesizing spring rain, wind swells, canal murmur, and wooden oar strokes.
4. Engineering Quality:
   - Single shared WebGLRenderer, cached world instances with background prewarming & shader compilation, interruptible 0.85s Xuan-paper ink-wash dissolve transitions, 60 FPS, zero console or WebGL errors.`,
    },
  },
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
