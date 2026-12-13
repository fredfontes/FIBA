(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  FIBA.PATTERNS = [
    { id: 'solid', label: 'Lisa' },
    { id: 'vstripes', label: 'Listras Verticais' },
    { id: 'hstripes', label: 'Listras Horizontais' },
    { id: 'sash', label: 'Faixa Diagonal' },
    { id: 'tricolor', label: 'Tricolor' },
    { id: 'sleeves', label: 'Mangas Contrastantes' },
    { id: 'chestband', label: 'Faixa no Peito' }
  ];

  FIBA.SKIN_TONES = [
    { id: 'light', label: 'Clara', hex: '#f1c29b' },
    { id: 'tan', label: 'Bronzeada', hex: '#d89b6a' },
    { id: 'medium', label: 'Parda', hex: '#b6784b' },
    { id: 'brown', label: 'Morena', hex: '#8b5431' },
    { id: 'dark', label: 'Retinta', hex: '#5b341e' }
  ];

  FIBA.HAIR_STYLES = [
    { id: 'short', label: 'Curto Clássico' },
    { id: 'hitop', label: 'Hi-Top Fade' },
    { id: 'mohawk', label: 'Moicano' },
    { id: 'pompadour', label: 'Topete' },
    { id: 'buzz', label: 'Raspado' },
    { id: 'bald', label: 'Careca' },
    { id: 'asadelta', label: 'Asadelta' },
    { id: 'ponytail', label: 'Rabo de Cavalo' },
    { id: 'medium_band', label: 'Médio com Faixa' },
    { id: 'nago', label: 'Tranças Nagô' },
    { id: 'box_braids', label: 'Tranças Africanas' },
    { id: 'long_shoulder', label: 'Comprido' }
  ];

  FIBA.HAIR_COLORS = [
    { id: 'black', label: 'Preto', hex: '#181617' },
    { id: 'dark_brown', label: 'Castanho Escuro', hex: '#3d281c' },
    { id: 'light_brown', label: 'Castanho Claro', hex: '#6e472b' },
    { id: 'blonde', label: 'Loiro', hex: '#c8a04b' },
    { id: 'platinum', label: 'Nevou (Platinado)', hex: '#e8e4d8' },
    { id: 'redhead', label: 'Ruivo', hex: '#943a1c' },
    { id: 'gray', label: 'Grisalho', hex: '#8c929c' }
  ];

  FIBA.EXPRESSIONS = [
    { id: 'focado', label: 'Focado' },
    { id: 'esforco', label: 'Esforço' },
    { id: 'intenso', label: 'Intenso' },
    { id: 'comemoracao', label: 'Comemoração' }
  ];

  // Gerador determinístico de elencos de 5 jogadores (1 GOL + 4 Linha) por clube
  const FIRST_NAMES = [
    'Léo', 'Rafa', 'Caio', 'Breno', 'Vitor', 'Matheus', 'Diego', 'Igor',
    'Thiago', 'Lucas', 'Gabriel', 'Bruno', 'Renan', 'Kauã', 'Dudu', 'Fábio',
    'Gui', 'Murilo', 'Yuri', 'Neto', 'Talles', 'Danilo', 'André', 'Júnior',
    'Pedro', 'Vinícius', 'Henrique', 'Gustavo', 'Rodrigo', 'Felipe'
  ];

  const NICKNAMES = [
    'Falcão', 'Canhoto', 'Pivô', 'Muralha', 'Relâmpago', 'Baixinho', 'Foguete',
    'Gato', 'Trovão', 'Paredão', 'Ligeiro', 'Maestro', 'Fera', 'Bala',
    'Mágico', 'Tanque', 'Sombra', 'Raio', 'Ciclone', 'Paredes'
  ];

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // Gerador determinístico de elencos de 11 jogadores (1 GOL + 10 Linha) por clube
  // Balanceado por nível do clube (tier: 2 a 5 estrelas) e estilo (ofensivo / equilibrado / defensivo)
  function createRoster(clubIndex, clubSeed, tierDelta, playStyle) {
    const rand = seededRand(clubSeed * 97 + clubIndex * 31 + 13);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const td = tierDelta || 0;
    const isOff = playStyle === 'ofensivo';
    const isDef = playStyle === 'defensivo';

    // Modificadores de estilo: times ofensivos atacam/driblam melhor; defensivos marcam/passam melhor
    const offMod = isOff ? 6 : isDef ? -4 : 1;
    const defMod = isDef ? 7 : isOff ? -4 : 1;
    const spdMod = isOff ? 4 : isDef ? -2 : 1;
    const pasMod = isDef ? 3 : isOff ? 1 : 3;

    const stat = (base, spread, mod) =>
      Math.max(45, Math.min(97, Math.round(base + td + (mod || 0) + (rand() - 0.5) * spread)));

    const roles = [
      // 11 TITULARES (0..10)
      { pos: 'GOL',   posLabel: 'Goleiro',          number: 1,  h: [182, 14], w: [78, 14], stats: { sprintSpeed: stat(62, 10, 0), acceleration: stat(66, 10, 0), shotPower: stat(72, 12, 0), shotAccuracy: stat(54, 12, 0), passAccuracy: stat(74, 10, pasMod), dribbling: stat(52, 10, 0), defending: stat(84, 8, defMod), resistencia: stat(82, 14, 0) } },
      { pos: 'ZAG',   posLabel: 'Zagueiro / Fixo',  number: 4,  h: [179, 12], w: [76, 12], stats: { sprintSpeed: stat(73, 10, spdMod), acceleration: stat(74, 10, spdMod), shotPower: stat(78, 10, offMod), shotAccuracy: stat(68, 10, offMod), passAccuracy: stat(78, 10, pasMod), dribbling: stat(70, 10, offMod), defending: stat(84, 8, defMod), resistencia: stat(80, 16, defMod * 0.4) } },
      { pos: 'PON-E', posLabel: 'Ponta / Ala Esq.', number: 7,  h: [169, 12], w: [65, 10], stats: { sprintSpeed: stat(84, 8, spdMod), acceleration: stat(85, 8, spdMod), shotPower: stat(76, 10, offMod), shotAccuracy: stat(78, 10, offMod), passAccuracy: stat(78, 10, pasMod), dribbling: stat(84, 8, offMod), defending: stat(64, 10, defMod), resistencia: stat(78, 18, spdMod * 0.5) } },
      { pos: 'MEI-A', posLabel: 'Meia / Ala Dir.',  number: 10, h: [171, 11], w: [67, 10], stats: { sprintSpeed: stat(80, 8, spdMod), acceleration: stat(82, 8, spdMod), shotPower: stat(79, 10, offMod), shotAccuracy: stat(82, 10, offMod), passAccuracy: stat(84, 8, pasMod), dribbling: stat(85, 8, offMod), defending: stat(66, 10, defMod), resistencia: stat(79, 18, 0) } },
      { pos: 'ATA',   posLabel: 'Centroavante',     number: 9,  h: [178, 13], w: [76, 14], stats: { sprintSpeed: stat(77, 10, spdMod), acceleration: stat(78, 10, spdMod), shotPower: stat(84, 8, offMod), shotAccuracy: stat(84, 8, offMod), passAccuracy: stat(74, 10, pasMod), dribbling: stat(78, 10, offMod), defending: stat(60, 10, defMod), resistencia: stat(76, 18, 0) } },
      { pos: 'ZAG',   posLabel: 'Zagueiro Central', number: 3,  h: [182, 12], w: [79, 12], stats: { sprintSpeed: stat(70, 10, spdMod), acceleration: stat(71, 10, spdMod), shotPower: stat(75, 10, offMod), shotAccuracy: stat(62, 10, offMod), passAccuracy: stat(74, 10, pasMod), dribbling: stat(64, 10, offMod), defending: stat(85, 8, defMod), resistencia: stat(79, 16, defMod * 0.4) } },
      { pos: 'LAT-E', posLabel: 'Lateral Esquerdo', number: 6,  h: [172, 10], w: [68, 10], stats: { sprintSpeed: stat(82, 8, spdMod), acceleration: stat(83, 8, spdMod), shotPower: stat(74, 10, offMod), shotAccuracy: stat(70, 10, offMod), passAccuracy: stat(79, 10, pasMod), dribbling: stat(77, 10, offMod), defending: stat(78, 8, defMod), resistencia: stat(84, 16, 2) } },
      { pos: 'LAT-D', posLabel: 'Lateral Direito',  number: 2,  h: [172, 10], w: [68, 10], stats: { sprintSpeed: stat(83, 8, spdMod), acceleration: stat(83, 8, spdMod), shotPower: stat(73, 10, offMod), shotAccuracy: stat(70, 10, offMod), passAccuracy: stat(78, 10, pasMod), dribbling: stat(76, 10, offMod), defending: stat(79, 8, defMod), resistencia: stat(84, 16, 2) } },
      { pos: 'VOL',   posLabel: 'Volante',          number: 5,  h: [177, 11], w: [75, 11], stats: { sprintSpeed: stat(75, 10, spdMod), acceleration: stat(76, 10, spdMod), shotPower: stat(78, 10, offMod), shotAccuracy: stat(71, 10, offMod), passAccuracy: stat(81, 8, pasMod), dribbling: stat(74, 10, offMod), defending: stat(83, 8, defMod), resistencia: stat(86, 14, 3) } },
      { pos: 'MEI',   posLabel: 'Meia Central',     number: 8,  h: [174, 10], w: [71, 10], stats: { sprintSpeed: stat(78, 10, spdMod), acceleration: stat(79, 10, spdMod), shotPower: stat(77, 10, offMod), shotAccuracy: stat(77, 10, offMod), passAccuracy: stat(84, 8, pasMod), dribbling: stat(81, 8, offMod), defending: stat(74, 10, defMod), resistencia: stat(83, 16, 2) } },
      { pos: 'PON-D', posLabel: 'Ponta Direita',    number: 11, h: [170, 11], w: [66, 10], stats: { sprintSpeed: stat(85, 8, spdMod), acceleration: stat(86, 8, spdMod), shotPower: stat(77, 10, offMod), shotAccuracy: stat(79, 10, offMod), passAccuracy: stat(77, 10, pasMod), dribbling: stat(84, 8, offMod), defending: stat(62, 10, defMod), resistencia: stat(78, 18, spdMod * 0.5) } },
      // 11 RESERVAS (11..21)
      { pos: 'GOL',   posLabel: 'Goleiro (Res.)',   number: 12, bench: true, h: [181, 13], w: [77, 13], stats: { sprintSpeed: stat(60, 10, -2), acceleration: stat(64, 10, -2), shotPower: stat(70, 10, -2), shotAccuracy: stat(52, 10, -2), passAccuracy: stat(71, 10, pasMod - 2), dribbling: stat(50, 10, -2), defending: stat(80, 8, defMod - 3), resistencia: stat(82, 14, 0) } },
      { pos: 'ZAG',   posLabel: 'Zagueiro (Res.)',  number: 13, bench: true, h: [180, 12], w: [78, 12], stats: { sprintSpeed: stat(70, 10, spdMod - 2), acceleration: stat(71, 10, spdMod - 2), shotPower: stat(74, 10, offMod - 2), shotAccuracy: stat(64, 10, offMod - 2), passAccuracy: stat(74, 10, pasMod - 2), dribbling: stat(66, 10, offMod - 2), defending: stat(81, 8, defMod - 3), resistencia: stat(81, 16, 0) } },
      { pos: 'ZAG',   posLabel: 'Zagueiro (Res.)',  number: 14, bench: true, h: [181, 12], w: [78, 12], stats: { sprintSpeed: stat(69, 10, spdMod - 2), acceleration: stat(70, 10, spdMod - 2), shotPower: stat(73, 10, offMod - 2), shotAccuracy: stat(62, 10, offMod - 2), passAccuracy: stat(73, 10, pasMod - 2), dribbling: stat(64, 10, offMod - 2), defending: stat(80, 8, defMod - 3), resistencia: stat(80, 16, 0) } },
      { pos: 'LAT-E', posLabel: 'Lateral E. (Res.)',number: 15, bench: true, h: [172, 10], w: [68, 10], stats: { sprintSpeed: stat(80, 8, spdMod - 2), acceleration: stat(80, 8, spdMod - 2), shotPower: stat(71, 10, offMod - 2), shotAccuracy: stat(67, 10, offMod - 2), passAccuracy: stat(76, 10, pasMod - 2), dribbling: stat(74, 10, offMod - 2), defending: stat(75, 8, defMod - 3), resistencia: stat(84, 14, 1) } },
      { pos: 'LAT-D', posLabel: 'Lateral D. (Res.)',number: 16, bench: true, h: [172, 10], w: [68, 10], stats: { sprintSpeed: stat(80, 8, spdMod - 2), acceleration: stat(81, 8, spdMod - 2), shotPower: stat(71, 10, offMod - 2), shotAccuracy: stat(67, 10, offMod - 2), passAccuracy: stat(75, 10, pasMod - 2), dribbling: stat(74, 10, offMod - 2), defending: stat(75, 8, defMod - 3), resistencia: stat(84, 14, 1) } },
      { pos: 'VOL',   posLabel: 'Volante (Res.)',   number: 17, bench: true, h: [176, 11], w: [74, 11], stats: { sprintSpeed: stat(73, 10, spdMod - 2), acceleration: stat(74, 10, spdMod - 2), shotPower: stat(75, 10, offMod - 2), shotAccuracy: stat(69, 10, offMod - 2), passAccuracy: stat(78, 8, pasMod - 2), dribbling: stat(72, 10, offMod - 2), defending: stat(80, 8, defMod - 3), resistencia: stat(86, 14, 2) } },
      { pos: 'MEI',   posLabel: 'Meia (Res.)',      number: 18, bench: true, h: [173, 10], w: [70, 10], stats: { sprintSpeed: stat(76, 10, spdMod - 2), acceleration: stat(77, 10, spdMod - 2), shotPower: stat(74, 10, offMod - 2), shotAccuracy: stat(74, 10, offMod - 2), passAccuracy: stat(81, 8, pasMod - 2), dribbling: stat(78, 8, offMod - 2), defending: stat(72, 10, defMod - 2), resistencia: stat(83, 15, 1) } },
      { pos: 'MEI-A', posLabel: 'Meia Of. (Res.)',  number: 19, bench: true, h: [171, 11], w: [67, 10], stats: { sprintSpeed: stat(78, 8, spdMod - 2), acceleration: stat(79, 8, spdMod - 2), shotPower: stat(76, 10, offMod - 2), shotAccuracy: stat(79, 10, offMod - 2), passAccuracy: stat(81, 8, pasMod - 2), dribbling: stat(82, 8, offMod - 2), defending: stat(63, 10, defMod - 2), resistencia: stat(80, 16, 0) } },
      { pos: 'PON-E', posLabel: 'Ponta E. (Res.)',  number: 20, bench: true, h: [169, 11], w: [65, 10], stats: { sprintSpeed: stat(82, 8, spdMod - 2), acceleration: stat(83, 8, spdMod - 2), shotPower: stat(74, 10, offMod - 2), shotAccuracy: stat(75, 10, offMod - 2), passAccuracy: stat(75, 10, pasMod - 2), dribbling: stat(81, 8, offMod - 2), defending: stat(61, 10, defMod - 2), resistencia: stat(80, 16, 0) } },
      { pos: 'PON-D', posLabel: 'Ponta D. (Res.)',  number: 21, bench: true, h: [170, 11], w: [66, 10], stats: { sprintSpeed: stat(83, 8, spdMod - 2), acceleration: stat(84, 8, spdMod - 2), shotPower: stat(74, 10, offMod - 2), shotAccuracy: stat(76, 10, offMod - 2), passAccuracy: stat(74, 10, pasMod - 2), dribbling: stat(81, 8, offMod - 2), defending: stat(60, 10, defMod - 2), resistencia: stat(80, 16, 0) } },
      { pos: 'ATA',   posLabel: 'Atacante (Res.)',  number: 22, bench: true, h: [177, 13], w: [75, 13], stats: { sprintSpeed: stat(75, 10, spdMod - 2), acceleration: stat(76, 10, spdMod - 2), shotPower: stat(81, 8, offMod - 2), shotAccuracy: stat(81, 8, offMod - 2), passAccuracy: stat(72, 10, pasMod - 2), dribbling: stat(76, 10, offMod - 2), defending: stat(58, 10, defMod - 2), resistencia: stat(79, 16, 0) } }
    ];

    const hairColors = ['#181617', '#2b1e16', '#4a3220', '#7b552e', '#d6b36b'];
    const usedNames = new Set();

    return roles.map((r, idx) => {
      let fullName = '';
      for (let tries = 0; tries < 20; tries++) {
        const fn = FIRST_NAMES[(clubIndex * 7 + idx * 3 + tries * 5) % FIRST_NAMES.length];
        const nn = NICKNAMES[(clubIndex * 5 + idx * 3 + tries) % NICKNAMES.length];
        fullName = idx === 0 || idx === 4 || tries > 6 ? `${fn} ${nn}` : fn;
        if (!usedNames.has(fullName)) {
          usedNames.add(fullName);
          break;
        }
      }
      const skin = pick(FIBA.SKIN_TONES).hex;
      const hairStyle = pick(FIBA.HAIR_STYLES).id;
      const hairColor = pick(hairColors);

      return {
        id: `jogador-${String(idx + 1).padStart(3, '0')}`,
        name: fullName,
        position: r.pos,
        positionLabel: r.posLabel,
        number: r.number,
        isBench: !!r.bench,
        height: Math.round(r.h[0] + rand() * r.h[1]),
        weight: Math.round(r.w[0] + rand() * r.w[1]),
        skinTone: skin,
        hairStyle: hairStyle,
        hairColor: hairColor,
        sprintSpeed: r.stats.sprintSpeed,
        acceleration: r.stats.acceleration,
        shotPower: r.stats.shotPower,
        shotAccuracy: r.stats.shotAccuracy,
        passAccuracy: r.stats.passAccuracy,
        dribbling: r.stats.dribbling,
        defending: r.stats.defending,
        resistencia: r.stats.resistencia
      };
    });
  }

  // 20 Clubes FIBA — EXCLUSIVAMENTE nomes de mascotes (nenhum nome real de clube existe nos dados)
  const RAW_CLUBS = [
    {
      id: 'galo', group: 'A', abbr: 'CAM', name: 'Galo',
      homeKit: { shirtPrimary: '#141416', shirtSecondary: '#f5f6f8', pattern: 'vstripes', numberColor: '#e5b80b', shortsPrimary: '#141416', shortsTrim: '#f5f6f8', socksPrimary: '#f5f6f8' },
      awayKit: { shirtPrimary: '#f5f6f8', shirtSecondary: '#141416', pattern: 'sleeves', numberColor: '#141416', shortsPrimary: '#f5f6f8', shortsTrim: '#141416', socksPrimary: '#141416' },
      gkKit:   { shirtPrimary: '#f59e0b', shirtSecondary: '#141416', pattern: 'solid', numberColor: '#141416', shortsPrimary: '#141416', shortsTrim: '#f59e0b', socksPrimary: '#f59e0b', glovesColor: '#f5f6f8', longSleeves: true }
    },
    {
      id: 'furacao', group: 'A', abbr: 'CAP', name: 'Furacão',
      homeKit: { shirtPrimary: '#c8102e', shirtSecondary: '#111114', pattern: 'sash', numberColor: '#ffffff', shortsPrimary: '#111114', shortsTrim: '#c8102e', socksPrimary: '#111114' },
      awayKit: { shirtPrimary: '#f4f4f6', shirtSecondary: '#c8102e', pattern: 'sash', numberColor: '#111114', shortsPrimary: '#f4f4f6', shortsTrim: '#c8102e', socksPrimary: '#f4f4f6' },
      gkKit:   { shirtPrimary: '#0ea5e9', shirtSecondary: '#082f49', pattern: 'sleeves', numberColor: '#ffffff', shortsPrimary: '#082f49', shortsTrim: '#0ea5e9', socksPrimary: '#0ea5e9', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'super-homem', group: 'A', abbr: 'BAH', name: 'Super-Homem',
      homeKit: { shirtPrimary: '#ffffff', shirtSecondary: '#0057b8', pattern: 'tricolor', accent: '#d71920', numberColor: '#0057b8', shortsPrimary: '#0057b8', shortsTrim: '#d71920', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#0057b8', shirtSecondary: '#d71920', pattern: 'vstripes', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#0057b8', socksPrimary: '#d71920' },
      gkKit:   { shirtPrimary: '#eab308', shirtSecondary: '#1e293b', pattern: 'solid', numberColor: '#1e293b', shortsPrimary: '#1e293b', shortsTrim: '#eab308', socksPrimary: '#eab308', glovesColor: '#ffffff', longSleeves: false }
    },
    {
      id: 'cachorro-biriba', group: 'A', abbr: 'BOT', name: 'Cachorro',
      homeKit: { shirtPrimary: '#121214', shirtSecondary: '#ffffff', pattern: 'vstripes', numberColor: '#ffffff', shortsPrimary: '#121214', shortsTrim: '#ffffff', socksPrimary: '#121214' },
      awayKit: { shirtPrimary: '#f3f4f6', shirtSecondary: '#121214', pattern: 'solid', numberColor: '#121214', shortsPrimary: '#121214', shortsTrim: '#ffffff', socksPrimary: '#f3f4f6' },
      gkKit:   { shirtPrimary: '#22c55e', shirtSecondary: '#14532d', pattern: 'chestband', numberColor: '#ffffff', shortsPrimary: '#14532d', shortsTrim: '#22c55e', socksPrimary: '#22c55e', glovesColor: '#121214', longSleeves: true }
    },
    {
      id: 'touro', group: 'A', abbr: 'RBB', name: 'Touro',
      homeKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#dc2626', pattern: 'sleeves', numberColor: '#dc2626', shortsPrimary: '#dc2626', shortsTrim: '#ffffff', socksPrimary: '#f8fafc' },
      awayKit: { shirtPrimary: '#18181b', shirtSecondary: '#dc2626', pattern: 'chestband', numberColor: '#ffffff', shortsPrimary: '#18181b', shortsTrim: '#dc2626', socksPrimary: '#18181b' },
      gkKit:   { shirtPrimary: '#38bdf8', shirtSecondary: '#0c4a6e', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#0c4a6e', shortsTrim: '#38bdf8', socksPrimary: '#38bdf8', glovesColor: '#f8fafc', longSleeves: true }
    },
    {
      id: 'vozao', group: 'B', abbr: 'CEA', name: 'Vozão',
      homeKit: { shirtPrimary: '#111111', shirtSecondary: '#ffffff', pattern: 'vstripes', numberColor: '#facc15', shortsPrimary: '#111111', shortsTrim: '#ffffff', socksPrimary: '#111111' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#111111', pattern: 'chestband', numberColor: '#111111', shortsPrimary: '#ffffff', shortsTrim: '#111111', socksPrimary: '#ffffff' },
      gkKit:   { shirtPrimary: '#a855f7', shirtSecondary: '#3b0764', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#3b0764', shortsTrim: '#a855f7', socksPrimary: '#a855f7', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'vovo-coxa', group: 'B', abbr: 'CFC', name: 'Vovô Coxa',
      homeKit: { shirtPrimary: '#ffffff', shirtSecondary: '#006b3f', pattern: 'chestband', numberColor: '#006b3f', shortsPrimary: '#111111', shortsTrim: '#006b3f', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#006b3f', shirtSecondary: '#ffffff', pattern: 'vstripes', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#006b3f', socksPrimary: '#006b3f' },
      gkKit:   { shirtPrimary: '#f97316', shirtSecondary: '#431407', pattern: 'sleeves', numberColor: '#ffffff', shortsPrimary: '#431407', shortsTrim: '#f97316', socksPrimary: '#f97316', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'gaviao', group: 'B', abbr: 'COR', name: 'Gavião',
      homeKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#111113', pattern: 'sleeves', numberColor: '#111113', shortsPrimary: '#111113', shortsTrim: '#ffffff', socksPrimary: '#f8fafc' },
      awayKit: { shirtPrimary: '#111113', shirtSecondary: '#ffffff', pattern: 'vstripes', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#111113', socksPrimary: '#111113' },
      gkKit:   { shirtPrimary: '#facc15', shirtSecondary: '#111113', pattern: 'solid', numberColor: '#111113', shortsPrimary: '#111113', shortsTrim: '#facc15', socksPrimary: '#facc15', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'raposa', group: 'B', abbr: 'CRU', name: 'Raposa',
      homeKit: { shirtPrimary: '#003da5', shirtSecondary: '#ffffff', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#003da5', socksPrimary: '#003da5' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#003da5', pattern: 'sleeves', numberColor: '#003da5', shortsPrimary: '#003da5', shortsTrim: '#ffffff', socksPrimary: '#ffffff' },
      gkKit:   { shirtPrimary: '#10b981', shirtSecondary: '#064e3b', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#064e3b', shortsTrim: '#10b981', socksPrimary: '#10b981', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'urubu', group: 'B', abbr: 'FLA', name: 'Urubu',
      homeKit: { shirtPrimary: '#c8102e', shirtSecondary: '#111113', pattern: 'hstripes', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#c8102e', socksPrimary: '#111113' },
      awayKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#c8102e', pattern: 'chestband', numberColor: '#111113', shortsPrimary: '#111113', shortsTrim: '#c8102e', socksPrimary: '#f8fafc' },
      gkKit:   { shirtPrimary: '#38bdf8', shirtSecondary: '#0f172a', pattern: 'sleeves', numberColor: '#0f172a', shortsPrimary: '#0f172a', shortsTrim: '#38bdf8', socksPrimary: '#38bdf8', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'guerreiro', group: 'C', abbr: 'FLU', name: 'Guerreiro',
      homeKit: { shirtPrimary: '#7c1d2b', shirtSecondary: '#006a4e', pattern: 'tricolor', accent: '#ffffff', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#7c1d2b', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#7c1d2b', pattern: 'chestband', numberColor: '#006a4e', shortsPrimary: '#7c1d2b', shortsTrim: '#006a4e', socksPrimary: '#f8fafc' },
      gkKit:   { shirtPrimary: '#f59e0b', shirtSecondary: '#1f2937', pattern: 'solid', numberColor: '#1f2937', shortsPrimary: '#1f2937', shortsTrim: '#f59e0b', socksPrimary: '#f59e0b', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'leao-do-pici', group: 'C', abbr: 'FOR', name: 'Leão do Pici',
      homeKit: { shirtPrimary: '#0052a5', shirtSecondary: '#d61f2c', pattern: 'hstripes', numberColor: '#ffffff', shortsPrimary: '#0052a5', shortsTrim: '#ffffff', socksPrimary: '#d61f2c' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#0052a5', pattern: 'tricolor', accent: '#d61f2c', numberColor: '#0052a5', shortsPrimary: '#ffffff', shortsTrim: '#d61f2c', socksPrimary: '#ffffff' },
      gkKit:   { shirtPrimary: '#84cc16', shirtSecondary: '#1a2e05', pattern: 'solid', numberColor: '#1a2e05', shortsPrimary: '#1a2e05', shortsTrim: '#84cc16', socksPrimary: '#84cc16', glovesColor: '#ffffff', longSleeves: false }
    },
    {
      id: 'mosqueteiro', group: 'C', abbr: 'GRE', name: 'Mosqueteiro',
      homeKit: { shirtPrimary: '#0095d9', shirtSecondary: '#111113', pattern: 'tricolor', accent: '#ffffff', numberColor: '#ffffff', shortsPrimary: '#111113', shortsTrim: '#0095d9', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#0095d9', pattern: 'chestband', numberColor: '#111113', shortsPrimary: '#0095d9', shortsTrim: '#ffffff', socksPrimary: '#f8fafc' },
      gkKit:   { shirtPrimary: '#ec4899', shirtSecondary: '#1f2937', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#1f2937', shortsTrim: '#ec4899', socksPrimary: '#ec4899', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'saci', group: 'C', abbr: 'INT', name: 'Saci',
      homeKit: { shirtPrimary: '#d71920', shirtSecondary: '#ffffff', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#d71920', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#d71920', pattern: 'sash', numberColor: '#d71920', shortsPrimary: '#d71920', shortsTrim: '#ffffff', socksPrimary: '#d71920' },
      gkKit:   { shirtPrimary: '#1e293b', shirtSecondary: '#38bdf8', pattern: 'sleeves', numberColor: '#38bdf8', shortsPrimary: '#1e293b', shortsTrim: '#38bdf8', socksPrimary: '#1e293b', glovesColor: '#38bdf8', longSleeves: true }
    },
    {
      id: 'porco', group: 'C', abbr: 'PAL', name: 'Porco',
      homeKit: { shirtPrimary: '#006437', shirtSecondary: '#ffffff', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#ffffff', shortsTrim: '#006437', socksPrimary: '#006437' },
      awayKit: { shirtPrimary: '#f8fafc', shirtSecondary: '#006437', pattern: 'sleeves', numberColor: '#006437', shortsPrimary: '#006437', shortsTrim: '#ffffff', socksPrimary: '#f8fafc' },
      gkKit:   { shirtPrimary: '#2563eb', shirtSecondary: '#0f172a', pattern: 'chestband', numberColor: '#ffffff', shortsPrimary: '#0f172a', shortsTrim: '#2563eb', socksPrimary: '#2563eb', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'baleia', group: 'D', abbr: 'SAN', name: 'Peixe',
      homeKit: { shirtPrimary: '#ffffff', shirtSecondary: '#111113', pattern: 'solid', numberColor: '#111113', shortsPrimary: '#ffffff', shortsTrim: '#111113', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#111113', shirtSecondary: '#ffffff', pattern: 'vstripes', numberColor: '#facc15', shortsPrimary: '#111113', shortsTrim: '#ffffff', socksPrimary: '#111113' },
      gkKit:   { shirtPrimary: '#0284c7', shirtSecondary: '#082f49', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#082f49', shortsTrim: '#0284c7', socksPrimary: '#0284c7', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'santo-paulo', group: 'D', abbr: 'SAO', name: 'Santo',
      homeKit: { shirtPrimary: '#ffffff', shirtSecondary: '#d71920', pattern: 'chestband', accent: '#111113', numberColor: '#111113', shortsPrimary: '#ffffff', shortsTrim: '#d71920', socksPrimary: '#ffffff' },
      awayKit: { shirtPrimary: '#d71920', shirtSecondary: '#111113', pattern: 'vstripes', numberColor: '#ffffff', shortsPrimary: '#111113', shortsTrim: '#d71920', socksPrimary: '#111113' },
      gkKit:   { shirtPrimary: '#14b8a6', shirtSecondary: '#134e4a', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#134e4a', shortsTrim: '#14b8a6', socksPrimary: '#14b8a6', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'leao-da-ilha', group: 'D', abbr: 'SPT', name: 'Leão da Ilha',
      homeKit: { shirtPrimary: '#cc1622', shirtSecondary: '#121214', pattern: 'hstripes', numberColor: '#facc15', shortsPrimary: '#121214', shortsTrim: '#facc15', socksPrimary: '#121214' },
      awayKit: { shirtPrimary: '#facc15', shirtSecondary: '#cc1622', pattern: 'sleeves', numberColor: '#121214', shortsPrimary: '#121214', shortsTrim: '#facc15', socksPrimary: '#facc15' },
      gkKit:   { shirtPrimary: '#6366f1', shirtSecondary: '#1e1b4b', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#1e1b4b', shortsTrim: '#6366f1', socksPrimary: '#6366f1', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'almirante', group: 'D', abbr: 'VAS', name: 'Almirante',
      homeKit: { shirtPrimary: '#121214', shirtSecondary: '#ffffff', pattern: 'sash', numberColor: '#dc2626', shortsPrimary: '#121214', shortsTrim: '#ffffff', socksPrimary: '#121214' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#121214', pattern: 'sash', numberColor: '#dc2626', shortsPrimary: '#ffffff', shortsTrim: '#121214', socksPrimary: '#ffffff' },
      gkKit:   { shirtPrimary: '#059669', shirtSecondary: '#064e3b', pattern: 'solid', numberColor: '#ffffff', shortsPrimary: '#064e3b', shortsTrim: '#059669', socksPrimary: '#059669', glovesColor: '#ffffff', longSleeves: true }
    },
    {
      id: 'leao-da-barra', group: 'D', abbr: 'VIT', name: 'Leão da Barra',
      homeKit: { shirtPrimary: '#d91620', shirtSecondary: '#141416', pattern: 'hstripes', numberColor: '#ffffff', shortsPrimary: '#141416', shortsTrim: '#d91620', socksPrimary: '#d91620' },
      awayKit: { shirtPrimary: '#ffffff', shirtSecondary: '#d91620', pattern: 'hstripes', numberColor: '#141416', shortsPrimary: '#ffffff', shortsTrim: '#d91620', socksPrimary: '#ffffff' },
      gkKit:   { shirtPrimary: '#eab308', shirtSecondary: '#141416', pattern: 'sleeves', numberColor: '#141416', shortsPrimary: '#141416', shortsTrim: '#eab308', socksPrimary: '#eab308', glovesColor: '#ffffff', longSleeves: true }
    }
  ];

  const DEFAULT_CLUB_TACTICS = [
    { formation: '4-3-3', style: 'ofensivo',    tier:  7 }, // 0: Galo (CAM)         ~4.5★
    { formation: '3-4-3', style: 'ofensivo',    tier: -1 }, // 1: Furacão (CAP)      ~3.5★
    { formation: '4-3-3', style: 'equilibrado', tier:  1 }, // 2: Super-Homem (BAH)  ~3.5★
    { formation: '4-2-4', style: 'ofensivo',    tier:  8 }, // 3: Cachorro Biriba    ~4.5★
    { formation: '4-3-3', style: 'ofensivo',    tier: -4 }, // 4: Touro (RBB)        ~3.0★
    { formation: '4-4-2', style: 'defensivo',   tier: -9 }, // 5: Vozão (CEA)        ~2.5★
    { formation: '4-5-1', style: 'defensivo',   tier: -12 },// 6: Vovô Coxa (CFC)    ~2.0★
    { formation: '4-5-1', style: 'defensivo',   tier:  0 }, // 7: Gavião (COR)       ~3.5★
    { formation: '4-3-3', style: 'equilibrado', tier:  4 }, // 8: Raposa (CRU)       ~4.0★
    { formation: '4-2-4', style: 'ofensivo',    tier: 11 }, // 9: Urubu (FLA)        ~5.0★
    { formation: '4-3-3', style: 'equilibrado', tier:  4 }, // 10: Guerreiro (FLU)   ~4.0★
    { formation: '3-5-2', style: 'defensivo',   tier:  1 }, // 11: Leão do Pici      ~3.5★
    { formation: '4-4-2', style: 'equilibrado', tier:  3 }, // 12: Mosqueteiro (GRE) ~4.0★
    { formation: '4-3-3', style: 'equilibrado', tier:  5 }, // 13: Saci (INT)        ~4.0★
    { formation: '3-4-3', style: 'ofensivo',    tier: 11 }, // 14: Porco (PAL)       ~5.0★
    { formation: '4-3-3', style: 'ofensivo',    tier: -2 }, // 15: Baleia (SAN)      ~3.5★
    { formation: '3-5-2', style: 'defensivo',   tier:  5 }, // 16: Santo Paulo (SAO) ~4.0★
    { formation: '4-5-1', style: 'defensivo',   tier: -11 },// 17: Leão da Ilha      ~2.0★
    { formation: '4-4-2', style: 'equilibrado', tier: -3 }, // 18: Almirante (VAS)   ~3.0★
    { formation: '3-3-4', style: 'ofensivo',    tier: -7 }  // 19: Leão da Barra     ~2.5★
  ];

  FIBA.getDefaultClubs = function () {
    return RAW_CLUBS.map((c, idx) => {
      const tac = DEFAULT_CLUB_TACTICS[idx % DEFAULT_CLUB_TACTICS.length];
      return {
        id: c.id,
        group: c.group,
        abbr: c.abbr,
        name: c.name,
        formation: tac.formation,
        playStyle: tac.style,
        homeKit: Object.assign({}, c.homeKit),
        awayKit: Object.assign({}, c.awayKit),
        gkKit: Object.assign({}, c.gkKit),
        players: createRoster(idx, idx + 7, tac.tier, tac.style)
      };
    });
  };

  FIBA.calcOverall = function (player) {
    if (player.position === 'GOL') {
      return Math.round(
        player.defending * 0.45 +
        player.acceleration * 0.15 +
        player.passAccuracy * 0.15 +
        player.shotPower * 0.15 +
        player.sprintSpeed * 0.10
      );
    }
    return Math.round(
      (player.sprintSpeed +
        player.acceleration +
        player.shotPower +
        player.shotAccuracy +
        player.passAccuracy +
        player.dribbling +
        player.defending) / 7
    );
  };
})(window);
