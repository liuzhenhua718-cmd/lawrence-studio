import { contacts, experiments, featuredSkill, i18n, prompts, showcases, skills, works } from './data/works.js';

let currentLang = 'zh';
try {
  if (localStorage.getItem('lawrence-lang') === 'en') currentLang = 'en';
} catch {}

const t = (val) => (val && typeof val === 'object' && ('zh' in val || 'en' in val) ? (val[currentLang] ?? val.zh) : val);

const themeToggle = document.querySelector('.theme-toggle');
const themeLabels = document.querySelectorAll('#theme-label span');
const themeColor = document.querySelector('meta[name="theme-color"]');
const langToggle = document.querySelector('#lang-toggle');
const langLabels = langToggle.querySelectorAll('span');
const heroLiveFrame = document.querySelector('#hero-live-frame');

function syncHeroFrameScheme(theme) {
  if (heroLiveFrame) heroLiveFrame.style.colorScheme = theme;
  try {
    const doc = heroLiveFrame?.contentDocument;
    if (doc?.documentElement) doc.documentElement.style.setProperty('color-scheme', theme, 'important');
  } catch {}
}
if (heroLiveFrame) {
  const visibilityThreshold = 0.05;
  const frameOrigin = new URL(heroLiveFrame.src).origin;
  let heroVisible = true;
  const syncHeroVisibility = () => {
    heroLiveFrame.contentWindow?.postMessage({
      type: 'microcosm-visibility',
      visible: heroVisible && !document.hidden && !dialog?.open
    }, frameOrigin === 'null' ? '*' : frameOrigin);
  };
  window.__syncHeroVisibility = syncHeroVisibility;

  heroLiveFrame.addEventListener('load', () => {
    syncHeroFrameScheme(document.documentElement.dataset.theme);
    syncHeroVisibility();
  });
  document.addEventListener('visibilitychange', syncHeroVisibility);
  if ('IntersectionObserver' in window) {
    const heroObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      heroVisible = entry.isIntersecting && entry.intersectionRatio >= visibilityThreshold;
      syncHeroVisibility();
    }, { threshold: visibilityThreshold });
    heroObserver.observe(heroLiveFrame);
  }
}

function applyTheme(theme) {
  const dark = theme === 'dark';
  const copy = i18n[currentLang].theme;
  document.documentElement.dataset.theme = theme;
  syncHeroFrameScheme(theme);
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', dark ? copy.ariaLight : copy.ariaDark);
  themeLabels[0].textContent = copy.light;
  themeLabels[1].textContent = copy.dark;
  themeLabels[0].classList.toggle('is-current', !dark);
  themeLabels[1].classList.toggle('is-current', dark);
  themeColor.content = dark ? '#0f141c' : '#f3ece1';
}

applyTheme(document.documentElement.dataset.theme);
themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(theme);
  try {
    localStorage.setItem('lawrence-theme', theme);
  } catch {}
});

const dialog = document.querySelector('#preview-dialog');
const previewTitle = document.querySelector('#preview-title');
const previewLink = document.querySelector('#preview-link');
const previewOpenLabel = document.querySelector('#preview-open-label');
const previewClose = document.querySelector('#preview-close');
const previewStage = document.querySelector('#preview-stage');
const previewPoster = document.querySelector('#preview-poster');
const previewStatus = document.querySelector('#preview-status');
const previewFrame = document.querySelector('#preview-frame');
const previewHint = document.querySelector('#preview-hint');
const previewRetry = document.querySelector('#preview-retry');
const previewStill = document.querySelector('#preview-still');
let activeWork;
let previewTrigger;
let previewRequest;

function previewState(state, message = '') {
  previewStage.dataset.state = state;
  previewStatus.textContent = message;
  previewRetry.hidden = state !== 'fallback';
  previewStill.hidden = state !== 'loaded';
}

function loadPreview() {
  previewRequest?.abort();
  const request = new AbortController();
  previewRequest = request;
  previewFrame.replaceChildren();
  const copy = i18n[currentLang].modal;
  previewState('loading', copy.loading);

  // Mount iframe directly without blocking pre-fetch() so slow/remote clients stream immediately
  // and never get aborted/destroyed mid-load.
  const frame = document.createElement('iframe');
  frame.title = t(activeWork.title);
  frame.allow = 'fullscreen; autoplay';

  let settled = false;
  const finishLoad = () => {
    if (settled || request !== previewRequest || !dialog.open) return;
    settled = true;
    clearTimeout(slowTimer);
    previewState('loaded');
    try { frame.focus({ preventScroll: true }); } catch {}
  };

  const slowTimer = setTimeout(() => {
    if (settled || request !== previewRequest || !dialog.open) return;
    // Keep the iframe mounted & loading underneath, just show gentle notice with retry/open-new option
    previewStatus.textContent = copy.timeout;
    previewRetry.hidden = false;
  }, 18000);

  frame.addEventListener('load', finishLoad, { once: true });
  frame.addEventListener('error', () => {
    if (settled || request !== previewRequest || !dialog.open) return;
    settled = true;
    clearTimeout(slowTimer);
    frame.remove();
    previewState('fallback', copy.unavailable);
  }, { once: true });
  request.signal.addEventListener('abort', () => {
    clearTimeout(slowTimer);
    frame.remove();
  }, { once: true });

  frame.src = activeWork.previewUrl;
  previewFrame.append(frame);
}

function openPreview(work, trigger) {
  activeWork = work;
  previewTrigger = trigger;
  const copy = i18n[currentLang].modal;
  previewTitle.textContent = t(work.title);
  previewLink.href = work.previewUrl;
  previewOpenLabel.textContent = copy.openNew;
  previewClose.setAttribute('aria-label', copy.closeAria);
  previewRetry.textContent = copy.retry;
  previewStill.textContent = copy.still;
  previewPoster.src = work.image;
  previewPoster.alt = t(work.imageAlt);
  const url = new URL(work.previewUrl, document.baseURI);
  previewHint.textContent = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
    ? copy.hintLocal(url.host)
    : copy.hintRemote;
  dialog.showModal();
  window.__syncHeroVisibility?.();
  loadPreview();
}

previewRetry.addEventListener('click', () => {
  dialog.querySelector('.close-button').focus();
  loadPreview();
});
previewStill.addEventListener('click', () => {
  previewRequest?.abort();
  previewFrame.replaceChildren();
  previewState('fallback', i18n[currentLang].modal.viewingStill);
  previewRetry.focus();
});

let pressedOnBackdrop = false;
dialog.addEventListener('pointerdown', (event) => {
  pressedOnBackdrop = event.target === dialog;
});
dialog.addEventListener('click', (event) => {
  if (pressedOnBackdrop && event.target === dialog) dialog.close();
  pressedOnBackdrop = false;
});
dialog.addEventListener('close', () => {
  previewRequest?.abort();
  previewRequest = null;
  previewFrame.replaceChildren();
  previewPoster.removeAttribute('src');
  window.__syncHeroVisibility?.();
  previewTrigger?.focus({ preventScroll: true });
});

function renderWorks() {
  const worksGrid = document.querySelector('#works-grid');
  const workTemplate = document.querySelector('#work-template');
  worksGrid.replaceChildren();
  for (const work of works) {
    const card = workTemplate.content.cloneNode(true);
    const media = card.querySelector('.work-media');
    const image = card.querySelector('img');
    const badge = card.querySelector('.work-media-badge');
    const button = card.querySelector('.work-preview');
    image.src = work.image;
    image.alt = t(work.imageAlt);
    card.querySelector('h3').textContent = t(work.title);
    card.querySelector('p').textContent = t(work.description);
    for (const tag of work.tags) {
      const item = document.createElement('li');
      item.textContent = tag;
      card.querySelector('.tags').append(item);
    }
    const label = i18n[currentLang].works.previewBtn;
    if (badge) badge.textContent = i18n[currentLang].works.mediaBadge || label;
    card.querySelector('.work-preview-label').textContent = label;
    button.setAttribute('aria-label', `${label} ${t(work.title)}`);
    button.addEventListener('click', () => openPreview(work, button));
    if (media) {
      media.setAttribute('role', 'button');
      media.setAttribute('tabindex', '0');
      media.setAttribute('aria-label', `${label} ${t(work.title)}`);
      media.addEventListener('click', () => openPreview(work, media));
      media.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPreview(work, media);
        }
      });
    }
    worksGrid.append(card);
  }
}

let activeShowcaseIndex = 0;
let showcaseVideoObserver;

function renderExperiments() {
  const showcaseArticle = document.querySelector('#showcase');
  const copy = i18n[currentLang].experiments;
  const activeShowcase = showcases[activeShowcaseIndex] ?? showcases[0];
  showcaseVideoObserver?.disconnect();
  showcaseArticle.innerHTML = `
    <div class="showcase-tabs" role="tablist" aria-label="${copy.title}">
      ${showcases.map((item, idx) => `
        <button class="showcase-tab" type="button" role="tab" aria-selected="${idx === activeShowcaseIndex}" data-index="${idx}"></button>
      `).join('')}
    </div>
    <div class="showcase-media" data-aspect="${activeShowcase.portrait ? 'portrait' : 'landscape'}">
      <video playsinline preload="none" aria-labelledby="showcase-title" hidden></video>
      <button class="play-cover" type="button" aria-label="${t(activeShowcase.playLabel) || copy.playLabel}">
        <img width="1000" height="625" loading="lazy" alt="">
        <span class="play-icon" aria-hidden="true"></span>
      </button>
    </div>
    <div class="showcase-copy">
      <h3 id="showcase-title"></h3>
      <p></p>
      <p class="video-status" role="status" hidden></p>
    </div>
  `;
  const tabBtns = showcaseArticle.querySelectorAll('.showcase-tab');
  const player = showcaseArticle.querySelector('video');
  const playCover = showcaseArticle.querySelector('.play-cover');
  const videoStatus = showcaseArticle.querySelector('.video-status');
  tabBtns.forEach((btn, idx) => {
    btn.textContent = t(showcases[idx].tabLabel);
    btn.addEventListener('click', () => {
      if (idx === activeShowcaseIndex) return;
      player.pause();
      activeShowcaseIndex = idx;
      renderExperiments();
    });
  });

  if ('IntersectionObserver' in window) {
    showcaseVideoObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry.isIntersecting && !player.paused) player.pause();
    }, { threshold: 0.05 });
    showcaseVideoObserver.observe(showcaseArticle);
  }
  player.poster = activeShowcase.poster;
  playCover.querySelector('img').src = activeShowcase.poster;
  playCover.querySelector('img').alt = t(activeShowcase.title);
  showcaseArticle.querySelector('h3').textContent = t(activeShowcase.title);
  showcaseArticle.querySelector('.showcase-copy > p').textContent = t(activeShowcase.description);

  playCover.addEventListener('click', () => {
    videoStatus.hidden = true;
    player.replaceChildren();
    const sources = [activeShowcase.videoUrl, activeShowcase.fallbackVideoUrl].filter(Boolean);
    for (const [index, url] of sources.entries()) {
      const source = document.createElement('source');
      source.src = url;
      source.type = 'video/mp4';
      source.addEventListener('error', () => {
        if (index < sources.length - 1) return;
        player.hidden = true;
        playCover.hidden = false;
        videoStatus.textContent = i18n[currentLang].experiments.videoError;
        videoStatus.hidden = false;
        if (document.activeElement === player) playCover.focus({ preventScroll: true });
      }, { once: true });
      player.append(source);
    }
    player.hidden = false;
    player.controls = true;
    playCover.hidden = true;
    player.focus({ preventScroll: true });
    player.load();
    player.play().catch(() => {});
  });

  const experimentList = document.querySelector('#experiment-list');
  const experimentTemplate = document.querySelector('#experiment-template');
  experimentList.replaceChildren();
  for (const experiment of experiments) {
    const card = experimentTemplate.content.cloneNode(true);
    card.querySelector('.experiment-type').textContent = t(experiment.type);
    card.querySelector('h3').textContent = t(experiment.title);
    card.querySelector('.experiment-description').textContent = t(experiment.description);
    card.querySelector('.experiment-link-label').textContent = copy.detailLink;
    if (experiment.url) {
      const link = card.querySelector('.experiment-link');
      link.href = experiment.url;
      link.hidden = false;
    }
    experimentList.append(card);
  }
}

function renderSkillsAndPrompts() {
  const ladEl = document.querySelector('#lad-feature');
  if (ladEl) {
    const f = featuredSkill;
    const guideUrl = currentLang === 'en' ? f.links.guideEn : f.links.guideZh;
    const invokeText = t(f.invokeSample);
    ladEl.innerHTML = `
      <div class="lad-head">
        <div class="lad-title-block">
          <span class="skill-category">${t(f.badge)}</span>
          <h4>${t(f.title)}</h4>
          <p class="lad-motto">${f.motto}</p>
        </div>
        <div class="lad-seal" aria-hidden="true">
          <svg viewBox="0 0 88 88" fill="none">
            <circle cx="44" cy="44" r="39" stroke="currentColor" stroke-width="1" stroke-dasharray="2 4" opacity="0.55"/>
            <circle cx="44" cy="44" r="28" stroke="currentColor" stroke-width="1" opacity="0.8"/>
            <polygon points="44,9 48,40 79,44 48,48 44,79 40,48 9,44 40,40" stroke="currentColor" stroke-width="1" fill="none" opacity="0.72"/>
            <circle cx="44" cy="44" r="4" fill="currentColor"/>
          </svg>
        </div>
      </div>
      <p class="lad-summary">${t(f.summary)}</p>
      <p class="lad-desc">${t(f.description)}</p>
      <div class="lad-pillars">
        ${f.pillars.map(p => `
          <div class="lad-pillar">
            <span class="lad-num">${p.num}</span>
            <h5>${t(p.title)}</h5>
            <p>${t(p.desc)}</p>
          </div>
        `).join('')}
      </div>
      <div class="lad-install">
        <p class="lad-install-note">${t(f.install)}</p>
        <div class="lad-cmd-row">
          <code class="lad-cmd">${invokeText}</code>
          <button type="button" class="btn-secondary lad-copy-btn">${t(f.cta.copyCmd)}</button>
        </div>
      </div>
      <div class="lad-footer">
        <ul class="tags">${f.tags.map(tag => `<li>${tag}</li>`).join('')}</ul>
        <div class="lad-actions">
          <a class="btn-secondary" href="${f.links.github}" target="_blank" rel="noopener noreferrer">${t(f.cta.github)}</a>
          <a class="btn-secondary" href="${guideUrl}" target="_blank" rel="noopener noreferrer">${t(f.cta.guide)}</a>
          <a class="btn-primary" href="${f.links.download}" download="lawrence-art-director-v2.0.0.zip">${t(f.cta.download)}</a>
        </div>
      </div>
    `;
    const copyBtn = ladEl.querySelector('.lad-copy-btn');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(invokeText);
        copyBtn.textContent = t(f.cta.copied);
        setTimeout(() => { copyBtn.textContent = t(f.cta.copyCmd); }, 1800);
      } catch {}
    });
  }

  const skillsGrid = document.querySelector('#skills-grid');
  skillsGrid.replaceChildren();
  for (const skill of skills) {
    const card = document.createElement('article');
    card.className = 'skill-card';
    card.innerHTML = `
      <span class="skill-category"></span>
      <h4></h4>
      <p></p>
      <ul class="tags"></ul>
    `;
    card.querySelector('.skill-category').textContent = t(skill.category);
    card.querySelector('h4').textContent = t(skill.name);
    card.querySelector('p').textContent = t(skill.summary);
    const ul = card.querySelector('.tags');
    for (const tag of skill.tags) {
      const li = document.createElement('li');
      li.textContent = tag;
      ul.append(li);
    }
    skillsGrid.append(card);
  }

  const promptsList = document.querySelector('#prompts-list');
  promptsList.replaceChildren();
  const copyStrings = i18n[currentLang].skillsSection;
  for (const item of prompts) {
    let cardLang = currentLang;
    const card = document.createElement('article');
    card.className = 'prompt-card';
    card.innerHTML = `
      <div class="prompt-header">
        <div class="prompt-meta">
          <h4></h4>
          <p></p>
          <ul class="tags"></ul>
        </div>
        <div class="prompt-controls">
          <div class="prompt-lang-group" role="group" aria-label="Prompt language">
            <button type="button" class="prompt-lang-btn" data-plang="zh">中</button>
            <button type="button" class="prompt-lang-btn" data-plang="en">EN</button>
          </div>
          <button type="button" class="copy-btn"></button>
        </div>
      </div>
      <pre class="prompt-code"><code></code></pre>
    `;
    card.querySelector('h4').textContent = t(item.title);
    card.querySelector('p').textContent = t(item.subtitle);
    const ul = card.querySelector('.tags');
    for (const tag of item.tags) {
      const li = document.createElement('li');
      li.textContent = tag;
      ul.append(li);
    }
    const codeEl = card.querySelector('code');
    const langBtns = card.querySelectorAll('.prompt-lang-btn');
    const copyBtn = card.querySelector('.copy-btn');
    copyBtn.textContent = copyStrings.copy;

    const syncPromptCard = () => {
      codeEl.textContent = item.prompt[cardLang];
      for (const btn of langBtns) {
        btn.setAttribute('aria-pressed', String(btn.dataset.plang === cardLang));
      }
    };
    syncPromptCard();

    for (const btn of langBtns) {
      btn.addEventListener('click', () => {
        cardLang = btn.dataset.plang;
        syncPromptCard();
      });
    }

    let copyTimer;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(item.prompt[cardLang]);
      } catch {
        // Fallback selection copy when clipboard API is restricted
        const area = document.createElement('textarea');
        area.value = item.prompt[cardLang];
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      copyBtn.dataset.copied = 'true';
      copyBtn.textContent = i18n[currentLang].skillsSection.copied;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        delete copyBtn.dataset.copied;
        copyBtn.textContent = i18n[currentLang].skillsSection.copy;
      }, 1600);
    });

    promptsList.append(card);
  }
}

function renderAboutAndContacts() {
  const about = i18n[currentLang].about;
  document.querySelector('#philosophy-lead').textContent = about.lead;
  const bodyEl = document.querySelector('#philosophy-body');
  bodyEl.replaceChildren();
  for (const text of about.paragraphs) {
    const p = document.createElement('p');
    p.textContent = text;
    bodyEl.append(p);
  }
  const mottoEl = document.querySelector('#philosophy-motto');
  mottoEl.innerHTML = `<strong lang="en"></strong><span></span>`;
  mottoEl.querySelector('strong').textContent = about.mottoEn;
  mottoEl.querySelector('span').textContent = about.mottoZh;

  const pillarsEl = document.querySelector('#about-pillars');
  pillarsEl.replaceChildren();
  for (const p of about.pillars) {
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = p.title;
    dd.textContent = p.desc;
    div.append(dt, dd);
    pillarsEl.append(div);
  }

  document.querySelector('#footer-license').textContent = i18n[currentLang].footer.license;
  const contactList = document.querySelector('#contact-links');
  contactList.replaceChildren();
  for (const contact of contacts) {
    const item = document.createElement('li');
    const label = document.createElement(contact.url ? 'a' : 'span');
    label.textContent = t(contact.label);
    if (contact.url) {
      label.href = contact.url;
      const arrow = document.createElement('span');
      arrow.className = 'arrow arrow-external';
      arrow.setAttribute('aria-hidden', 'true');
      label.append(arrow);
      if (!contact.url.startsWith('mailto:')) {
        label.target = '_blank';
        label.rel = 'noopener noreferrer';
      }
    } else {
      const status = document.createElement('span');
      status.className = 'contact-status';
      status.textContent = i18n[currentLang].footer.pending;
      label.append(status);
    }
    item.append(label);
    contactList.append(item);
  }
}

function applyLanguage(lang) {
  currentLang = lang;
  const dict = i18n[lang];
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  langToggle.setAttribute('aria-label', dict.langAria);
  langLabels[0].classList.toggle('is-current', lang === 'zh');
  langLabels[1].classList.toggle('is-current', lang === 'en');

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const keys = el.dataset.i18n.split('.');
    let val = dict;
    for (const k of keys) val = val?.[k];
    if (typeof val === 'string') el.textContent = val;
  }

  document.querySelector('#hero-title').innerHTML = dict.hero.titleHtml;
  const heroSubtitle = document.querySelector('#hero-subtitle');
  heroSubtitle.textContent = dict.hero.subtitle;
  heroSubtitle.lang = lang === 'zh' ? 'en' : 'zh-CN';
  document.querySelector('#hero-desc').textContent = dict.hero.desc;
  document.querySelector('#hero-cta').textContent = dict.hero.cta;
  document.querySelector('#hero-figcaption').textContent = dict.hero.figcaption;

  applyTheme(document.documentElement.dataset.theme);
  renderWorks();
  renderExperiments();
  renderSkillsAndPrompts();
  renderAboutAndContacts();
}

langToggle.addEventListener('click', () => {
  const next = currentLang === 'zh' ? 'en' : 'zh';
  try {
    localStorage.setItem('lawrence-lang', next);
  } catch {}
  applyLanguage(next);
});

applyLanguage(currentLang);
