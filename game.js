const WEATHER_MAP = { melee: "frost", ranged: "fog", siege: "rain" };
const WEATHER_NAMES = { frost: "Мороз (ближний)", fog: "Мгла (луки)", rain: "Ливень (осада)" };

let state = null;
let selectedCardUid = null;
let matchCounter = 0;
let toastTimer = null;

// Первый клик запускает музыку
document.addEventListener("pointerdown", () => SoundManager.tryStartMusic(), { once: true });
document.addEventListener("selectstart", (e) => e.preventDefault());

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
  const isSpecial = !!card.type; // Погода, Казнь, Рог, Чучело — без флага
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

  // Удаляем старый блок описания, если был, и рисуем актуальный под картой
  const oldBox = document.getElementById("big-card-desc-box");
  if (oldBox) oldBox.remove();

  const rowBadge =
    card.isLeader ? "👑 Лидер фракции" :
    card.row === "melee" ? "⚔️ Ближний бой" :
    card.row === "ranged" ? "🏹 Дальнобойный ряд" :
    card.row === "siege" ? "🏰 Осадный ряд" :
    card.row === "agile" ? "⚔️🏹 Ближний или Луки" : "✨ Спецкарта";

  const baseNote = (!card.type && powerVal !== card.power) ? ` • базовая сила: ${card.power}` : "";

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

// --- ПОЛЁТ КАРТ (FLIP-АНИМАЦИЯ ИЗ РУКИ / КОЛОДЫ НА СТОЛ) ---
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

// --- ВЫБОР ФРАКЦИИ И СТАРТ ---
function openFactionModal() {
  const modal = document.getElementById("modal");
  document.getElementById("modal-title").textContent = "Выбери свою фракцию";
  document.getElementById("modal-text").textContent = "Все карты открыты! Бот выберет случайную противоположную колоду.";
  document.getElementById("modal-cards").innerHTML = "";
  document.getElementById("modal-actions").innerHTML = "";

  const extra = document.getElementById("modal-extra");
  extra.innerHTML = `<div class="faction-grid" id="faction-grid"></div>`;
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
      initGame(f.id, botFaction);
    };
    grid.appendChild(card);
  });

  modal.classList.remove("hidden");
}

function initGame(playerFaction, botFaction) {
  matchCounter += 1;
  const playerDeck = shuffle(createDeckForFaction(playerFaction));
  const botDeck = shuffle(createDeckForFaction(botFaction));

  state = {
    matchId: matchCounter,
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

  selectedCardUid = null;
  SoundManager.restartMusic(); // Перезапуск музыки с нуля для новой игры!
  logEvent(`Начало матча! Ты (${FACTIONS[playerFaction].name}) против Бота (${FACTIONS[botFaction].name}).`);
  render();
  openMulliganModal();
}

// --- МУЛЛИГАН ---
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

  // Двойник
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

  // Казнь ряда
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

  // Медик
  if (card.ability === "medic") {
    const validRevives = state[owner].graveyard.filter(
      c => c.row && c.ability !== "hero" && c.type !== "decoy"
    );
    if (validRevives.length > 0) {
      if (owner === "player") {
        openMedicModal(validRevives);
        return "wait_modal";
      } else {
        validRevives.sort((a, b) => b.power - a.power);
        const revived = validRevives[0];
        state.bot.graveyard = state.bot.graveyard.filter(c => c.uid !== revived.uid);
        const rName = revived.row === "agile" ? "melee" : revived.row;
        state.bot.rows[rName].push(revived);
        state.lastPlayedUids.push(revived.uid);
        queueFlight(revived.uid, captureRectBySelector(".pile-bot-grave"), true);
        logEvent(`💚 Медик бота воскресил: ${revived.name}!`);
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
    SoundManager.fadeOutMusic(1500); // Плавно затухает музыка в конце игры!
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
    showToast("Выбор отменён.");
  } else {
    selectedCardUid = card.uid;
    if (card.type === "weather") showToast("Нажми на рамку Погоды слева.", true);
    else if (card.type === "horn") showToast("Нажми на свой ряд без рога.", true);
    else if (card.type === "scorch") showToast("Нажми на любой ряд, чтобы сжечь макс. карты.", true);
    else if (card.type === "decoy") showToast("Нажми на свою обычную карту на столе.", true);
    else if (card.ability === "spy") showToast("Шпион! Нажми на подсвеченный ряд врага.", true);
    else showToast("Нажми на подсвеченный ряд, чтобы поставить карту.", true);
  }
  render();
}

function handleRowClick(owner, rowName) {
  if (state.turn !== "player" || state.isResolving) return;
  const card = getSelectedCard();
  if (!card) return;

  if (card.type === "scorch") {
    state.player.hand = state.player.hand.filter(c => c.uid !== card.uid);
    playScorch("player", card);
    finishTurn("player");
    return;
  }

  if (card.type === "horn" && owner === "player" && !state.player.horns[rowName]) {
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
  openInfoModal("Сброс бота", "Карты бота в сбросе:", state.bot.graveyard);
});

document.getElementById("restart-btn").addEventListener("click", openFactionModal);

// --- БОТ ---
function scheduleBotTurn() {
  const myMatchId = state.matchId;
  setTimeout(() => {
    if (!state || state.matchId !== myMatchId || state.turn !== "bot" || state.isResolving) return;

    const pScore = getTotalScore("player");
    const bScore = getTotalScore("bot");

    if (state.player.passed && bScore > pScore) {
      state.bot.passed = true;
      SoundManager.playSfx("pass");
      logEvent("🏳️ Бот спасовал (он ведёт в счёте).");
      finishTurn("bot");
      return;
    }

    if (state.bot.hand.length === 0 && state.bot.leaderUsed) {
      state.bot.passed = true;
      SoundManager.playSfx("pass");
      logEvent("🏳️ Бот спасовал.");
      finishTurn("bot");
      return;
    }

    if (!state.player.passed && bScore - pScore > 20 && state.bot.hand.length <= 4) {
      state.bot.passed = true;
      SoundManager.playSfx("pass");
      logEvent("🏳️ Бот спасовал (бережёт карты).");
      finishTurn("bot");
      return;
    }

    if (!state.bot.leaderUsed) {
      const bf = state.bot.faction;
      state.lastPlayedUids = [];
if (bf === "equestria" && state.weather.length > 0) {
        state.bot.leaderUsed = true;
        state.weather = [];
        triggerClearSkyFx();
        SoundManager.playSfx("horn");
        triggerRainboomFx("bot", bestRow);
        logEvent("👑 Бот нажал Селестию — снял погоду!");
        finishTurn("bot");
        return;
      }
      if (bf === "swarm" && !state.bot.horns.melee && state.bot.rows.melee.length >= 2) {
        state.bot.leaderUsed = true;
        state.bot.horns.melee = true;
        SoundManager.playSfx("horn");
        logEvent("👑 Бот нажал Кризалис — удвоил ближний ряд!");
        finishTurn("bot");
        return;
      }
      if (bf === "clouds" && state.bot.deck.length > 0 && state.bot.hand.length <= 7) {
        state.bot.leaderUsed = true;
        drawCards("bot", 1);
        SoundManager.playSfx("card");
        logEvent("👑 Бот нажал Луну — взял +1 карту.");
        finishTurn("bot");
        return;
      }
      if (bf === "crystal") {
        const stealable = state.player.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy" && c.power >= 4);
        if (stealable.length > 0) {
          stealable.sort((a, b) => b.power - a.power);
          const pick = stealable[0];
          state.bot.leaderUsed = true;
          state.player.graveyard = state.player.graveyard.filter(c => c.uid !== pick.uid);
          state.bot.hand.push(pick);
          SoundManager.playSfx("horn");
          logEvent(`👑 Бот (Каденс) забрал из твоего сброса: ${pick.name}!`);
          finishTurn("bot");
          return;
        }
      }
    }

    if (state.bot.hand.length === 0) {
      state.bot.passed = true;
      SoundManager.playSfx("pass");
      logEvent("🏳️ Бот спасовал.");
      finishTurn("bot");
      return;
    }

    let candidates = state.bot.hand.filter(c => {
      if (c.type === "decoy" || c.type === "scorch") return false;
      if (c.type === "weather" && c.weatherType !== "clear") {
        const r = Object.keys(WEATHER_MAP).find(k => WEATHER_MAP[k] === c.weatherType);
        return getRowScore("player", r) > getRowScore("bot", r) + 4;
      }
      return true;
    });

    const card = candidates[0] || state.bot.hand[0];
    state.bot.hand = state.bot.hand.filter(c => c.uid !== card.uid);
    state.lastPlayedUids = [];

    if (card.type === "weather") {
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
    } else if (card.type === "horn") {
      state.bot.graveyard.push(card);
      const bestRow = ["melee", "ranged", "siege"].sort((a, b) => getRowScore("bot", b) - getRowScore("bot", a))[0];
      state.bot.horns[bestRow] = true;
      SoundManager.playSfx("horn");
      logEvent(`🎺 Бот сыграл ${card.name} на свой ряд (${bestRow}).`);
    } else if (card.type === "scorch") {
      playScorch("bot", card);
    } else if (card.type === "decoy") {
      state.bot.graveyard.push(card);
      SoundManager.playSfx("card");
      logEvent("🎭 Бот сбросил Чучело.");
    } else if (card.row) {
      let targetRow = card.row;
      if (targetRow === "agile") {
        targetRow = state.weather.includes("frost") && !state.weather.includes("fog") ? "ranged" : "melee";
      }
      const botStartRect = captureRectBySelector("#bot-leader") || captureRectBySelector(".pile-bot-deck");
      playUnitCard("bot", card, targetRow, botStartRect);
    }

    finishTurn("bot");
  }, 850);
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

  // Долгое нажатие пальцем на телефоне (вместо ПКМ)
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

  document.getElementById("player-faction-tag").textContent = FACTIONS[state.player.faction].name;
  document.getElementById("bot-faction-tag").textContent = FACTIONS[state.bot.faction].name;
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
  bStatus.textContent = state.bot.passed ? "Пас" : state.turn === "bot" ? "Думает..." : `Карт: ${state.bot.hand.length}`;
  bStatus.className = "status-badge " + (state.bot.passed ? "passed" : state.turn === "bot" ? "active" : "");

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
    const isHorn = rowHasHorn(owner, rowName);

    rowEl.classList.toggle("weather-active", isWeather);
    rowEl.classList.toggle("horn-active", isHorn);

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
    if (state.pendingSmokeUid) {
    const smokeUid = state.pendingSmokeUid;
    state.pendingSmokeUid = null;
    setTimeout(() => {
      const spyEl = document.querySelector(`[data-uid="${smokeUid}"]`);
      if (spyEl) triggerSpySmokeAtRect(spyEl.getBoundingClientRect());
    }, 260);
  }
    const targetEl = document.querySelector(`[data-uid="${uid}"]`);
    if (targetEl && info.rect) {
      launchFlightGhost(targetEl, info.rect, info.flip);
    }
  });

  state.flightSources = {};
  state.flashRows = [];
}

// Создаём задний (под картами) и передний (над картами) слои погоды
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
  rowEl.append(fxFront);
});

openFactionModal();