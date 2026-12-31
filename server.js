const path = require("path");
const http = require("http");
const crypto = require("crypto");
const express = require("express");
const { Server } = require("socket.io");
const { FACTIONS, createDeckForFaction } = require("./cards.js");

const PORT = process.env.PORT || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e5,
  cors: { origin: false }
});

// Не отдаём серверные и скрытые файлы в браузер
app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  if (
    lower === "/server.js" ||
    lower === "/package.json" ||
    lower === "/package-lock.json" ||
    lower.startsWith("/.") ||
    lower.startsWith("/node_modules")
  ) {
    return res.status(403).send("Forbidden");
  }
  next();
});
app.use(express.static(path.join(__dirname)));

const WEATHER_MAP = { melee: "frost", ranged: "fog", siege: "rain" };
const VALID_ROWS = new Set(["melee", "ranged", "siege"]);
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const rooms = new Map();
const socketLimits = new Map();

function isRateLimited(socketId) {
  const now = Date.now();
  let entry = socketLimits.get(socketId);
  if (!entry || now - entry.windowStart > 2000) {
    entry = { count: 0, windowStart: now };
    socketLimits.set(socketId, entry);
  }
  entry.count += 1;
  return entry.count > 25;
}

function generateRoomCode() {
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function generateToken() {
  return crypto.randomBytes(16).toString("hex");
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createPlayerState(factionId, socketId, token) {
  const deck = shuffle(createDeckForFaction(factionId));
  return {
    faction: factionId,
    socketId,
    token,
    gems: 2,
    passed: false,
    leaderUsed: false,
    deck,
    hand: deck.splice(0, 10),
    graveyard: [],
    rows: { melee: [], ranged: [], siege: [] },
    horns: { melee: false, ranged: false, siege: false },
    mulligansLeft: 2,
    mulliganDone: false,
    nextRoundReady: false,
    rematchReady: false,
    rematchFaction: factionId
  };
}

function rowHasHorn(room, role, rowName) {
  return room[role].horns[rowName] || room[role].rows[rowName].some(c => c.ability === "horn_unit");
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

function getRowScore(room, role, rowName) {
  const rowCards = room[role].rows[rowName];
  const isWeather = room.weather.includes(WEATHER_MAP[rowName]);
  const isHorn = rowHasHorn(room, role, rowName);
  return rowCards.reduce((sum, c) => sum + getCardEffectivePower(c, rowCards, isWeather, isHorn), 0);
}

function getTotalScore(room, role) {
  return getRowScore(room, role, "melee") + getRowScore(room, role, "ranged") + getRowScore(room, role, "siege");
}

function drawCards(player, count) {
  for (let i = 0; i < count; i++) {
    if (player.deck.length > 0) player.hand.push(player.deck.pop());
  }
}

function mapRoleToSide(viewerRole, targetRole) {
  return viewerRole === targetRole ? "player" : "bot";
}

function buildViewForRole(room, role, fx = null) {
  const oppRole = role === "p1" ? "p2" : "p1";
  const me = room[role];
  const opp = room[oppRole];

  let pendingChoice = null;
  if (room.pendingChoice && room.pendingChoice.role === role) {
    if (room.pendingChoice.type === "medic") {
      pendingChoice = {
        type: "medic",
        cards: me.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy")
      };
    } else if (room.pendingChoice.type === "steal") {
      pendingChoice = {
        type: "steal",
        cards: opp.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy")
      };
    }
  }

  let roundSummary = null;
  if (room.roundSummary) {
    const s = room.roundSummary;
    roundSummary = {
      round: s.round,
      myScore: role === "p1" ? s.p1Score : s.p2Score,
      oppScore: role === "p1" ? s.p2Score : s.p1Score,
      outcome: s.winner === "draw" ? "draw" : (s.winner === role ? "win" : "lose"),
      myReady: me.nextRoundReady,
      oppReady: opp ? opp.nextRoundReady : false
    };
  }

  return {
    code: room.code,
    role,
    phase: room.phase,
    round: room.round,
    weather: room.weather,
    myTurn: room.phase === "playing" && room.turn === role && !room.pendingChoice,
    waitingFirstChoice: room.phase === "choose_first" ? (room.firstChooser === role ? "me" : "opp") : null,
    waitingOpponentAction: !!room.pendingChoice && room.pendingChoice.role !== role,
    pendingChoice,
    roundSummary,
    gameOverOutcome: room.phase === "game_over"
      ? (room.matchWinner === "draw" ? "draw" : (room.matchWinner === role ? "win" : "lose"))
      : null,
    myRematchReady: me.rematchReady,
    oppRematchReady: opp ? opp.rematchReady : false,
    my: {
      faction: me.faction,
      gems: me.gems,
      passed: me.passed,
      leaderUsed: me.leaderUsed,
      deckCount: me.deck.length,
      hand: me.hand, // Только своя рука!
      graveyard: me.graveyard,
      rows: me.rows,
      horns: me.horns,
      mulligansLeft: me.mulligansLeft,
      mulliganDone: me.mulliganDone
    },
    opp: opp ? {
      faction: opp.faction,
      gems: opp.gems,
      passed: opp.passed,
      leaderUsed: opp.leaderUsed,
      deckCount: opp.deck.length,
      handCount: opp.hand.length, // НИКАКИХ чужих карт не отправляем!
      graveyard: opp.graveyard,
      rows: opp.rows,
      horns: opp.horns,
      mulliganDone: opp.mulliganDone,
      connected: !!opp.socketId
    } : null,
    fx
  };
}

function emitRoomState(room, fxForP1 = null, fxForP2 = null) {
  room.updatedAt = Date.now();
  if (room.p1 && room.p1.socketId) {
    io.to(room.p1.socketId).emit("room_state", buildViewForRole(room, "p1", fxForP1));
  }
  if (room.p2 && room.p2.socketId) {
    io.to(room.p2.socketId).emit("room_state", buildViewForRole(room, "p2", fxForP2));
  }
}

function makeMirroredFx(base) {
  const build = (viewer) => {
    const out = { ...base };
    if (base.actorRole) out.text = viewer === base.actorRole ? base.textSelf : base.textOpp;
    if (base.rainboom) {
      out.rainboom = {
        owner: mapRoleToSide(viewer, base.rainboom.role),
        row: base.rainboom.row
      };
    }
    if (base.flashTargets) {
      out.flashRows = base.flashTargets.map(t => `${mapRoleToSide(viewer, t.role)}-${t.row}`);
    }
    if (base.flights) {
      out.flights = base.flights.map(f => ({
        uid: f.uid,
        from: f.role === viewer ? f.fromSelf : f.fromOpp,
        flip: f.role !== viewer
      }));
    }
    return out;
  };
  return [build("p1"), build("p2")];
}

function authRoom(payload, socket) {
  if (!payload || typeof payload.code !== "string" || typeof payload.token !== "string") return null;
  const code = payload.code.trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) return null;
  if (room.p1 && room.p1.token === payload.token) {
    room.p1.socketId = socket.id;
    return { room, role: "p1", oppRole: "p2", me: room.p1, opp: room.p2 };
  }
  if (room.p2 && room.p2.token === payload.token) {
    room.p2.socketId = socket.id;
    return { room, role: "p2", oppRole: "p1", me: room.p2, opp: room.p1 };
  }
  return null;
}

function advanceTurn(room, actorRole, fxBase) {
  const oppRole = actorRole === "p1" ? "p2" : "p1";

  if (room.p1.passed && room.p2.passed) {
    resolveRound(room, fxBase);
    return;
  }

  room.turn = !room[oppRole].passed ? oppRole : actorRole;
  const [fx1, fx2] = makeMirroredFx(fxBase);
  emitRoomState(room, fx1, fx2);
}

function resolveRound(room, lastFxBase) {
  const p1Score = getTotalScore(room, "p1");
  const p2Score = getTotalScore(room, "p2");

  let winner = "draw";
  if (p1Score > p2Score) winner = "p1";
  else if (p2Score > p1Score) winner = "p2";
  else {
    const p1C = room.p1.faction === "crystal";
    const p2C = room.p2.faction === "crystal";
    if (p1C && !p2C) winner = "p1";
    else if (p2C && !p1C) winner = "p2";
  }

  if (winner === "p1") {
    room.p2.gems -= 1;
    if (room.p1.faction === "equestria") drawCards(room.p1, 1);
  } else if (winner === "p2") {
    room.p1.gems -= 1;
    if (room.p2.faction === "equestria") drawCards(room.p2, 1);
  } else {
    room.p1.gems -= 1;
    room.p2.gems -= 1;
  }

  room.lastRoundWinner = winner;
  room.roundSummary = { round: room.round, p1Score, p2Score, winner };
  room.p1.nextRoundReady = false;
  room.p2.nextRoundReady = false;

  if (room.p1.gems <= 0 || room.p2.gems <= 0) {
    room.phase = "game_over";
    if (room.p1.gems <= 0 && room.p2.gems <= 0) room.matchWinner = "draw";
    else if (room.p2.gems <= 0) room.matchWinner = "p1";
    else room.matchWinner = "p2";
  } else {
    room.phase = "round_end";
  }

  const [fx1, fx2] = makeMirroredFx({
    ...lastFxBase,
    roundEnded: true,
    sfxP1: winner === "p1" ? "win" : winner === "p2" ? "lose" : "pass",
    sfxP2: winner === "p2" ? "win" : winner === "p1" ? "lose" : "pass"
  });
  fx1.sfx = fx1.sfxP1;
  fx2.sfx = fx2.sfxP2;
  emitRoomState(room, fx1, fx2);
}

function startNextRound(room) {
  const notes = [];
  for (const r of ["p1", "p2"]) {
    let keptUid = null;
    if (room[r].faction === "swarm") {
      const units = [];
      for (const row of VALID_ROWS) {
        room[r].rows[row].forEach(u => {
          if (u.ability !== "hero" && u.type !== "decoy") units.push(u);
        });
      }
      if (units.length > 0) {
        const picked = units[Math.floor(Math.random() * units.length)];
        keptUid = picked.uid;
        notes.push({ role: r, name: picked.name });
      }
    }
    for (const row of VALID_ROWS) {
      const kept = room[r].rows[row].filter(u => u.uid === keptUid);
      const disc = room[r].rows[row].filter(u => u.uid !== keptUid);
      room[r].graveyard.push(...disc);
      room[r].rows[row] = kept;
      room[r].horns[row] = false;
    }
    room[r].passed = false;
    room[r].nextRoundReady = false;
  }

  room.weather = [];
  room.round += 1;
  room.roundSummary = null;
  room.phase = "playing";
  room.turn = room.lastRoundWinner === "p2" ? "p2" : "p1";

  const extra = notes.length ? ` (Рой сохранил: ${notes.map(n => n.name).join(", ")})` : "";
  const [fx1, fx2] = makeMirroredFx({
    actorRole: room.turn,
    textSelf: `Раунд ${room.round}! Твой ход.${extra}`,
    textOpp: `Раунд ${room.round}! Ход соперника.${extra}`,
    sfx: "horn"
  });
  emitRoomState(room, fx1, fx2);
}

function startMulliganPhase(room) {
  room.round = 1;
  room.weather = [];
  room.pendingChoice = null;
  room.roundSummary = null;
  room.matchWinner = null;
  room.lastRoundWinner = null;
  room.phase = "mulligan";
  emitRoomState(room, { text: "Оба игрока в комнате! Можно заменить до 2 карт." }, { text: "Оба игрока в комнате! Можно заменить до 2 карт." });
}

io.on("connection", (socket) => {
  socket.on("create_room", (payload, cb) => {
    if (isRateLimited(socket.id)) return;
    const factionId = payload && typeof payload.factionId === "string" && FACTIONS[payload.factionId] ? payload.factionId : "equestria";
    const code = generateRoomCode();
    const token = generateToken();
    const room = {
      code,
      phase: "lobby",
      round: 1,
      turn: "p1",
      weather: [],
      pendingChoice: null,
      firstChooser: null,
      roundSummary: null,
      matchWinner: null,
      lastRoundWinner: null,
      updatedAt: Date.now(),
      p1: createPlayerState(factionId, socket.id, token),
      p2: null
    };
    rooms.set(code, room);
    socket.join(code);
    if (typeof cb === "function") cb({ ok: true, code, token, role: "p1" });
    emitRoomState(room);
  });

  socket.on("join_room", (payload, cb) => {
    if (isRateLimited(socket.id)) return;
    if (!payload || typeof payload.code !== "string") {
      if (typeof cb === "function") cb({ ok: false, error: "Введи код комнаты." });
      return;
    }
    const code = payload.code.trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      if (typeof cb === "function") cb({ ok: false, error: "Комната не найдена." });
      return;
    }
    if (room.p2 || room.phase !== "lobby") {
      if (typeof cb === "function") cb({ ok: false, error: "В этой комнате уже играют двое." });
      return;
    }
    const factionId = typeof payload.factionId === "string" && FACTIONS[payload.factionId] ? payload.factionId : "equestria";
    const token = generateToken();
    room.p2 = createPlayerState(factionId, socket.id, token);
    socket.join(code);
    if (typeof cb === "function") cb({ ok: true, code, token, role: "p2" });
    startMulliganPhase(room);
  });

  socket.on("rejoin_room", (payload, cb) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth) {
      if (typeof cb === "function") cb({ ok: false });
      return;
    }
    socket.join(auth.room.code);
    if (typeof cb === "function") cb({ ok: true, code: auth.room.code, role: auth.role });
    emitRoomState(auth.room);
  });

  socket.on("mulligan_swap", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth || auth.room.phase !== "mulligan") return;
    const { me, room } = auth;
    if (me.mulliganDone || me.mulligansLeft <= 0 || me.deck.length === 0) return;
    const idx = me.hand.findIndex(c => c.uid === payload.cardUid);
    if (idx === -1) return;

    const oldCard = me.hand[idx];
    me.hand[idx] = me.deck.pop();
    me.deck.push(oldCard);
    me.deck = shuffle(me.deck);
    me.mulligansLeft -= 1;
    emitRoomState(room);
  });

  socket.on("mulligan_done", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth || auth.room.phase !== "mulligan") return;
    const { me, room } = auth;
    me.mulliganDone = true;

    if (room.p1.mulliganDone && room.p2.mulliganDone) {
      const p1Clouds = room.p1.faction === "clouds";
      const p2Clouds = room.p2.faction === "clouds";
      if (p1Clouds && !p2Clouds) {
        room.phase = "choose_first";
        room.firstChooser = "p1";
      } else if (p2Clouds && !p1Clouds) {
        room.phase = "choose_first";
        room.firstChooser = "p2";
      } else {
        room.phase = "playing";
        room.turn = Math.random() < 0.5 ? "p1" : "p2";
        const [fx1, fx2] = makeMirroredFx({
          actorRole: room.turn,
          textSelf: "Раунд 1: твой ход!",
          textOpp: "Раунд 1: ход соперника!",
          sfx: "horn"
        });
        emitRoomState(room, fx1, fx2);
        return;
      }
    }
    emitRoomState(room);
  });

  socket.on("choose_first", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth || auth.room.phase !== "choose_first" || auth.role !== auth.room.firstChooser) return;
    const { room, role, oppRole } = auth;
    room.turn = payload.choice === "opp" ? oppRole : role;
    room.phase = "playing";
    room.firstChooser = null;
    const [fx1, fx2] = makeMirroredFx({
      actorRole: room.turn,
      textSelf: "Раунд 1: твой ход!",
      textOpp: "Раунд 1: ход соперника!",
      sfx: "horn"
    });
    emitRoomState(room, fx1, fx2);
  });

  socket.on("play_card", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth) return;
    const { room, role, oppRole, me, opp } = auth;
    if (room.phase !== "playing" || room.pendingChoice || room.turn !== role || me.passed) return;
    if (typeof payload.cardUid !== "string") return;

    const cardIdx = me.hand.findIndex(c => c.uid === payload.cardUid);
    if (cardIdx === -1) return;
    const card = me.hand[cardIdx];

    // КАЗНЬ
    if (card.type === "scorch") {
      me.hand.splice(cardIdx, 1);
      me.graveyard.push(card);
      let maxPower = -1;
      const cands = [];
      for (const r of ["p1", "p2"]) {
        for (const row of VALID_ROWS) {
          const cards = room[r].rows[row];
          const isW = room.weather.includes(WEATHER_MAP[row]);
          const isH = rowHasHorn(room, r, row);
          for (const u of cards) {
            if (u.ability !== "hero" && u.type !== "decoy") {
              const eff = getCardEffectivePower(u, cards, isW, isH);
              if (eff > maxPower) maxPower = eff;
              cands.push({ r, row, u, eff });
            }
          }
        }
      }
      const flashTargets = [];
      const names = [];
      if (maxPower > 0) {
        for (const it of cands) {
          if (it.eff === maxPower) {
            room[it.r].rows[it.row] = room[it.r].rows[it.row].filter(x => x.uid !== it.u.uid);
            room[it.r].graveyard.push(it.u);
            flashTargets.push({ role: it.r, row: it.row });
            names.push(`${it.u.name} (${it.eff})`);
          }
        }
      }
      const txt = names.length ? `Сгорели: ${names.join(", ")}.` : "Впустую.";
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `🔥 Ты сыграл(а) Казнь! ${txt}`,
        textOpp: `🔥 Соперник сыграл Казнь! ${txt}`,
        sfx: "scorch",
        flashTargets
      });
      return;
    }

    // ПОГОДА
    if (card.type === "weather") {
      me.hand.splice(cardIdx, 1);
      me.graveyard.push(card);
      if (card.weatherType === "clear") {
        room.weather = [];
        advanceTurn(room, role, {
          actorRole: role,
          textSelf: "☀️ Ты сыграл(а) Ясное небо.",
          textOpp: "☀️ Соперник сыграл Ясное небо.",
          sfx: "weather",
          clearSky: true
        });
      } else {
        if (!room.weather.includes(card.weatherType)) room.weather.push(card.weatherType);
        advanceTurn(room, role, {
          actorRole: role,
          textSelf: `🌨️ Ты вызвал(а) погоду: ${card.name}.`,
          textOpp: `🌨️ Соперник вызвал погоду: ${card.name}.`,
          sfx: "weather"
        });
      }
      return;
    }

    // РОГ (ЗВУКОВАЯ РАДУГА)
    if (card.type === "horn") {
      const targetRow = payload.targetRow;
      if (!VALID_ROWS.has(targetRow) || me.horns[targetRow]) return;
      me.hand.splice(cardIdx, 1);
      me.graveyard.push(card);
      me.horns[targetRow] = true;
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `🎺 Ты сыграл(а) ${card.name}!`,
        textOpp: `🎺 Соперник сыграл ${card.name}!`,
        sfx: "horn",
        rainboom: { role, row: targetRow }
      });
      return;
    }

    // ЧУЧЕЛО
    if (card.type === "decoy") {
      const targetRow = payload.targetRow;
      if (!VALID_ROWS.has(targetRow) || typeof payload.targetCardUid !== "string") return;
      const uIdx = me.rows[targetRow].findIndex(u => u.uid === payload.targetCardUid);
      if (uIdx === -1) return;
      const unit = me.rows[targetRow][uIdx];
      if (unit.ability === "hero" || unit.type === "decoy") return;

      me.hand.splice(cardIdx, 1);
      me.rows[targetRow][uIdx] = card;
      me.hand.push(unit);
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `🎭 Ты забрал(а) «${unit.name}» через Чучело.`,
        textOpp: "🎭 Соперник использовал Чучело.",
        sfx: "card",
        lastPlayedUids: [card.uid],
        flights: [{ uid: card.uid, role, fromSelf: "myHand", fromOpp: "oppLeader" }]
      });
      return;
    }

    // ОТРЯД
    if (card.row) {
      const targetRow = payload.targetRow;
      if (!VALID_ROWS.has(targetRow)) return;
      const validRow = card.row === "agile" ? (targetRow === "melee" || targetRow === "ranged") : targetRow === card.row;
      if (!validRow) return;

      me.hand.splice(cardIdx, 1);
      const lastPlayedUids = [card.uid];
      const flights = [{ uid: card.uid, role, fromSelf: "myHand", fromOpp: "oppLeader" }];
      const flashTargets = [];
      let sfx = card.ability === "horn_unit" ? "horn" : "card";
      let smokeUid = null;
      let extraText = "";

      if (card.ability === "spy") {
        opp.rows[targetRow].push(card);
        drawCards(me, 2);
        smokeUid = card.uid;
        extraText = " (шпион +2 карты)";
      } else {
        me.rows[targetRow].push(card);
      }

      if (card.ability === "muster") {
        const fromHand = me.hand.filter(c => c.musterGroup === card.musterGroup);
        const fromDeck = me.deck.filter(c => c.musterGroup === card.musterGroup);
        me.hand = me.hand.filter(c => c.musterGroup !== card.musterGroup);
        me.deck = me.deck.filter(c => c.musterGroup !== card.musterGroup);
        const summoned = [...fromHand, ...fromDeck];
        if (summoned.length > 0) {
          me.rows[targetRow].push(...summoned);
          summoned.forEach(s => {
            lastPlayedUids.push(s.uid);
            flights.push({ uid: s.uid, role, fromSelf: "myDeck", fromOpp: "oppDeck" });
          });
          extraText += ` + двойник (${summoned.length} шт.)`;
        }
      }

      if (card.ability === "row_scorch" && getRowScore(room, oppRole, targetRow) >= 10) {
        const oppCards = opp.rows[targetRow];
        const isW = room.weather.includes(WEATHER_MAP[targetRow]);
        const isH = rowHasHorn(room, oppRole, targetRow);
        let maxP = -1;
        const targets = oppCards
          .filter(u => u.ability !== "hero" && u.type !== "decoy")
          .map(u => {
            const eff = getCardEffectivePower(u, oppCards, isW, isH);
            if (eff > maxP) maxP = eff;
            return { u, eff };
          });
        if (maxP > 0) {
          const toBurn = targets.filter(t => t.eff === maxP).map(t => t.u.uid);
          const burned = oppCards.filter(u => toBurn.includes(u.uid));
          opp.rows[targetRow] = oppCards.filter(u => !toBurn.includes(u.uid));
          opp.graveyard.push(...burned);
          flashTargets.push({ role: oppRole, row: targetRow });
          sfx = "scorch";
          extraText += ` 🔥 Сожгла: ${burned.map(b => b.name).join(", ")}`;
        }
      }

      if (card.ability === "medic") {
        const revives = me.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy");
        if (revives.length > 0) {
          room.pendingChoice = { role, type: "medic" };
          const [fx1, fx2] = makeMirroredFx({
            actorRole: role,
            textSelf: `💚 Выбери карту из сброса для воскрешения.`,
            textOpp: `💚 Соперник выбирает карту из сброса (Медик)...`,
            sfx,
            lastPlayedUids,
            flights,
            flashTargets,
            smokeUid
          });
          emitRoomState(room, fx1, fx2);
          return;
        }
      }

      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `Ты сыграл(а): ${card.name}${extraText}.`,
        textOpp: `Соперник сыграл: ${card.name}${extraText}.`,
        sfx,
        lastPlayedUids,
        flights,
        flashTargets,
        smokeUid
      });
    }
  });

  socket.on("use_leader", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth) return;
    const { room, role, me, opp } = auth;
    if (room.phase !== "playing" || room.pendingChoice || room.turn !== role || me.passed || me.leaderUsed) return;

    const f = me.faction;
    if (f === "equestria") {
      me.leaderUsed = true;
      room.weather = [];
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: "👑 Селестия разогнала всю погоду!",
        textOpp: "👑 Соперник нажал Селестию — погода снята!",
        sfx: "horn",
        clearSky: true
      });
    } else if (f === "swarm") {
      if (me.horns.melee) return;
      me.leaderUsed = true;
      me.horns.melee = true;
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: "👑 Кризалис усилила ближний ряд вдвое!",
        textOpp: "👑 Соперник нажал Кризалис — его ближний ряд ×2!",
        sfx: "horn",
        rainboom: { role, row: "melee" }
      });
    } else if (f === "clouds") {
      me.leaderUsed = true;
      drawCards(me, 1);
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: "👑 Луна взяла +1 карту из колоды.",
        textOpp: "👑 Соперник нажал Луну и взял +1 карту.",
        sfx: "card"
      });
    } else if (f === "crystal") {
      const valid = opp.graveyard.filter(c => c.row && c.ability !== "hero" && c.type !== "decoy");
      if (valid.length === 0) return;
      me.leaderUsed = true;
      room.pendingChoice = { role, type: "steal" };
      const [fx1, fx2] = makeMirroredFx({
        actorRole: role,
        textSelf: "👑 Выбери карту из сброса соперника.",
        textOpp: "👑 Соперник (Каденс) выбирает карту из твоего сброса...",
        sfx: "horn"
      });
      emitRoomState(room, fx1, fx2);
    }
  });

  socket.on("pick_card", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth) return;
    const { room, role, me, opp } = auth;
    if (!room.pendingChoice || room.pendingChoice.role !== role || typeof payload.cardUid !== "string") return;

    const type = room.pendingChoice.type;
    if (type === "medic") {
      const idx = me.graveyard.findIndex(c => c.uid === payload.cardUid && c.row && c.ability !== "hero" && c.type !== "decoy");
      if (idx === -1) return;
      const card = me.graveyard.splice(idx, 1)[0];
      const targetRow = card.row === "agile" ? "melee" : card.row;
      me.rows[targetRow].push(card);
      room.pendingChoice = null;
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `💚 Ты воскресил(а): ${card.name}!`,
        textOpp: `💚 Медик соперника воскресил: ${card.name}!`,
        sfx: "card",
        lastPlayedUids: [card.uid],
        flights: [{ uid: card.uid, role, fromSelf: "myGrave", fromOpp: "oppGrave" }]
      });
    } else if (type === "steal") {
      const idx = opp.graveyard.findIndex(c => c.uid === payload.cardUid && c.row && c.ability !== "hero" && c.type !== "decoy");
      if (idx === -1) return;
      const card = opp.graveyard.splice(idx, 1)[0];
      me.hand.push(card);
      room.pendingChoice = null;
      advanceTurn(room, role, {
        actorRole: role,
        textSelf: `👑 Ты забрал(а) из сброса врага: ${card.name}!`,
        textOpp: `👑 Соперник (Каденс) забрал из твоего сброса: ${card.name}!`,
        sfx: "card"
      });
    }
  });

  socket.on("pass", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth) return;
    const { room, role, me } = auth;
    if (room.phase !== "playing" || room.pendingChoice || room.turn !== role || me.passed) return;
    me.passed = true;
    advanceTurn(room, role, {
      actorRole: role,
      textSelf: "🏳️ Ты спасовал(а).",
      textOpp: "🏳️ Соперник спасовал.",
      sfx: "pass"
    });
  });

  socket.on("next_round", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth || auth.room.phase !== "round_end") return;
    auth.me.nextRoundReady = true;
    if (auth.room.p1.nextRoundReady && auth.room.p2.nextRoundReady) {
      startNextRound(auth.room);
    } else {
      emitRoomState(auth.room);
    }
  });

  socket.on("rematch", (payload) => {
    if (isRateLimited(socket.id)) return;
    const auth = authRoom(payload, socket);
    if (!auth || auth.room.phase !== "game_over") return;
    const newFaction = payload.factionId && FACTIONS[payload.factionId] ? payload.factionId : auth.me.faction;
    auth.me.rematchFaction = newFaction;
    auth.me.rematchReady = true;

    if (auth.room.p1.rematchReady && auth.room.p2.rematchReady) {
      auth.room.p1 = createPlayerState(auth.room.p1.rematchFaction, auth.room.p1.socketId, auth.room.p1.token);
      auth.room.p2 = createPlayerState(auth.room.p2.rematchFaction, auth.room.p2.socketId, auth.room.p2.token);
      startMulliganPhase(auth.room);
    } else {
      emitRoomState(auth.room);
    }
  });

  socket.on("disconnect", () => {
    socketLimits.delete(socket.id);
    for (const room of rooms.values()) {
      if (room.p1 && room.p1.socketId === socket.id) {
        room.p1.socketId = null;
        emitRoomState(room);
      } else if (room.p2 && room.p2.socketId === socket.id) {
        room.p2.socketId = null;
        emitRoomState(room);
      }
    }
  });
});

// Очистка старых неактивных комнат каждые 5 минут
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > 45 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000);

server.listen(PORT, () => {
  console.log(`My Little Gwent сервер запущен: http://localhost:${PORT}`);
});