import { contacts, experiments, i18n, prompts, showcase, skills, works } from './data/works.js';

let currentLang = 'zh';
try {
  if (localStorage.getItem('lawrence-lang') === 'en') currentLang = 'en';
} catch {}

const t = (val) => (val && typeof val === 'object' && ('zh' in val || 'en' in val) ? (val[currentLang] ?? val.zh) : val);

const themeToggle = document.querySelector('.theme-toggle');
const themeLabel = document.querySelector('#theme-label');
const themeColor = document.querySelector('meta[name="theme-color"]');
const langToggle = document.querySelector('#lang-toggle');

function applyTheme(theme) {
  const dark = theme === 'dark';
  const copy = i18n[currentLang].theme;
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', dark ? copy.ariaLight : copy.ariaDark);
  themeLabel.textContent = dark ? copy.dark : copy.light;
  themeColor.content = dark ? '#0e1116' : '#ffffff';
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

async function loadPreview() {
  previewRequest?.abort();
  const request = new AbortController();
  previewRequest = request;
  previewFrame.replaceChildren();
  const copy = i18n[currentLang].modal;
  previewState('loading', copy.loading);

  const timeout = setTimeout(() => request.abort(), 6500);
  try {
    const response = await fetch(activeWork.previewUrl, {
      mode: 'no-cors',
      credentials: 'omit',
      signal: request.signal,
    });
    if (!response.ok && response.type !== 'opaque') throw new Error('Preview unavailable');
    if (request !== previewRequest || !dialog.open) return;

    const frame = document.createElement('iframe');
    frame.title = t(activeWork.title);
    frame.allow = 'fullscreen';
    frame.referrerPolicy = 'no-referrer';
    frame.addEventListener('load', () => {
      if (request !== previewRequest || !dialog.open) return;
      clearTimeout(timeout);
      previewState('loaded');
    }, { once: true });
    request.signal.addEventListener('abort', () => {
      if (request !== previewRequest || !dialog.open) return;
      frame.remove();
      previewState('fallback', copy.timeout);
    }, { once: true });
    frame.src = activeWork.previewUrl;
    previewFrame.append(frame);
  } catch {
    clearTimeout(timeout);
    if (request === previewRequest && dialog.open) {
      previewState('fallback', copy.unavailable);
    }
  }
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
  previewTrigger?.focus({ preventScroll: true });
});

function renderWorks() {
  const worksGrid = document.querySelector('#works-grid');
  const workTemplate = document.querySelector('#work-template');
  worksGrid.replaceChildren();
  for (const work of works) {
    const card = workTemplate.content.cloneNode(true);
    const image = card.querySelector('img');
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
    card.querySelector('.work-preview-label').textContent = label;
    button.setAttribute('aria-label', `${label} ${t(work.title)}`);
    button.addEventListener('click', () => openPreview(work, button));
    worksGrid.append(card);
  }
}

function renderExperiments() {
  const showcaseArticle = document.querySelector('#showcase');
  const copy = i18n[currentLang].experiments;
  showcaseArticle.innerHTML = `
    <div class="showcase-media">
      <video playsinline preload="none" aria-labelledby="showcase-title" hidden></video>
      <button class="play-cover" type="button" aria-label="${copy.playLabel}">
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
  const player = showcaseArticle.querySelector('video');
  const playCover = showcaseArticle.querySelector('.play-cover');
  const videoStatus = showcaseArticle.querySelector('.video-status');
  player.poster = showcase.poster;
  playCover.querySelector('img').src = showcase.poster;
  showcaseArticle.querySelector('h3').textContent = t(showcase.title);
  showcaseArticle.querySelector('.showcase-copy > p').textContent = t(showcase.description);

  playCover.addEventListener('click', () => {
    videoStatus.hidden = true;
    player.replaceChildren();
    const sources = [showcase.videoUrl, showcase.fallbackVideoUrl].filter(Boolean);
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

let audioCtx;
const GUZHENG_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0];

function pluckGuzhengNote(freq) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 1.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.5);
    osc2.stop(now + 1.5);
  } catch {}
}

function renderAboutAndContacts() {
  const about = i18n[currentLang].about;
  document.querySelector('#about-bio').textContent = about.bio;

  const personasEl = document.querySelector('#about-personas');
  personasEl.replaceChildren();
  for (const p of about.personas) {
    const card = document.createElement('div');
    card.className = 'persona-card';
    card.innerHTML = '<span class="persona-badge"></span><h3></h3><p></p>';
    card.querySelector('.persona-badge').textContent = p.badge;
    card.querySelector('h3').textContent = p.title;
    card.querySelector('p').textContent = p.desc;
    personasEl.append(card);
  }

  document.querySelector('#duality-title').textContent = about.signature.title;
  document.querySelector('#duality-hint').textContent = about.signature.hint;
  document.querySelector('#arc-label').textContent = about.signature.arcLabel;

  const stringsEl = document.querySelector('#guzheng-strings');
  stringsEl.replaceChildren();
  about.signature.notes.forEach((noteLabel, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'guzheng-string';
    btn.innerHTML = '<span class="string-wire" aria-hidden="true"></span><span class="string-note"></span>';
    btn.querySelector('.string-note').textContent = noteLabel;
    const triggerPluck = () => {
      pluckGuzhengNote(GUZHENG_FREQS[idx]);
      btn.classList.remove('is-plucked');
      void btn.offsetWidth;
      btn.classList.add('is-plucked');
    };
    btn.addEventListener('click', triggerPluck);
    btn.addEventListener('pointerenter', (e) => {
      if (e.buttons === 1) triggerPluck();
    });
    stringsEl.append(btn);
  });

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
  langToggle.textContent = dict.langToggle;
  langToggle.setAttribute('aria-label', dict.langAria);

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const keys = el.dataset.i18n.split('.');
    let val = dict;
    for (const k of keys) val = val?.[k];
    if (typeof val === 'string') el.textContent = val;
  }

  document.querySelector('#hero-title').innerHTML = dict.hero.titleHtml;
  document.querySelector('#hero-subtitle').textContent = dict.hero.subtitle;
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

const arcReactorBtn = document.querySelector('#arc-reactor-btn');
arcReactorBtn?.addEventListener('click', () => {
  arcReactorBtn.classList.remove('is-pulsing');
  void arcReactorBtn.offsetWidth;
  arcReactorBtn.classList.add('is-pulsing');
  setTimeout(() => arcReactorBtn.classList.remove('is-pulsing'), 450);
  const stringBtns = [...document.querySelectorAll('.guzheng-string')];
  stringBtns.forEach((btn, idx) => {
    setTimeout(() => btn.click(), idx * 95);
  });
});

applyLanguage(currentLang);
