const OnlineClient = (() => {
  let socket = null;
  let active = false;
  let roomCode = null;
  let token = null;
  let myRole = null;
  let lastPhase = null;
  let lastSentCardRect = null;
  let onlineFaction = "equestria";
  let lastView = null;

  function ensureSocket() {
    if (socket) return socket;
    if (typeof io === "undefined") return null;

    socket = io();

    socket.on("room_state", (view) => {
      applyServerState(view);
    });

    socket.on("connect", () => {
      if (active && roomCode && token) {
        socket.emit("rejoin_room", { code: roomCode, token }, (res) => {
          if (!res || !res.ok) leaveRoom(true);
        });
      }
    });

    return socket;
  }

  function hasRoomParam() {
    const params = new URLSearchParams(window.location.search);
    return !!(params.get("room") || "").trim();
  }

  function getRoomParam() {
    const params = new URLSearchParams(window.location.search);
    return (params.get("room") || "").trim().toUpperCase().slice(0, 6);
  }

  function isActive() {
    return active;
  }

  function saveSession() {
    if (roomCode && token) {
      sessionStorage.setItem("mlp_gwent_room", JSON.stringify({ code: roomCode, token }));
    }
  }

  function clearSession() {
    sessionStorage.removeItem("mlp_gwent_room");
  }

  function leaveRoom(silent = false) {
    active = false;
    roomCode = null;
    token = null;
    myRole = null;
    lastPhase = null;
    lastView = null;
    clearSession();
    if (!silent) {
      state = null;
      selectedCardUid = null;
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }
  }

  function mapFromKey(fromKey) {
    if (fromKey === "myHand") return lastSentCardRect || captureRectBySelector(".hand-row");
    if (fromKey === "oppLeader") return captureRectBySelector("#bot-leader") || captureRectBySelector(".pile-bot-deck");
    if (fromKey === "myDeck") return captureRectBySelector(".pile-player-deck");
    if (fromKey === "oppDeck") return captureRectBySelector(".pile-bot-deck");
    if (fromKey === "myGrave") return captureRectBySelector(".pile-player-grave");
    if (fromKey === "oppGrave") return captureRectBySelector(".pile-bot-grave");
    return null;
  }

  function applyServerState(view) {
    if (!active) return;
    lastView = view;

    const prevPhase = lastPhase;
    lastPhase = view.phase;

    const prevLogs = state && state.isOnline ? state.logs : [];
    const opp = view.opp || {
      faction: "equestria",
      gems: 2,
      passed: false,
      leaderUsed: false,
      deckCount: 0,
      handCount: 0,
      graveyard: [],
      rows: { melee: [], ranged: [], siege: [] },
      horns: { melee: false, ranged: false, siege: false },
      connected: false
    };

    state = {
      isOnline: true,
      roomCode: view.code,
      matchId: 0,
      difficulty: "medium",
      round: view.round,
      turn: view.myTurn ? "player" : "bot",
      isResolving: view.phase !== "playing" || !!view.pendingChoice,
      weather: view.weather || [],
      lastPlayedUids: (view.fx && view.fx.lastPlayedUids) ? view.fx.lastPlayedUids : [],
      flightSources: {},
      flashRows: (view.fx && view.fx.flashRows) ? view.fx.flashRows : [],
      pendingSmokeUid: (view.fx && view.fx.smokeUid) ? view.fx.smokeUid : null,
      logs: prevLogs,
      player: {
        faction: view.my.faction,
        gems: view.my.gems,
        passed: view.my.passed,
        leaderUsed: view.my.leaderUsed,
        deck: new Array(view.my.deckCount).fill(null),
        hand: view.my.hand || [],
        graveyard: view.my.graveyard || [],
        rows: view.my.rows || { melee: [], ranged: [], siege: [] },
        horns: view.my.horns || { melee: false, ranged: false, siege: false }
      },
      bot: {
        faction: opp.faction,
        gems: opp.gems,
        passed: opp.passed,
        leaderUsed: opp.leaderUsed,
        deck: new Array(opp.deckCount).fill(null),
        hand: new Array(opp.handCount).fill(null),
        graveyard: opp.graveyard || [],
        rows: opp.rows || { melee: [], ranged: [], siege: [] },
        horns: opp.horns || { melee: false, ranged: false, siege: false },
        connected: opp.connected
      }
    };

    if (view.fx) {
      if (view.fx.text) logEvent(view.fx.text);
      if (view.fx.sfx) SoundManager.playSfx(view.fx.sfx);
      if (view.fx.clearSky) triggerClearSkyFx();
      if (view.fx.rainboom) triggerRainboomFx(view.fx.rainboom.owner, view.fx.rainboom.row);
      if (view.fx.flights) {
        view.fx.flights.forEach(f => {
          const rect = mapFromKey(f.from);
          if (rect) queueFlight(f.uid, rect, f.flip);
        });
      }
    }
    lastSentCardRect = null;

    if (view.phase === "mulligan" && prevPhase !== "mulligan") {
      SoundManager.restartMusic();
    }
    if (view.phase === "game_over" && prevPhase !== "game_over") {
      SoundManager.fadeOutMusic(1500);
    }

    selectedCardUid = null;
    render();
    syncOnlineModal(view);
  }

  function syncOnlineModal(view) {
    const modal = document.getElementById("modal");
    const titleEl = document.getElementById("modal-title");
    const textEl = document.getElementById("modal-text");
    const extraEl = document.getElementById("modal-extra");
    const cardsEl = document.getElementById("modal-cards");
    const actionsEl = document.getElementById("modal-actions");

    if (view.phase === "lobby") {
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${view.code}`;
      titleEl.textContent = "Ожидание соперника...";
      textEl.textContent = "Скинь другу код комнаты или нажми «Скопировать ссылку».";
      extraEl.innerHTML = `
        <div class="room-code-box">${view.code}</div>
        <div class="online-link-hint">${inviteUrl}</div>
      `;
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const copyBtn = document.createElement("button");
      copyBtn.textContent = "📋 Скопировать ссылку";
      copyBtn.onclick = () => {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(inviteUrl).catch(() => {});
        }
        copyBtn.textContent = "✅ Скопировано!";
        setTimeout(() => { copyBtn.textContent = "📋 Скопировать ссылку"; }, 1800);
      };

      const exitBtn = document.createElement("button");
      exitBtn.className = "modal-tut-btn";
      exitBtn.textContent = "Выйти в меню";
      exitBtn.onclick = () => { leaveRoom(); openFactionModal(); };

      actionsEl.append(copyBtn, exitBtn);
      modal.classList.remove("hidden");
      return;
    }

    if (view.phase === "mulligan") {
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      if (!view.my.mulliganDone) {
        titleEl.textContent = `Муллиган (осталось замен: ${view.my.mulligansLeft})`;
        textEl.textContent = view.my.mulligansLeft > 0
          ? "ЛКМ — заменить карту, ПКМ — крупно."
          : "Замены закончились! Нажми «Готов к бою!».";

        view.my.hand.forEach(c => {
          const el = createCardElement(c, c.power, "");
          if (view.my.mulligansLeft > 0) {
            el.onclick = () => {
              SoundManager.playSfx("card");
              socket.emit("mulligan_swap", { code: roomCode, token, cardUid: c.uid });
            };
          }
          cardsEl.appendChild(el);
        });

        const readyBtn = document.createElement("button");
        readyBtn.textContent = "Готов к бою!";
        readyBtn.onclick = () => {
          SoundManager.playSfx("card");
          socket.emit("mulligan_done", { code: roomCode, token });
        };
        actionsEl.appendChild(readyBtn);
      } else {
        titleEl.textContent = "Ждём соперника...";
        textEl.textContent = "Ты готов(а)! Как только друг закончит муллиган, начнётся 1-й раунд.";
      }
      modal.classList.remove("hidden");
      return;
    }

    if (view.phase === "choose_first") {
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      if (view.waitingFirstChoice === "me") {
        titleEl.textContent = "Пассивка Облачного Легиона";
        textEl.textContent = "Выбери, кто ходит первым в 1-м раунде:";
        const b1 = document.createElement("button");
        b1.textContent = "Я хожу первым";
        b1.onclick = () => socket.emit("choose_first", { code: roomCode, token, choice: "me" });
        const b2 = document.createElement("button");
        b2.textContent = "Соперник ходит первым";
        b2.onclick = () => socket.emit("choose_first", { code: roomCode, token, choice: "opp" });
        actionsEl.append(b1, b2);
      } else {
        titleEl.textContent = "Выбор первого хода";
        textEl.textContent = "Соперник (Облачный Легион) выбирает, кто ходит первым...";
      }
      modal.classList.remove("hidden");
      return;
    }

    if (view.phase === "round_end" && view.roundSummary) {
      const s = view.roundSummary;
      titleEl.textContent = `Итог Раунда ${s.round}`;
      textEl.textContent = s.outcome === "win"
        ? `Ты выиграл(а) раунд! (${s.myScore} : ${s.oppScore})`
        : s.outcome === "lose"
          ? `Раунд за соперником (${s.myScore} : ${s.oppScore})`
          : `Ничья! (${s.myScore} : ${s.oppScore})`;
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const btn = document.createElement("button");
      btn.textContent = s.myReady ? "Ждём соперника..." : `К Раунду ${s.round + 1}`;
      btn.disabled = s.myReady;
      btn.onclick = () => socket.emit("next_round", { code: roomCode, token });
      actionsEl.appendChild(btn);
      modal.classList.remove("hidden");
      return;
    }

    if (view.phase === "game_over") {
      const out = view.gameOverOutcome;
      const s = view.roundSummary;
      titleEl.textContent = out === "win" ? "Победа! 👑" : out === "lose" ? "Поражение..." : "Ничья!";
      textEl.textContent = s ? `Последний раунд: ${s.myScore} : ${s.oppScore}` : "Матч окончен.";
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      const rematchBtn = document.createElement("button");
      rematchBtn.textContent = view.myRematchReady ? "Ждём соперника..." : "🔄 Реванш";
      rematchBtn.disabled = view.myRematchReady;
      rematchBtn.onclick = () => socket.emit("rematch", { code: roomCode, token, factionId: view.my.faction });

      const menuBtn = document.createElement("button");
      menuBtn.className = "modal-tut-btn";
      menuBtn.textContent = "Выйти в меню";
      menuBtn.onclick = () => { leaveRoom(); openFactionModal(); };

      actionsEl.append(rematchBtn, menuBtn);
      modal.classList.remove("hidden");
      return;
    }

    if (view.pendingChoice) {
      const isMedic = view.pendingChoice.type === "medic";
      titleEl.textContent = isMedic ? "Способность: Медик" : "Каденс: Перехват";
      textEl.textContent = isMedic
        ? "Выбери отряд из твоего сброса для воскрешения:"
        : "Выбери карту из сброса соперника — она попадёт в твою руку:";
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";

      view.pendingChoice.cards.forEach(c => {
        const el = createCardElement(c, c.power, "");
        el.onclick = () => {
          hideCardTooltip();
          socket.emit("pick_card", { code: roomCode, token, cardUid: c.uid });
        };
        cardsEl.appendChild(el);
      });
      modal.classList.remove("hidden");
      return;
    }

    modal.classList.add("hidden");
  }

  function openLobby() {
    const s = ensureSocket();
    const modal = document.getElementById("modal");
    const titleEl = document.getElementById("modal-title");
    const textEl = document.getElementById("modal-text");
    const extraEl = document.getElementById("modal-extra");
    const cardsEl = document.getElementById("modal-cards");
    const actionsEl = document.getElementById("modal-actions");

    if (!s) {
      titleEl.textContent = "Онлайн-сервер не запущен";
      textEl.textContent = "Для игры с другом открой игру через сервер (npm start или ссылку на Render).";
      extraEl.innerHTML = "";
      cardsEl.innerHTML = "";
      actionsEl.innerHTML = "";
      const backBtn = document.createElement("button");
      backBtn.textContent = "← Назад";
      backBtn.onclick = openFactionModal;
      actionsEl.appendChild(backBtn);
      modal.classList.remove("hidden");
      return;
    }

    const prefill = getRoomParam();
    titleEl.textContent = "🌐 Игра с другом (Онлайн)";
    textEl.textContent = "Выбери свою фракцию, затем создай комнату или введи код от друга.";
    cardsEl.innerHTML = "";
    actionsEl.innerHTML = "";

    extraEl.innerHTML = `
      <div class="difficulty-picker" id="online-faction-picker"></div>
      <div class="online-lobby-box">
        <div class="join-row">
          <input id="room-code-input" class="room-input" type="text" maxlength="6" placeholder="КОД (напр. A7K9M2)" value="${prefill}" />
          <button id="btn-join-room" class="online-action-btn">Войти</button>
        </div>
        <div class="online-error" id="online-error"></div>
      </div>
    `;

    const fPicker = document.getElementById("online-faction-picker");
    Object.values(FACTIONS).forEach(f => {
      const b = document.createElement("button");
      b.className = "diff-btn" + (onlineFaction === f.id ? " active" : "");
      b.textContent = f.name;
      b.onclick = () => {
        onlineFaction = f.id;
        fPicker.querySelectorAll(".diff-btn").forEach(x => x.classList.remove("active"));
        b.classList.add("active");
      };
      fPicker.appendChild(b);
    });

    const errEl = document.getElementById("online-error");

    const createBtn = document.createElement("button");
    createBtn.textContent = "➕ Создать комнату";
    createBtn.onclick = () => {
      errEl.textContent = "";
      s.emit("create_room", { factionId: onlineFaction }, (res) => {
        if (!res || !res.ok) {
          errEl.textContent = (res && res.error) || "Не удалось создать комнату.";
          return;
        }
        active = true;
        roomCode = res.code;
        token = res.token;
        myRole = res.role;
        saveSession();
      });
    };

    document.getElementById("btn-join-room").onclick = () => {
      const code = (document.getElementById("room-code-input").value || "").trim().toUpperCase();
      errEl.textContent = "";
      if (!code) {
        errEl.textContent = "Введи код комнаты!";
        return;
      }
      s.emit("join_room", { code, factionId: onlineFaction }, (res) => {
        if (!res || !res.ok) {
          errEl.textContent = (res && res.error) || "Ошибка входа в комнату.";
          return;
        }
        active = true;
        roomCode = res.code;
        token = res.token;
        myRole = res.role;
        saveSession();
      });
    };

    const backBtn = document.createElement("button");
    backBtn.className = "modal-tut-btn";
    backBtn.textContent = "← К боту";
    backBtn.onclick = openFactionModal;

    actionsEl.append(createBtn, backBtn);
    modal.classList.remove("hidden");
  }

  function playCard(cardUid, targetRow, targetCardUid, startRect = null) {
    if (!active || !socket) return;
    lastSentCardRect = startRect;
    socket.emit("play_card", { code: roomCode, token, cardUid, targetRow, targetCardUid });
  }

  function useLeader() {
    if (!active || !socket) return;
    socket.emit("use_leader", { code: roomCode, token });
  }

  function pass() {
    if (!active || !socket) return;
    socket.emit("pass", { code: roomCode, token });
  }

  return {
    isActive,
    hasRoomParam,
    openLobby,
    leaveRoom,
    playCard,
    useLeader,
    pass
  };
})();