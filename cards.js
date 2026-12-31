const CARD_TEMPLATES = {
  // === ГЕРОИ ===
  twilight: { id: "twilight", faction: "equestria", name: "Твайлайт", power: 10, row: "ranged", ability: "hero", label: "Герой", img: "cards/twilight.png", quote: "«Дружба — это чудо. А ещё у меня есть список.»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  rainbow:  { id: "rainbow",  faction: "equestria", name: "Рэйнбоу Дэш", power: 10, row: "melee", ability: "hero", label: "Герой", img: "cards/rainbow.png", quote: "«Это должно быть на двадцать процентов круче!»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  sombra:   { id: "sombra",   faction: "swarm",     name: "Король Сомбра", power: 10, row: "melee", ability: "hero", label: "Герой", img: "cards/sombra.png", quote: "«Кри-и-исталлы… И все они будут моими.»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  tirek:    { id: "tirek",    faction: "swarm",     name: "Тирек", power: 10, row: "siege", ability: "hero", label: "Герой", img: "cards/tirek.png", quote: "«Твоя магия? Нет, теперь она моя.»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  shining:  { id: "shining",  faction: "crystal",   name: "Шайнинг Армор", power: 10, row: "melee", ability: "hero", label: "Герой", img: "cards/shining.png", quote: "«Щит выдержит. Я обещаю.»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  flurry:   { id: "flurry",   faction: "crystal",   name: "Фларри Харт", power: 10, row: "ranged", ability: "hero", label: "Герой", img: "cards/flurry.png", quote: "«*Милое агуканье, от которого трескаются стены*»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  spitfire: { id: "spitfire", faction: "clouds",    name: "Спитфайр", power: 10, row: "melee", ability: "hero", label: "Герой", img: "cards/spitfire.png", quote: "«Вондерболты не тормозят перед облаками!»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },
  soarin:   { id: "soarin",   faction: "clouds",    name: "Соарин", power: 10, row: "ranged", ability: "hero", label: "Герой", img: "cards/soarin.png", quote: "«Подождите, я только доем пирог!»", desc: "Иммунитет к погоде, рогу, казни и чучелу." },

  // === ЭКВЕСТРИЯ ===
  guard_melee:  { id: "guard_melee",  faction: "equestria", name: "Стражник", power: 4, row: "melee", ability: "bond", bondGroup: "guard", label: "Связь ×2", img: "cards/guard_melee.png", quote: "«На страже Кантерлота с самого рассвета.»", desc: "Прочная связь: сила всех Стражников в ряду умножается на их количество." },
  applejack:    { id: "applejack",    faction: "equestria", name: "Эпплджек", power: 6, row: "melee", ability: null, label: "", img: "cards/applejack.png", quote: "«Яблоки сами себя с деревьев не собьют.»", desc: "Надёжный боец ближнего ряда." },
  fluttershy:   { id: "fluttershy",   faction: "equestria", name: "Флаттершай", power: 3, row: "ranged", ability: "medic", label: "Медик", img: "cards/fluttershy.png", quote: "«Ой… если вам не сложно, возвращайтесь, пожалуйста.»", desc: "Медик: воскрешает 1 обычную карту из твоего сброса на стол." },
  rarity:       { id: "rarity",       faction: "equestria", name: "Рэрити", power: 4, row: "ranged", ability: "morale", label: "Боевой дух", img: "cards/rarity.png", quote: "«Даже на поле боя нужно выглядеть безупречно!»", desc: "Даёт +1 к силе всем остальным обычным отрядам в этом ряду." },
  pinkie:       { id: "pinkie",       faction: "equestria", name: "Пинки Пай", power: 5, row: "siege", ability: null, label: "", img: "cards/pinkie.png", quote: "«Кто сказал „вечеринка“?! Я несу конфетти!»", desc: "Обычный осадный отряд." },
  party_cannon: { id: "party_cannon", faction: "equestria", name: "Пушка Пинки", power: 8, row: "siege", ability: null, label: "", img: "cards/party_cannon.png", quote: "«Заряжена кексами, шариками и абсолютным хаосом.»", desc: "Мощная осадная карта." },
  catapult:     { id: "catapult",     faction: "equestria", name: "Катапульта", power: 6, row: "siege", ability: "bond", bondGroup: "catapult", label: "Связь ×2", img: "cards/catapult.png", quote: "«Точность — вежливость принцесс.»", desc: "Прочная связь: усиливает все Катапульты в ряду." },
  starlight:    { id: "starlight",    faction: "equestria", name: "Старлайт", power: 7, row: "melee", ability: "row_scorch", label: "Казнь ряда", img: "cards/starlight.png", quote: "«У всех равная сила. Особенно если она равна нулю.»", desc: "Если сила ближнего ряда врага ≥ 10, сжигает там сильнейшие не-геройские карты." },
  vinyl:        { id: "vinyl",        faction: "equestria", name: "Винил Скрэтч", power: 2, row: "melee", ability: "horn_unit", label: "Рог ряда ×2", img: "cards/vinyl.png", quote: "«*Молча выкручивает басы на максимум*»", desc: "Удваивает силу всех остальных не-геройских отрядов в своём ряду." },

  // === РОЙ КРИЗАЛИС ===
  changeling:     { id: "changeling",     faction: "swarm", name: "Перевёртыш", power: 4, row: "melee", ability: "muster", musterGroup: "changeling", label: "Двойник", img: "cards/changeling.png", quote: "«Один? Поверь, ты даже не заметил остальных.»", desc: "Двойник: призывает всех Перевёртышей из руки и колоды в ряд." },
  swarm_flyer:    { id: "swarm_flyer",    faction: "swarm", name: "Крылатый рой", power: 4, row: "agile", ability: "muster", musterGroup: "flyer", label: "Двойник ⚔️🏹", img: "cards/swarm_flyer.png", desc: "Проворство + Двойник: можно ставить в ближний или дальнобойный ряд; призывает копии." },
  timberwolf:     { id: "timberwolf",     faction: "swarm", name: "Древоволк", power: 4, row: "melee", ability: "muster", musterGroup: "wolf", label: "Двойник", img: "cards/timberwolf.png", quote: "«Собран из веток Вечнозелёного леса и злости.»", desc: "Призывает всех Древоволков из руки и колоды." },
  bugbear:        { id: "bugbear",        faction: "swarm", name: "Багбир", power: 8, row: "melee", ability: null, label: "", img: "cards/bugbear.png", desc: "Сильный монстр Вечнозелёного леса." },
  hydra:          { id: "hydra",          faction: "swarm", name: "Гидра", power: 6, row: "siege", ability: null, label: "", img: "cards/hydra.png", quote: "«Одна голова хорошо, а четыре — страшнее.»", desc: "Тяжёлый осадный монстр." },
  cragadile:      { id: "cragadile",      faction: "swarm", name: "Кракодил", power: 7, row: "melee", ability: null, label: "", img: "cards/cragadile.png", desc: "Бронированный зверь ближнего боя." },
  cockatrice:     { id: "cockatrice",     faction: "swarm", name: "Кокатрикс", power: 5, row: "ranged", ability: "row_scorch", label: "Казнь ряда", img: "cards/cockatrice.png", quote: "«Не смотри ему в глаза!»", desc: "Если сила дальнобойного ряда врага ≥ 10, сжигает там сильнейшие карты." },
  tantabus:       { id: "tantabus",       faction: "swarm", name: "Тантабус", power: 5, row: "ranged", ability: "morale", label: "Боевой дух", img: "cards/tantabus.png", desc: "Даёт +1 всем остальным обычным отрядам в ряду." },
  changeling_spy: { id: "changeling_spy", faction: "swarm", name: "Лазутчик Роя", power: 3, row: "melee", ability: "spy", label: "Шпион +2", img: "cards/changeling_spy.png", quote: "«Да-да, я обычный стражник. Честно!»", desc: "Кладётся в ряд врага и даёт тебе +2 карты из колоды." },

  // === КРИСТАЛЬНАЯ ИМПЕРИЯ ===
  crystal_guard:    { id: "crystal_guard",    faction: "crystal", name: "Крист. страж", power: 5, row: "melee", ability: "bond", bondGroup: "cguard", label: "Связь ×2", img: "cards/crystal_guard.png", desc: "Прочная связь: умножает силу всех копий в ряду." },
  crystal_archer:   { id: "crystal_archer",   faction: "crystal", name: "Крист. лучник", power: 4, row: "ranged", ability: "bond", bondGroup: "carcher", label: "Связь ×2", img: "cards/crystal_archer.png", desc: "Прочная связь: умножает силу всех копий в ряду." },
  sunburst:         { id: "sunburst",         faction: "crystal", name: "Санбёрст", power: 3, row: "ranged", ability: "medic", label: "Медик", img: "cards/sunburst.png", quote: "«Подождите, у меня точно есть нужный свиток!»", desc: "Воскрешает 1 обычную карту из твоего сброса." },
  nurse_redheart:   { id: "nurse_redheart",   faction: "crystal", name: "Медсестра", power: 2, row: "siege", ability: "medic", label: "Медик", img: "cards/nurse_redheart.png", desc: "Воскрешает 1 обычную карту из твоего сброса." },
  ember:            { id: "ember",            faction: "crystal", name: "Принцесса Эмбер", power: 7, row: "melee", ability: "row_scorch", label: "Казнь ряда", img: "cards/ember.png", quote: "«Стой смирно. Я только чуть-чуть подожгу.»", desc: "Если сила ближнего ряда врага ≥ 10, сжигает там сильнейшие карты." },
  crystal_catapult: { id: "crystal_catapult", faction: "crystal", name: "Кристальное Сердце", power: 8, row: "siege", ability: null, label: "", img: "cards/crystal_heart.png", quote: "«Свет Империи, способный изгнать любую тьму.»", desc: "Главная реликвия Кристальной Империи." },
  maud:             { id: "maud",             faction: "crystal", name: "Мод Пай", power: 6, row: "melee", ability: null, label: "", img: "cards/maud.png", quote: "«Этот камень мне нравится. Он надёжный.»", desc: "Непоколебимый боец с булыжником." },
  octavia:          { id: "octavia",          faction: "crystal", name: "Октавия", power: 2, row: "ranged", ability: "horn_unit", label: "Рог ряда ×2", img: "cards/octavia.png", quote: "«Немного классики посреди этого шума.»", desc: "Удваивает силу всех остальных отрядов в дальнобойном ряду." },
  pharynx:          { id: "pharynx",          faction: "crystal", name: "Фаринкс", power: 4, row: "melee", ability: "spy", label: "Шпион +2", img: "cards/pharynx.png", quote: "«Любовь — не повод забывать про дисциплину.»", desc: "Кладётся в ряд врага и даёт +2 карты." },

  // === ОБЛАЧНЫЙ ЛЕГИОН ===
  pegasus_scout:  { id: "pegasus_scout",  faction: "clouds", name: "Пегас-разведчик", power: 5, row: "agile", ability: null, label: "Проворство ⚔️🏹", img: "cards/pegasus_scout.png", desc: "Проворство: можно поставить в ближний или дальнобойный ряд." },
  cloud_guard:    { id: "cloud_guard",    faction: "clouds", name: "Страж облаков", power: 4, row: "agile", ability: "bond", bondGroup: "cloud", label: "Связь ⚔️🏹", img: "cards/cloud_guard.png", desc: "Проворство + Связь: ставится в ближний или луки и усиливает копии." },
  wonderbolt:     { id: "wonderbolt",     faction: "clouds", name: "Вондерболт", power: 4, row: "melee", ability: "muster", musterGroup: "wonderbolt", label: "Двойник", img: "cards/wonderbolt.png", desc: "Призывает всех Вондерболтов из руки и колоды." },
  lightning_dust: { id: "lightning_dust", faction: "clouds", name: "Лайтнинг Даст", power: 5, row: "melee", ability: "morale", label: "Боевой дух", img: "cards/lightning_dust.png", quote: "«Правила придумали те, кто медленно летает.»", desc: "Даёт +1 всем остальным отрядам в ряду." },
  gilda:          { id: "gilda",          faction: "clouds", name: "Гильда", power: 6, row: "ranged", ability: null, label: "", img: "cards/gilda.png", quote: "«Хватит сюсюкаться — покажи, на что способен.»", desc: "Свирепая грифонья охотница." },
  storm_cannon:   { id: "storm_cannon",   faction: "clouds", name: "Торнадо пегасов", power: 7, row: "siege", ability: null, label: "", img: "cards/tornado.png", quote: "«Восемьсот крыльев силы — и облако летит куда угодно!»", desc: "Мощный вихрь Клаудсдейла." },

  // === НЕЙТРАЛЬНЫЕ И СПЕЦКАРТЫ ===
  zecora: { id: "zecora", faction: "neutral", name: "Зекора", power: 3, row: "ranged", ability: "medic", label: "Медик", img: "cards/zecora.png", quote: "«Коль пал отряд в жестокой сече — настой мой мигом всё залечит.»", desc: "Воскрешает 1 обычную карту из твоего сброса." },
  spike:  { id: "spike",  faction: "neutral", name: "Спайк", power: 2, row: "melee", ability: "spy", label: "Шпион +2", img: "cards/spike.png", quote: "«Я — помощник номер один! И письмо уже отправлено.»", desc: "Шпион: кладётся в ряд врага и даёт тебе +2 карты." },
  trixie: { id: "trixie", faction: "neutral", name: "Трикси", power: 4, row: "ranged", ability: "spy", label: "Шпион +2", img: "cards/trixie.png", quote: "«Великая и Могущественная Трикси всегда приходит не одна!»", desc: "Шпион: кладётся в ряд врага и даёт тебе +2 карты." },
  frost:  { id: "frost",  faction: "neutral", name: "Вьюга (Мороз)", power: 0, type: "weather", weatherType: "frost", img: "cards/frost.png", quote: "«Когда в сердцах вражда — приходит ледяной ветер.»", label: "Ближний = 1", desc: "Снижает силу всех обычных карт в обоих ближних рядах до 1." },
  fog:    { id: "fog",    faction: "neutral", name: "Туман леса", power: 0, type: "weather", weatherType: "fog", img: "cards/fog.png", quote: "«Из серой мглы Вечнозелёного леса не видно ни стрелы.»", label: "Луки = 1", desc: "Снижает силу всех обычных карт в обоих дальнобойных рядах до 1." },
  rain:   { id: "rain",   faction: "neutral", name: "Гроза Пегасов", power: 0, type: "weather", weatherType: "rain", img: "cards/rain.png", label: "Осада = 1", desc: "Снижает силу всех обычных карт в обоих осадных рядах до 1." },
  clear:  { id: "clear",  faction: "neutral", name: "Ясное небо", power: 0, type: "weather", weatherType: "clear", img: "cards/clear.png", quote: "«Принцесса Селестия уже подняла солнце.»", label: "Снять погоду", desc: "Убирает все погодные эффекты со стола." },
  horn:   { id: "horn",   faction: "neutral", name: "Звуковая радуга", power: 0, type: "horn", img: "cards/horn.png", quote: "«Десять секунд — и небо взорвётся красками.»", label: "Ряд ×2", desc: "Удваивает силу всех обычных карт в выбранном тобой ряду." },
  scorch: { id: "scorch", faction: "neutral", name: "Казнь", power: 0, type: "scorch", img: "cards/scorch.png", quote: "«Осторожно: сгорают самые сильные. Даже свои.»", label: "Сжечь макс.", desc: "Уничтожает самые сильные не-геройские карты на всём столе (включая твои!)." },
  decoy:  { id: "decoy",  faction: "neutral", name: "Чучело", power: 0, type: "decoy", img: "cards/decoy.png", quote: "«Показалось? Попробуй отличить копию!»", label: "Забрать карту", desc: "Меняется местами с твоей обычной картой на столе, возвращая её в руку." }

  
};

const FACTIONS = {
  equestria: {
    id: "equestria",
    name: "Королевство Эквестрия",
    passiveText: "Пассивка: +1 карта при победе в раунде.",
    leaderName: "Селестия: Ясное небо",
    leaderDesc: "Снимает всю погоду со стола.",
    leaderImg: "cards/leader_celestia.png",
    leaderQuote: "«Я поднимаю солнце, чтобы развеять любую тьму.»",
    deckList: [
      "twilight", "rainbow",
      "guard_melee", "guard_melee", "guard_melee",
      "applejack", "applejack", "fluttershy", "fluttershy", "rarity",
      "vinyl", "starlight", "pinkie", "party_cannon", "catapult", "catapult",
      "spike", "trixie",
      "frost", "fog", "clear", "horn", "horn", "scorch", "decoy"
    ]
  },
  swarm: {
    id: "swarm",
    name: "Рой Кризалис",
    passiveText: "Пассивка: 1 случайный отряд остаётся после раунда.",
    leaderName: "Кризалис: Боевой клич",
    leaderDesc: "Удваивает силу твоего ближнего ряда (как Рог).",
    leaderImg: "cards/leader_chrysalis.png",
    leaderQuote: "«Ваш город падёт, а любовь достанется Рою.»",
    deckList: [
      "sombra", "tirek",
      "changeling", "changeling", "changeling",
      "swarm_flyer", "swarm_flyer", "swarm_flyer",
      "timberwolf", "timberwolf", "timberwolf",
      "bugbear", "hydra", "cragadile", "cockatrice", "tantabus", "changeling_spy",
      "frost", "rain", "clear", "horn", "scorch", "decoy", "decoy"
    ]
  },
  crystal: {
    id: "crystal",
    name: "Кристальная Империя",
    passiveText: "Пассивка: побеждает при ничьей в раунде.",
    leaderName: "Каденс: Перехват",
    leaderDesc: "Берёт 1 обычную карту из сброса врага в твою руку.",
    leaderImg: "cards/leader_cadance.png",
    leaderQuote: "«Любовь защитит тех, кто мне дорог.»",
    deckList: [
      "shining", "flurry",
      "crystal_guard", "crystal_guard", "crystal_guard",
      "crystal_archer", "crystal_archer", "crystal_archer",
      "sunburst", "nurse_redheart", "ember", "crystal_catapult", "maud", "octavia",
      "pharynx", "spike", "trixie",
      "frost", "fog", "clear", "horn", "scorch", "scorch", "decoy"
    ]
  },
  clouds: {
    id: "clouds",
    name: "Облачный Легион",
    passiveText: "Пассивка: выбирает, кто ходит первым в 1-м раунде.",
    leaderName: "Луна: Покров ночи",
    leaderDesc: "Берёт +1 карту из твоей колоды в руку.",
    leaderImg: "cards/leader_luna.png",
    leaderQuote: "«Ночь скрывает больше, чем кажется на первый взгляд.»",
    deckList: [
      "spitfire", "soarin",
      "pegasus_scout", "pegasus_scout",
      "cloud_guard", "cloud_guard", "cloud_guard",
      "wonderbolt", "wonderbolt", "wonderbolt",
      "lightning_dust", "gilda", "storm_cannon", "fluttershy", "zecora", "vinyl",
      "trixie", "spike",
      "fog", "rain", "clear", "horn", "scorch", "decoy", "decoy"
    ]
  }
};

function createDeckForFaction(factionId) {
  const list = FACTIONS[factionId].deckList;
  return list.map((key, index) => ({
    ...CARD_TEMPLATES[key],
    uid: `${key}_${index}_${Math.random().toString(36).slice(2, 7)}`
  }));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { CARD_TEMPLATES, FACTIONS, createDeckForFaction };
}