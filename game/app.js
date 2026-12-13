(function (global) {
  'use strict';

  const FIBA = global.FIBA;
  const clubs = FIBA.loadAllClubs();
  let save = FIBA.loadSave();
  // 1ª visita: mantém padrão FLA (urubu) x PAL (porco). A partir da 2ª visita/refresh: visitante aleatório e mandante escolhido pelo player!
  const isFirstVisitSession = !save.hasVisited;
  if (isFirstVisitSession) {
    save.hasVisited = true;
    save.quickMatch.homeId = 'urubu';
    save.quickMatch.awayId = 'porco';
    FIBA.persistSave(save);
  } else {
    const awayPoolInit = clubs.filter((c) => c.id !== save.quickMatch.homeId);
    if (awayPoolInit.length) {
      save.quickMatch.awayId = awayPoolInit[Math.floor(Math.random() * awayPoolInit.length)].id;
    }
  }

  let currentScreen = 'title';
  let bgDemoEngine = null;
  let activeMatch = null;
  let currentMatchContext = null; // { type: 'quick' | 'tournament', homeId, awayId, arena, format, halfMinutes }
  let tourneySelectedId = save.quickMatch.homeId || clubs[0].id;
  let tourneyHalfMin = 2;
  let tourneyMode = 'campo'; // 'campo' (11x11) | 'quadra' (5x5)

  // Estado de navegação por teclado (idêntico ao NBU/new)
  let titleFocusIdx = 0;
  let quickZone = 'home';        // 'header' | 'home' | 'away' | 'footer'
  let quickFocusSide = 'home';   // 'home' | 'away'
  let quickFooterIdx = 0;        // 0: Arena | 1: Formato | 2: Tempo | 3: Iniciar
  let tourneyFocusZone = 'club'; // 'header' | 'club'
  let tourneyHeaderIdx = 0;
  let bracketFocusZone = 'center'; // 'header' | 'center'
  let bracketHeaderIdx = 0;
  let optionsFocusIdx = 0;
  let pauseFocusIdx = 0;
  let modalFocusIdx = 0;

  const FILTER_LABELS = {
    ps2: 'PS2 (F)',
    clean: 'HD (F)',
    pixel: 'Pixel (F)',
    psx: 'PSX (F)'
  };
  const FILTER_ORDER = ['ps2', 'clean', 'pixel', 'psx'];
  const CAM_ORDER = ['live', 'lateral', 'dinamica'];
  const CAM_LABELS = { live: 'TV Live (C)', lateral: 'Lateral (C)', dinamica: 'Dinâmica (C)' };

  function getClubById(id) {
    return clubs.find((c) => c.id === id) || clubs[0];
  }

  function showScreen(name) {
    currentScreen = name;
    document.querySelectorAll('.menu-screen, #match-screen').forEach((el) => el.classList.add('hidden'));
    const map = {
      title: 'title-screen',
      quick: 'quick-screen',
      tourneySelect: 'tourney-select-screen',
      bracket: 'bracket-screen',
      options: 'options-screen',
      match: 'match-screen'
    };
    const target = document.getElementById(map[name]);
    if (target) target.classList.remove('hidden');

    const bgLayer = document.getElementById('bg-demo-layer');
    if (name === 'match') {
      bgLayer.classList.add('hidden');
      stopBgDemo();
      FIBA.sound.stopMenuMusic();
    } else {
      bgLayer.classList.remove('hidden');
      startBgDemo();
      if (save.settings.musicOn) FIBA.sound.startMenuMusic();
    }

    if (name === 'title') { renderTitleScreen(); syncTitleFocus(); }
    if (name === 'quick') {
      // Na 1ª visita mantém FLA x PAL; a partir da 2ª visita/refresh sorteia visitante aleatório diferente do mandante!
      if (!isFirstVisitSession) {
        const awayPool = clubs.filter((c) => c.id !== save.quickMatch.homeId);
        if (awayPool.length) {
          save.quickMatch.awayId = awayPool[Math.floor(Math.random() * awayPool.length)].id;
        }
      }
      quickZone = 'home';
      quickFocusSide = 'home';
      renderQuickScreen();
      syncQuickFocus();
    }
    if (name === 'tourneySelect') { tourneyFocusZone = 'club'; tourneyHeaderIdx = 0; renderTourneySelectScreen(); syncTourneySelectFocus(); }
    if (name === 'bracket') { bracketFocusZone = 'center'; bracketHeaderIdx = 0; renderBracketScreen(); syncBracketFocus(); }
    if (name === 'options') { optionsFocusIdx = 0; renderOptionsScreen(); syncOptionsFocus(); }
  }

  function startBgDemo() {
    if (bgDemoEngine) return;
    const container = document.getElementById('bg-demo-canvas');
    if (!container) return;
    const home = getClubById(save.quickMatch.homeId);
    const away = getClubById(save.quickMatch.awayId);
    bgDemoEngine = new FIBA.FutsalMatchEngine(container, {
      homeClub: home,
      awayClub: away,
      arena: 'oficial',
      format: '5v5',
      renderFilter: save.settings.renderFilter,
      courtReflection: save.settings.courtReflection,
      demoMode: true
    });
  }

  function stopBgDemo() {
    if (bgDemoEngine) {
      bgDemoEngine.destroy();
      bgDemoEngine = null;
    }
  }

  const SKILL_META = [
    { key: 'ata', label: 'Ataque' },
    { key: 'def', label: 'Defesa' },
    { key: 'vel', label: 'Velocidade' },
    { key: 'fis', label: 'Físico' },
    { key: 'pas', label: 'Passe' },
    { key: 'dri', label: 'Drible' }
  ];

  function buildSkillBarsHTML(ratings) {
    return SKILL_META.map((m) => `
      <div class="skill-row">
        <span class="skill-name">${m.label}</span>
        <div class="skill-track"><div class="skill-fill" style="width:${ratings[m.key]}%"></div></div>
        <span class="skill-val">${ratings[m.key]}</span>
      </div>
    `).join('');
  }

  // ===== 1. TELA INICIAL =====
  function renderTitleScreen() {
    document.getElementById('stat-titles').textContent = save.career.titles || 0;
    document.getElementById('stat-wins').textContent = save.career.wins || 0;
    document.getElementById('stat-draws').textContent = save.career.draws || 0;
    document.getElementById('stat-losses').textContent = save.career.losses || 0;

    const pill = document.getElementById('tourney-status-pill');
    if (save.tournament && save.tournament.phase !== 'finished' && !save.tournament.userEliminated) {
      pill.textContent = 'EM ANDAMENTO';
    } else {
      pill.textContent = '20 TIMES';
    }

    const club = getClubById(save.quickMatch.homeId);
    const r = FIBA.getClubRatings(club);
    const stars = FIBA.getClubStars(r.ovr);
    const styleLabel = (club.playStyle || 'equilibrado').toUpperCase();
    const preview = document.getElementById('title-club-preview');
    preview.innerHTML = `
      <div class="showcase-stars-row" title="Média Geral ${r.ovr} (${stars.toFixed(1)} de 5 estrelas)">
        ${FIBA.renderStarsSVG(r.ovr)}
        <span class="ovr-badge">${r.ovr} OVR</span>
      </div>
      <div class="title-club-name">${club.name} (${club.abbr})</div>
      <div class="title-club-sub">Grupo ${club.group} • ${club.formation || '4-3-3'} • ${styleLabel}</div>
      <div class="title-shield-nav">
        <button class="arrow-nav-btn" data-home-step="-1" aria-label="Clube anterior"><span class="mi mi-lg">chevron_left</span></button>
        <div class="title-club-shield">${FIBA.renderClubShieldSVG(club, 148)}</div>
        <button class="arrow-nav-btn" data-home-step="1" aria-label="Próximo clube"><span class="mi mi-lg">chevron_right</span></button>
      </div>
      <div class="showcase-skills" style="max-width:370px; background:rgba(7,13,28,0.52);">${buildSkillBarsHTML(r)}</div>
    `;
    preview.querySelectorAll('[data-home-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        FIBA.sound.playClick();
        const dir = parseInt(btn.dataset.homeStep, 10);
        save.quickMatch.homeId = cycleClubId(save.quickMatch.homeId, null, dir);
        FIBA.persistSave(save);
        renderTitleScreen();
        syncTitleFocus();
      });
    });
    updateJukeboxUI();
  }

  function updateJukeboxUI() {
    const jb = document.getElementById('home-jukebox');
    const nameEl = document.getElementById('jb-track-name');
    const playBtn = document.getElementById('jb-play-btn');
    const pauseBtn = document.getElementById('jb-pause-btn');
    if (!jb || !nameEl) return;
    nameEl.textContent = FIBA.sound.getCurrentTrackLabel();
    const isPlaying = !!save.settings.musicOn;
    jb.classList.toggle('muted', !isPlaying);
    if (playBtn) playBtn.classList.toggle('pressed', isPlaying);
    if (pauseBtn) pauseBtn.classList.toggle('pressed', !isPlaying);
  }

  // ===== 2. COMPONENTE DE SHOWCASE DE CLUBE =====
  function renderClubShowcase(containerId, sideLabel, selectedId, onSelect, showReserveHint) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const club = getClubById(selectedId);
    const idx = clubs.findIndex((c) => c.id === club.id);
    const r = FIBA.getClubRatings(club);

    el.style.setProperty('--club-glow', (club.homeKit.shirtPrimary || '#f97316') + '44');

    const miniButtons = clubs.map((c) => `
      <button class="mini-club-btn ${c.id === club.id ? 'active' : ''}" data-pick="${c.id}" title="${c.name} (${c.abbr})">
        ${FIBA.renderClubShieldSVG(c, 26)}
      </button>
    `).join('');

    const styleMap = {
      ofensivo: { label: 'OFENSIVO', col: '#fb923c' },
      defensivo: { label: 'DEFENSIVO', col: '#38bdf8' },
      equilibrado: { label: 'EQUILIBRADO', col: '#4ade80' }
    };
    const stInfo = styleMap[club.playStyle] || styleMap.equilibrado;

    const stars = FIBA.getClubStars(r.ovr);
    el.innerHTML = `
      <div class="showcase-side-tag">
        <span>${sideLabel}</span>
        <span class="kit-pill ${showReserveHint ? 'reserve' : ''}">${showReserveHint ? 'UNIFORME RESERVA (AUTO)' : 'UNIFORME PRINCIPAL'}</span>
      </div>
      <div class="showcase-name-block">
        <div class="showcase-name">${club.name} <span style="color:var(--gold)">(${club.abbr})</span></div>
        <div class="showcase-mascot">Grupo ${club.group} • ${club.formation || '4-3-3'} • <span style="color:${stInfo.col}">${stInfo.label}</span></div>
      </div>
      <div class="showcase-shield-row">
        <button class="arrow-nav-btn" data-step="-1" aria-label="Anterior"><span class="mi mi-lg">chevron_left</span></button>
        <div class="showcase-shield-big">${FIBA.renderClubShieldSVG(club, 116)}</div>
        <button class="arrow-nav-btn" data-step="1" aria-label="Próximo"><span class="mi mi-lg">chevron_right</span></button>
      </div>
      <div class="showcase-stars-row" title="Média Geral ${r.ovr} (${stars.toFixed(1)} de 5 estrelas)">
        ${FIBA.renderStarsSVG(r.ovr)}
        <span class="ovr-badge">${r.ovr} OVR</span>
      </div>
      <div class="showcase-skills">${buildSkillBarsHTML(r)}</div>
      <div class="mini-strip">${miniButtons}</div>
    `;

    el.querySelectorAll('.arrow-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        FIBA.sound.playClick();
        const step = parseInt(btn.dataset.step, 10);
        const nextIdx = (idx + step + clubs.length) % clubs.length;
        onSelect(clubs[nextIdx].id);
      });
    });
    el.querySelectorAll('.mini-club-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        FIBA.sound.playClick();
        onSelect(btn.dataset.pick);
      });
    });
  }

  // ===== 3. PARTIDA RÁPIDA =====
  function isArenaUnlocked(arena) {
    if (arena === 'suburbio') return !!save.career.suburbioUnlocked;
    if (arena === 'clandestino') return !!save.career.clandestinoUnlocked;
    return true; // 'campo' e 'quadra' sempre liberados
  }

  let lockToastTimer = null;
  function showArenaLockNotice(arena) {
    const el = document.getElementById('quick-lock-toast');
    if (!el) return;
    el.textContent = arena === 'suburbio'
      ? '🔒 Chegue à Final do Campeonato FIBA (1º ou 2º lugar) para liberar a Arena Bairro (Sem Regras)!'
      : '🔒 Vença o Campeonato FIBA (1º lugar) para liberar a Arena Cyberpunk (Sem Regras)!';
    el.classList.add('show');
    clearTimeout(lockToastTimer);
    lockToastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function renderQuickScreen() {
    const q = save.quickMatch;
    if (!isArenaUnlocked(q.arena)) {
      q.arena = 'campo';
    }
    if (q.arena === 'campo') {
      q.format = '11v11';
    } else if (!['5v5', '3v3'].includes(q.format)) {
      q.format = '5v5';
    }

    const home = getClubById(q.homeId);
    const away = getClubById(q.awayId);

    const c1 = new THREE.Color(home.homeKit.shirtPrimary);
    const c2 = new THREE.Color(away.homeKit.shirtPrimary);
    const clash = Math.hypot(c1.r - c2.r, c1.g - c2.g, c1.b - c2.b) < 0.42;

    renderClubShowcase('home-showcase', 'MANDANTE (VOCÊ)', q.homeId, (id) => {
      save.quickMatch.homeId = id;
      const picked = getClubById(id);
      if (picked && picked.formation) save.quickMatch.formation = picked.formation;
      FIBA.persistSave(save);
      renderQuickScreen();
    }, false);

    renderClubShowcase('away-showcase', 'VISITANTE (CPU)', q.awayId, (id) => {
      save.quickMatch.awayId = id;
      FIBA.persistSave(save);
      renderQuickScreen();
    }, clash);

    document.querySelectorAll('#quick-screen [data-arena]').forEach((b) => {
      const key = b.dataset.arena;
      const unlocked = isArenaUnlocked(key);
      b.classList.toggle('locked', !unlocked);
      b.classList.toggle('active', unlocked && key === q.arena);
      if (key === 'suburbio') {
        b.innerHTML = unlocked ? 'Bairro (Sem Regras)' : '<span class="mi mi-sm">lock</span> Bairro';
      } else if (key === 'clandestino') {
        b.innerHTML = unlocked ? 'Cyberpunk (Sem Regras)' : '<span class="mi mi-sm">lock</span> Cyberpunk';
      }
    });
    const isCampo = q.arena === 'campo';
    const fmtGroup = document.getElementById('quick-format-group');
    if (fmtGroup) fmtGroup.classList.toggle('hidden', isCampo);
    document.querySelectorAll('#quick-screen [data-format]').forEach((b) => {
      b.classList.toggle('active', b.dataset.format === q.format);
    });
    const formSel = document.getElementById('quick-formation-select');
    if (formSel) {
      formSel.value = q.formation || '4-3-3';
      formSel.disabled = !isCampo;
    }
    const tacGroup = document.getElementById('quick-tactic-group');
    if (tacGroup) {
      tacGroup.classList.toggle('hidden', !isCampo);
    }
    document.querySelectorAll('#quick-screen [data-time]').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.time, 10) === q.halfMinutes);
    });
  }

  // ===== 4. CAMPEONATO FIBA =====
  function renderTourneySelectScreen() {
    const resumeBtn = document.getElementById('btn-resume-tourney');
    if (save.tournament && save.tournament.phase !== 'finished' && !save.tournament.userEliminated) {
      resumeBtn.classList.remove('hidden');
    } else {
      resumeBtn.classList.add('hidden');
    }

    renderClubShowcase('tourney-club-showcase', 'SEU CLUBE NO CAMPEONATO', tourneySelectedId, (id) => {
      tourneySelectedId = id;
      renderTourneySelectScreen();
    }, false);

    document.querySelectorAll('#tourney-select-screen [data-tmode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tmode === tourneyMode);
    });
    document.querySelectorAll('#tourney-select-screen [data-ttime]').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.ttime, 10) === tourneyHalfMin);
    });
  }

  function renderBracketScreen() {
    const t = save.tournament;
    if (!t) { showScreen('tourneySelect'); return; }

    const titleEl = document.getElementById('bracket-title');
    const subEl = document.getElementById('bracket-subtitle');
    const phaseNames = {
      groups: `Campeonato FIBA — Fase de Grupos (Rodada ${Math.min(5, t.groupRound + 1)}/5)`,
      qf: 'Campeonato FIBA — Quartas de Final',
      sf: 'Campeonato FIBA — Semifinais',
      final: 'Campeonato FIBA — GRANDE FINAL',
      finished: 'Campeonato FIBA — Encerrado'
    };
    const modeBadge = t.mode === 'campo' ? 'Campo 11×11' : 'Quadra Futsal 5×5';
    titleEl.textContent = (phaseNames[t.phase] || 'Campeonato FIBA') + ` • ${modeBadge}`;
    subEl.textContent = '4 Grupos de 5 times • Os 2 melhores avançam ao mata-mata • Progresso salvo automaticamente';

    // Renderiza os 4 grupos
    const gGrid = document.getElementById('tourney-groups-grid');
    gGrid.innerHTML = ['A', 'B', 'C', 'D'].map((g) => {
      const sorted = FIBA.sortGroupTable(t.groups[g]);
      const rowsHtml = sorted.map((row, i) => {
        const club = getClubById(row.id);
        const sg = row.gp - row.gc;
        const isUser = row.id === t.userClubId;
        return `
          <tr class="${i < 2 ? 'qual' : ''} ${isUser ? 'user-row' : ''}">
            <td>${i + 1}. ${club.name} (${club.abbr})</td>
            <td>${row.pts}</td>
            <td>${row.j}</td>
            <td>${row.v}</td>
            <td>${sg >= 0 ? '+' + sg : sg}</td>
          </tr>
        `;
      }).join('');
      return `
        <div class="group-card">
          <h3><span>GRUPO ${g}</span><span style="font-size:11px;color:#86efac;">Top 2 Classificam</span></h3>
          <table class="standings-table">
            <thead><tr><th>Clube</th><th>PTS</th><th>J</th><th>V</th><th>SG</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `;
    }).join('');

    // Coluna direita: Próximo Jogo + Chaveamento Mata-Mata
    const rightCol = document.getElementById('tourney-right-col');
    const nextMatch = FIBA.getNextUserMatch(t, clubs);
    FIBA.persistSave(save);

    let topCardHtml = '';
    if (t.championId) {
      const champ = getClubById(t.championId);
      const userWon = t.championId === t.userClubId;
      topCardHtml = `
        <div class="next-match-card">
          <div style="font-size:12px;color:var(--gold);font-weight:800;">${userWon ? '🏆 VOCÊ É CAMPEÃO DA FIBA!' : 'CAMPEÃO DA TEMPORADA'}</div>
          ${FIBA.renderClubShieldSVG(champ, 92)}
          <div style="font-family:var(--font-title);font-size:20px;">${champ.name} (${champ.abbr})</div>
          <button id="btn-restart-tourney-inline" class="btn btn-gold">Iniciar Novo Campeonato</button>
        </div>
      `;
    } else if (t.userEliminated) {
      topCardHtml = `
        <div class="next-match-card">
          <div style="font-size:14px;color:#f87171;font-family:var(--font-title);">SEU CLUBE FOI ELIMINADO</div>
          <p style="font-size:13px;color:var(--muted);">Tente novamente em uma nova temporada da FIBA!</p>
          <button id="btn-restart-tourney-inline" class="btn btn-primary">Novo Campeonato</button>
        </div>
      `;
    } else if (nextMatch) {
      const h = getClubById(nextMatch.homeId);
      const a = getClubById(nextMatch.awayId);
      const userIsHomeNow = nextMatch.homeId === t.userClubId;
      const upcoming = FIBA.getUpcomingUserMatches ? FIBA.getUpcomingUserMatches(t) : [];
      const upcomingHtml = upcoming.length ? `
        <div style="margin-top:8px;">
          <div style="font-family:var(--font-title);font-size:12px;color:#93c5fd;margin-bottom:6px;">PRÓXIMAS PARTIDAS</div>
          <div class="ko-list">
            ${upcoming.map((um) => {
              const uh = getClubById(um.homeId);
              const ua = getClubById(um.awayId);
              const tag = um.userIsHome ? 'CASA' : 'FORA';
              const tagCol = um.userIsHome ? '#4ade80' : '#fbbf24';
              return `<div class="ko-match user-m">
                <span style="font-size:11px;color:#93c5fd;">R${um.round}</span>
                <span>${uh.abbr} × ${ua.abbr}</span>
                <span style="font-size:10px;font-weight:800;color:${tagCol};">${tag}</span>
              </div>`;
            }).join('')}
          </div>
        </div>
      ` : '';

      topCardHtml = `
        <div class="next-match-card">
          <div style="font-size:12px;color:#fde047;font-weight:800;text-transform:uppercase;">${nextMatch.label}</div>
          <div style="font-size:11px;color:${userIsHomeNow ? '#4ade80' : '#fbbf24'};font-weight:800;letter-spacing:0.06em;">
            ${userIsHomeNow ? 'MANDANTE • JOGA EM CASA (ESQUERDA)' : `VISITANTE • ESTÁDIO DO ${h.name.toUpperCase()} (${h.abbr}) (DIREITA)`}
          </div>
          <div class="next-match-shields">
            <div style="text-align:center;">${FIBA.renderClubShieldSVG(h, 64)}<div style="font-size:12px;color:#fff;">${h.abbr} <span style="opacity:0.65;font-size:10px;">(CASA)</span></div></div>
            <span>×</span>
            <div style="text-align:center;">${FIBA.renderClubShieldSVG(a, 64)}<div style="font-size:12px;color:#fff;">${a.abbr} <span style="opacity:0.65;font-size:10px;">(FORA)</span></div></div>
          </div>
          <button id="btn-play-next-tourney" class="btn btn-gold" style="width:100%;"><span class="mi">play_arrow</span> Jogar Partida</button>
        </div>
        ${upcomingHtml}
      `;
    }

    const renderKoStage = (label, list) => {
      if (!list || !list.length) return '';
      return `
        <div>
          <div style="font-family:var(--font-title);font-size:12px;color:#93c5fd;margin-bottom:6px;">${label}</div>
          <div class="ko-list">
            ${list.map((m) => {
              const h = getClubById(m.home);
              const a = getClubById(m.away);
              const isU = m.home === t.userClubId || m.away === t.userClubId;
              const scoreTxt = m.played ? `${m.hs} × ${m.as}` : 'vs';
              return `<div class="ko-match ${isU ? 'user-m' : ''}"><span>${h.name} (${h.abbr})</span><span style="color:var(--gold)">${scoreTxt}</span><span>${a.name} (${a.abbr})</span></div>`;
            }).join('')}
          </div>
        </div>
      `;
    };

    rightCol.innerHTML = topCardHtml +
      renderKoStage('QUARTAS DE FINAL', t.knockout.qf) +
      renderKoStage('SEMIFINAIS', t.knockout.sf) +
      (t.knockout.final ? renderKoStage('GRANDE FINAL', [t.knockout.final]) : '');

    const playBtn = document.getElementById('btn-play-next-tourney');
    if (playBtn && nextMatch) {
      playBtn.addEventListener('click', () => {
        FIBA.sound.playClick();
        // Mantém o mandante real como 'home' (estádio/quadra do mandante!). Se o usuário for visitante, joga do lado direito ('away')!
        const userIsHome = nextMatch.homeId === t.userClubId;
        const isCampoTourney = t.mode === 'campo';
        startMatch({
          type: 'tournament',
          homeId: nextMatch.homeId,
          awayId: nextMatch.awayId,
          humanSide: userIsHome ? 'home' : 'away',
          origHomeId: nextMatch.homeId,
          origAwayId: nextMatch.awayId,
          arena: isCampoTourney ? 'campo' : 'oficial',
          format: isCampoTourney ? '11v11' : '5v5',
          halfMinutes: t.halfMinutes
        });
      });
    }
    const restartInline = document.getElementById('btn-restart-tourney-inline');
    if (restartInline) {
      restartInline.addEventListener('click', () => {
        FIBA.sound.playClick();
        showScreen('tourneySelect');
      });
    }
  }

  // ===== 5. OPÇÕES =====
  function renderOptionsScreen() {
    const s = save.settings;
    const setToggle = (id, on) => {
      const b = document.getElementById(id);
      b.textContent = on ? 'ON' : 'OFF';
      b.classList.toggle('active', on);
    };
    setToggle('opt-music-toggle', s.musicOn);
    setToggle('opt-crowd-toggle', s.crowdOn);
    setToggle('opt-sfx-toggle', s.sfxOn);

    document.getElementById('opt-music-vol').value = Math.round(s.musicVol * 100);
    document.getElementById('opt-music-val').textContent = Math.round(s.musicVol * 100) + '%';
    document.getElementById('opt-crowd-vol').value = Math.round(s.crowdVol * 100);
    document.getElementById('opt-crowd-val').textContent = Math.round(s.crowdVol * 100) + '%';
    document.getElementById('opt-sfx-vol').value = Math.round(s.sfxVol * 100);
    document.getElementById('opt-sfx-val').textContent = Math.round(s.sfxVol * 100) + '%';

    document.querySelectorAll('[data-opt-filter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.optFilter === s.renderFilter);
    });
    const reflBtn = document.getElementById('opt-reflection-toggle');
    if (reflBtn) {
      reflBtn.textContent = s.courtReflection !== false ? 'ON' : 'OFF';
      reflBtn.classList.toggle('active', s.courtReflection !== false);
    }
    document.querySelectorAll('[data-opt-diff]').forEach((b) => {
      b.classList.toggle('active', b.dataset.optDiff === s.difficulty);
    });
  }

  // ===== 6. PARTIDA 3D =====
  function applyVisualFilter() {
    if (activeMatch) activeMatch.setRenderFilter(save.settings.renderFilter);
    if (bgDemoEngine) bgDemoEngine.setRenderFilter(save.settings.renderFilter);
    const btn = document.getElementById('btn-filter-cycle');
    if (btn) btn.innerHTML = `<span class="mi mi-sm">filter_vintage</span> ${FILTER_LABELS[save.settings.renderFilter] || 'PS2 (F)'}`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  let bannerTimeout = null;
  function showBanner(text, tone) {
    const el = document.getElementById('hud-banner');
    el.textContent = text;
    el.className = `hud-banner show tone-${tone || 'info'}`;
    clearTimeout(bannerTimeout);
    const dur = (text && text.indexOf('SUBSTITUIÇÃO') !== -1) ? 3400 : 1750;
    bannerTimeout = setTimeout(() => el.classList.remove('show'), dur);
  }

  function startMatch(ctx) {
    if (activeMatch) { activeMatch.destroy(); activeMatch = null; }
    currentMatchContext = ctx;

    const home = getClubById(ctx.homeId);
    const away = getClubById(ctx.awayId);

    document.getElementById('match-end-modal').classList.add('hidden');
    document.getElementById('pause-modal').classList.add('hidden');

    // Atualiza cabeçalho do placar
    document.getElementById('hud-home-shield').innerHTML = FIBA.renderClubShieldSVG(home, 32);
    document.getElementById('hud-away-shield').innerHTML = FIBA.renderClubShieldSVG(away, 32);
    document.getElementById('hud-home-name').textContent = home.abbr;
    document.getElementById('hud-away-name').textContent = away.abbr;
    document.getElementById('gs-home-shield').innerHTML = FIBA.renderClubShieldSVG(home, 54);
    document.getElementById('gs-away-shield').innerHTML = FIBA.renderClubShieldSVG(away, 54);
    document.getElementById('gs-home-abbr').textContent = home.abbr;
    document.getElementById('gs-away-abbr').textContent = away.abbr;
    document.getElementById('hud-goal-splash').classList.remove('show');
    document.getElementById('sb-home-box').style.setProperty('--team-col', home.homeKit.shirtPrimary);
    document.getElementById('sb-away-box').style.setProperty('--team-col', away.homeKit.shirtPrimary);

    const modeTag = document.getElementById('hud-mode-tag');
    const isField = ctx.arena === 'campo' || (ctx.format || '5v5') === '11v11';
    const isNoRules = !isField && (ctx.arena === 'suburbio' || ctx.arena === 'clandestino');
    const homeForm = ctx.homeFormation || save.quickMatch.formation || home.formation || '4-3-3';
    const awayForm = ctx.awayFormation || away.formation || '4-4-2';
    modeTag.className = 'hud-mode-tag ' + (isField ? 'campo' : (ctx.arena === 'quadra' ? 'oficial' : ctx.arena));
    modeTag.textContent = isField
      ? `CAMPO 11×11 • ${homeForm} vs ${awayForm}`
      : ctx.arena === 'clandestino'
        ? 'CYBERPUNK • SEM REGRAS'
        : ctx.arena === 'suburbio'
          ? 'BAIRRO • SEM REGRAS'
          : ctx.type === 'tournament'
            ? 'CAMPEONATO FIBA • QUADRA 5×5'
            : 'QUADRA FUTSAL 5×5 • OFICIAL';

    const radarEl = document.getElementById('hud-radar');
    if (radarEl) radarEl.classList.toggle('hidden', !isField);

    showScreen('match');
    applyVisualFilter();
    document.getElementById('btn-cam-cycle').innerHTML =
      `<span class="mi mi-sm">videocam</span> ${CAM_LABELS[save.settings.cameraMode] || 'TV Live (C)'}`;

    const canvasWrap = document.getElementById('game-canvas');
    const engineArena = ctx.arena === 'quadra' ? 'oficial' : ctx.arena;
    activeMatch = new FIBA.FutsalMatchEngine(canvasWrap, {
      homeClub: home,
      awayClub: away,
      humanSide: ctx.humanSide || 'home',
      arena: engineArena,
      format: isField ? '11v11' : (ctx.format || '5v5'),
      homeFormation: homeForm,
      awayFormation: awayForm,
      halfMinutes: ctx.halfMinutes || 2,
      difficulty: save.settings.difficulty,
      cameraMode: save.settings.cameraMode,
      renderFilter: save.settings.renderFilter,
      courtReflection: save.settings.courtReflection,
      demoMode: false,
      onBanner: showBanner,
      onCountdown: (txt) => {
        const el = document.getElementById('hud-countdown');
        el.textContent = txt;
        el.classList.toggle('show', !!txt);
      },
      onHUDUpdate: (hud) => {
        document.getElementById('hud-home-score').textContent = hud.score.home;
        document.getElementById('hud-away-score').textContent = hud.score.away;
        document.getElementById('hud-home-fouls').textContent = isField ? `Faltas: ${hud.fouls.home}` : (isNoRules ? 'SEM REGRAS' : `Faltas: ${hud.fouls.home}/5`);
        document.getElementById('hud-away-fouls').textContent = isField ? `Faltas: ${hud.fouls.away}` : (isNoRules ? 'SEM REGRAS' : `Faltas: ${hud.fouls.away}/5`);
        document.getElementById('hud-half').textContent = hud.half + 'ºT';
        document.getElementById('hud-clock').textContent = formatClock(hud.timeRemaining);

        if (hud.radar && radarEl) {
          drawTacticalRadar(radarEl, hud.radar, home.homeKit.shirtPrimary, away.homeKit.shirtPrimary);
        }

        if (hud.activePlayer) {
          document.getElementById('hud-active-player').textContent =
            `#${hud.activePlayer.data.number} ${hud.activePlayer.data.name.toUpperCase()} (${hud.activePlayer.data.position})`;
          const stam = Math.round(hud.activePlayer.stamina);
          const maxStam = Math.round(hud.activePlayer.maxStamina !== undefined ? hud.activePlayer.maxStamina : 100);
          const fillEl = document.getElementById('hud-stamina-fill');
          fillEl.style.width = `${stam}%`;
          fillEl.style.background = stam <= 25
            ? 'linear-gradient(90deg, #dc2626, #f87171)'
            : stam <= 55
              ? 'linear-gradient(90deg, #d97706, #facc15)'
              : 'linear-gradient(90deg, #16a34a, #4ade80)';
          if (fillEl.parentElement) {
            // Mostra a parte já esgotada (fadiga acumulada) escurecida à direita da barra!
            fillEl.parentElement.style.background = `linear-gradient(90deg, rgba(255,255,255,0.14) ${maxStam}%, rgba(127,29,29,0.55) ${maxStam}%)`;
          }
        }

        const meter = document.getElementById('hud-shot-meter');
        const isChargingBar = hud.shotCharging || hud.passCharging || hud.lobCharging || hud.throughCharging;
        meter.classList.toggle('show', !!isChargingBar);
        if (hud.shotCharging) {
          const pct = Math.round(hud.shotCharge * 100);
          document.getElementById('hud-shot-label').textContent = hud.shotCurveMode
            ? 'CHUTE COM CURVA (E+D)'
            : 'FORÇA DO CHUTE (D)';
          document.getElementById('hud-shot-fill').style.width = pct + '%';
          document.getElementById('hud-shot-pct').textContent = pct + '%';
        } else if (hud.passCharging) {
          const pct = Math.round(hud.passCharge * 100);
          document.getElementById('hud-shot-label').textContent = 'FORÇA DO PASSE (S)';
          document.getElementById('hud-shot-fill').style.width = pct + '%';
          document.getElementById('hud-shot-pct').textContent = pct + '%';
        } else if (hud.lobCharging) {
          const pct = Math.round(hud.lobCharge * 100);
          document.getElementById('hud-shot-label').textContent = hud.lobSpecialMode
            ? (hud.setPieceActive ? 'PROFUNDIDADE RASTEIRA (E+A)' : 'ASSISTÊNCIA AÉREA (E+A)')
            : 'FORÇA DO LANÇAMENTO (A)';
          document.getElementById('hud-shot-fill').style.width = pct + '%';
          document.getElementById('hud-shot-pct').textContent = pct + '%';
        } else if (hud.throughCharging) {
          const pct = Math.round(hud.throughCharge * 100);
          document.getElementById('hud-shot-label').textContent = 'FORÇA RASTEIRA (E)';
          document.getElementById('hud-shot-fill').style.width = pct + '%';
          document.getElementById('hud-shot-pct').textContent = pct + '%';
        }

        const tagEl = document.getElementById('hud-player-tag');
        if (tagEl) {
          if (hud.activeTag) {
            tagEl.classList.remove('hidden');
            tagEl.textContent = hud.activeTag.label;
            tagEl.style.left = `${hud.activeTag.x}px`;
            tagEl.style.top = `${hud.activeTag.y}px`;
          } else {
            tagEl.classList.add('hidden');
          }
        }

        const splashEl = document.getElementById('hud-goal-splash');
        if (splashEl) {
          splashEl.classList.toggle('show', !!hud.goalSplash);
          if (hud.goalSplash) {
            document.getElementById('gs-tag').textContent = hud.goalSplash.title || 'GOL!';
            document.getElementById('gs-home-score').textContent = hud.score.home;
            document.getElementById('gs-away-score').textContent = hud.score.away;
          }
        }

        const spBar = document.getElementById('hud-setpiece-bar');
        if (spBar) {
          spBar.classList.toggle('hidden', !hud.setPieceActive);
          if (hud.setPieceActive && hud.setPieceKind === 'corner') {
            spBar.innerHTML = `
              <span style="color:var(--gold); font-weight:800;">ESCANTEIO (5 TÁTICAS):</span>
              <span><kbd>1</kbd>/<kbd>A</kbd> Meio Área</span>
              <span><kbd>2</kbd>/<kbd>E+D</kbd> 2ª Trave</span>
              <span><kbd>3</kbd>/<kbd>D</kbd> 1ª Trave</span>
              <span><kbd>4</kbd>/<kbd>E+A</kbd> Rasteiro Meia-Lua</span>
              <span><kbd>5</kbd>/<kbd>S</kbd> Toque Curto</span>
            `;
          } else if (hud.setPieceActive) {
            spBar.innerHTML = `
              <span style="color:var(--gold); font-weight:800;">BOLA PARADA:</span>
              <span><kbd>Setas</kbd> Mirar</span>
              <span><kbd>D</kbd> Chute (Força)</span>
              <span><kbd>E+D</kbd> Curva</span>
              <span><kbd>S</kbd> Toque Curto</span>
              <span><kbd>E+S</kbd> Trocar Batedor</span>
              <span><kbd>A</kbd> Lanç. Alto</span>
              <span><kbd>E+A</kbd> Profund. Rasteira</span>
            `;
          }
        }
      },
      onHalfTime: (ht) => openHalfTimeMenu(ht),
      onMatchEnd: (res) => handleMatchEnd(res)
    });
  }

  function handleMatchEnd(res) {
    const ctx = currentMatchContext;
    const home = getClubById(ctx.homeId);
    const away = getClubById(ctx.awayId);

    const userIsAway = ctx.humanSide === 'away';
    const userScore = userIsAway ? res.awayScore : res.homeScore;
    const oppScore = userIsAway ? res.homeScore : res.awayScore;

    if (userScore > oppScore) save.career.wins++;
    else if (userScore < oppScore) save.career.losses++;
    else save.career.draws++;

    if (ctx.type === 'tournament' && save.tournament) {
      const origHomeScore = ctx.origHomeId === ctx.homeId ? res.homeScore : res.awayScore;
      const origAwayScore = ctx.origHomeId === ctx.homeId ? res.awayScore : res.homeScore;
      FIBA.recordUserTournamentMatch(save.tournament, clubs, ctx.origHomeId, ctx.origAwayId, origHomeScore, origAwayScore);
      // Chegar à Final (1º ou 2º lugar) libera Bairro (Clandestino); vencer (1º lugar) libera Cyberpunk!
      if (save.tournament.phase === 'final' && !save.tournament.userEliminated) {
        save.career.suburbioUnlocked = true;
      }
      if (save.tournament.championId === save.tournament.userClubId) {
        save.career.titles++;
        save.career.suburbioUnlocked = true;
        save.career.clandestinoUnlocked = true;
      }
    }
    FIBA.persistSave(save);

    const title = userScore > oppScore ? 'VITÓRIA!' : userScore < oppScore ? 'DERROTA' : 'EMPATE!';
    document.getElementById('match-end-title').textContent = title;
    document.getElementById('match-end-score').textContent = `${home.name} (${home.abbr}) ${res.homeScore} × ${res.awayScore} ${away.name} (${away.abbr})`;

    const rows = [
      ['Chutes', res.stats.shots.home, res.stats.shots.away],
      ['Passes', res.stats.passes.home, res.stats.passes.away],
      ['Desarmes', res.stats.tackles.home, res.stats.tackles.away],
      ['Defesas GK', res.stats.saves.home, res.stats.saves.away],
      ['Faltas', res.fouls.home, res.fouls.away]
    ];
    document.getElementById('match-end-stats').innerHTML = rows.map(([lbl, h, a]) => `
      <div class="ms-row">
        <span class="ms-val ${h > a ? 'lead' : ''}">${h}</span>
        <span class="ms-label">${lbl}</span>
        <span class="ms-val ${a > h ? 'lead' : ''}">${a}</span>
      </div>
    `).join('');

    document.getElementById('btn-tourney-continue').classList.toggle('hidden', ctx.type !== 'tournament');
    document.getElementById('btn-rematch').classList.toggle('hidden', ctx.type === 'tournament');
    document.getElementById('match-end-modal').classList.remove('hidden');
    modalFocusIdx = 0;
    syncModalFocus();
  }

  function exitMatchTo(screen) {
    if (activeMatch) { activeMatch.destroy(); activeMatch = null; }
    document.getElementById('pause-modal').classList.add('hidden');
    document.getElementById('match-end-modal').classList.add('hidden');
    showScreen(screen);
  }

  // ===== EVENTOS GLOBAIS =====
  function bindUIEvents() {
    // Ativa contexto de áudio no primeiro clique
    const unlockAudio = () => {
      FIBA.sound.ensureContext();
      FIBA.sound.applySettings(save.settings);
      if (currentScreen !== 'match' && save.settings.musicOn) FIBA.sound.startMenuMusic();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // Navegação geral
    document.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        showScreen(b.dataset.nav);
      });
    });

    document.getElementById('btn-menu-quick').addEventListener('click', () => {
      FIBA.sound.playClick();
      showScreen('quick');
    });
    document.getElementById('btn-menu-tourney').addEventListener('click', () => {
      FIBA.sound.playClick();
      if (save.tournament && save.tournament.phase !== 'finished' && !save.tournament.userEliminated) {
        showScreen('bracket');
      } else {
        showScreen('tourneySelect');
      }
    });
    document.getElementById('btn-menu-options').addEventListener('click', () => {
      FIBA.sound.playClick();
      showScreen('options');
    });

    // Jukebox da Tela Inicial (Voltar / Pausar / Tocar / Próximo)
    FIBA.sound.onTrackChange = () => updateJukeboxUI();
    document.getElementById('jb-prev-btn').addEventListener('click', () => {
      FIBA.sound.playClick();
      if (!save.settings.musicOn) {
        save.settings.musicOn = true;
        FIBA.persistSave(save);
        FIBA.sound.applySettings(save.settings);
      }
      FIBA.sound.prevMenuTrack();
      updateJukeboxUI();
    });
    document.getElementById('jb-pause-btn').addEventListener('click', () => {
      FIBA.sound.playClick();
      save.settings.musicOn = false;
      FIBA.persistSave(save);
      FIBA.sound.applySettings(save.settings);
      updateJukeboxUI();
    });
    document.getElementById('jb-play-btn').addEventListener('click', () => {
      FIBA.sound.playClick();
      save.settings.musicOn = true;
      FIBA.persistSave(save);
      FIBA.sound.applySettings(save.settings);
      FIBA.sound.startMenuMusic();
      updateJukeboxUI();
    });
    document.getElementById('jb-next-btn').addEventListener('click', () => {
      FIBA.sound.playClick();
      if (!save.settings.musicOn) {
        save.settings.musicOn = true;
        FIBA.persistSave(save);
        FIBA.sound.applySettings(save.settings);
      }
      FIBA.sound.skipMenuTrack();
      updateJukeboxUI();
    });

    // Opções da Partida Rápida
    document.querySelectorAll('#quick-screen [data-arena]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        const key = b.dataset.arena;
        if (!isArenaUnlocked(key)) {
          showArenaLockNotice(key);
          return;
        }
        save.quickMatch.arena = key;
        if (key === 'campo') {
          save.quickMatch.format = '11v11';
        } else if (!['5v5', '3v3'].includes(save.quickMatch.format)) {
          save.quickMatch.format = '5v5';
        }
        FIBA.persistSave(save);
        renderQuickScreen();
      });
    });
    document.querySelectorAll('#quick-screen [data-format]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        save.quickMatch.format = b.dataset.format;
        FIBA.persistSave(save);
        renderQuickScreen();
      });
    });
    const formSelect = document.getElementById('quick-formation-select');
    if (formSelect) {
      formSelect.addEventListener('change', (e) => {
        FIBA.sound.playClick();
        save.quickMatch.formation = e.target.value;
        FIBA.persistSave(save);
      });
    }
    document.querySelectorAll('#quick-screen [data-time]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        save.quickMatch.halfMinutes = parseInt(b.dataset.time, 10);
        FIBA.persistSave(save);
        renderQuickScreen();
      });
    });
    document.getElementById('btn-start-quick').addEventListener('click', () => {
      FIBA.sound.playClick();
      const arena = isArenaUnlocked(save.quickMatch.arena) ? save.quickMatch.arena : 'campo';
      const fmt = arena === 'campo' ? '11v11' : (['5v5', '3v3'].includes(save.quickMatch.format) ? save.quickMatch.format : '5v5');
      startMatch({
        type: 'quick',
        homeId: save.quickMatch.homeId,
        awayId: save.quickMatch.awayId,
        arena: arena,
        format: fmt,
        homeFormation: save.quickMatch.formation || '4-3-3',
        halfMinutes: save.quickMatch.halfMinutes
      });
    });

    // Campeonato
    document.querySelectorAll('#tourney-select-screen [data-tmode]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        tourneyMode = b.dataset.tmode === 'quadra' ? 'quadra' : 'campo';
        renderTourneySelectScreen();
      });
    });
    document.querySelectorAll('#tourney-select-screen [data-ttime]').forEach((b) => {
      b.addEventListener('click', () => {
        FIBA.sound.playClick();
        tourneyHalfMin = parseInt(b.dataset.ttime, 10);
        renderTourneySelectScreen();
      });
    });
    document.getElementById('btn-resume-tourney').addEventListener('click', () => {
      FIBA.sound.playClick();
      showScreen('bracket');
    });
    document.getElementById('btn-create-tourney').addEventListener('click', () => {
      FIBA.sound.playClick();
      save.tournament = FIBA.createTournament(clubs, tourneySelectedId, tourneyHalfMin, tourneyMode);
      FIBA.persistSave(save);
      showScreen('bracket');
    });
    document.getElementById('btn-new-tourney').addEventListener('click', () => {
      FIBA.sound.playClick();
      showScreen('tourneySelect');
    });

    // Opções
    const bindAudioOpt = (toggleId, sliderId, valId, onKey, volKey) => {
      document.getElementById(toggleId).addEventListener('click', () => {
        save.settings[onKey] = !save.settings[onKey];
        FIBA.persistSave(save);
        FIBA.sound.applySettings(save.settings);
        renderOptionsScreen();
      });
      document.getElementById(sliderId).addEventListener('input', (e) => {
        const v = parseInt(e.target.value, 10) / 100;
        save.settings[volKey] = v;
        document.getElementById(valId).textContent = Math.round(v * 100) + '%';
        FIBA.persistSave(save);
        FIBA.sound.applySettings(save.settings);
      });
    };
    bindAudioOpt('opt-music-toggle', 'opt-music-vol', 'opt-music-val', 'musicOn', 'musicVol');
    bindAudioOpt('opt-crowd-toggle', 'opt-crowd-vol', 'opt-crowd-val', 'crowdOn', 'crowdVol');
    bindAudioOpt('opt-sfx-toggle', 'opt-sfx-vol', 'opt-sfx-val', 'sfxOn', 'sfxVol');

    document.querySelectorAll('[data-opt-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        save.settings.renderFilter = b.dataset.optFilter;
        FIBA.persistSave(save);
        applyVisualFilter();
        renderOptionsScreen();
      });
    });
    const reflToggle = document.getElementById('opt-reflection-toggle');
    if (reflToggle) {
      reflToggle.addEventListener('click', () => {
        save.settings.courtReflection = !(save.settings.courtReflection !== false);
        FIBA.persistSave(save);
        if (activeMatch) activeMatch.setCourtReflection(save.settings.courtReflection);
        if (bgDemoEngine) bgDemoEngine.setCourtReflection(save.settings.courtReflection);
        renderOptionsScreen();
      });
    }
    document.querySelectorAll('[data-opt-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        save.settings.difficulty = b.dataset.optDiff;
        FIBA.persistSave(save);
        renderOptionsScreen();
      });
    });
    document.getElementById('opt-reset-save').addEventListener('click', () => {
      if (confirm('Deseja zerar títulos, estatísticas e campeonato em andamento?')) {
        save = FIBA.resetAllProgress();
        renderOptionsScreen();
      }
    });

    // Ações da partida
    document.getElementById('btn-cam-cycle').addEventListener('click', cycleCamera);
    document.getElementById('btn-filter-cycle').addEventListener('click', cycleFilter);
    document.getElementById('btn-restart-match').addEventListener('click', () => {
      if (currentMatchContext) startMatch(currentMatchContext);
    });
    document.getElementById('btn-pause-match').addEventListener('click', () => {
      toggleMatchPause(true);
    });
    document.getElementById('btn-back-lobby').addEventListener('click', () => {
      exitMatchTo(currentMatchContext && currentMatchContext.type === 'tournament' ? 'bracket' : 'quick');
    });

    // Pausa
    document.getElementById('btn-pause-resume').addEventListener('click', () => {
      toggleMatchPause(false);
    });
    document.getElementById('btn-pause-subs').addEventListener('click', () => {
      FIBA.sound.playClick();
      openSubsModal();
    });
    document.getElementById('btn-close-subs').addEventListener('click', () => {
      FIBA.sound.playClick();
      document.getElementById('subs-modal').classList.add('hidden');
    });
    document.getElementById('btn-confirm-sub').addEventListener('click', () => {
      confirmSelectedSub();
    });
    document.getElementById('btn-pause-music').addEventListener('click', () => {
      save.settings.musicOn = !save.settings.musicOn;
      FIBA.persistSave(save);
      FIBA.sound.applySettings(save.settings);
      if (save.settings.musicOn) FIBA.sound.playRandomPauseMusic();
      else FIBA.sound.stopMenuMusic();
      syncPauseAudioLabels();
    });
    document.getElementById('btn-pause-crowd').addEventListener('click', () => {
      save.settings.crowdOn = !save.settings.crowdOn;
      FIBA.persistSave(save);
      FIBA.sound.applySettings(save.settings);
      syncPauseAudioLabels();
    });
    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      if (currentMatchContext) startMatch(currentMatchContext);
    });
    document.getElementById('btn-pause-exit').addEventListener('click', () => {
      exitMatchTo(currentMatchContext && currentMatchContext.type === 'tournament' ? 'bracket' : 'quick');
    });

    // Fim de partida
    document.getElementById('btn-tourney-continue').addEventListener('click', () => exitMatchTo('bracket'));
    document.getElementById('btn-rematch').addEventListener('click', () => {
      if (currentMatchContext) startMatch(currentMatchContext);
    });
    document.getElementById('btn-modal-menu').addEventListener('click', () => exitMatchTo('title'));

    // Atalhos globais na partida e navegação completa por setas nos menus (padrão NBU)
    window.addEventListener('keydown', (e) => {
      // 1) TELA INICIAL
      if (currentScreen === 'title') {
        const items = getVisibleTitleItems();
        if (!items.length) return;
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          titleFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
          syncTitleFocus();
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          FIBA.sound.playClick();
          const dir = e.code === 'ArrowRight' ? 1 : -1;
          save.quickMatch.homeId = cycleClubId(save.quickMatch.homeId, null, dir);
          FIBA.persistSave(save);
          renderTitleScreen();
          syncTitleFocus();
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (items[titleFocusIdx]) items[titleFocusIdx].click();
        }
        return;
      }

      // 2) PARTIDA RÁPIDA (VERSUS)
      if (currentScreen === 'quick') {
        const q = save.quickMatch;
        if (e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (quickZone === 'footer') quickZone = quickFocusSide;
          else if (quickZone === 'home' || quickZone === 'away') quickZone = 'header';
          syncQuickFocus();
        } else if (e.code === 'ArrowDown') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (quickZone === 'header') quickZone = quickFocusSide;
          else if (quickZone === 'home' || quickZone === 'away') {
            quickZone = 'footer';
            quickFooterIdx = 0;
          }
          syncQuickFocus();
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          FIBA.sound.playClick();
          const dir = e.code === 'ArrowRight' ? 1 : -1;
          if (quickZone === 'home') {
            q.homeId = cycleClubId(q.homeId, q.awayId, dir);
            const picked = getClubById(q.homeId);
            if (picked && picked.formation) q.formation = picked.formation;
            FIBA.persistSave(save);
            renderQuickScreen();
            syncQuickFocus();
          } else if (quickZone === 'away') {
            q.awayId = cycleClubId(q.awayId, q.homeId, dir);
            FIBA.persistSave(save);
            renderQuickScreen();
            syncQuickFocus();
          } else if (quickZone === 'footer') {
            quickFooterIdx = (quickFooterIdx + dir + 4) % 4;
            syncQuickFocus();
          }
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (quickZone === 'header') {
            showScreen('title');
          } else if (quickZone === 'home') {
            quickFocusSide = 'away';
            quickZone = 'away';
            syncQuickFocus();
          } else if (quickZone === 'away') {
            document.getElementById('btn-start-quick').click();
          } else if (quickZone === 'footer') {
            if (quickFooterIdx === 0) {
              const arenas = ['campo', 'quadra', 'suburbio', 'clandestino'];
              const nextArena = arenas[(arenas.indexOf(q.arena) + 1) % arenas.length];
              if (!isArenaUnlocked(nextArena)) {
                showArenaLockNotice(nextArena);
              } else {
                q.arena = nextArena;
                q.format = nextArena === 'campo' ? '11v11' : '5v5';
                FIBA.persistSave(save);
                renderQuickScreen();
                syncQuickFocus();
              }
            } else if (quickFooterIdx === 1) {
              if (q.arena === 'campo') {
                const forms = FIBA.FORMATION_LIST || ['4-3-3', '4-4-2', '4-2-4', '4-5-1', '3-4-3', '3-3-4', '3-5-2'];
                q.formation = forms[(forms.indexOf(q.formation || '4-3-3') + 1) % forms.length];
              } else {
                const fmts = ['5v5', '3v3'];
                q.format = fmts[(fmts.indexOf(q.format) + 1) % fmts.length];
              }
              FIBA.persistSave(save);
              renderQuickScreen();
              syncQuickFocus();
            } else if (quickFooterIdx === 2) {
              const times = [1, 2, 3, 5];
              q.halfMinutes = times[(times.indexOf(q.halfMinutes) + 1) % times.length];
              FIBA.persistSave(save);
              renderQuickScreen();
              syncQuickFocus();
            } else {
              document.getElementById('btn-start-quick').click();
            }
          }
        } else if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (quickZone === 'footer') {
            quickZone = quickFocusSide;
            syncQuickFocus();
          } else if (quickZone === 'away') {
            quickFocusSide = 'home';
            quickZone = 'home';
            syncQuickFocus();
          } else {
            showScreen('title');
          }
        }
        return;
      }

      // 3) CAMPEONATO — ESCOLHER CLUBE
      if (currentScreen === 'tourneySelect') {
        const headerBtns = getVisibleTourneyHeaderBtns();
        if (e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (tourneyFocusZone === 'club' && headerBtns.length) {
            tourneyFocusZone = 'header';
            tourneyHeaderIdx = 0;
            syncTourneySelectFocus();
          }
        } else if (e.code === 'ArrowDown') {
          e.preventDefault();
          FIBA.sound.playClick();
          if (tourneyFocusZone === 'header') {
            tourneyFocusZone = 'club';
            syncTourneySelectFocus();
          } else {
            const times = [1, 2, 3];
            tourneyHalfMin = times[(times.indexOf(tourneyHalfMin) + 1) % times.length];
            renderTourneySelectScreen();
            syncTourneySelectFocus();
          }
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          FIBA.sound.playClick();
          const dir = e.code === 'ArrowRight' ? 1 : -1;
          if (tourneyFocusZone === 'header' && headerBtns.length) {
            tourneyHeaderIdx = (tourneyHeaderIdx + dir + headerBtns.length) % headerBtns.length;
            syncTourneySelectFocus();
          } else {
            tourneySelectedId = cycleClubId(tourneySelectedId, null, dir);
            renderTourneySelectScreen();
            syncTourneySelectFocus();
          }
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (tourneyFocusZone === 'header' && headerBtns[tourneyHeaderIdx]) {
            headerBtns[tourneyHeaderIdx].click();
          } else {
            document.getElementById('btn-create-tourney').click();
          }
        } else if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          showScreen('title');
        }
        return;
      }

      // 4) CAMPEONATO — TABELA E MATA-MATA
      if (currentScreen === 'bracket') {
        const headerBtns = getBracketHeaderBtns();
        if (e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          bracketFocusZone = 'header';
          syncBracketFocus();
        } else if (e.code === 'ArrowDown') {
          e.preventDefault();
          FIBA.sound.playClick();
          bracketFocusZone = 'center';
          syncBracketFocus();
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          if (bracketFocusZone === 'header' && headerBtns.length) {
            FIBA.sound.playClick();
            const dir = e.code === 'ArrowRight' ? 1 : -1;
            bracketHeaderIdx = (bracketHeaderIdx + dir + headerBtns.length) % headerBtns.length;
            syncBracketFocus();
          }
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (bracketFocusZone === 'header' && headerBtns[bracketHeaderIdx]) {
            headerBtns[bracketHeaderIdx].click();
          } else {
            const cBtn = getBracketCenterBtn();
            if (cBtn) cBtn.click();
          }
        } else if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          showScreen('title');
        }
        return;
      }

      // 5) OPÇÕES
      if (currentScreen === 'options') {
        const rows = getOptionRows();
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          optionsFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
          syncOptionsFocus();
        } else if (e.code === 'Escape' || e.code === 'Backspace') {
          e.preventDefault();
          showScreen('title');
        } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          const delta = e.code === 'ArrowRight' ? 1 : -1;
          const row = rows[optionsFocusIdx];
          if (!row) return;
          const slider = row.querySelector('input[type="range"]');
          if (slider) {
            slider.value = String(Math.max(0, Math.min(100, Number(slider.value) + delta * 10)));
            slider.dispatchEvent(new Event('input'));
          } else if (row.querySelector('[data-opt-filter]')) {
            const fi = FILTER_ORDER.indexOf(save.settings.renderFilter);
            save.settings.renderFilter = FILTER_ORDER[(fi + delta + FILTER_ORDER.length) % FILTER_ORDER.length];
            FIBA.persistSave(save);
            renderOptionsScreen();
            syncOptionsFocus();
          } else if (row.querySelector('[data-opt-diff]')) {
            const diffs = ['facil', 'normal', 'dificil'];
            const di = diffs.indexOf(save.settings.difficulty);
            save.settings.difficulty = diffs[(di + delta + diffs.length) % diffs.length];
            FIBA.persistSave(save);
            renderOptionsScreen();
            syncOptionsFocus();
          } else {
            const btn = row.querySelector('button');
            if (btn) btn.click();
          }
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          const row = rows[optionsFocusIdx];
          const btn = row && row.querySelector('button');
          if (btn) btn.click();
        }
        return;
      }

      // 6) PARTIDA ATIVA, PAUSA RÁPIDA E MODAL DE FIM DE PARTIDA
      if (currentScreen !== 'match' || !activeMatch) return;
      const endModal = document.getElementById('match-end-modal');
      const pauseModal = document.getElementById('pause-modal');

      if (!endModal.classList.contains('hidden')) {
        const btns = getVisibleModalButtons();
        if (!btns.length) return;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
          e.preventDefault();
          FIBA.sound.playClick();
          modalFocusIdx += (e.code === 'ArrowRight' || e.code === 'ArrowDown') ? 1 : -1;
          syncModalFocus();
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (btns[modalFocusIdx]) btns[modalFocusIdx].click();
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        const subsModal = document.getElementById('subs-modal');
        if (subsModal && !subsModal.classList.contains('hidden')) {
          subsModal.classList.add('hidden');
          return;
        }
        if (activeMatch && !activeMatch.paused && activeMatch.skipCurrentAnimation && activeMatch.skipCurrentAnimation()) {
          return;
        }
        toggleMatchPause();
        return;
      }

      const subsModal = document.getElementById('subs-modal');
      if (subsModal && !subsModal.classList.contains('hidden')) {
        handleSubsKeyDown(e);
        return;
      }

      if (!pauseModal.classList.contains('hidden')) {
        const btns = getPauseButtons();
        if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
          e.preventDefault();
          FIBA.sound.playClick();
          pauseFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
          syncPauseFocus();
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (btns[pauseFocusIdx]) btns[pauseFocusIdx].click();
        }
        return;
      }

      if (activeMatch.paused) return;
      if (e.code === 'KeyC') cycleCamera();
      if (e.code === 'KeyF') cycleFilter();
    });

    // Controles touch mobile
    bindTouchControls();
  }

  function drawTacticalRadar(canvas, radar, homeCol, awayCol) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Linhas do campo no radar
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath(); ctx.moveTo(w / 2, 4); ctx.lineTo(w / 2, h - 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(4, h / 2 - 26, 24, 52);
    ctx.strokeRect(w - 28, h / 2 - 26, 24, 52);

    const toX = (x) => 4 + ((x + radar.hl) / (radar.hl * 2)) * (w - 8);
    const toY = (z) => 4 + ((z + radar.hw) / (radar.hw * 2)) * (h - 8);

    radar.players.forEach((p) => {
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.z), p.active ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = p.side === 'home' ? (homeCol || '#3b82f6') : (awayCol || '#ef4444');
      ctx.fill();
      ctx.strokeStyle = p.active ? '#facc15' : '#ffffff';
      ctx.lineWidth = p.active ? 2 : 1;
      ctx.stroke();
    });

    // Bola no radar
    ctx.beginPath();
    ctx.arc(toX(radar.ball.x), toY(radar.ball.z), 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function cycleClubId(currentId, skipId, dir) {
    let idx = clubs.findIndex((c) => c.id === currentId);
    if (idx < 0) idx = 0;
    for (let i = 0; i < clubs.length; i++) {
      idx = (idx + dir + clubs.length) % clubs.length;
      if (clubs[idx].id !== skipId) return clubs[idx].id;
    }
    return clubs[idx].id;
  }

  function getVisibleTitleItems() {
    return Array.from(document.querySelectorAll('#title-screen .menu-item-btn')).filter((el) => !el.classList.contains('hidden'));
  }
  function syncTitleFocus() {
    const items = getVisibleTitleItems();
    if (!items.length) return;
    titleFocusIdx = ((titleFocusIdx % items.length) + items.length) % items.length;
    items.forEach((el, idx) => el.classList.toggle('kbd-active', idx === titleFocusIdx));
  }

  function syncQuickFocus() {
    const backBtn = document.querySelector('#quick-screen .sub-header button');
    const homeBox = document.getElementById('home-showcase');
    const awayBox = document.getElementById('away-showcase');
    const footerGroups = Array.from(document.querySelectorAll('#quick-screen .lobby-footer .option-group')).filter((g) => !g.classList.contains('hidden'));
    const startBtn = document.getElementById('btn-start-quick');
    if (backBtn) backBtn.classList.toggle('kbd-active', quickZone === 'header');
    if (homeBox) homeBox.classList.toggle('kbd-focus', quickZone === 'home');
    if (awayBox) awayBox.classList.toggle('kbd-focus', quickZone === 'away');
    footerGroups.forEach((g, idx) => g.classList.toggle('kbd-active', quickZone === 'footer' && quickFooterIdx === idx));
    if (startBtn) startBtn.classList.toggle('kbd-active', quickZone === 'footer' && quickFooterIdx === 3);
  }

  function getVisibleTourneyHeaderBtns() {
    return Array.from(document.querySelectorAll('#tourney-select-screen .sub-header button')).filter((el) => !el.classList.contains('hidden'));
  }
  function syncTourneySelectFocus() {
    const headerBtns = getVisibleTourneyHeaderBtns();
    const showcase = document.getElementById('tourney-club-showcase');
    if (showcase) showcase.classList.toggle('kbd-focus', tourneyFocusZone === 'club');
    headerBtns.forEach((btn, idx) => btn.classList.toggle('kbd-active', tourneyFocusZone === 'header' && idx === tourneyHeaderIdx));
  }

  function getBracketHeaderBtns() {
    return Array.from(document.querySelectorAll('#bracket-screen .sub-header button')).filter((el) => !el.classList.contains('hidden'));
  }
  function getBracketCenterBtn() {
    return document.getElementById('btn-play-next-tourney') || document.getElementById('btn-restart-tourney-inline');
  }
  function syncBracketFocus() {
    const headerBtns = getBracketHeaderBtns();
    const centerBtn = getBracketCenterBtn();
    if (headerBtns.length) bracketHeaderIdx = ((bracketHeaderIdx % headerBtns.length) + headerBtns.length) % headerBtns.length;
    headerBtns.forEach((btn, idx) => btn.classList.toggle('kbd-active', bracketFocusZone === 'header' && idx === bracketHeaderIdx));
    if (centerBtn) centerBtn.classList.toggle('kbd-active', bracketFocusZone === 'center');
  }

  function getOptionRows() {
    return Array.from(document.querySelectorAll('#options-screen .opt-row'));
  }
  function syncOptionsFocus() {
    const rows = getOptionRows();
    if (!rows.length) return;
    optionsFocusIdx = ((optionsFocusIdx % rows.length) + rows.length) % rows.length;
    rows.forEach((el, idx) => el.classList.toggle('kbd-active', idx === optionsFocusIdx));
  }

  function getPauseButtons() {
    return Array.from(document.querySelectorAll('#pause-modal .menu-item-btn'));
  }
  function syncPauseFocus() {
    const btns = getPauseButtons();
    if (!btns.length) return;
    pauseFocusIdx = ((pauseFocusIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((b, idx) => b.classList.toggle('kbd-active', idx === pauseFocusIdx));
  }

  function getVisibleModalButtons() {
    return Array.from(document.querySelectorAll('#match-end-modal button')).filter((el) => !el.classList.contains('hidden'));
  }
  function syncModalFocus() {
    const btns = getVisibleModalButtons();
    if (!btns.length) return;
    modalFocusIdx = ((modalFocusIdx % btns.length) + btns.length) % btns.length;
    btns.forEach((el, idx) => el.classList.toggle('kbd-active', idx === modalFocusIdx));
  }

  function syncPauseAudioLabels() {
    const mLbl = document.getElementById('pause-music-label');
    const cLbl = document.getElementById('pause-crowd-label');
    if (mLbl) mLbl.textContent = `Música: ${save.settings.musicOn ? 'ON' : 'OFF'}`;
    if (cLbl) cLbl.textContent = `Torcida: ${save.settings.crowdOn ? 'ON' : 'OFF'}`;
  }

  let selectedOutId = null;
  let selectedInId = null;
  let subsZone = 'starters'; // 'tactic' | 'starters' | 'bench' | 'footer'
  let subsTacticIdx = 0;
  let subsStarterIdx = 0;
  let subsBenchIdx = 0;
  let subsFooterIdx = 0;

  function openSubsModal() {
    if (!activeMatch) return;
    selectedOutId = null;
    selectedInId = null;
    subsZone = 'starters';
    subsTacticIdx = 0;
    subsStarterIdx = 0;
    subsBenchIdx = 0;
    subsFooterIdx = 0;
    renderSubsModal();
    document.getElementById('subs-modal').classList.remove('hidden');
    syncSubsFocus();
  }

  function syncSubsFocus() {
    const tactBtns = Array.from(document.querySelectorAll('#subs-tactic-btns button'));
    const starterRows = Array.from(document.querySelectorAll('#subs-starters-list .sub-player-row'));
    const benchRows = Array.from(document.querySelectorAll('#subs-bench-list .sub-player-row'));
    const footerBtns = [document.getElementById('btn-confirm-sub'), document.getElementById('btn-close-subs')].filter(Boolean);

    tactBtns.forEach((b, i) => b.classList.toggle('kbd-active', subsZone === 'tactic' && i === subsTacticIdx));
    starterRows.forEach((r, i) => {
      const on = subsZone === 'starters' && i === subsStarterIdx;
      r.classList.toggle('kbd-active', on);
      if (on) r.scrollIntoView({ block: 'nearest' });
    });
    benchRows.forEach((r, i) => {
      const on = subsZone === 'bench' && i === subsBenchIdx;
      r.classList.toggle('kbd-active', on);
      if (on) r.scrollIntoView({ block: 'nearest' });
    });
    footerBtns.forEach((b, i) => b.classList.toggle('kbd-active', subsZone === 'footer' && i === subsFooterIdx));
  }

  function handleSubsKeyDown(e) {
    const tactRow = document.getElementById('subs-tactic-row');
    const hasTact = tactRow && !tactRow.classList.contains('hidden');
    const tactBtns = Array.from(document.querySelectorAll('#subs-tactic-btns button'));
    const starterRows = Array.from(document.querySelectorAll('#subs-starters-list .sub-player-row'));
    const benchRows = Array.from(document.querySelectorAll('#subs-bench-list .sub-player-row'));
    const footerBtns = [document.getElementById('btn-confirm-sub'), document.getElementById('btn-close-subs')].filter(Boolean);

    if (e.code === 'ArrowDown') {
      e.preventDefault();
      FIBA.sound.playClick();
      if (subsZone === 'tactic') {
        subsZone = 'starters';
        subsStarterIdx = 0;
      } else if (subsZone === 'starters') {
        if (subsStarterIdx < starterRows.length - 1) subsStarterIdx++;
        else { subsZone = 'footer'; subsFooterIdx = selectedOutId && selectedInId ? 0 : 1; }
      } else if (subsZone === 'bench') {
        if (subsBenchIdx < benchRows.length - 1) subsBenchIdx++;
        else { subsZone = 'footer'; subsFooterIdx = selectedOutId && selectedInId ? 0 : 1; }
      } else if (subsZone === 'footer') {
        subsZone = hasTact ? 'tactic' : 'starters';
      }
      syncSubsFocus();
    } else if (e.code === 'ArrowUp') {
      e.preventDefault();
      FIBA.sound.playClick();
      if (subsZone === 'starters') {
        if (subsStarterIdx > 0) subsStarterIdx--;
        else if (hasTact) subsZone = 'tactic';
        else subsZone = 'footer';
      } else if (subsZone === 'bench') {
        if (subsBenchIdx > 0) subsBenchIdx--;
        else if (hasTact) subsZone = 'tactic';
        else subsZone = 'footer';
      } else if (subsZone === 'footer') {
        subsZone = 'bench';
        subsBenchIdx = Math.max(0, benchRows.length - 1);
      } else if (subsZone === 'tactic') {
        subsZone = 'footer';
      }
      syncSubsFocus();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      FIBA.sound.playClick();
      if (subsZone === 'tactic' && tactBtns.length) {
        subsTacticIdx = (subsTacticIdx + 1) % tactBtns.length;
      } else if (subsZone === 'starters' && benchRows.length) {
        subsZone = 'bench';
        subsBenchIdx = Math.min(subsStarterIdx, benchRows.length - 1);
      } else if (subsZone === 'footer' && footerBtns.length) {
        subsFooterIdx = (subsFooterIdx + 1) % footerBtns.length;
      }
      syncSubsFocus();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      FIBA.sound.playClick();
      if (subsZone === 'tactic' && tactBtns.length) {
        subsTacticIdx = (subsTacticIdx - 1 + tactBtns.length) % tactBtns.length;
      } else if (subsZone === 'bench' && starterRows.length) {
        subsZone = 'starters';
        subsStarterIdx = Math.min(subsBenchIdx, starterRows.length - 1);
      } else if (subsZone === 'footer' && footerBtns.length) {
        subsFooterIdx = (subsFooterIdx - 1 + footerBtns.length) % footerBtns.length;
      }
      syncSubsFocus();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (subsZone === 'tactic' && tactBtns[subsTacticIdx]) {
        tactBtns[subsTacticIdx].click();
      } else if (subsZone === 'starters' && starterRows[subsStarterIdx]) {
        starterRows[subsStarterIdx].click();
        if (benchRows.length) {
          subsZone = 'bench';
          subsBenchIdx = Math.min(subsBenchIdx, benchRows.length - 1);
          syncSubsFocus();
        }
      } else if (subsZone === 'bench' && benchRows[subsBenchIdx]) {
        benchRows[subsBenchIdx].click();
        if (selectedOutId && selectedInId) {
          subsZone = 'footer';
          subsFooterIdx = 0;
          syncSubsFocus();
        }
      } else if (subsZone === 'footer' && footerBtns[subsFooterIdx]) {
        footerBtns[subsFooterIdx].click();
      }
    }
  }

  function renderSubsModal(statusMsg) {
    if (!activeMatch || !activeMatch.getTeamRosterState) return;
    const side = activeMatch.humanSide || 'home';
    const st = activeMatch.getTeamRosterState(side);

    const ruleEl = document.getElementById('subs-rule-pill');
    if (ruleEl) {
      ruleEl.textContent = st.isField
        ? `Brasileirão: ${st.used}/${st.maxSubs} trocas • ${st.windows}/${st.maxWindows} janelas${st.inHalfTimeBreak ? ' (Intervalo livre!)' : ''}`
        : `Futsal: Substituições Livres (${st.used} feitas)`;
    }

    // Seletor de Formação Tática
    const tactRow = document.getElementById('subs-tactic-row');
    const tactBtns = document.getElementById('subs-tactic-btns');
    if (tactRow && tactBtns) {
      tactRow.classList.toggle('hidden', !st.isField);
      if (st.isField) {
        const forms = FIBA.FORMATION_LIST || ['4-3-3', '4-4-2', '4-2-4', '4-5-1', '3-4-3', '3-3-4', '3-5-2'];
        tactBtns.innerHTML = forms.map((f) => `<button class="btn ${f === st.formation ? 'active' : ''}" data-sub-form="${f}" style="padding:4px 10px;font-size:12px;">${f}</button>`).join('');
        tactBtns.querySelectorAll('[data-sub-form]').forEach((btn) => {
          btn.addEventListener('click', () => {
            FIBA.sound.playClick();
            activeMatch.setTeamFormation(side, btn.dataset.subForm);
            renderSubsModal(`Formação alterada para ${btn.dataset.subForm}!`);
          });
        });
      }
    }

    // Lista de titulares em campo (com stamina atual e resistência)
    const startersEl = document.getElementById('subs-starters-list');
    startersEl.innerHTML = st.starters.map((p) => {
      const stam = Math.round(p.stamina);
      const col = stam <= 35 ? '#ef4444' : stam <= 65 ? '#facc15' : '#4ade80';
      const ovr = FIBA.calcOverall(p.data);
      const isSel = selectedOutId === p.id;
      return `
        <div class="sub-player-row ${isSel ? 'selected' : ''}" data-out-id="${p.id}">
          <span><b>#${p.data.number}</b> ${p.data.name} <span style="opacity:0.7;font-size:11px;">(${p.data.position})</span></span>
          <span style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#93c5fd;">OVR ${ovr}</span>
            <span class="sub-stam-bar" title="Stamina ${stam}%"><span class="sub-stam-fill" style="width:${stam}%;background:${col};"></span></span>
            <span style="font-size:11px;min-width:28px;text-align:right;">${stam}%</span>
          </span>
        </div>
      `;
    }).join('');
    startersEl.querySelectorAll('[data-out-id]').forEach((el) => {
      el.addEventListener('click', () => {
        FIBA.sound.playClick();
        selectedOutId = el.dataset.outId;
        renderSubsModal();
      });
    });

    // Lista de reservas (11 reservas)
    const benchEl = document.getElementById('subs-bench-list');
    benchEl.innerHTML = st.bench.map((b) => {
      const ovr = FIBA.calcOverall(b);
      const res = b.resistencia !== undefined ? b.resistencia : 80;
      const isSel = selectedInId === b.id;
      return `
        <div class="sub-player-row ${isSel ? 'selected' : ''}" data-in-id="${b.id}">
          <span><b>#${b.number}</b> ${b.name} <span style="opacity:0.7;font-size:11px;">(${b.position})</span></span>
          <span style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:#86efac;">RES ${res}</span>
            <span style="font-size:11px;color:#fde047;">OVR ${ovr}</span>
          </span>
        </div>
      `;
    }).join('');
    benchEl.querySelectorAll('[data-in-id]').forEach((el) => {
      el.addEventListener('click', () => {
        FIBA.sound.playClick();
        selectedInId = el.dataset.inId;
        renderSubsModal();
      });
    });

    const confirmBtn = document.getElementById('btn-confirm-sub');
    if (confirmBtn) confirmBtn.disabled = !(selectedOutId && selectedInId);
    const msgEl = document.getElementById('subs-msg');
    if (msgEl) {
      msgEl.textContent = statusMsg || (selectedOutId && selectedInId
        ? 'Clique em "Confirmar Troca" para efetuar a substituição.'
        : 'Selecione um titular (esquerda) e um reserva (direita).');
    }
    syncSubsFocus();
  }

  function confirmSelectedSub() {
    if (!activeMatch || !selectedOutId || !selectedInId) return;
    const side = activeMatch.humanSide || 'home';
    const res = activeMatch.substitutePlayer(side, selectedOutId, selectedInId);
    if (res.ok) {
      FIBA.sound.playClick();
      selectedOutId = null;
      selectedInId = null;
      renderSubsModal(`Substituição feita: SAI ${res.outName} ⇄ ENTRA ${res.inName}!`);
    } else {
      renderSubsModal(res.reason || 'Não foi possível realizar a substituição.');
    }
  }

  function openHalfTimeMenu(ht) {
    if (!activeMatch || !currentMatchContext) return;
    const home = getClubById(currentMatchContext.homeId);
    const away = getClubById(currentMatchContext.awayId);
    const pt = ht.stats.possessionTime || { home: 1, away: 1 };
    const totalP = Math.max(0.01, pt.home + pt.away);
    const homePoss = Math.round((pt.home / totalP) * 100);
    const awayPoss = 100 - homePoss;
    const cH = (ht.stats.cards && ht.stats.cards.home) || { yellow: 0, red: 0 };
    const cA = (ht.stats.cards && ht.stats.cards.away) || { yellow: 0, red: 0 };

    const titleEl = document.getElementById('pause-modal-title');
    const subEl = document.getElementById('pause-modal-sub');
    const resLbl = document.getElementById('pause-resume-label');
    const statsEl = document.getElementById('pause-halftime-stats');

    if (titleEl) titleEl.textContent = 'INTERVALO — FIM DO 1º TEMPO';
    if (subEl) subEl.textContent = `${home.abbr} ${ht.homeScore} × ${ht.awayScore} ${away.abbr} • Stamina parcialmente recarregada`;
    if (resLbl) resLbl.textContent = 'Iniciar 2º Tempo';

    if (statsEl) {
      const rows = [
        ['Placar', `${home.abbr} ${ht.homeScore}`, `${ht.awayScore} ${away.abbr}`],
        ['Posse de Bola', `${homePoss}%`, `${awayPoss}%`],
        ['Chutes a Gol', ht.stats.shots.home, ht.stats.shots.away],
        ['Faltas', ht.fouls.home, ht.fouls.away],
        ['Cartões', `🟨${cH.yellow} 🟥${cH.red}`, `🟨${cA.yellow} 🟥${cA.red}`]
      ];
      statsEl.innerHTML = rows.map(([lbl, hVal, aVal]) => `
        <div class="ms-row">
          <span class="ms-val">${hVal}</span>
          <span class="ms-label">${lbl}</span>
          <span class="ms-val">${aVal}</span>
        </div>
      `).join('');
      statsEl.classList.remove('hidden');
    }

    document.getElementById('pause-modal').classList.remove('hidden');
    pauseFocusIdx = 0;
    syncPauseFocus();
    syncPauseAudioLabels();
    FIBA.sound.pauseAllMatchAudio();
    FIBA.sound.playRandomPauseMusic();
  }

  function toggleMatchPause(force) {
    if (!activeMatch || activeMatch.phase === 'ended') return;
    const isPaused = activeMatch.togglePause(force);
    document.getElementById('pause-modal').classList.toggle('hidden', !isPaused);
    const titleEl = document.getElementById('pause-modal-title');
    const subEl = document.getElementById('pause-modal-sub');
    const resLbl = document.getElementById('pause-resume-label');
    const statsEl = document.getElementById('pause-halftime-stats');
    if (titleEl) titleEl.textContent = 'PAUSA';
    if (subEl) subEl.textContent = 'Pressione ESC para continuar';
    if (resLbl) resLbl.textContent = 'Continuar Partida';
    if (statsEl) statsEl.classList.add('hidden');
    if (isPaused) {
      pauseFocusIdx = 0;
      syncPauseFocus();
      syncPauseAudioLabels();
      FIBA.sound.pauseAllMatchAudio();
      FIBA.sound.playRandomPauseMusic();
    } else {
      FIBA.sound.stopMenuMusic();
      FIBA.sound.resumeAllMatchAudio();
    }
  }

  function cycleCamera() {
    const idx = (CAM_ORDER.indexOf(save.settings.cameraMode) + 1) % CAM_ORDER.length;
    save.settings.cameraMode = CAM_ORDER[idx];
    FIBA.persistSave(save);
    if (activeMatch) activeMatch.setCameraMode(save.settings.cameraMode);
    document.getElementById('btn-cam-cycle').innerHTML =
      `<span class="mi mi-sm">videocam</span> ${CAM_LABELS[save.settings.cameraMode]}`;
  }

  function cycleFilter() {
    const idx = (FILTER_ORDER.indexOf(save.settings.renderFilter) + 1) % FILTER_ORDER.length;
    save.settings.renderFilter = FILTER_ORDER[idx];
    FIBA.persistSave(save);
    applyVisualFilter();
  }

  function bindTouchControls() {
    const joy = document.getElementById('touch-joystick');
    const knob = document.getElementById('touch-joystick-knob');
    if (joy && knob) {
      let activeId = null;
      const updateJoy = (clientX, clientY) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx, dy = clientY - cy;
        const maxR = rect.width * 0.36;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        if (activeMatch) activeMatch.setJoystick(dx / maxR, dy / maxR);
      };
      joy.addEventListener('pointerdown', (e) => { activeId = e.pointerId; joy.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); });
      joy.addEventListener('pointermove', (e) => { if (e.pointerId === activeId) updateJoy(e.clientX, e.clientY); });
      const resetJoy = () => { activeId = null; knob.style.transform = 'translate(0,0)'; if (activeMatch) activeMatch.setJoystick(0, 0); };
      joy.addEventListener('pointerup', resetJoy);
      joy.addEventListener('pointercancel', resetJoy);
    }

    document.querySelectorAll('#mobile-controls [data-vkey]').forEach((btn) => {
      const code = btn.dataset.vkey;
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (activeMatch) activeMatch.setVirtualKey(code, true); });
      btn.addEventListener('pointerup', () => { if (activeMatch) activeMatch.setVirtualKey(code, false); });
      btn.addEventListener('pointercancel', () => { if (activeMatch) activeMatch.setVirtualKey(code, false); });
    });
  }

  // Inicialização PWA (Service Worker + botão Instalar oculto se já instalado)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  let deferredInstallPrompt = null;
  const btnMenuInstall = document.getElementById('btn-menu-install');

  function isRunningStandalonePWA() {
    return (
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function tryEnterPwaFullscreen() {
    if (!isRunningStandalonePWA()) return;
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
  window.addEventListener('pointerdown', tryEnterPwaFullscreen, { once: true });
  window.addEventListener('keydown', tryEnterPwaFullscreen, { once: true });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isRunningStandalonePWA() && btnMenuInstall) {
      btnMenuInstall.classList.remove('hidden');
      syncTitleFocus();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (btnMenuInstall) {
      btnMenuInstall.classList.add('hidden');
      syncTitleFocus();
    }
  });

  if (btnMenuInstall) {
    if (isRunningStandalonePWA()) btnMenuInstall.classList.add('hidden');
    btnMenuInstall.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      FIBA.sound.playClick();
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice.catch(() => {});
      deferredInstallPrompt = null;
      btnMenuInstall.classList.add('hidden');
      syncTitleFocus();
    });
  }

  // Inicialização
  FIBA.sound.applySettings(save.settings);
  bindUIEvents();
  showScreen('title');
})(window);
