/**
 * THE MIDNIGHT EXPRESS — Chapter I-Grade Noir Interaction & Evidence System
 * Owns:
 *  - Pull-up Conductor's Log Case File + interactive SVG Red-String Deduction Board
 *  - Saul Bass × Art Deco Act Title Stinger
 *  - ACT I Illuminated Midnight Ticket lantern-watermark dialog
 *  - ACT II 1936 Pullman 3-Wheel Brass Tumbler Lock (0-1-2) + Leica shutter flash
 *  - ACT III 1936 Pullman Vacuum-Tube Wireless (1200 kHz Magic Eye) + Window Breath-Fog Morse
 *  - ACT IV / Loop Personalized Midnight Express Dossier
 */

export const EXPRESS_CLUES = [
  {
    id: 'ticket_watermark',
    act: 'ACT I',
    title: '车票水印',
    note: '零号车厢，密码 0 · 1 · 2。把表针拨回零点。',
  },
  {
    id: 'corridor_mark',
    act: 'ACT II',
    title: '门板上的刻痕',
    note: '门上的刻痕是新的。木屑还在地毯上。',
  },
  {
    id: 'shadow_watcher',
    act: 'ACT II',
    title: '暗处的列车员',
    note: '手电熄灭后，远处有一双眼睛也眨了一下。',
  },
  {
    id: 'wireless_1200',
    act: 'ACT III',
    title: '零点密电',
    note: '列车没有到站记录。零点，按右、左、中回应窗灯。',
  },
  {
    id: 'window_morse',
    act: 'ACT III',
    title: '窗上的电码',
    note: '玻璃上的摩斯码拼出了 MIDNIGHT。',
  },
  {
    id: 'retrograde_echo',
    act: 'ACT III',
    title: '逆行的灯光',
    note: '怀表倒转，河上的灯光沿原路返回。',
  },
  { id:'negative', act:'ACT III', title:'第七号底片', note:'车窗里映出一顶湿漉漉的帽子。可我早把帽子留在站台了。' },
];

const ACT_STINGERS = [
  { roman: 'ACT I', title: 'THE LAST PLATFORM' },
  { roman: 'ACT II', title: 'THE ENDLESS CORRIDOR' },
  { roman: 'ACT III', title: 'BEYOND THE GLASS' },
  { roman: 'ACT IV', title: 'THE LOOP' },
];

export function createNoirInteractions({ audio, cursor, onHint, onPunchTicket, onUnlockCompartment, onReplayLoop, getTelemetry, isScreenshot = false }) {
  const el = (id) => document.getElementById(id);
  const folder = el('case-folder');
  const folderTab = el('case-folder-tab');
  const folderCount = el('case-count');
  const clueGrid = el('clue-grid');
  const stringSvg = el('red-string-svg');
  const stampBtn = el('stamp-deduction-btn');
  const stampMark = el('deduction-stamp');
  const stinger = el('act-stinger');
  const stingerRoman = el('stinger-roman');
  const stingerTitle = el('stinger-title');
  const shutterFlash = el('shutter-flash');
  const breathCanvas = el('breath-fog-layer');

  const ticketDialog = el('ticket-dialog');
  const ticketPaper = el('ticket-lantern-paper');
  const ticketPunchBtn = el('ticket-punch-btn');
  const lockDialog = el('lock-dialog');
  const lockStatus = el('lock-status');
  const lockForceBtn = el('lock-force-btn');
  const radioDialog = el('radio-dialog');
  const radioRange = el('radio-range');
  const radioFreq = el('radio-freq');
  const radioEye = el('magic-eye');
  const radioLog = el('radio-dispatch-text');
  const dossierDialog = el('dossier-dialog');
  const dossierBody = el('dossier-body');

  const found = new Set();
  const strings = []; // Array of [idA, idB]
  let selectedPin = null;
  let stamped = false;
  let folderOpen = false;
  const shownStingers = new Set([0]);
  let stingerTimer = null;

  // Tumbler Lock state (solution: 0 - 1 - 2)
  const lockDigits = [0, 0, 0];
  let lockSolved = false;
  let digits = ['—','—','—'];
  let assist = 0;
  function traceDigit(i){digits[i]=String(i);return digits.join('  ·  ')}

  // Radio state (target: 1200 kHz)
  let radioKhz = 880;
  let radioLocked = false;

  // Breath-Fog Morse canvas state
  const fogCtx = breathCanvas ? breathCanvas.getContext('2d') : null;
  let fogEnergy = 0;
  let fogDiscovered = false;
  let fogStrokes = 0;

  function resizeFog() {
    if (!breathCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    breathCanvas.width = Math.max(2, Math.round(innerWidth * dpr));
    breathCanvas.height = Math.max(2, Math.round(innerHeight * dpr));
    fogCtx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeFog();
  window.addEventListener('resize', resizeFog);

  // --- Case File & Red-String Deduction Board ---
  function renderClues() {
    if (!clueGrid) return;
    clueGrid.innerHTML = '';
    for (const item of EXPRESS_CLUES) {
      const unlocked = found.has(item.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'clue-card' + (unlocked ? ' is-found' : '') + (selectedPin === item.id ? ' is-selected' : '');
      card.dataset.clueId = item.id;
      card.disabled = !unlocked;
      card.innerHTML = `
        <span class="clue-pin" aria-hidden="true"></span>
        <span class="clue-act">${item.act}</span>
        <strong class="clue-title">${unlocked ? item.title : '待查'}</strong>
        <span class="clue-note">${unlocked ? item.note : '尚未取得证物。'}</span>
      `;
      card.addEventListener('click', () => handlePinClick(item.id));
      clueGrid.appendChild(card);
    }
    if (folderCount) folderCount.textContent = `${found.size} / ${EXPRESS_CLUES.length}`;
    if (stampBtn) {
      const ready = !stamped && (strings.length >= 1 || found.size >= 3);
      stampBtn.disabled = !ready;
      stampBtn.textContent = stamped ? '已封存' : '盖章';
    }
    if (stampMark) stampMark.hidden = !stamped;
    requestAnimationFrame(drawStrings);
  }

  function drawStrings() {
    if (!stringSvg || !clueGrid) return;
    const rect = clueGrid.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    stringSvg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    const lines = [];
    for (const [a, b] of strings) {
      const ca = clueGrid.querySelector(`[data-clue-id="${a}"] .clue-pin`);
      const cb = clueGrid.querySelector(`[data-clue-id="${b}"] .clue-pin`);
      if (!ca || !cb) continue;
      const ra = ca.getBoundingClientRect();
      const rb = cb.getBoundingClientRect();
      const x1 = ra.left + ra.width / 2 - rect.left;
      const y1 = ra.top + ra.height / 2 - rect.top;
      const x2 = rb.left + rb.width / 2 - rect.left;
      const y2 = rb.top + rb.height / 2 - rect.top;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5 + Math.min(26, Math.hypot(x2 - x1, y2 - y1) * 0.08);
      lines.push(`<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" />`);
    }
    stringSvg.innerHTML = lines.join('');
  }

  function tieClues(idA, idB) {
    if (!found.has(idA) || !found.has(idB) || idA === idB) return false;
    const exists = strings.some(([a, b]) => (a === idA && b === idB) || (a === idB && b === idA));
    if (exists) return false;
    strings.push([idA, idB]);
    audio.playBrassClick(1.15);
    renderClues();
    onHint?.('两份证据已连线。', 2.8);
    return true;
  }

  function handlePinClick(id) {
    if (!found.has(id)) return;
    if (!selectedPin) {
      selectedPin = id;
      audio.playBrassClick(0.95);
      renderClues();
      return;
    }
    if (selectedPin === id) {
      selectedPin = null;
      renderClues();
      return;
    }
    tieClues(selectedPin, id);
    selectedPin = null;
    renderClues();
  }

  function addClue(id, whisperText = '') {
    if (found.has(id)) return false;
    found.add(id);
    audio.playClueChime();
    folderTab?.classList.remove('is-pulse');
    void folderTab?.offsetWidth;
    folderTab?.classList.add('is-pulse');
    renderClues();
    if (whisperText) onHint?.(whisperText, 4.2);
    return true;
  }

  function setFolderOpen(open) {
    if (folderOpen === Boolean(open)) return;
    folderOpen = Boolean(open);
    folder?.classList.toggle('is-open', folderOpen);
    folderTab?.setAttribute('aria-expanded', String(folderOpen));
    if (folderOpen) {
      audio.playBrassClick(0.82);
      setTimeout(drawStrings, 220);
    }
  }

  folderTab?.addEventListener('click', () => setFolderOpen(!folderOpen));
  el('case-close-btn')?.addEventListener('click', () => setFolderOpen(false));
  stampBtn?.addEventListener('click', () => stampDeduction());

  function stampDeduction() {
    if (stamped) return false;
    stamped = true;
    audio.playStampThud();
    renderClues();
    onHint?.('推理已封存。', 4.5);
    return true;
  }

  // --- Saul Bass × Art Deco Act Title Stinger ---
  function triggerActStinger(actIdx) {
    if (isScreenshot || !stinger || shownStingers.has(actIdx)) return;
    const spec = ACT_STINGERS[actIdx];
    if (!spec) return;
    shownStingers.add(actIdx);
    clearTimeout(stingerTimer);
    stingerRoman.textContent = spec.roman;
    stingerTitle.textContent = spec.title;
    stinger.hidden = false;
    stinger.classList.remove('is-active');
    void stinger.offsetWidth;
    stinger.classList.add('is-active');
    stingerTimer = setTimeout(() => {
      stinger.classList.remove('is-active');
      setTimeout(() => { stinger.hidden = true; }, 520);
    }, 1750);
  }

  // --- ACT I: Tactile Illuminated Midnight Ticket Dialog ---
  let ticketWatermarkFound = false;
  function updateTicketLamp(nx, ny) {
    if (!ticketPaper) return;
    ticketPaper.style.setProperty('--lx', `${(nx * 100).toFixed(1)}%`);
    ticketPaper.style.setProperty('--ly', `${(ny * 100).toFixed(1)}%`);
    const distCenter = Math.hypot(nx - 0.5, ny - 0.52);
    const reveal = Math.max(0, Math.min(1, 1 - distCenter * 2.1));
    ticketPaper.style.setProperty('--wm', reveal.toFixed(3));
    if (reveal > 0.52 && !ticketWatermarkFound) {
      ticketWatermarkFound = true;
      ticketPaper.classList.add('is-revealed');
      addClue('ticket_watermark', '水印显现　·　零号车厢　0 · 1 · 2');
    }
  }
  ticketPaper?.addEventListener('pointermove', (e) => {
    const r = ticketPaper.getBoundingClientRect();
    updateTicketLamp((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  ticketPaper?.addEventListener('pointerdown', (e) => {
    const r = ticketPaper.getBoundingClientRect();
    updateTicketLamp((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  ticketPunchBtn?.addEventListener('click', () => {
    ticketDialog?.close();
    audio.playBrassClick(1.25);
    onPunchTicket?.();
  });

  function openTicketDialog() {
    if (!ticketDialog || ticketDialog.open) return false;
    setFolderOpen(false);
    audio.playBrassClick(0.92);
    ticketDialog.showModal();
    return true;
  }

  // --- ACT II: 1936 Pullman 3-Wheel Brass Tumbler Lock (0 - 1 - 2) ---
  function renderLockWheels() {
    if (!lockDialog) return;
    lockDialog.querySelectorAll('.tumbler-val').forEach((node, i) => {
      node.textContent = String(lockDigits[i]);
    });
    const matched = lockDigits[0] === 0 && lockDigits[1] === 1 && lockDigits[2] === 2;
    if (lockStatus) {
      lockStatus.textContent = matched
        ? '锁开了。'
        : ticketWatermarkFound ? '车票水印　0 · 1 · 2' : '手电拓印　'+digits.join(' · ')+'　｜　检查长廊左墙';
    }
    if (matched && !lockSolved) {
      lockSolved = true;
      audio.playDoorHinge(true);
      setTimeout(() => {
        if (!lockSolved) return;
        if (lockDialog.open) lockDialog.close();
        onUnlockCompartment?.();
      }, 420);
    }
  }
  lockDialog?.querySelectorAll('[data-wheel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.wheel);
      const step = Number(btn.dataset.step);
      lockDigits[idx] = (lockDigits[idx] + step + 10) % 10;
      audio.playBrassClick(0.92 + lockDigits[idx] * 0.04);
      renderLockWheels();
    });
  });
  lockForceBtn?.addEventListener('click', () => {
    traceDigit(assist++ % 3);
    audio.playBrassClick(1.1);
    renderLockWheels();
  });

  function openLockDialog() {
    if (lockSolved) { onUnlockCompartment?.(); return true; }
    if (!lockDialog || lockDialog.open) return false;
    setFolderOpen(false);
    audio.playBrassClick(0.88);
    renderLockWheels();
    lockDialog.showModal();
    return true;
  }

  // --- ACT II: 1936 Leica Shutter Flash ---
  function fireLeicaShutter() {
    audio.playCameraShutter();
    if (shutterFlash) {
      shutterFlash.classList.remove('is-firing');
      void shutterFlash.offsetWidth;
      shutterFlash.classList.add('is-firing');
    }
    cursor?.spawnRipple(innerWidth * 0.5, innerHeight * 0.5, 'crimson');
    addClue('corridor_mark', '门板上的刻痕已存入手记。');
  }

  // --- ACT III: 1936 Pullman Vacuum-Tube Train Wireless (1200 kHz Magic Eye) ---
  function tuneRadio(khz, silent = false) {
    radioKhz = Math.max(540, Math.min(1600, Math.round(khz)));
    if (radioRange) radioRange.value = String(radioKhz);
    if (radioFreq) radioFreq.textContent = `${radioKhz} kHz`;
    const dist = Math.abs(radioKhz - 1200);
    const lock = Math.max(0, 1 - dist / 140);
    if (radioEye) {
      radioEye.style.setProperty('--eye-lock', lock.toFixed(3));
      radioEye.classList.toggle('is-locked', dist <= 18);
    }
    if (dist <= 18) {
      if (radioLog) {
        radioLog.textContent = '中央车站密电　/　列车于零点发车，无到站记录。把怀表拨回 00:00，按右、左、中回应窗灯。';
      }
      if (!radioLocked) {
        radioLocked = true;
        if (!silent) [2,0,1].forEach((n,i)=>audio.playSignal(n,i*.48));
        addClue('wireless_1200', '中央车站密电已收入手记。');
      }
    } else {
      if (radioLog) {
        radioLog.textContent = dist < 95
          ? '杂音退去了。再微调一点。'
          : '高架桥间只有杂音。试试正午的四位数。';
      }
      if (!silent) audio.playRadioSweep(false);
    }
  }
  radioRange?.addEventListener('input', (e) => tuneRadio(Number(e.target.value), false));
  el('radio-lock-btn')?.addEventListener('click', () => {
    if (radioLocked) { tuneRadio(1200,true); [2,0,1].forEach((n,i)=>audio.playSignal(n,i*.48)); }
    else radioLog.textContent='尚未截获电讯。把指针移向 1200 kHz。';
  });

  function openRadioDialog() {
    if (!radioDialog || radioDialog.open) return false;
    setFolderOpen(false);
    audio.playBrassClick(0.95);
    tuneRadio(radioKhz, true);
    radioDialog.showModal();
    return true;
  }

  let fogMorsePainted = false;

  // --- ACT III: Panoramic Window Breath-Fog Morse Condensation ---
  function paintBreathFog(x, y) {
    if (!fogCtx || isScreenshot) return;
    const w = innerWidth;
    const h = innerHeight;
    // Confine breath condensation strictly inside the cold panoramic glass window opening
    if (x < w * 0.22 || x > w * 0.78 || y < h * 0.22 || y > h * 0.66) return;
    fogEnergy = Math.min(1, fogEnergy + 0.14);
    fogStrokes++;
    const grad = fogCtx.createRadialGradient(x, y, 6, x, y, 56);
    grad.addColorStop(0, 'rgba(208, 220, 236, 0.16)');
    grad.addColorStop(0.6, 'rgba(176, 192, 214, 0.07)');
    grad.addColorStop(1, 'rgba(176, 192, 214, 0)');
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(x, y, 56, 0, Math.PI * 2);
    fogCtx.fill();

    // Paint delicate etched frost Morse ONCE (never stacked solid white!) inside the upper glass band
    if (fogStrokes >= 7 && !fogMorsePainted) {
      fogMorsePainted = true;
      fogCtx.save();
      fogCtx.font = '400 ' + Math.min(15, w / 58) + 'px Cinzel, Georgia, serif';
      fogCtx.letterSpacing = '0.22em';
      fogCtx.textAlign = 'center';
      fogCtx.shadowColor = 'rgba(210, 224, 240, 0.55)';
      fogCtx.shadowBlur = 7;
      fogCtx.fillStyle = 'rgba(232, 224, 208, 0.42)';
      fogCtx.fillText('-- .. -.. -. .. --. .... -  ·  00:00', w * 0.50, h * 0.34);
      fogCtx.restore();
      if (!fogDiscovered) {
        fogDiscovered = true;
        addClue('window_morse', '玻璃上显出一串电码　·　零点。');
      }
    }
  }

  function update(dt, actIdx, hideFog = false) {
    if (!fogCtx || !breathCanvas) return;
    if (actIdx !== 2 || hideFog) {
      if (fogEnergy > 0 || fogMorsePainted) {
        fogCtx.clearRect(0, 0, innerWidth, innerHeight);
        fogEnergy = 0;
        fogStrokes = 0;
        fogMorsePainted = false;
      }
      breathCanvas.style.opacity = '0';
      return;
    }
    if (fogEnergy > 0.005) {
      fogEnergy = Math.max(0, fogEnergy - dt * 0.22);
      breathCanvas.style.opacity = String(Math.min(1, fogEnergy * 1.15));
      if (fogEnergy <= 0.01) {
        fogCtx.clearRect(0, 0, innerWidth, innerHeight);
        fogEnergy = 0;
        fogStrokes = 0;
        fogMorsePainted = false;
      }
    } else {
      breathCanvas.style.opacity = '0';
    }
  }

  // --- ACT IV / Loop: Personalized Closing Dossier Dialog ---
  function openDossierDialog() {
    if (!dossierDialog || dossierDialog.open) return false;
    setFolderOpen(false);
    audio.playBrassClick(0.90);
    const stats = getTelemetry?.() || {};
    if (dossierBody) {
      el('save-print').hidden = !found.has('negative');
      const verdict = found.has('negative')
        ? (stats.loops ? '结案 · 失踪乘客　｜　我在站台捡到自己的帽子。翻过底片，背面是我的笔迹：下一班，别上车。' : '第七号底片　｜　我独自坐在窗前。那是谁的背影？')
        : stats.loops ? (found.has('wireless_1200') ? '未破的密电　｜　车站再一次呼叫我。零点，还有三盏灯等我回应。' : '悬案　｜　脚印从空车厢一路走到我脚下。车票上，多了一个孔。')
        : stamped
        ? '卷宗已封存　·　列车从未离开零点'
        : found.size >= 4
          ? '时间循环已确认。还有一张底片没有冲洗。'
          : '悬案　·　回零号车厢检查电台与怀表。';
      dossierBody.innerHTML = `
        <div class="dossier-row"><span>已收集证据</span><strong>${found.size} / ${EXPRESS_CLUES.length}</strong></div>
        <div class="dossier-row"><span>推理连线</span><strong>${strings.length}</strong></div>
        <div class="dossier-row"><span>闪电次数</span><strong>${stats.lightningCount ?? 0}</strong></div>
        <div class="dossier-row"><span>时间倍率</span><strong>${(stats.minScale ?? 1).toFixed(1)}× to ${(stats.maxScale ?? 1).toFixed(1)}×</strong></div>
        <div class="dossier-row"><span>已循环</span><strong>${stats.loops ?? 0}</strong></div>
        <div class="dossier-verdict">${verdict}</div>
      `;
    }
    dossierDialog.showModal();
    return true;
  }

  // Backdrop click & close buttons for all native <dialog> modals
  for (const dlg of [ticketDialog, lockDialog, radioDialog, dossierDialog]) {
    if (!dlg) continue;
    dlg.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dlg.close());
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  }

  el('finale-dossier-btn')?.addEventListener('click', openDossierDialog);
  el('finale-replay-btn')?.addEventListener('click', () => onReplayLoop?.());

  function reset() {
    found.clear();
    strings.length = 0;
    selectedPin = null;
    stamped = false;
    ticketWatermarkFound = false;
    lockSolved = false;
    assist=0; digits.fill('—');
    lockDigits[0] = lockDigits[1] = lockDigits[2] = 0;
    radioKhz = 880;
    radioLocked = false;
    fogDiscovered = false;
    fogStrokes = 0;
    fogEnergy = 0;
    fogCtx?.clearRect(0, 0, innerWidth, innerHeight);
    ticketPaper?.classList.remove('is-revealed');
    shownStingers.clear();
    shownStingers.add(0);
    setFolderOpen(false);
    for (const dlg of [ticketDialog, lockDialog, radioDialog, dossierDialog]) {
      if (dlg?.open) dlg.close();
    }
    renderClues();
  }

  renderClues();

  return {
    addClue,
    tieClues,
    stampDeduction,
    setFolderOpen,
    triggerActStinger,
    openTicketDialog,
    openLockDialog,
    openRadioDialog,
    openDossierDialog,
    tuneRadio,
    fireLeicaShutter,
    paintBreathFog,
    update,
    reset,
    traceDigit,
    solveLock() {
      lockDigits[0] = 0; lockDigits[1] = 1; lockDigits[2] = 2;
      renderLockWheels();
      return true;
    },
    revealTicketWatermark() {
      updateTicketLamp(0.50, 0.52);
      return ticketWatermarkFound;
    },
    setVisible(show) {
      if (!folder) return;
      folder.inert = !show;
      folder.classList.toggle('is-visible', show);
      if (!show) setFolderOpen(false);
    },
    get isAnyDialogOpen() {
      return Boolean(ticketDialog?.open || lockDialog?.open || radioDialog?.open || dossierDialog?.open);
    },
    get state() {
      return {
        cluesFound: found.size,
        clues: [...found],
        stringsCount: strings.length,
        stamped,
        folderOpen,
        lockSolved,
        radioKhz,
        radioLocked,
        fogDiscovered,
      };
    },
  };
}
