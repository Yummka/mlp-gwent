const WEATHER_MAP = { melee: "frost", ranged: "fog", siege: "rain" };
const WEATHER_NAMES = { frost: "Мороз (ближний)", fog: "Мгла (луки)", rain: "Ливень (осада)" };

let state = null;
let selectedCardUid = null;
let matchCounter = 0;
let toastTimer = null;
let tutorialActive = false;
let tutorialIndex = 0;
let tutorialFromMenu = false;
let botThinking = false;
let botTimerId = null;

let selectedDifficulty = "medium";
const DIFFICULTY_META = {
  easy:   { icon: "🟢", name: "Лёгкий" },
  medium: { icon: "🟡", name: "Средний" },
  pro:    { icon: "🔴", name: "Профи" }
};

function isOnline() {
  return typeof OnlineClient !== "undefined" && OnlineClient.isActive();
}

const TUTORIAL_STEPS = [
  {
    selector: ".hand-row",
    title: "Твоя рука",
    text: "Здесь лежат твои карты на всю партию. Нажми ЛКМ на карту — подсветится место, куда её можно положить. Нажми ПКМ (или зажми палец на телефоне), чтобы открыть карту крупно и прочитать её способность!",
    pos: "above"
  },
  {
    selector: ".row-player-melee",
    title: "Три ряда боя",
    text: "Каждый отряд идёт в свой ряд: мечи (ближний бой), луки (дальнобойный) или катапульта (осадный). Карты с «Проворством» (меч+лук) можно класть и в ближний, и в дальнобойный ряд!",
    pos: "above"
  },
  {
    selector: "#score-player-melee",
    title: "Сила в солнышках",
    text: "В солнышке слева показывается сила каждого ряда, а в круглом значке слева на панели — твоя общая сумма. Кто наберёт больше очков, когда оба спасуют — тот заберёт раунд!",
    pos: "right"
  },
  {
    selector: ".row-player-melee .horn-slot-badge",
    title: "Слот рога (×2)",
    text: "Кружки с рожком слева — место для усиления ряда. Сыграй «Звуковую радугу» (или поставь отряд-рог вроде Винил Скрэтч/Октавии), и сила всех обычных карт в этом ряду удвоится!",
    pos: "right"
  },
  {
    selector: "#weather-slot",
    title: "Погода",
    text: "Сюда ставятся карты погоды (Мороз, Туман, Ливень). Они снижают силу всех обычных карт в соответствующем ряду до 1 — и у тебя, и у соперника! Герои от погоды защищены, а «Ясное небо» убирает всё.",
    pos: "right"
  },
  {
    selector: "#player-leader",
    title: "Лидер и жизни",
    text: "Нажми на карту Лидера, чтобы применить её особую способность (1 раз за матч). Над ним — твои 2 кристалла жизней: проиграла раунд — потеряла кристалл. Потеряешь оба — матч окончен.",
    pos: "right"
  },
  {
    selector: "#pass-btn",
    title: "Кнопка ПАС",
    text: "Осторожно: ПАС действует до конца ВСЕГО раунда! После него ты больше не можешь ходить в этом раунде, а соперник может докидывать карты. Иногда выгодно специально спасовать и сохранить сильные карты на следующий раунд!",
    pos: "right"
  },
  {
    selector: ".pile-player-grave",
    title: "Колода и сброс",
    text: "Справа видны остаток колоды и твой сброс. Нажми на сброс, чтобы посмотреть ушедшие карты — это очень помогает перед игрой Медиком или способностью Каденс!",
    pos: "left"
  },
  {
    selector: null,
    title: "Хитрости Гвинта",
    text: "Шпионы (глаз) кладутся на поле врага, зато дают тебе +2 карты! А обычная «Казнь» сжигает самую сильную не-геройскую карту на ВСЁМ столе — включая твои! Удачной игры! ✨",
    pos: "center"
  }
];

function openTutorial(fromMenu = false) {
  tutorialActive = true;
  tutorialFromMenu = fromMenu;
  tutorialIndex = 0;

  if (!state) {
    initGame("equestria", "swarm", true);
  }
  document.getElementById("modal").classList.add("hidden");
  document.getElementById("tutorial-overlay").classList.remove("hidden");
  renderTutorialStep();
}

function renderTutorialStep() {
  const step = TUTORIAL_STEPS[tutorialIndex];
  const spot = document.getElementById("tutorial-spot");
  const backdrop = document.getElementById("tutorial-backdrop");
  const box = document.getElementById("tutorial-box");

  document.getElementById("tutorial-step-count").textContent = `Шаг ${tutorialIndex + 1} / ${TUTORIAL_STEPS.length}`;
  document.getElementById("tutorial-title").textContent = step.title;
  document.getElementById("tutorial-text").textContent = step.text;
  document.getElementById("tut-prev").disabled = tutorialIndex === 0;
  document.getElementById("tut-next").textContent = tutorialIndex === TUTORIAL_STEPS.length - 1
    ? (tutorialFromMenu ? "Выбрать фракцию! 🎮" : "Понятно! ✨")
    : "Далее →";

  const targetEl = step.selector ? document.querySelector(step.selector) : null;
  const bw = Math.min(350, window.innerWidth * 0.9);
  const bh = box.offsetHeight || 190;

  if (!targetEl) {
    spot.classList.add("hidden");
    backdrop.classList.add("dimmed");
    box.style.left = `${Math.max(12, (window.innerWidth - bw) / 2)}px`;
    box.style.top = `${Math.max(12, (window.innerHeight - bh) / 2)}px`;
    return;
  }

  backdrop.classList.remove("dimmed");
  spot.classList.remove("hidden");

  const r = targetEl.getBoundingClientRect();
  const pad = 6;
  spot.style.left = `${r.left - pad}px`;
  spot.style.top = `${r.top - pad}px`;
  spot.style.width = `${r.width + pad * 2}px`;
  spot.style.height = `${r.height + pad * 2}px`;

  let left = r.left + r.width / 2 - bw / 2;
  let top = r.top - bh - 16;

  if (step.pos === "right") {
    left = r.right + 16;
    top = r.top + r.height / 2 - bh / 2;
  } else if (step.pos === "left") {
    left = r.left - bw - 16;
    top = r.top + r.height / 2 - bh / 2;
  } else if (step.pos === "below") {
    top = r.bottom + 16;
  }

  left = Math.max(12, Math.min(left, window.innerWidth - bw - 12));
  top = Math.max(12, Math.min(top, window.innerHeight - bh - 12));

  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
}

function closeTutorial() {
  tutorialActive = false;
  document.getElementById("tutorial-overlay").classList.add("hidden");
  if (tutorialFromMenu) {
    tutorialFromMenu = false;
    state = null;
    openFactionModal();
  } else if (!isOnline() && state && state.turn === "bot" && !state.isResolving) {
    scheduleBotTurn();
  }
}

document.getElementById("tut-prev").addEventListener("click", () => {
  if (tutorialIndex > 0) {
    tutorialIndex -= 1;
    renderTutorialStep();
  }
});

document.getElementById("tut-next").addEventListener("click", () => {
  if (tutorialIndex < TUTORIAL_STEPS.length - 1) {
    tutorialIndex += 1;
    renderTutorialStep();
  } else {
    closeTutorial();
  }
});

document.getElementById("tut-skip").addEventListener("click", closeTutorial);
window.addEventListener("resize", () => {
  if (tutorialActive) renderTutorialStep();
});

// Первый клик запускает музыку и запрещает выделение на телефоне
document.addEventListener("pointerdown", () => SoundManager.tryStartMusic(), { once: true });
document.addEventListener("selectstart", (e) => {
  if (e.target && e.target.tagName === "INPUT") return;
  e.preventDefault();
});

// Мини-кнопки справа в центре
document.getElementById("btn-music").addEventListener("click", (e) => {
  const on = SoundManager.toggleMusic();
  e.target.classList.toggle("off", !on);
});

document.getElementById("btn-sfx").addEventListener("click", (e) => {
  const on = SoundManager.toggleSfx();
  e.target.classList.toggle("off", !on);
});

document.getElementById("btn-log").addEventListener("click", openLogModal);

const fsBtn = document.getElementById("btn-fullscreen");
fsBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
});

document.addEventListener("fullscreenchange", () => {
  fsBtn.textContent = document.fullscreenElement ? "✖" : "⛶";
});

// Закрытие крупного просмотра карты (клик или Esc)
let previewOpenedAt = 0;
const previewOverlay = document.getElementById("card-preview-overlay");
previewOverlay.addEventListener("click", () => {
  if (Date.now() - previewOpenedAt < 350) return;
  previewOverlay.classList.add("hidden");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!previewOverlay.classList.contains("hidden")) {
      previewOverlay.classList.add("hidden");
    } else if (tutorialActive) {
      closeTutorial();
    }
  }
});

function buildCardInnerHtml(card, displayedPower, powerClass) {
  if (card.isLeader) {
    const artHtml = card.img ? `<div class="card-art"><img src="${card.img}" alt="" style="object-position:center top"></div>` : `<div class="card-art"></div>`;
    const quoteHtml = card.quote ? `<div class="card-quote">${card.quote}</div>` : "";
    return `
      ${artHtml}
      <img class="card-ribbon" src="ui/ribbon_${card.faction}.png" alt="" onerror="this.style.display='none'">
      <div class="card-nameplate"><span class="card-name-text">${card.name}</span>${quoteHtml}</div>
    `;
  }
  const isHero = card.ability === "hero";
  const isSpecial = !!card.type;
  const hasRibbon = !isSpecial && card.faction && card.faction !== "neutral";

  const artHtml = card.img
    ? `<div class="card-art"><img src="${card.img}" alt="" style="object-position:${card.artPos || 'center top'}"></div>`
    : `<div class="card-art"></div>`;

  const ribbonHtml = hasRibbon
    ? `<img class="card-ribbon" src="ui/ribbon_${card.faction}.png" alt="" onerror="this.style.display='none'">`
    : "";

  let topBadgeHtml = "";
  if (isSpecial) {
    const spName = card.weatherType || card.type;
    topBadgeHtml = `
      <div class="card-special-badge">
        <img class="badge-bg" src="ui/circle_gold.png" alt="">
        <img class="badge-icon" src="ui/sp_${spName}.png" alt="" onerror="this.style.display='none'">
      </div>
    `;
  } else {
    const powerBg = isHero ? "ui/power_hero.png" : "ui/power_normal.png";
    topBadgeHtml = `
      <div class="card-power-badge ${isHero ? "is-hero" : ""}">
        <img class="power-bg" src="${powerBg}" alt="">
        <span class="card-power-num ${powerClass}">${displayedPower}</span>
      </div>
    `;
  }

  const rowHtml = !isSpecial && card.row
    ? `<div class="card-circle-badge badge-row">
         <img class="badge-bg" src="ui/circle_gold.png" alt="">
         <img class="badge-icon" src="ui/row_${card.row}.png" alt="" onerror="this.style.display='none'">
       </div>`
    : "";

  const abHtml = !isSpecial && card.ability && card.ability !== "hero"
    ? `<div class="card-circle-badge badge-ab">
         <img class="badge-bg" src="ui/circle_gold.png" alt="">
         <img class="badge-icon" src="ui/ab_${card.ability}.png" alt="" onerror="this.style.display='none'">
       </div>`
    : "";

  const quoteHtml = card.quote
    ? `<div class="card-quote">${card.quote}</div>`
    : "";

  return `
    ${artHtml}
    ${ribbonHtml}
    ${topBadgeHtml}
    ${rowHtml}
    ${abHtml}
    <div class="card-nameplate">
      <span class="card-name-text">${card.name}</span>
      ${quoteHtml}
    </div>
  `;
}

function openBigCardPreview(card, currentPower) {
  previewOpenedAt = Date.now();
  hideCardTooltip();
  const powerVal = currentPower !== undefined ? currentPower : card.power;
  const pClass = powerVal > card.power ? "buffed" : powerVal < card.power ? "debuffed" : "";

  const big = document.getElementById("big-card");
  big.className = `big-card f-${card.faction || "neutral"}`;
  if (card.type) big.classList.add("special");
  big.innerHTML = buildCardInnerHtml(card, powerVal, pClass);

  const oldBox = document.getElementById("big-card-desc-box");
  if (oldBox) oldBox.remove();

  const rowBadge =
    card.isLeader ? "👑 Лидер фракции" :
    card.row === "melee" ? "⚔️ Ближний бой" :
    card.row === "ranged" ? "🏹 Дальнобойный ряд" :
    card.row === "siege" ? "🏰 Осадный ряд" :
    card.row === "agile" ? "⚔️🏹 Ближний или Луки" : "✨ Спецкарта";

  const baseNote = (!card.type && !card.isLeader && powerVal !== card.power) ? ` • базовая сила: ${card.power}` : "";

  const descBox = document.createElement("div");
  descBox.id = "big-card-desc-box";
  descBox.className = "big-card-desc-box";
  descBox.innerHTML = `
    <strong>${rowBadge}${card.label ? " • " + card.label : ""}${baseNote}</strong>
    <p>${card.desc || "Надёжный боец без особых эффектов."}</p>
  `;
  descBox.onclick = (e) => e.stopPropagation();

  big.after(descBox);
  big.onclick = (e) => e.stopPropagation();
  previewOverlay.classList.remove("hidden");
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function showToast(text, sticky = false) {
  const el = document.getElementById("toast-banner");
  el.textContent = text;
  el.classList.remove("hidden-toast");
  if (toastTimer) clearTimeout(toastTimer);
  if (!sticky) {
    toastTimer = setTimeout(() => {
      el.classList.add("hidden-toast");
    }, 2800);
  }
}

function triggerClearSkyFx() {
  const el = document.getElementById("clear-sky-fx");
  if (!el) return;
  el.classList.remove("active");
  void el.offsetWidth;
  el.classList.add("active");
}

function triggerRainboomFx(owner, rowName) {
  const rowEl = document.querySelector(`.battle-row[data-owner="${owner}"][data-row="${rowName}"]`);
  if (!rowEl) return;
  const r = rowEl.getBoundingClientRect();

  const fx = document.createElement("div");
  fx.className = "rainboom-fx";
  fx.style.left = `${r.left + r.width * 0.56}px`;
  fx.style.top = `${r.top + r.height * 0.5}px`;
  fx.innerHTML = `
    <div class="rainboom-streak"></div>
    <div class="rainboom-flash"></div>
    <div class="rainboom-ring"></div>
    <div class="rainboom-ring r2"></div>
  `;
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 1150);
}

function triggerSpySmokeAtRect(rect) {
  if (!rect) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  for (let i = 0; i < 11; i++) {
    const puff = document.createElement("div");
    puff.className = "smoke-puff";
    const size = 26 + Math.random() * 34;
    puff.style.width = `${size}px`;
    puff.style.height = `${size}px`;
    puff.style.left = `${cx - size / 2}px`;
    puff.style.top = `${cy - size / 2}px`;
    document.body.appendChild(puff);

    const angle = (Math.PI * 2 * i) / 11 + (Math.random() - 0.5) * 0.5;
    const dist = 28 + Math.random() * 48;
    const tx = Math.cos(angle) * dist;
    const ty = Math.sin(angle) * dist - 10;

    const anim = puff.animate(
      [
        { transform: "translate(0, 0) scale(0.35)", opacity: 0.9 },
        { transform: `translate(${tx * 0.6}px, ${ty * 0.6}px) scale(1.25)`, opacity: 0.72 },
        { transform: `translate(${tx}px, ${ty}px) scale(1.9)`, opacity: 0 }
      ],
      {
        duration: 750 + Math.random() * 320,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        delay: Math.random() * 90
      }
    );
    anim.onfinish = () => puff.remove();
    setTimeout(() => puff.remove(), 1300);
  }
}

function updateLeaderPortrait(imgId, src) {
  const img = document.getElementById(imgId);
  if (!img || !src) return;
  if (img.dataset.currentSrc !== src) {
    img.dataset.currentSrc = src;
    img.style.display = "block";
    img.src = src;
  }
}

function openLeaderPreview(factionId) {
  const f = FACTIONS[factionId];
  if (!f) return;
  openBigCardPreview({
    id: `leader_${f.id}`,
    faction: f.id,
    isLeader: true,
    name: f.leaderName.split(":")[0],
    power: 0,
    ability: "leader",
    label: "Карта лидера",
    img: f.leaderImg,
    quote: f.leaderQuote,
    desc: f.leaderDesc
  });
}

function logEvent(text) {
  if (!state) return;
  state.logs.unshift(text);
  if (state.logs.length > 30) state.logs.pop();
  showToast(text);
}

// --- ПОЛЁТ КАРТ ---
function captureRectByUid(uid) {
  const el = document.querySelector(`[data-uid="${uid}"]`);
  return el ? el.getBoundingClientRect() : null;
}

function captureRectBySelector(selector) {
  const el = document.querySelector(selector);
  return el ? el.getBoundingClientRect() : null;
}

function queueFlight(uid, startRect, flip = false) {
  if (!state || !startRect) return;
  state.flightSources[uid] = { rect: startRect, flip };
}

function launchFlightGhost(targetEl, startRect, flip) {
  const endRect = targetEl.getBoundingClientRect();
  if (!endRect.width || !startRect.width) return;

  const ghost = targetEl.cloneNode(true);
  ghost.style.position = "fixed";
  ghost.style.left = `${startRect.left}px`;
  ghost.style.top = `${startRect.top}px`;
  ghost.style.width = `${startRect.width}px`;
  ghost.style.height = `${startRect.height}px`;
  ghost.style.margin = "0";
  ghost.style.zIndex = "85";
  ghost.style.pointerEvents = "none";
  ghost.style.transformOrigin = "center center";

  document.body.appendChild(ghost);
  targetEl.style.opacity = "0";

  const dx = endRect.left - startRect.left;
  const dy = endRect.top - startRect.top;
  const sx = endRect.width / startRect.width;
  const sy = endRect.height / startRect.height;

  const keyframes = flip
    ? [
        { transform: "translate(0px, 0px) scale(1) perspective(700px) rotateY(170deg)", opacity: 0.7 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 22}px) scale(1.16) perspective(700px) rotateY(70deg)`, opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) perspective(700px) rotateY(0deg)`, opacity: 1 }
      ]
    : [
        { transform: "translate(0px, 0px) scale(1.06)" },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 28}px) scale(1.14)` },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }
      ];

  const anim = ghost.animate(keyframes, {
    duration: 420,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)"
  });

  const cleanup = () => {
    ghost.remove();
    targetEl.style.opacity = "1";
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  setTimeout(cleanup, 500);
}

// --- ТУЛТИП КАРТЫ ---
function showCardTooltip(card, e) {
  if (!previewOverlay.classList.contains("hidden")) return;
  const tip = document.getElementById("card-tooltip");
  const rowText = card.row === "melee" ? "Ближний ряд" : card.row === "ranged" ? "Дальнобойный ряд" : card.row === "siege" ? "Осадный ряд" : card.row === "agile" ? "Ближний или Луки" : "Спецкарта";
  tip.innerHTML = `
    <strong>${card.name}${card.power ? ` (сила ${card.power})` : ""}</strong>
    <span>${rowText} • ПКМ — увеличить</span>
    <div>${card.desc || "Обычный отряд."}</div>
  `;
  tip.classList.remove("hidden");
  moveCardTooltip(e);
}

function moveCardTooltip(e) {
  const tip = document.getElementById("card-tooltip");
  if (tip.classList.contains("hidden")) return;
  const x = Math.min(e.clientX + 14, window.innerWidth - 255);
  const y = Math.min(e.clientY + 14, window.innerHeight - 125);
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}

function hideCardTooltip() {
  document.getElementById("card-tooltip").classList.add("hidden");
}

// --- ВЫБОР ФРАКЦИИ, СЛОЖНОСТИ И ОНЛАЙНА ---
function openFactionModal() {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = "Выбери фракцию и сложность бота";
  document.getElementById("modal-text").textContent = "Все карты открыты! Бот выберет случайную противоположную колоду.";
  document.getElementById("modal-cards").innerHTML = "";
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";

  const tutBtn = document.createElement("button");
  tutBtn.className = "modal-tut-btn";
  tutBtn.textContent = "❓ Как играть (Обучение)";
  tutBtn.onclick = () => openTutorial(true);
  actions.appendChild(tutBtn);

  const onlineBtn = document.createElement("button");
  onlineBtn.className = "modal-online-btn";
  onlineBtn.textContent = "🌐 Играть с другом (Онлайн)";
  onlineBtn.onclick = () => OnlineClient.openLobby();
  actions.appendChild(onlineBtn);

  const extra = document.getElementById("modal-extra");
  extra.innerHTML = `
    <div class="difficulty-picker" id="difficulty-picker"></div>
    <div class="faction-grid" id="faction-grid"></div>
  `;

  const picker = document.getElementById("difficulty-picker");
  Object.entries(DIFFICULTY_META).forEach(([id, meta]) => {
    const btn = document.createElement("button");
    btn.className = "diff-btn" + (selectedDifficulty === id ? " active" : "");
    btn.textContent = `${meta.icon} ${meta.name}`;
    btn.onclick = () => {
      selectedDifficulty = id;
      picker.querySelectorAll(".diff-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    };
    picker.appendChild(btn);
  });

  const grid = document.getElementById("faction-grid");
  Object.values(FACTIONS).forEach(f => {
    const card = document.createElement("div");
    card.className = "faction-card";
    card.innerHTML = `
      <h3>${f.name}</h3>
      <p><strong>${f.leaderName}</strong> — ${f.leaderDesc}</p>
      <p style="color:#9be7ff">${f.passiveText}</p>
    `;
    card.onclick = () => {
      SoundManager.playSfx("card");
      extra.innerHTML = "";
      modal.classList.add("hidden");
      const otherIds = Object.keys(FACTIONS).filter(id => id !== f.id);
      const botFaction = otherIds[Math.floor(Math.random() * otherIds.length)];
      initGame(f.id, botFaction, false, selectedDifficulty);
    };
    grid.appendChild(card);
  });

  modal.classList.remove("hidden");
}

function initGame(playerFaction, botFaction, isTutorialPreview = false, difficulty = "medium") {
  matchCounter += 1;
  const playerDeck = shuffle(createDeckForFaction(playerFaction));
  const botDeck = shuffle(createDeckForFaction(botFaction));

  state = {
    isOnline: false,
    matchId: matchCounter,
    difficulty,
    round: 1,
    turn: "player",
    isResolving: true,
    weather: [],
    lastPlayedUids: [],
    flightSources: {},
    flashRows: [],
    logs: [],
    player: {
      faction: playerFaction,
      gems: 2,
      passed: false,
      leaderUsed: false,
      deck: playerDeck,
      hand: playerDeck.splice(0, 10),
      graveyard: [],
      rows: { melee: [], ranged: [], siege: [] },
      horns: { melee: false, ranged: false, siege: false }
    },
    bot: {
      faction: botFaction,
      gems: 2,
      passed: false,
      leaderUsed: false,
      deck: botDeck,
      hand: botDeck.splice(0, 10),
      graveyard: [],
      rows: { melee: [], ranged: [], siege: [] },
      horns: { melee: false, ranged: false, siege: false }
    }
  };

  if (botTimerId) {
    clearTimeout(botTimerId);
    botTimerId = null;
  }
  botThinking = false;
  selectedCardUid = null;

  if (!isTutorialPreview) {
    SoundManager.restartMusic();
    const diffName = DIFFICULTY_META[difficulty].name;
    logEvent(`Начало матча! Ты (${FACTIONS[playerFaction].name}) vs Бот «${diffName}» (${FACTIONS[botFaction].name}).`);
    render();
    openMulliganModal();
  } else {
    render();
  }
}

// --- МУЛЛИГАН (ОДИНОЧНЫЙ РЕЖИМ) ---
function openMulliganModal() {
  let mulligansLeft = 2;
  const modal = document.getElementById("modal");
  const titleEl = document.getElementById("modal-title");
  const textEl = document.getElementById("modal-text");
  const cardsEl = document.getElementById("modal-cards");
  const actionsEl = document.getElementById("modal-actions");
  document.getElementById("modal-extra").innerHTML = "";

  function drawMulliganView() {
    titleEl.textContent = `Муллиган (осталось замен: ${mulligansLeft})`;
    textEl.textContent = mulligansLeft > 0
      ? "ЛКМ — заменить карту, ПКМ — посмотреть крупно."
      : "Замены закончились! Начинаем первый раунд.";
    cardsEl.innerHTML = "";

    state.player.hand.forEach(c => {
      const el = createCardElement(c, c.power, "");
      if (mulligansLeft > 0) {
        el.onclick = () => {
          if (state.player.deck.length === 0) return;
          SoundManager.playSfx("card");
          const idx = state.player.hand.findIndex(h => h.uid === c.uid);
          const replacement = state.player.deck.pop();
          state.player.hand[idx] = replacement;
          state.player.deck.push(c);
          state.player.deck = shuffle(state.player.deck);
          mulligansLeft -= 1;
          render();
          drawMulliganView();
        };
      }
      cardsEl.appendChild(el);
    });

    actionsEl.innerHTML = "";
    if (state.player.faction === "clouds") {
      const btnMe = document.createElement("button");
      btnMe.textContent = "Начать (Я хожу первой)";
      btnMe.onclick = () => startRoundOne("player");

      const btnBot = document.createElement("button");
      btnBot.textContent = "Начать (Бот ходит первым)";
      btnBot.onclick = () => startRoundOne("bot");

      actionsEl.append(btnMe, btnBot);
    } else {
      const btn = document.createElement("button");
      btn.textContent = "Начать бой!";
      const first = state.bot.faction === "clouds" ? "bot" : (Math.random() < 0.5 ? "player" : "bot");
      btn.onclick = () => startRoundOne(first);
      actionsEl.appendChild(btn);
    }
  }

  drawMulliganView();
  modal.classList.remove("hidden");
}

function startRoundOne(firstPlayer) {
  SoundManager.playSfx("horn");
  hideCardTooltip();
  document.getElementById("modal").classList.add("hidden");
  state.isResolving = false;
  state.turn = firstPlayer;
  logEvent(firstPlayer === "player" ? "Раунд 1: ты ходишь первой!" : "Раунд 1: бот ходит первым!");
  render();
  if (state.turn === "bot") scheduleBotTurn();
}

// --- ПОДСЧЁТ СИЛЫ ---
function rowHasHorn(owner, rowName) {
  return state[owner].horns[rowName] || state[owner].rows[rowName].some(c => c.ability === "horn_unit");
}

function getCardEffectivePower(card, rowCards, isWeather, isHorn) {
  if (card.type === "decoy") return 0;
  if (card.ability === "hero") return card.power;

  let power = isWeather ? Math.min(card.power, 1) : card.power;

  if (card.ability === "bond") {
    const sameCount = rowCards.filter(c => c.bondGroup === card.bondGroup).length;
    power *= sameCount;
  }

  const moraleCount = rowCards.filter(c => c.ability === "morale").length;
  const bonus = card.ability === "morale" ? moraleCount - 1 : moraleCount;
  power += Math.max(0, bonus);

  if (isHorn && card.ability !== "horn_unit") power *= 2;
  return power;
}

function getRowScore(owner, rowName) {
  const rowCards = state[owner].rows[rowName];
  const isWeather = state.weather.includes(WEATHER_MAP[rowName]);
  const isHorn = rowHasHorn(owner, rowName);
  return rowCards.reduce((sum, card) => sum + getCardEffectivePower(card, rowCards, isWeather, isHorn), 0);
}

function getTotalScore(owner) {
  return getRowScore(owner, "melee") + getRowScore(owner, "ranged") + getRowScore(owner, "siege");
}

function drawCards(owner, count) {
  for (let i = 0; i < count; i++) {
    if (state[owner].deck.length > 0) {
      state[owner].hand.push(state[owner].deck.pop());
    }
  }
}

function playUnitCard(owner, card, targetRow, startRect = null) {
  const actor = owner === "player" ? "Ты сыграла" : "Бот сыграл";
  const opponent = owner === "player" ? "bot" : "player";
  state.lastPlayedUids = [card.uid];
  if (startRect) queueFlight(card.uid, startRect, owner === "bot");
  SoundManager.playSfx(card.ability === "horn_unit" ? "horn" : "card");

  if (card.ability === "spy") {
    state.pendingSmokeUid = card.uid;
    state[opponent].rows[targetRow].push(card);
    drawCards(owner, 2);
    logEvent(`${actor}: 🕵️ ${card.name} (шпион +2 карты).`);
  } else {
    state[owner].rows[targetRow].push(card);
    logEvent(`${actor}: ${card.name} (сила ${card.power}).`);
  }

  if (card.ability === "muster") {
    const fromHand = state[owner].hand.filter(c => c.musterGroup === card.musterGroup);
    const fromDeck = state[owner].deck.filter(c => c.musterGroup === card.musterGroup);
    const deckRect = captureRectBySelector(owner === "player" ? ".pile-player-deck" : ".pile-bot-deck");

    fromHand.forEach(s => {
      const r = owner === "player" ? captureRectByUid(s.uid) : captureRectBySelector("#bot-leader");
      queueFlight(s.uid, r || deckRect, owner === "bot");
    });
    fromDeck.forEach(s => queueFlight(s.uid, deckRect, true));

    state[owner].hand = state[owner].hand.filter(c => c.musterGroup !== card.musterGroup);
    state[owner].deck = state[owner].deck.filter(c => c.musterGroup !== card.musterGroup);

    const summoned = [...fromHand, ...fromDeck];
    if (summoned.length > 0) {
      state[owner].rows[targetRow].push(...summoned);
      state.lastPlayedUids.push(...summoned.map(s => s.uid));
      logEvent(`⚡ Двойник призвал ещё ${summoned.length} шт. (${card.name})!`);
    }
  }

  if (card.ability === "row_scorch") {
    const oppRowScore = getRowScore(opponent, targetRow);
    if (oppRowScore >= 10) {
      const oppCards = state[opponent].rows[targetRow];
      const isWeather = state.weather.includes(WEATHER_MAP[targetRow]);
      const isHorn = rowHasHorn(opponent, targetRow);

      let maxP = -1;
      const targets = oppCards
        .filter(u => u.ability !== "hero" && u.type !== "decoy")
        .map(u => {
          const eff = getCardEffectivePower(u, oppCards, isWeather, isHorn);
          if (eff > maxP) maxP = eff;
          return { u, eff };
        });

      if (maxP > 0) {
        const toBurn = targets.filter(t => t.eff === maxP).map(t => t.u.uid);
        const burned = oppCards.filter(u => toBurn.includes(u.uid));
        state[opponent].rows[targetRow] = oppCards.filter(u => !toBurn.includes(u.uid));
        state[opponent].graveyard.push(...burned);
        state.flashRows.push(`${opponent}-${targetRow}`);
        SoundManager.playSfx("scorch");
        logEvent(`🔥 ${card.name} сожгла в ряду: ${burned.map(b => b.name).join(", ")}!`);
      }
    }
  }

  if (card.ability === "medic") {
    const validRevives = state[owner].graveyard.filter(
      c => c.row && c.ability !== "hero" && c.type !== "decoy"
    );
    if (validRevives.length > 0) {
      if (owner === "player") {
        openMedicModal(validRevives);
        return "wait_modal";
      } else {
        const revived = getBestMedicCard("bot", state.difficulty || "medium");
        if (revived) {
          state.bot.graveyard = state.bot.graveyard.filter(c => c.uid !== revived.uid);
          const rName = revived.row === "agile" ? "melee" : revived.row;
          state.bot.rows[rName].push(revived);
          state.lastPlayedUids.push(revived.uid);
          queueFlight(revived.uid, captureRectBySelector(".pile-bot-grave"), true);
          logEvent(`💚 Медик бота воскресил: ${revived.name}!`);
        }
      }
    }
  }
  return "done";
}

function playScorch(owner, card) {
  const actor = owner === "player" ? "Ты сыграла" : "Бот сыграл";
  state[owner].graveyard.push(card);
  state.lastPlayedUids = [];
  SoundManager.playSfx("scorch");

  let maxPower = -1;
  const candidates = [];

  for (const side of ["player", "bot"]) {
    for (const rowName of ["melee", "ranged", "siege"]) {
      const rowCards = state[side].rows[rowName];
      const isWeather = state.weather.includes(WEATHER_MAP[rowName]);
      const isHorn = rowHasHorn(side, rowName);

      for (const unit of rowCards) {
        if (unit.ability !== "hero" && unit.type !== "decoy") {
          const eff = getCardEffectivePower(unit, rowCards, isWeather, isHorn);
          if (eff > maxPower) maxPower = eff;
          candidates.push({ side, rowName, unit, eff });
        }
      }
    }
  }

  if (maxPower > 0) {
    const burnedNames = [];
    for (const item of candidates) {
      if (item.eff === maxPower) {
        state[item.side].rows[item.rowName] = state[item.side].rows[item.rowName].filter(c => c.uid !== item.unit.uid);
        state[item.side].graveyard.push(item.unit);
        state.flashRows.push(`${item.side}-${item.rowName}`);
        burnedNames.push(`${item.unit.name} (${item.eff})`);
      }
    }
    logEvent(`🔥 ${actor} Казнь! Сгорели: ${burnedNames.join(", ")}.`);
  } else {
    logEvent(`🔥 ${actor} Казнь впустую.`);
  }
}

function finishTurn(whoPlayed) {
  selectedCardUid = null;
  const other = whoPlayed === "player" ? "bot" : "player";

  if (state.player.passed && state.bot.passed) {
    resolveRound();
    return;
  }

  state.turn = !state[other].passed ? other : whoPlayed;
  render();

  if (state.turn === "bot") {
    scheduleBotTurn();
  }
}

// --- КОНЕЦ РАУНДА ---
function resolveRound() {
  state.isResolving = true;
  const pScore = getTotalScore("player");
  const bScore = getTotalScore("bot");

  let winner = "draw";
  if (pScore > bScore) winner = "player";
  else if (bScore > pScore) winner = "bot";
  else {
    const pCrystal = state.player.faction === "crystal";
    const bCrystal = state.bot.faction === "crystal";
    if (pCrystal && !bCrystal) winner = "player";
    else if (bCrystal && !pCrystal) winner = "bot";
  }

  let msg = "";
  if (winner === "player") {
    state.bot.gems -= 1;
    if (state.player.faction === "equestria") drawCards("player", 1);
    SoundManager.playSfx("win");
    msg = `Ты выиграла Раунд ${state.round}! (${pScore} : ${bScore})`;
  } else if (winner === "bot") {
    state.player.gems -= 1;
    if (state.bot.faction === "equestria") drawCards("bot", 1);
    SoundManager.playSfx("lose");
    msg = `Бот выиграл Раунд ${state.round} (${bScore} : ${pScore})`;
  } else {
    state.player.gems -= 1;
    state.bot.gems -= 1;
    SoundManager.playSfx("pass");
    msg = `Ничья в Раунде ${state.round}! (${pScore} : ${bScore})`;
  }

  logEvent(`🏁 ${msg}`);
  render();

  if (state.player.gems <= 0 || state.bot.gems <= 0) {
    SoundManager.fadeOutMusic(1500);
    showGameOverModal(msg);
    return;
  }

  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = `Итог Раунда ${state.round}`;
  document.getElementById("modal-text").textContent = msg;
  document.getElementById("modal-extra").innerHTML = "";
  document.getElementById("modal-cards").innerHTML = "";

  const btn = document.createElement("button");
  btn.textContent = `Перейти к Раунду ${state.round + 1}`;
  btn.onclick = () => {
    modal.classList.add("hidden");
    startNextRound(winner);
  };
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";
  actions.appendChild(btn);
  modal.classList.remove("hidden");
}

function startNextRound(prevWinner) {
  for (const side of ["player", "bot"]) {
    let keptUid = null;
    if (state[side].faction === "swarm") {
      const allUnits = [];
      for (const r of ["melee", "ranged", "siege"]) {
        state[side].rows[r].forEach(u => {
          if (u.ability !== "hero" && u.type !== "decoy") allUnits.push(u);
        });
      }
      if (allUnits.length > 0) {
        const picked = allUnits[Math.floor(Math.random() * allUnits.length)];
        keptUid = picked.uid;
        logEvent(`🐛 Пассивка Роя (${side === "player" ? "твоя" : "бота"}): остаётся ${picked.name}.`);
      }
    }

    for (const rowName of ["melee", "ranged", "siege"]) {
      const kept = state[side].rows[rowName].filter(u => u.uid === keptUid);
      const discarded = state[side].rows[rowName].filter(u => u.uid !== keptUid);
      state[side].graveyard.push(...discarded);
      state[side].rows[rowName] = kept;
      state[side].horns[rowName] = false;
    }
    state[side].passed = false;
  }

  state.weather = [];
  state.lastPlayedUids = [];
  state.flightSources = {};
  state.round += 1;
  state.isResolving = false;
  state.turn = prevWinner === "bot" ? "bot" : "player";

  showToast(`Раунд ${state.round}! ${state.turn === "player" ? "Твой ход." : "Ходит бот..."}`);
  render();
  if (state.turn === "bot") scheduleBotTurn();
}

// --- ДЕЙСТВИЯ ИГРОКА ---
function getSelectedCard() {
  return state.player.hand.find(c => c.uid === selectedCardUid) || null;
}

function handleHandCardClick(card) {
  if (state.turn !== "player" || state.player.passed || state.isResolving) return;

  if (selectedCardUid === card.uid) {
    selectedCardUid = null;
    updateSelectedPreview(null);
    showToast("Выбор отменён.");
  } else {
    selectedCardUid = card.uid;
    if (card.type === "weather") showToast("Нажми на рамку Погоды слева.", true);
    else if (card.type === "horn") showToast("Нажми на свой ряд без рога.", true);
    else if (card.type === "scorch") showToast("Нажми на любой ряд, чтобы сжечь макс. карты.", true);
    else if (card.type === "decoy") showToast("Нажми на свою обычную карту на столе.", true);
    else if (card.ability === "spy") showToast("Шпион! Нажми на подсвеченный ряд врага.", true);
    else showToast("Нажми на подсвеченный ряд, чтобы поставить карту.", true);
    updateSelectedPreview(card)
  }
  render();
}

function handleRowClick(owner, rowName) {
  if (state.turn !== "player" || state.isResolving) return;
  const card = getSelectedCard();
  if (!card) return;

  if (card.type === "scorch") {
    if (isOnline()) { OnlineClient.playCard(card.uid, null, null); return; }
    state.player.hand = state.player.hand.filter(c => c.uid !== card.uid);
    playScorch("player", card);
    finishTurn("player");
    return;
  }

  if (card.type === "horn" && owner === "player" && !state.player.horns[rowName]) {
    if (isOnline()) { OnlineClient.playCard(card.uid, rowName, null); return; }
    state.player.hand = state.player.hand.filter(c => c.uid !== card.uid);
    state.player.graveyard.push(card);
    state.player.horns[rowName] = true;
    state.lastPlayedUids = [];
    SoundManager.playSfx("horn");
    triggerRainboomFx("player", rowName);
    logEvent(`🎺 Ты сыграла ${card.name} на ряд (${rowName}).`);
    finishTurn("player");
    return;
  }

  if (card.row) {
    const validOwner = card.ability === "spy" ? "bot" : "player";
    const validRow = card.row === "agile" ? (rowName === "melee" || rowName === "ranged") : rowName === card.row;
    if (owner === validOwner && validRow) {
      const startRect = captureRectByUid(card.uid);
      if (isOnline()) { OnlineClient.playCard(card.uid, rowName, null, startRect); return; }
      state.player.hand = state.player.hand.filter(c => c.uid !== card.uid);
      const res = playUnitCard("player", card, rowName, startRect);
      if (res !== "wait_modal") finishTurn("player");
      else render();
    }
  }
}

function handleBoardUnitClick(owner, rowName, unitCard) {
  if (state.turn !== "player" || state.isResolving) return;
  const selected = getSelectedCard();
  if (!selected || selected.type !== "decoy") return;

  if (owner === "player" && unitCard.ability !== "hero" && unitCard.type !== "decoy") {
    const decoyRect = captureRectByUid(selected.uid);
    if (isOnline()) { OnlineClient.playCard(selected.uid, rowName, unitCard.uid, decoyRect); return; }

    const unitRect = captureRectByUid(unitCard.uid);
    state.player.hand = state.player.hand.filter(c => c.uid !== selected.uid);
    const idx = state.player.rows[rowName].findIndex(c => c.uid === unitCard.uid);
    if (idx !== -1) {
      state.player.rows[rowName][idx] = selected;
      state.player.hand.push(unitCard);
      state.lastPlayedUids = [selected.uid];
      queueFlight(selected.uid, decoyRect, false);
      queueFlight(unitCard.uid, unitRect, false);
      SoundManager.playSfx("card");
      logEvent(`🎭 Ты забрала в руку «${unitCard.name}» через Чучело.`);
      finishTurn("player");
    }
  }
}

document.getElementById("weather-slot").addEventListener("click", () => {
  if (state.turn !== "player" || state.isResolving) return;
  const card = getSelectedCard();
  if (!card || card.type !== "weather") return;
  if (isOnline()) { OnlineClient.playCard(card.uid, null, null); return; }

  state.player.hand = state.player.hand.filter(c => c.uid !== card.uid);
  state.player.graveyard.push(card);
  state.lastPlayedUids = [];
  SoundManager.playSfx("weather");
  if (card.weatherType === "clear") {
    state.weather = [];
    triggerClearSkyFx();
    logEvent("☀️ Ты сыграла Ясное небо.");
  } else {
    if (!state.weather.includes(card.weatherType)) state.weather.push(card.weatherType);
    logEvent(`🌨️ Ты вызвала погоду: ${card.name}.`);
  }
  finishTurn("player");
});

document.getElementById("player-leader").addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (state) openLeaderPreview(state.player.faction);
});
document.getElementById("bot-leader").addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (state) openLeaderPreview(state.bot.faction);
});

document.getElementById("player-leader").addEventListener("click", () => {
  if (state.turn !== "player" || state.player.leaderUsed || state.player.passed || state.isResolving) return;
  if (isOnline()) { OnlineClient.useLeader(); return; }

  const f = state.player.faction;
  state.lastPlayedUids = [];

  if (f === "equestria") {
    state.player.leaderUsed = true;
    state.weather = [];
    triggerClearSkyFx();
    SoundManager.playSfx("horn");
    logEvent("👑 Селестия разогнала всю погоду!");
    finishTurn("player");
  } else if (f === "swarm") {
    if (state.player.horns.melee) {
      showToast("На ближнем ряду уже есть Рог!");
      return;
    }
    state.player.leaderUsed = true;
    state.player.horns.melee = true;
    SoundManager.playSfx("horn");
    triggerRainboomFx("player", "melee");
    logEvent("👑 Кризалис усилила ближний ряд вдвое!");
    finishTurn("player");
  } else if (f === "clouds") {
    state.player.leaderUsed = true;
    drawCards("player", 1);
    SoundManager.playSfx("card");
    logEvent("👑 Луна взяла +1 карту.");
    finishTurn("player");
  } else if (f === "crystal") {
    const valid = state.bot.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy");
    if (valid.length === 0) {
      showToast("В сбросе врага пока нет отрядов!");
      return;
    }
    state.player.leaderUsed = true;
    SoundManager.playSfx("horn");
    openStealModal(valid);
  }
});

document.getElementById("pass-btn").addEventListener("click", () => {
  if (state.turn !== "player" || state.player.passed || state.isResolving) return;
  if (isOnline()) { OnlineClient.pass(); return; }

  state.player.passed = true;
  selectedCardUid = null;
  SoundManager.playSfx("pass");
  logEvent("🏳️ Ты спасовала.");
  finishTurn("player");
});

document.getElementById("player-grave-btn").addEventListener("click", () => {
  openInfoModal("Твой сброс", "Ушедшие карты:", state.player.graveyard);
});

document.getElementById("bot-grave-btn").addEventListener("click", () => {
  openInfoModal("Сброс соперника", "Карты соперника в сбросе:", state.bot.graveyard);
});

document.getElementById("restart-btn").addEventListener("click", () => {
  if (isOnline()) OnlineClient.leaveRoom();
  openFactionModal();
});

// --- БОТ (3 УРОВНЯ СЛОЖНОСТИ: easy / medium / pro) ---
function estimateRowScoreWith(owner, rowName, overrideWeather, overrideHorn) {
  const rowCards = state[owner].rows[rowName];
  return rowCards.reduce((sum, card) => sum + getCardEffectivePower(card, rowCards, overrideWeather, overrideHorn), 0);
}

function estimateWeatherSwing(weatherType) {
  const rowName = Object.keys(WEATHER_MAP).find(k => WEATHER_MAP[k] === weatherType);
  if (!rowName) return 0;
  if (state.weather.includes(weatherType)) return -99;

  const pNow = getRowScore("player", rowName);
  const bNow = getRowScore("bot", rowName);
  const pAfter = estimateRowScoreWith("player", rowName, true, rowHasHorn("player", rowName));
  const bAfter = estimateRowScoreWith("bot", rowName, true, rowHasHorn("bot", rowName));
  return (pNow - pAfter) - (bNow - bAfter);
}

function estimateClearWeatherSwing() {
  if (state.weather.length === 0) return -99;
  let bGain = 0;
  let pGain = 0;
  for (const r of ["melee", "ranged", "siege"]) {
    bGain += estimateRowScoreWith("bot", r, false, rowHasHorn("bot", r)) - getRowScore("bot", r);
    pGain += estimateRowScoreWith("player", r, false, rowHasHorn("player", r)) - getRowScore("player", r);
  }
  return bGain - pGain;
}

function estimateScorchSwing() {
  let maxPower = -1;
  const candidates = [];
  for (const side of ["player", "bot"]) {
    for (const rowName of ["melee", "ranged", "siege"]) {
      const rowCards = state[side].rows[rowName];
      const isWeather = state.weather.includes(WEATHER_MAP[rowName]);
      const isHorn = rowHasHorn(side, rowName);
      for (const unit of rowCards) {
        if (unit.ability !== "hero" && unit.type !== "decoy") {
          const eff = getCardEffectivePower(unit, rowCards, isWeather, isHorn);
          if (eff > maxPower) maxPower = eff;
          candidates.push({ side, eff });
        }
      }
    }
  }
  if (maxPower <= 0) return -99;
  let playerBurn = 0;
  let botBurn = 0;
  candidates.forEach(c => {
    if (c.eff === maxPower) {
      if (c.side === "player") playerBurn += c.eff;
      else botBurn += c.eff;
    }
  });
  return playerBurn - botBurn;
}

function estimateRowScorchSwing(targetOwner, rowName) {
  if (getRowScore(targetOwner, rowName) < 10) return 0;
  const oppCards = state[targetOwner].rows[rowName];
  const isWeather = state.weather.includes(WEATHER_MAP[rowName]);
  const isHorn = rowHasHorn(targetOwner, rowName);
  let maxP = -1;
  const targets = oppCards
    .filter(u => u.ability !== "hero" && u.type !== "decoy")
    .map(u => {
      const eff = getCardEffectivePower(u, oppCards, isWeather, isHorn);
      if (eff > maxP) maxP = eff;
      return eff;
    });
  if (maxP <= 0) return 0;
  return targets.filter(e => e === maxP).reduce((a, b) => a + b, 0);
}

function estimateHornGain(owner, rowName) {
  if (state[owner].horns[rowName] || rowHasHorn(owner, rowName)) return 0;
  const now = getRowScore(owner, rowName);
  const after = estimateRowScoreWith(owner, rowName, state.weather.includes(WEATHER_MAP[rowName]), true);
  return after - now;
}

function getBestMedicCard(owner, difficulty) {
  const valid = state[owner].graveyard.filter(
    c => c.row && c.ability !== "hero" && c.type !== "decoy"
  );
  if (valid.length === 0) return null;

  if (difficulty === "easy") {
    return valid[Math.floor(Math.random() * valid.length)];
  }

  valid.sort((a, b) => {
    const scoreOf = c => {
      if (difficulty === "pro") {
        if (c.ability === "spy" && state[owner].deck.length > 0 && state[owner].gems === 2) return 100;
        if (c.ability === "horn_unit") return 20 + c.power;
        if (c.ability === "bond") return 10 + c.power;
      }
      return c.power;
    };
    return scoreOf(b) - scoreOf(a);
  });
  return valid[0];
}

function pickBestAgileRowForBot() {
  const frost = state.weather.includes("frost");
  const fog = state.weather.includes("fog");
  if (frost && !fog) return "ranged";
  if (fog && !frost) return "melee";
  const meleeHorn = rowHasHorn("bot", "melee");
  const rangedHorn = rowHasHorn("bot", "ranged");
  if (meleeHorn && !rangedHorn) return "melee";
  if (rangedHorn && !meleeHorn) return "ranged";
  return "melee";
}

function chooseEasyBotMove() {
  const pScore = getTotalScore("player");
  const bScore = getTotalScore("bot");

  if (state.player.passed && bScore > pScore) return { kind: "pass", reason: "он ведёт в счёте" };
  if (state.bot.hand.length === 0) return { kind: "pass", reason: "закончились карты" };

  const safe = state.bot.hand.filter(c => c.type !== "scorch" && c.type !== "decoy");
  const pool = safe.length ? safe : state.bot.hand;
  const card = pool[Math.floor(Math.random() * pool.length)];

  if (card.type === "weather") return { kind: "weather", card };
  if (card.type === "horn") {
    const rows = ["melee", "ranged", "siege"];
    return { kind: "horn", card, row: rows[Math.floor(Math.random() * rows.length)] };
  }
  if (card.type === "scorch") return { kind: "scorch", card };
  if (card.type === "decoy") return { kind: "discard_decoy", card };
  const targetRow = card.row === "agile" ? (Math.random() < 0.5 ? "melee" : "ranged") : card.row;
  return { kind: "unit", card, row: targetRow };
}

function chooseMediumBotMove() {
  const pScore = getTotalScore("player");
  const bScore = getTotalScore("bot");

  if (state.player.passed && bScore > pScore) return { kind: "pass", reason: "он ведёт в счёте" };
  if (state.bot.hand.length === 0 && state.bot.leaderUsed) return { kind: "pass", reason: "закончились карты" };
  if (!state.player.passed && bScore - pScore > 20 && state.bot.hand.length <= 4) return { kind: "pass", reason: "бережёт карты" };

  if (!state.bot.leaderUsed) {
    const bf = state.bot.faction;
    if (bf === "equestria" && state.weather.length > 0 && estimateClearWeatherSwing() >= 0) return { kind: "leader" };
    if (bf === "swarm" && !state.bot.horns.melee && state.bot.rows.melee.length >= 2) return { kind: "leader" };
    if (bf === "clouds" && state.bot.deck.length > 0 && state.bot.hand.length <= 7) return { kind: "leader" };
    if (bf === "crystal") {
      const stealable = state.player.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy" && c.power >= 4);
      if (stealable.length > 0) return { kind: "leader" };
    }
  }

  if (state.bot.hand.length === 0) return { kind: "pass", reason: "закончились карты" };

  const candidates = state.bot.hand.filter(c => {
    if (c.type === "decoy" || c.type === "scorch") return false;
    if (c.type === "weather" && c.weatherType !== "clear") {
      return estimateWeatherSwing(c.weatherType) > 4;
    }
    return true;
  });

  const card = candidates[0] || state.bot.hand[0];
  if (card.type === "weather") return { kind: "weather", card };
  if (card.type === "horn") {
    const bestRow = ["melee", "ranged", "siege"].sort((a, b) => estimateHornGain("bot", b) - estimateHornGain("bot", a))[0];
    return { kind: "horn", card, row: bestRow };
  }
  if (card.type === "scorch") return { kind: "scorch", card };
  if (card.type === "decoy") return { kind: "discard_decoy", card };
  const targetRow = card.row === "agile" ? pickBestAgileRowForBot() : card.row;
  return { kind: "unit", card, row: targetRow };
}

function chooseProBotMove() {
  const pScore = getTotalScore("player");
  const bScore = getTotalScore("bot");
  const botGems = state.bot.gems;
  const diff = bScore - pScore;

  if (state.player.passed) {
    if (bScore > pScore) return { kind: "pass", reason: "забирает раунд" };
    if (botGems === 2 && (pScore - bScore > 18) && state.bot.hand.length <= 6) {
      return { kind: "pass", reason: "отдаёт раунд ради преимущества по картам" };
    }
  } else {
    if (diff >= 18 && botGems === 2 && state.bot.hand.length <= state.player.hand.length && state.bot.hand.length >= 2) {
      return { kind: "pass", reason: "вынуждает тратить карты" };
    }
    if (state.bot.hand.length === 0 && state.bot.leaderUsed) {
      return { kind: "pass", reason: "закончились карты" };
    }
  }

  const options = [];
  const needed = state.player.passed ? (pScore - bScore + 1) : 0;

  if (!state.bot.leaderUsed) {
    const bf = state.bot.faction;
    if (bf === "equestria") {
      const swing = estimateClearWeatherSwing();
      if (swing >= 5 || (state.player.passed && swing >= needed && needed > 0)) {
        options.push({ kind: "leader", score: 25 + swing * 2, gain: swing });
      }
    } else if (bf === "swarm" && !state.bot.horns.melee) {
      const gain = estimateHornGain("bot", "melee");
      if (gain >= 10 || (state.player.passed && gain >= needed && needed > 0)) {
        options.push({ kind: "leader", score: 22 + gain * 1.5, gain });
      }
    } else if (bf === "clouds" && state.bot.deck.length > 0 && !state.player.passed) {
      options.push({ kind: "leader", score: 52, gain: 0 });
    } else if (bf === "crystal") {
      const stealable = state.player.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy");
      if (stealable.length > 0) {
        const hasSpy = stealable.some(c => c.ability === "spy") && state.bot.deck.length > 0;
        options.push({ kind: "leader", score: hasSpy ? 88 : (stealable.length >= 2 ? 32 : 16), gain: 0 });
      }
    }
  }

  for (const card of state.bot.hand) {
    if (card.type === "scorch") {
      const swing = estimateScorchSwing();
      if (swing >= 6 || (state.player.passed && swing >= needed && needed > 0)) {
        options.push({ kind: "scorch", card, score: 24 + swing * 2.2, gain: swing });
      }
      continue;
    }

    if (card.type === "decoy") {
      let spyTarget = null;
      let medicTarget = null;
      for (const r of ["melee", "ranged", "siege"]) {
        for (const u of state.bot.rows[r]) {
          if (u.ability === "hero" || u.type === "decoy") continue;
          if (u.ability === "spy" && state.bot.deck.length > 0) spyTarget = { row: r, unit: u };
          else if (u.ability === "medic" && !medicTarget) medicTarget = { row: r, unit: u };
        }
      }
      if (spyTarget && !state.player.passed) {
        options.push({ kind: "decoy", card, row: spyTarget.row, unit: spyTarget.unit, score: 96, gain: 0 });
      } else if (medicTarget && !state.player.passed && state.bot.graveyard.some(c => c.row && c.ability !== "hero" && c.type !== "decoy")) {
        options.push({ kind: "decoy", card, row: medicTarget.row, unit: medicTarget.unit, score: 34, gain: 0 });
      }
      continue;
    }

    if (card.type === "weather") {
      if (card.weatherType === "clear") {
        const swing = estimateClearWeatherSwing();
        if (swing >= 6 || (state.player.passed && swing >= needed && needed > 0)) {
          options.push({ kind: "weather", card, score: 18 + swing * 2, gain: swing });
        }
      } else {
        const swing = estimateWeatherSwing(card.weatherType);
        if (swing >= 6 || (state.player.passed && swing >= needed && needed > 0)) {
          options.push({ kind: "weather", card, score: 18 + swing * 2.1, gain: swing });
        }
      }
      continue;
    }

    if (card.type === "horn") {
      const bestRow = ["melee", "ranged", "siege"].sort((a, b) => estimateHornGain("bot", b) - estimateHornGain("bot", a))[0];
      const gain = estimateHornGain("bot", bestRow);
      if (gain >= 10 || (state.player.passed && gain >= needed && needed > 0)) {
        options.push({ kind: "horn", card, row: bestRow, score: 16 + gain * 1.45, gain });
      }
      continue;
    }

    if (card.row) {
      if (card.ability === "spy") {
        if (state.bot.deck.length > 0 && !state.player.passed) {
          options.push({ kind: "unit", card, row: card.row, score: 92 - card.power, gain: -card.power });
        }
        continue;
      }

      const targetRow = card.row === "agile" ? pickBestAgileRowForBot() : card.row;
      const isW = state.weather.includes(WEATHER_MAP[targetRow]);
      const isH = rowHasHorn("bot", targetRow);
      let estGain = card.ability === "hero" ? card.power : (isW ? 1 : card.power);
      if (card.ability !== "hero" && isH && card.ability !== "horn_unit") estGain *= 2;

      if (card.ability === "muster") {
        const extras = state.bot.deck.filter(c => c.musterGroup === card.musterGroup).length +
                       state.bot.hand.filter(c => c.musterGroup === card.musterGroup && c.uid !== card.uid).length;
        estGain *= (1 + extras);
      }

      if (card.ability === "bond") {
        const same = state.bot.rows[targetRow].filter(c => c.bondGroup === card.bondGroup).length;
        if (same > 0) estGain += same * card.power;
      }

      if (card.ability === "row_scorch") {
        const burn = estimateRowScorchSwing("player", targetRow);
        estGain += burn * 1.5;
        if (burn === 0 && !state.player.passed && state.bot.hand.length > 3) estGain -= 5;
      }

      if (card.ability === "medic") {
        const rev = getBestMedicCard("bot", "pro");
        if (rev) {
          estGain += (rev.ability === "spy" && state.bot.deck.length > 0 ? 18 : rev.power);
        } else if (!state.player.passed && state.bot.hand.length > 2) {
          estGain -= 6;
        }
      }

      if (card.ability === "horn_unit") {
        estGain += estimateHornGain("bot", targetRow) * 0.9;
      }

      let score = estGain;
      if (card.ability === "hero" && !state.player.passed && state.bot.hand.length > 4) score -= 2;
      options.push({ kind: "unit", card, row: targetRow, score, gain: estGain });
    }
  }

  if (options.length === 0) return { kind: "pass", reason: "нет выгодных ходов" };

  if (state.player.passed && bScore <= pScore) {
    const finishers = options.filter(o => o.gain >= needed);
    if (finishers.length > 0) {
      finishers.sort((a, b) => a.gain - b.gain);
      return finishers[0];
    }
  }

  options.sort((a, b) => b.score - a.score);
  return options[0];
}

function executeBotMove(move) {
  if (move.kind === "pass") {
    state.bot.passed = true;
    SoundManager.playSfx("pass");
    logEvent(`🏳️ Бот спасовал (${move.reason || "конец хода"}).`);
    finishTurn("bot");
    return;
  }

  state.lastPlayedUids = [];

  if (move.kind === "leader") {
    const bf = state.bot.faction;
    state.bot.leaderUsed = true;
    if (bf === "equestria") {
      state.weather = [];
      triggerClearSkyFx();
      SoundManager.playSfx("horn");
      logEvent("👑 Бот нажал Селестию — снял погоду!");
    } else if (bf === "swarm") {
      state.bot.horns.melee = true;
      SoundManager.playSfx("horn");
      triggerRainboomFx("bot", "melee");
      logEvent("👑 Бот нажал Кризалис — удвоил ближний ряд!");
    } else if (bf === "clouds") {
      drawCards("bot", 1);
      SoundManager.playSfx("card");
      logEvent("👑 Бот нажал Луну — взял +1 карту.");
    } else if (bf === "crystal") {
      const stealable = state.player.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy");
      stealable.sort((a, b) => {
        if (state.difficulty === "pro") {
          if (a.ability === "spy" && b.ability !== "spy") return -1;
          if (b.ability === "spy" && a.ability !== "spy") return 1;
          if (a.ability === "medic" && b.ability !== "medic") return -1;
          if (b.ability === "medic" && a.ability !== "medic") return 1;
        }
        return b.power - a.power;
      });
      const pick = stealable[0];
      if (pick) {
        state.player.graveyard = state.player.graveyard.filter(c => c.uid !== pick.uid);
        state.bot.hand.push(pick);
        SoundManager.playSfx("horn");
        logEvent(`👑 Бот (Каденс) забрал из твоего сброса: ${pick.name}!`);
      }
    }
    finishTurn("bot");
    return;
  }

  const card = move.card;
  state.bot.hand = state.bot.hand.filter(c => c.uid !== card.uid);

  if (move.kind === "weather") {
    state.bot.graveyard.push(card);
    SoundManager.playSfx("weather");
    if (card.weatherType === "clear") {
      state.weather = [];
      triggerClearSkyFx();
      logEvent("☀️ Бот сыграл Ясное небо.");
    } else {
      if (!state.weather.includes(card.weatherType)) state.weather.push(card.weatherType);
      logEvent(`🌨️ Бот вызвал погоду: ${card.name}.`);
    }
  } else if (move.kind === "horn") {
    state.bot.graveyard.push(card);
    state.bot.horns[move.row] = true;
    SoundManager.playSfx("horn");
    triggerRainboomFx("bot", move.row);
    logEvent(`🎺 Бот сыграл ${card.name} на свой ряд (${move.row}).`);
  } else if (move.kind === "scorch") {
    playScorch("bot", card);
  } else if (move.kind === "decoy") {
    const idx = state.bot.rows[move.row].findIndex(c => c.uid === move.unit.uid);
    if (idx !== -1) {
      state.bot.rows[move.row][idx] = card;
      state.bot.hand.push(move.unit);
      state.lastPlayedUids = [card.uid];
      queueFlight(card.uid, captureRectBySelector("#bot-leader"), true);
      SoundManager.playSfx("card");
      logEvent(`🎭 Бот забрал себе «${move.unit.name}» через Чучело!`);
    } else {
      state.bot.graveyard.push(card);
    }
  } else if (move.kind === "discard_decoy") {
    state.bot.graveyard.push(card);
    SoundManager.playSfx("card");
    logEvent("🎭 Бот сбросил Чучело.");
  } else if (move.kind === "unit") {
    const botStartRect = captureRectBySelector("#bot-leader") || captureRectBySelector(".pile-bot-deck");
    playUnitCard("bot", card, move.row, botStartRect);
  }

  finishTurn("bot");
}

function scheduleBotTurn() {
  if (botTimerId) clearTimeout(botTimerId);
  if (isOnline() || !state || state.turn !== "bot" || state.isResolving || tutorialActive) return;

  const myMatchId = state.matchId;
  botThinking = true;
  render();

  const delay = state.bot.hand.length === 0
    ? 1000
    : state.player.passed
      ? 1650 + Math.random() * 650
      : 1450 + Math.random() * 900;

  botTimerId = setTimeout(() => {
    botTimerId = null;
    if (isOnline() || !state || state.matchId !== myMatchId || state.turn !== "bot" || state.isResolving || tutorialActive) {
      botThinking = false;
      return;
    }
    botThinking = false;

    const d = state.difficulty || "medium";
    const move = d === "easy"
      ? chooseEasyBotMove()
      : d === "pro"
        ? chooseProBotMove()
        : chooseMediumBotMove();

    executeBotMove(move);
  }, delay);
}

// --- МОДАЛКИ ---
function openLogModal() {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = "Журнал боя";
  document.getElementById("modal-text").textContent = "";
  document.getElementById("modal-cards").innerHTML = "";
  const extra = document.getElementById("modal-extra");
  extra.innerHTML = `<div class="log-list">${
    state && state.logs.length
      ? state.logs.map(l => `<div>${l}</div>`).join("")
      : "<div>Ходов пока нет.</div>"
  }</div>`;
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = `<button onclick="document.getElementById('modal').classList.add('hidden')">Закрыть</button>`;
  modal.classList.remove("hidden");
}

function openMedicModal(validCards) {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = "Способность: Медик";
  document.getElementById("modal-text").textContent = "Выбери отряд из твоего сброса для воскрешения:";
  document.getElementById("modal-extra").innerHTML = "";
  const container = document.getElementById("modal-cards");
  document.getElementById("modal-actions").innerHTML = "";
  container.innerHTML = "";

  validCards.forEach(c => {
    const el = createCardElement(c, c.power, "");
    el.onclick = () => {
      hideCardTooltip();
      state.player.graveyard = state.player.graveyard.filter(g => g.uid !== c.uid);
      const targetRow = c.row === "agile" ? "melee" : c.row;
      state.player.rows[targetRow].push(c);
      state.lastPlayedUids.push(c.uid);
      queueFlight(c.uid, captureRectBySelector(".pile-player-grave"), false);
      SoundManager.playSfx("card");
      logEvent(`💚 Ты воскресила: ${c.name}!`);
      modal.classList.add("hidden");
      finishTurn("player");
    };
    container.appendChild(el);
  });

  modal.classList.remove("hidden");
}

function openStealModal(validCards) {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = "Каденс: Перехват";
  document.getElementById("modal-text").textContent = "Выбери карту из сброса противника — она попадёт к тебе в руку:";
  document.getElementById("modal-extra").innerHTML = "";
  const container = document.getElementById("modal-cards");
  document.getElementById("modal-actions").innerHTML = "";
  container.innerHTML = "";

  validCards.forEach(c => {
    const el = createCardElement(c, c.power, "");
    el.onclick = () => {
      hideCardTooltip();
      state.bot.graveyard = state.bot.graveyard.filter(g => g.uid !== c.uid);
      state.player.hand.push(c);
      queueFlight(c.uid, captureRectBySelector(".pile-bot-grave"), true);
      SoundManager.playSfx("card");
      modal.classList.add("hidden");
      logEvent(`👑 Ты перехватила из сброса врага: ${c.name}!`);
      finishTurn("player");
    };
    container.appendChild(el);
  });

  modal.classList.remove("hidden");
}

function openInfoModal(title, text, cards) {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-text").textContent = cards.length ? text : "Пока пусто.";
  document.getElementById("modal-extra").innerHTML = "";
  const container = document.getElementById("modal-cards");
  const actions = document.getElementById("modal-actions");
  container.innerHTML = "";
  actions.innerHTML = `<button onclick="document.getElementById('modal').classList.add('hidden')">Закрыть</button>`;
  cards.forEach(c => container.appendChild(createCardElement(c, c.power, "")));
  modal.classList.remove("hidden");
}

function showGameOverModal(lastRoundMsg) {
  const modal = document.getElementById("modal");
  const won = state.bot.gems <= 0 && state.player.gems > 0;
  const draw = state.bot.gems <= 0 && state.player.gems <= 0;

  document.getElementById("modal-title").textContent = draw ? "Ничья!" : won ? "Победа! 👑" : "Поражение...";
  document.getElementById("modal-text").textContent = lastRoundMsg;
  document.getElementById("modal-extra").innerHTML = "";
  document.getElementById("modal-cards").innerHTML = "";

  const btn = document.createElement("button");
  btn.textContent = "Сыграть ещё раз";
  btn.onclick = () => {
    modal.classList.add("hidden");
    openFactionModal();
  };
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";
  actions.appendChild(btn);
  modal.classList.remove("hidden");
}

// --- ОТРИСОВКА ---
function createCardElement(card, displayedPower, powerClass) {
  const el = document.createElement("div");
  el.className = `card f-${card.faction || "neutral"}`;
  el.dataset.uid = card.uid;
  if (card.ability === "hero") el.classList.add("hero");
  if (card.type) el.classList.add("special");
  if (card.uid === selectedCardUid) el.classList.add("selected");
  if (state && state.lastPlayedUids.includes(card.uid)) el.classList.add("just-played");

  el.innerHTML = buildCardInnerHtml(card, displayedPower, powerClass);

  el.addEventListener("mouseenter", (e) => showCardTooltip(card, e));
  el.addEventListener("mousemove", moveCardTooltip);
  el.addEventListener("mouseleave", hideCardTooltip);
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    openBigCardPreview(card, displayedPower);
  });

  let pressTimer = null;
  let longPressTriggered = false;

  el.addEventListener("touchstart", () => {
    longPressTriggered = false;
    pressTimer = setTimeout(() => {
      longPressTriggered = true;
      if (window.getSelection) window.getSelection().removeAllRanges();
      openBigCardPreview(card, displayedPower);
    }, 450);
  }, { passive: true });

  el.addEventListener("touchmove", () => {
    clearTimeout(pressTimer);
  }, { passive: true });

  el.addEventListener("touchend", () => {
    clearTimeout(pressTimer);
  });

  el.addEventListener("click", (e) => {
    if (longPressTriggered) {
      e.preventDefault();
      e.stopImmediatePropagation();
      longPressTriggered = false;
    }
  }, true);

  return el;
}

function renderGems(id, count) {
  const box = document.getElementById(id);
  box.innerHTML = "";
  for (let i = 0; i < 2; i++) {
    const gem = document.createElement("div");
    gem.className = "gem" + (i >= count ? " lost" : "");
    box.appendChild(gem);
  }
}

function render() {
  if (!state) return;
  hideCardTooltip();
  const selected = getSelectedCard();
  if (!selected) updateSelectedPreview(null);

  document.getElementById("player-faction-tag").textContent = FACTIONS[state.player.faction].name;

  const dMeta = DIFFICULTY_META[state.difficulty || "medium"];
  document.getElementById("bot-faction-tag").textContent = state.isOnline
    ? `👤 ${FACTIONS[state.bot.faction].name}`
    : `${dMeta.icon} ${FACTIONS[state.bot.faction].name}`;
  document.getElementById("bot-faction-tag").title = state.isOnline
    ? `Комната: ${state.roomCode}`
    : `Сложность бота: ${dMeta.name}`;

  document.getElementById("player-leader-name").textContent = FACTIONS[state.player.faction].leaderName;
  document.getElementById("bot-leader-name").textContent = FACTIONS[state.bot.faction].leaderName;
  updateLeaderPortrait("player-leader-img", FACTIONS[state.player.faction].leaderImg);
  updateLeaderPortrait("bot-leader-img", FACTIONS[state.bot.faction].leaderImg);

  document.getElementById("player-total").textContent = getTotalScore("player");
  document.getElementById("bot-total").textContent = getTotalScore("bot");
  renderGems("player-gems", state.player.gems);
  renderGems("bot-gems", state.bot.gems);

  const pStatus = document.getElementById("player-status");
  pStatus.textContent = state.player.passed ? "Пас" : state.turn === "player" ? "Твой ход" : "Ждёт";
  pStatus.className = "status-badge " + (state.player.passed ? "passed" : state.turn === "player" ? "active" : "");

  const bStatus = document.getElementById("bot-status");
  if (state.isOnline) {
    bStatus.textContent = !state.bot.connected
      ? "Не в сети..."
      : state.bot.passed
        ? "Пас"
        : state.turn === "bot"
          ? "Ходит..."
          : `Карт: ${state.bot.hand.length}`;
    bStatus.className = "status-badge " + (state.bot.passed ? "passed" : state.turn === "bot" ? "thinking" : "");
  } else {
    bStatus.textContent = state.bot.passed ? "Пас" : (state.turn === "bot" || botThinking) ? "Думает..." : `Карт: ${state.bot.hand.length}`;
    bStatus.className = "status-badge " + (state.bot.passed ? "passed" : (state.turn === "bot" || botThinking) ? "thinking" : "");
  }

  document.getElementById("player-leader").classList.toggle("used", state.player.leaderUsed);
  document.getElementById("bot-leader").classList.toggle("used", state.bot.leaderUsed);
  document.getElementById("pass-btn").disabled = state.turn !== "player" || state.player.passed || state.isResolving;

  const weatherSlot = document.getElementById("weather-slot");
  weatherSlot.classList.toggle("target-highlight", !!(selected && selected.type === "weather"));
  document.getElementById("weather-cards").innerHTML = state.weather.length
    ? state.weather.map(w => `<span class="weather-pill">${WEATHER_NAMES[w]}</span>`).join("")
    : "Ясно";

  document.getElementById("player-deck-count").textContent = state.player.deck.length;
  document.getElementById("player-grave-count").textContent = state.player.graveyard.length;
  document.getElementById("bot-deck-count").textContent = state.bot.deck.length;
  document.getElementById("bot-grave-count").textContent = state.bot.graveyard.length;
  document.getElementById("round-info").textContent = `Раунд ${state.round}`;

  document.querySelectorAll(".battle-row").forEach(rowEl => {
    const owner = rowEl.dataset.owner;
    const rowName = rowEl.dataset.row;
    const rowCards = state[owner].rows[rowName];
    const isWeather = state.weather.includes(WEATHER_MAP[rowName]);
    const hasSpecialHorn = state[owner].horns[rowName];
    const hasUnitHorn = state[owner].rows[rowName].some(c => c.ability === "horn_unit");
    const isHorn = hasSpecialHorn || hasUnitHorn;

    rowEl.classList.toggle("weather-active", isWeather);
    rowEl.classList.toggle("horn-active", isHorn);
    rowEl.classList.toggle("horn-special", hasSpecialHorn);
    rowEl.classList.remove("scorch-flash");
    if (state.flashRows.includes(`${owner}-${rowName}`)) {
      void rowEl.offsetWidth;
      rowEl.classList.add("scorch-flash");
    }

    let isTarget = false;
    if (selected) {
      if (selected.type === "scorch") isTarget = true;
      else if (selected.type === "horn" && owner === "player" && !state.player.horns[rowName]) isTarget = true;
      else if (selected.row) {
        const expectedOwner = selected.ability === "spy" ? "bot" : "player";
        const validRow = selected.row === "agile" ? (rowName === "melee" || rowName === "ranged") : rowName === selected.row;
        if (owner === expectedOwner && validRow) isTarget = true;
      }
    }
    rowEl.classList.toggle("target-highlight", isTarget);
    rowEl.onclick = () => handleRowClick(owner, rowName);

    document.getElementById(`score-${owner}-${rowName}`).textContent = getRowScore(owner, rowName);

    const cardsContainer = document.getElementById(`cards-${owner}-${rowName}`);
    cardsContainer.innerHTML = "";
    rowCards.forEach(card => {
      const eff = getCardEffectivePower(card, rowCards, isWeather, isHorn);
      const pClass = eff > card.power ? "buffed" : eff < card.power ? "debuffed" : "";
      const cardEl = createCardElement(card, eff, pClass);

      if (selected && selected.type === "decoy" && owner === "player" && card.ability !== "hero" && card.type !== "decoy") {
        cardEl.classList.add("target-highlight");
        cardEl.onclick = e => {
          e.stopPropagation();
          handleBoardUnitClick(owner, rowName, card);
        };
      }
      cardsContainer.appendChild(cardEl);
    });
  });

  const handEl = document.getElementById("player-hand");
  handEl.innerHTML = "";
  state.player.hand.forEach(card => {
    const el = createCardElement(card, card.power, "");
    el.onclick = () => handleHandCardClick(card);
    handEl.appendChild(el);
  });

  // Запускаем полёты карт после отрисовки
  Object.entries(state.flightSources).forEach(([uid, info]) => {
    const targetEl = document.querySelector(`[data-uid="${uid}"]`);
    if (targetEl && info.rect) {
      launchFlightGhost(targetEl, info.rect, info.flip);
    }
  });

  // Дым от Шпиона после приземления
  if (state.pendingSmokeUid) {
    const smokeUid = state.pendingSmokeUid;
    state.pendingSmokeUid = null;
    setTimeout(() => {
      const spyEl = document.querySelector(`[data-uid="${smokeUid}"]`);
      if (spyEl) triggerSpySmokeAtRect(spyEl.getBoundingClientRect());
    }, 260);
  }

  state.flightSources = {};
  state.flashRows = [];
}
function updateSelectedPreview(card) {
  const previewEl = document.getElementById("selected-card-preview");
  if (!previewEl) return;

  if (!card) {
    previewEl.classList.add("hidden");
    previewEl.innerHTML = "";
    return;
  }

  const pClass = "";
  previewEl.className = `selected-card-preview card f-${card.faction || "neutral"}`;
  if (card.ability === "hero") previewEl.classList.add("hero");
  if (card.type) previewEl.classList.add("special");

  previewEl.innerHTML = buildCardInnerHtml(card, card.power, pClass);
  previewEl.classList.remove("hidden");
}

// Создаём слои погоды и кружок рога внутри каждого ряда
document.querySelectorAll(".battle-row").forEach(rowEl => {
  const fxBack = document.createElement("div");
  fxBack.className = "weather-fx weather-fx-back";
  fxBack.innerHTML = `<div class="weather-back"></div>`;

  const fxFront = document.createElement("div");
  fxFront.className = "weather-fx weather-fx-front";

  let extraHtml = "";
  if (rowEl.dataset.row === "melee") {
    extraHtml = `<img class="windigo-spirit" src="windigo.png" alt="" />`;
  } else if (rowEl.dataset.row === "siege") {
    extraHtml = `
      <img class="rain-cloud c1" src="cloud.png" alt="" />
      <img class="rain-cloud c2" src="cloud.png" alt="" />
      <img class="rain-cloud c3" src="cloud.png" alt="" />
    `;
  }

  fxFront.innerHTML = `<div class="weather-front"></div>${extraHtml}`;

  rowEl.prepend(fxBack);
  const hornBadge = document.createElement("div");
  hornBadge.className = "horn-slot-badge";
  hornBadge.innerHTML = `<span class="horn-mult">×2</span>`;
  rowEl.append(hornBadge);
  rowEl.append(fxFront);
});

if (typeof OnlineClient !== "undefined" && OnlineClient.hasRoomParam()) {
  OnlineClient.openLobby();
} else {
  openFactionModal();
}