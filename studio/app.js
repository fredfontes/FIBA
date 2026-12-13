(function (global) {
  'use strict';

  const FIBA = global.FIBA;
  const STORAGE_KEY = 'fiba_studio_clubs_v8';

  // Estado principal do Studio
  const state = {
    clubs: [],
    clubIdx: 0,
    playerIdx: 1, // começa em um jogador de linha (Fixo) para ver uniforme titular
    kitView: 'auto', // 'auto' | 'home' | 'away' | 'gk'
    activeTab: 'player', // 'club' | 'player'
    animId: 'idle_bola',
    expression: 'focado',
    arena: 'fiba', // 'fiba' | 'cyberpunk'
    playing: true,
    speed: 1.0,
    animTime: 0,
    wireframe: false,
    autoRotate: false
  };

  // Three.js scene objects
  let renderer, scene, camera, currentModel = null;
  let arenaGroup = null;
  let camTheta = 0.42;
  let camPhi = 1.32;
  let camRadius = 3.15;
  let camTargetY = 0.96;
  let isDragging = false;
  let prevX = 0, prevY = 0;

  function loadClubs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === 20) {
          return parsed;
        }
      }
    } catch (e) {
      // ignore storage errors
    }
    return FIBA.getDefaultClubs();
  }

  function saveClubs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.clubs));
    } catch (e) {
      // ignore
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function getClub() {
    return state.clubs[state.clubIdx];
  }

  function getPlayer() {
    return getClub().players[state.playerIdx];
  }

  function getActiveKitAndGKFlag() {
    const club = getClub();
    const player = getPlayer();
    if (state.kitView === 'gk' || (state.kitView === 'auto' && player.position === 'GOL')) {
      return { kit: club.gkKit, isGK: true };
    }
    if (state.kitView === 'away') {
      return { kit: club.awayKit, isGK: false };
    }
    return { kit: club.homeKit, isGK: false };
  }

  // ===== THREE.JS SETUP =====
  function initThree() {
    const canvas = document.getElementById('viewport3d');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);

    // Iluminação contrastada Full HD Low-Poly
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(3.2, 5.5, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-3.5, 3.0, -3.5);
    scene.add(rimLight);

    buildArena();
    bindCameraControls(canvas);
    resizeViewport();
    window.addEventListener('resize', resizeViewport);
  }

  function buildArena() {
    if (arenaGroup) {
      scene.remove(arenaGroup);
    }
    arenaGroup = new THREE.Group();

    const isCyber = state.arena === 'cyberpunk';
    const isSuburbio = state.arena === 'suburbio';
    const bgHex = isCyber ? 0x070812 : isSuburbio ? 0x3b4d63 : 0x101827;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 8, 22);

    // Piso da quadra (Madeira envernizada FIBA, Cimento de Bairro ou Asfalto Cyberpunk)
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 1024;
    floorCanvas.height = 1024;
    const ctx = floorCanvas.getContext('2d');

    if (isCyber) {
      ctx.fillStyle = '#181a24';
      ctx.fillRect(0, 0, 1024, 1024);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 1024; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
      }
      // Círculo central neon
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(512, 512, 260, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isSuburbio) {
      // Piso de cimento bruto de quadra de bairro
      ctx.fillStyle = '#8b8e8b';
      ctx.fillRect(0, 0, 1024, 1024);
      ctx.strokeStyle = 'rgba(55, 58, 55, 0.30)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 1024; i += 128) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(512, 512, 250, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 512);
      ctx.lineTo(1024, 512);
      ctx.stroke();
    } else {
      // Piso de madeira de ginásio de futsal
      ctx.fillStyle = '#b97a45';
      ctx.fillRect(0, 0, 1024, 1024);
      for (let y = 0; y < 1024; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y, 1024, 30);
      }
      // Linhas brancas de futsal
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(512, 512, 250, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 512);
      ctx.lineTo(1024, 512);
      ctx.stroke();
    }

    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.anisotropy = 8;

    const floorGeo = new THREE.CircleGeometry(6.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: isCyber ? 0.78 : isSuburbio ? 0.88 : 0.32,
      metalness: isCyber ? 0.15 : isSuburbio ? 0.02 : 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    arenaGroup.add(floor);

    // Anel luminoso de estúdio sob o atleta
    const ringGeo = new THREE.RingGeometry(1.18, 1.24, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isCyber ? 0x38bdf8 : isSuburbio ? 0x22c55e : 0xf59e0b,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    arenaGroup.add(ring);

    scene.add(arenaGroup);
  }

  function rebuildPlayer3D() {
    if (currentModel) {
      scene.remove(currentModel.root);
      scene.remove(currentModel.ball);
      currentModel.dispose();
      currentModel = null;
    }

    const club = getClub();
    const player = getPlayer();
    const { kit, isGK } = getActiveKitAndGKFlag();

    currentModel = FIBA.buildPlayerModel({
      player: player,
      kit: kit,
      clubAbbr: club.abbr,
      isGK: isGK,
      expression: state.expression,
      wireframe: state.wireframe
    });

    scene.add(currentModel.root);
    scene.add(currentModel.ball);

    const animMeta = FIBA.ANIMATIONS.find((a) => a.id === state.animId) || FIBA.ANIMATIONS[0];
    const u = (state.animTime % animMeta.duration) / animMeta.duration;
    FIBA.applyAnimationPose(currentModel, state.animId, u);
    updateHUD();
  }

  function updateCamera() {
    const x = Math.sin(camTheta) * Math.sin(camPhi) * camRadius;
    const y = Math.cos(camPhi) * camRadius + camTargetY;
    const z = Math.cos(camTheta) * Math.sin(camPhi) * camRadius;
    camera.position.set(x, Math.max(0.25, y), z);
    camera.lookAt(0, camTargetY, 0);
  }

  function bindCameraControls(canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      camTheta -= dx * 0.009;
      camPhi = Math.max(0.45, Math.min(1.62, camPhi - dy * 0.008));
    });
    canvas.addEventListener('pointerup', () => { isDragging = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      camRadius = Math.max(1.4, Math.min(6.0, camRadius + e.deltaY * 0.0025));
    }, { passive: false });
  }

  function resizeViewport() {
    const wrap = document.querySelector('.viewport-wrap');
    if (!wrap || !renderer) return;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let lastTs = 0;
  function animate(ts) {
    requestAnimationFrame(animate);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    if (state.autoRotate && !isDragging) {
      camTheta += dt * 0.65;
    }

    if (currentModel) {
      const animMeta = FIBA.ANIMATIONS.find((a) => a.id === state.animId) || FIBA.ANIMATIONS[0];
      if (state.playing) {
        state.animTime = (state.animTime + dt * state.speed) % animMeta.duration;
        const scrubber = document.getElementById('animScrubber');
        if (scrubber) scrubber.value = Math.round((state.animTime / animMeta.duration) * 100);
      }
      const u = (state.animTime % animMeta.duration) / animMeta.duration;
      FIBA.applyAnimationPose(currentModel, state.animId, u);
    }

    updateCamera();
    renderer.render(scene, camera);
  }

  // ===== UI RENDERING =====
  function renderClubSelect() {
    const sel = document.getElementById('clubSelect');
    sel.innerHTML = '';
    state.clubs.forEach((c, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `[Grupo ${c.group}] ${c.name} (${c.abbr})`;
      if (idx === state.clubIdx) opt.selected = true;
      sel.appendChild(opt);
    });
    const club = getClub();
    document.getElementById('clubSwatch').style.background =
      `linear-gradient(135deg, ${club.homeKit.shirtPrimary} 50%, ${club.homeKit.shirtSecondary} 50%)`;
  }

  function updateHUD() {
    const club = getClub();
    const player = getPlayer();
    const ovr = FIBA.calcOverall(player);
    document.getElementById('hudOvr').textContent = ovr;
    document.getElementById('hudName').textContent = `#${player.number} ${player.name}`;
    document.getElementById('hudMeta').textContent =
      `${club.name} • ${player.positionLabel} • ${(player.height / 100).toFixed(2)}m • ${player.weight}kg`;
  }

  function renderLeftPanel() {
    const container = document.getElementById('leftPanelContent');
    container.innerHTML = '';

    if (state.activeTab === 'club') {
      renderClubEditor(container);
    } else {
      renderPlayerEditor(container);
    }
  }

  function makeColorPicker(label, value, onChange) {
    const wrap = document.createElement('label');
    wrap.className = 'color-input';
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = value || '#ffffff';
    inp.addEventListener('input', (e) => {
      onChange(e.target.value);
      saveClubs();
      renderClubSelect();
      rebuildPlayer3D();
    });
    const span = document.createElement('span');
    span.textContent = label;
    wrap.append(inp, span);
    return wrap;
  }

  function renderKitSection(title, kit, isGK) {
    const card = document.createElement('div');
    card.className = 'section-card';
    card.innerHTML = `<div class="section-title"><span>${title}</span></div>`;

    // Padrão da camisa
    const patField = document.createElement('div');
    patField.className = 'field';
    patField.innerHTML = `<label>Padrão da Camisa</label>`;
    const patSel = document.createElement('select');
    FIBA.PATTERNS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      if (kit.pattern === p.id) opt.selected = true;
      patSel.appendChild(opt);
    });
    patSel.addEventListener('change', (e) => {
      kit.pattern = e.target.value;
      saveClubs();
      rebuildPlayer3D();
    });
    patField.appendChild(patSel);
    card.appendChild(patField);

    // Cores da camisa
    const shirtRow = document.createElement('div');
    shirtRow.className = 'color-row';
    shirtRow.append(
      makeColorPicker('Camisa 1', kit.shirtPrimary, (v) => { kit.shirtPrimary = v; }),
      makeColorPicker('Camisa 2', kit.shirtSecondary, (v) => { kit.shirtSecondary = v; }),
      makeColorPicker('Número', kit.numberColor, (v) => { kit.numberColor = v; }),
      makeColorPicker('Meião', kit.socksPrimary, (v) => { kit.socksPrimary = v; })
    );
    card.appendChild(shirtRow);

    // Cores do short
    const shortRow = document.createElement('div');
    shortRow.className = 'color-row';
    shortRow.append(
      makeColorPicker('Short', kit.shortsPrimary, (v) => { kit.shortsPrimary = v; }),
      makeColorPicker('Friso Short', kit.shortsTrim, (v) => { kit.shortsTrim = v; })
    );
    card.appendChild(shortRow);

    if (isGK) {
      const gkExtra = document.createElement('div');
      gkExtra.className = 'color-row';
      gkExtra.append(
        makeColorPicker('Luvas GK', kit.glovesColor || '#ffffff', (v) => { kit.glovesColor = v; })
      );
      const sleeveLbl = document.createElement('label');
      sleeveLbl.className = 'checkbox-row';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = kit.longSleeves !== false;
      chk.addEventListener('change', (e) => {
        kit.longSleeves = e.target.checked;
        saveClubs();
        rebuildPlayer3D();
      });
      sleeveLbl.append(chk, document.createTextNode('Manga Longa'));
      gkExtra.append(sleeveLbl);
      card.appendChild(gkExtra);
    }

    return card;
  }

  function renderClubEditor(container) {
    const club = getClub();

    const idCard = document.createElement('div');
    idCard.className = 'section-card';
    idCard.innerHTML = `<div class="section-title"><span>Identidade do Clube (Mascote)</span><span>Grupo ${club.group}</span></div>`;

    const row = document.createElement('div');
    row.className = 'field-row';

    const fName = document.createElement('div');
    fName.className = 'field';
    fName.innerHTML = `<label>Nome do Clube</label>`;
    const inpName = document.createElement('input');
    inpName.type = 'text';
    inpName.maxLength = 24;
    inpName.value = club.name;
    inpName.addEventListener('input', (e) => {
      club.name = e.target.value;
      saveClubs();
      renderClubSelect();
      updateHUD();
    });
    fName.appendChild(inpName);

    const fAbbr = document.createElement('div');
    fAbbr.className = 'field';
    fAbbr.innerHTML = `<label>Sigla (3 letras)</label>`;
    const inpAbbr = document.createElement('input');
    inpAbbr.type = 'text';
    inpAbbr.maxLength = 3;
    inpAbbr.value = club.abbr;
    inpAbbr.addEventListener('input', (e) => {
      club.abbr = e.target.value.toUpperCase();
      saveClubs();
      renderClubSelect();
      rebuildPlayer3D();
    });
    fAbbr.appendChild(inpAbbr);

    row.append(fName, fAbbr);
    idCard.appendChild(row);
    container.appendChild(idCard);

    container.appendChild(renderKitSection('Uniforme Principal (Titular)', club.homeKit, false));
    container.appendChild(renderKitSection('Uniforme Reserva (Visitante)', club.awayKit, false));
    container.appendChild(renderKitSection('Uniforme do Goleiro', club.gkKit, true));
  }

  function renderPlayerEditor(container) {
    const club = getClub();
    const player = getPlayer();

    // Lista dos 5 jogadores do elenco
    const rosterCard = document.createElement('div');
    rosterCard.className = 'section-card';
    rosterCard.innerHTML = `<div class="section-title"><span>Elenco Completo (11 Titulares + 11 Reservas)</span></div>`;
    const list = document.createElement('div');
    list.className = 'roster-list';

    club.players.forEach((p, idx) => {
      const item = document.createElement('div');
      item.className = 'roster-item' + (idx === state.playerIdx ? ' active' : '');
      item.innerHTML = `
        <span class="pos-badge ${p.position === 'GOL' ? 'gk' : ''}">${p.position}</span>
        <div>
          <div style="font-weight:700">#${p.number} ${p.name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${(p.height / 100).toFixed(2)}m • ${p.weight}kg</div>
        </div>
        <span class="ovr-badge">${FIBA.calcOverall(p)}</span>
      `;
      item.addEventListener('click', () => {
        state.playerIdx = idx;
        if (p.position === 'GOL' && !state.animId.startsWith('gk_')) {
          state.animId = 'gk_idle';
        } else if (p.position !== 'GOL' && state.animId.startsWith('gk_')) {
          state.animId = 'idle_bola';
        }
        renderLeftPanel();
        renderAnimationList();
        rebuildPlayer3D();
      });
      list.appendChild(item);
    });
    rosterCard.appendChild(list);
    container.appendChild(rosterCard);

    // Identidade e Biometria
    const bioCard = document.createElement('div');
    bioCard.className = 'section-card';
    bioCard.innerHTML = `<div class="section-title"><span>Identidade & Biometria</span><span>${player.positionLabel}</span></div>`;

    const nameRow = document.createElement('div');
    nameRow.className = 'field-row';

    const fName = document.createElement('div');
    fName.className = 'field';
    fName.innerHTML = `<label>Nome do Jogador</label>`;
    const inpName = document.createElement('input');
    inpName.type = 'text';
    inpName.maxLength = 18;
    inpName.value = player.name;
    inpName.addEventListener('input', (e) => {
      player.name = e.target.value;
      saveClubs();
      rebuildPlayer3D();
      const activeItem = rosterCard.querySelector('.roster-item.active div div');
      if (activeItem) activeItem.textContent = `#${player.number} ${player.name}`;
    });
    fName.appendChild(inpName);

    const fNum = document.createElement('div');
    fNum.className = 'field';
    fNum.innerHTML = `<label>Número</label>`;
    const inpNum = document.createElement('input');
    inpNum.type = 'number';
    inpNum.min = 1;
    inpNum.max = 99;
    inpNum.value = player.number;
    inpNum.addEventListener('input', (e) => {
      player.number = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1));
      saveClubs();
      rebuildPlayer3D();
    });
    fNum.appendChild(inpNum);

    nameRow.append(fName, fNum);
    bioCard.appendChild(nameRow);

    // Sliders Altura e Peso
    function addBioSlider(label, key, min, max, unit) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      const valSpan = document.createElement('span');
      valSpan.className = 'val';
      valSpan.textContent = key === 'height' ? `${(player[key] / 100).toFixed(2)} m` : `${player[key]} ${unit}`;

      const hdr = document.createElement('div');
      hdr.className = 'stat-header';
      hdr.innerHTML = `<span>${label}</span>`;
      hdr.appendChild(valSpan);

      const range = document.createElement('input');
      range.type = 'range';
      range.min = min;
      range.max = max;
      range.value = player[key];
      range.addEventListener('input', (e) => {
        player[key] = parseInt(e.target.value, 10);
        valSpan.textContent = key === 'height' ? `${(player[key] / 100).toFixed(2)} m` : `${player[key]} ${unit}`;
        saveClubs();
        rebuildPlayer3D();
      });
      row.append(hdr, range);
      bioCard.appendChild(row);
    }

    addBioSlider('Altura', 'height', 160, 205, 'cm');
    addBioSlider('Peso', 'weight', 55, 110, 'kg');

    // Aparência (Tom de pele e Cabelo)
    const appRow = document.createElement('div');
    appRow.className = 'field-row';

    const fSkin = document.createElement('div');
    fSkin.className = 'field';
    fSkin.innerHTML = `<label>Tom de Pele</label>`;
    const selSkin = document.createElement('select');
    FIBA.SKIN_TONES.forEach((st) => {
      const opt = document.createElement('option');
      opt.value = st.hex;
      opt.textContent = st.label;
      if (player.skinTone === st.hex) opt.selected = true;
      selSkin.appendChild(opt);
    });
    selSkin.addEventListener('change', (e) => {
      player.skinTone = e.target.value;
      saveClubs();
      rebuildPlayer3D();
    });
    fSkin.appendChild(selSkin);

    const fHair = document.createElement('div');
    fHair.className = 'field';
    fHair.innerHTML = `<label>Corte de Cabelo</label>`;
    const selHair = document.createElement('select');
    FIBA.HAIR_STYLES.forEach((hs) => {
      const opt = document.createElement('option');
      opt.value = hs.id;
      opt.textContent = hs.label;
      if (player.hairStyle === hs.id) opt.selected = true;
      selHair.appendChild(opt);
    });
    selHair.addEventListener('change', (e) => {
      player.hairStyle = e.target.value;
      saveClubs();
      rebuildPlayer3D();
    });
    fHair.appendChild(selHair);

    appRow.append(fSkin, fHair);
    bioCard.appendChild(appRow);

    // Cor do Cabelo (Presets + Seletor Livre)
    const hairColorRow = document.createElement('div');
    hairColorRow.className = 'field-row';

    const fHairCol = document.createElement('div');
    fHairCol.className = 'field';
    fHairCol.innerHTML = `<label>Cor do Cabelo</label>`;
    const selHairCol = document.createElement('select');
    const hairColors = FIBA.HAIR_COLORS || [];
    let matchedPreset = false;
    hairColors.forEach((hc) => {
      const opt = document.createElement('option');
      opt.value = hc.hex;
      opt.textContent = hc.label;
      if ((player.hairColor || '#181617').toLowerCase() === hc.hex.toLowerCase()) {
        opt.selected = true;
        matchedPreset = true;
      }
      selHairCol.appendChild(opt);
    });
    if (!matchedPreset) {
      const customOpt = document.createElement('option');
      customOpt.value = player.hairColor || '#181617';
      customOpt.textContent = 'Personalizada';
      customOpt.selected = true;
      selHairCol.appendChild(customOpt);
    }
    fHairCol.appendChild(selHairCol);

    const fHairHex = document.createElement('div');
    fHairHex.className = 'field';
    fHairHex.innerHTML = `<label>Cor Livre</label>`;
    const inpHairHex = document.createElement('input');
    inpHairHex.type = 'color';
    inpHairHex.value = player.hairColor || '#181617';
    inpHairHex.style.width = '100%';
    inpHairHex.style.height = '34px';
    inpHairHex.style.cursor = 'pointer';
    fHairHex.appendChild(inpHairHex);

    selHairCol.addEventListener('change', (e) => {
      player.hairColor = e.target.value;
      inpHairHex.value = e.target.value;
      saveClubs();
      rebuildPlayer3D();
    });
    inpHairHex.addEventListener('input', (e) => {
      player.hairColor = e.target.value;
      saveClubs();
      rebuildPlayer3D();
    });

    hairColorRow.append(fHairCol, fHairHex);
    bioCard.appendChild(hairColorRow);
    container.appendChild(bioCard);

    // 7 Atributos Técnicos e Físicos do PRD
    const statsCard = document.createElement('div');
    statsCard.className = 'section-card';
    statsCard.innerHTML = `<div class="section-title"><span>Atributos Técnicos & Físicos</span><span>OVR ${FIBA.calcOverall(player)}</span></div>`;

    const STATS = [
      { key: 'sprintSpeed', label: 'Velocidade de Corrida (VEL)' },
      { key: 'acceleration', label: 'Aceleração (ACE)' },
      { key: 'shotPower', label: 'Força de Chute (FOR)' },
      { key: 'shotAccuracy', label: 'Precisão de Chute (PCH)' },
      { key: 'passAccuracy', label: 'Precisão de Passe (PAS)' },
      { key: 'dribbling', label: 'Capacidade de Drible (DRI)' },
      { key: 'defending', label: 'Capacidade de Defesa (DEF)' },
      { key: 'resistencia', label: 'Resistência Física (RES)' }
    ];

    STATS.forEach((st) => {
      const row = document.createElement('div');
      row.className = 'stat-row';
      const valSpan = document.createElement('span');
      valSpan.className = 'val';
      valSpan.textContent = player[st.key];

      const hdr = document.createElement('div');
      hdr.className = 'stat-header';
      hdr.innerHTML = `<span>${st.label}</span>`;
      hdr.appendChild(valSpan);

      const range = document.createElement('input');
      range.type = 'range';
      range.min = 1;
      range.max = 99;
      range.value = player[st.key];
      range.addEventListener('input', (e) => {
        player[st.key] = parseInt(e.target.value, 10);
        valSpan.textContent = player[st.key];
        const ovr = FIBA.calcOverall(player);
        statsCard.querySelector('.section-title span:last-child').textContent = `OVR ${ovr}`;
        const activeOvr = rosterCard.querySelector('.roster-item.active .ovr-badge');
        if (activeOvr) activeOvr.textContent = ovr;
        updateHUD();
        saveClubs();
      });

      row.append(hdr, range);
      statsCard.appendChild(row);
    });

    container.appendChild(statsCard);
  }

  function renderAnimationList() {
    const list = document.getElementById('animList');
    list.innerHTML = '';
    FIBA.ANIMATIONS.forEach((a) => {
      const btn = document.createElement('button');
      btn.className = 'anim-btn' + (a.id === state.animId ? ' active' : '');
      btn.innerHTML = `<span>${a.label}</span><span class="tag">${a.group === 'goleiro' ? 'GK' : 'LINHA'}</span>`;
      btn.addEventListener('click', () => {
        state.animId = a.id;
        state.animTime = 0;
        renderAnimationList();
      });
      list.appendChild(btn);
    });
  }

  function bindGlobalUI() {
    // Seletor de clube
    document.getElementById('clubSelect').addEventListener('change', (e) => {
      state.clubIdx = parseInt(e.target.value, 10);
      renderClubSelect();
      renderLeftPanel();
      rebuildPlayer3D();
    });

    // Abas Clube / Jogador
    document.querySelectorAll('.panel-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.panel-tabs button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeTab = btn.dataset.tab;
        renderLeftPanel();
      });
    });

    // Seletor de Uniforme (Auto / Principal / Reserva / Goleiro)
    document.querySelectorAll('#kitSegmented button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#kitSegmented button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.kitView = btn.dataset.kit;
        rebuildPlayer3D();
      });
    });

    // Seletor de Arena (Ginásio FIBA / Cyberpunk)
    document.querySelectorAll('#arenaSegmented button').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#arenaSegmented button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.arena = btn.dataset.arena;
        buildArena();
      });
    });

    // Expressões Faciais
    const exprSel = document.getElementById('expressionSelect');
    FIBA.EXPRESSIONS.forEach((ex) => {
      const opt = document.createElement('option');
      opt.value = ex.id;
      opt.textContent = ex.label;
      exprSel.appendChild(opt);
    });
    exprSel.addEventListener('change', (e) => {
      state.expression = e.target.value;
      rebuildPlayer3D();
    });

    // Presets de Câmera
    const camPresets = {
      front:  { theta: 0.0,   phi: 1.38, radius: 3.1, targetY: 0.96 },
      iso:    { theta: 0.45,  phi: 1.30, radius: 3.15, targetY: 0.96 },
      side:   { theta: 1.57,  phi: 1.38, radius: 3.1, targetY: 0.96 },
      back:   { theta: 3.14,  phi: 1.38, radius: 3.1, targetY: 0.96 },
      face:   { theta: 0.15,  phi: 1.46, radius: 1.45, targetY: 1.56 }
    };
    document.querySelectorAll('.cam-presets button[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = camPresets[btn.dataset.cam];
        if (!p) return;
        camTheta = p.theta;
        camPhi = p.phi;
        camRadius = p.radius;
        camTargetY = p.targetY;
      });
    });

    document.getElementById('btnAutoRotate').addEventListener('click', (e) => {
      state.autoRotate = !state.autoRotate;
      e.target.classList.toggle('active', state.autoRotate);
    });

    document.getElementById('btnWireframe').addEventListener('click', (e) => {
      state.wireframe = !state.wireframe;
      e.target.classList.toggle('active', state.wireframe);
      rebuildPlayer3D();
    });

    // Playback de animação
    const playBtn = document.getElementById('btnPlayPause');
    playBtn.addEventListener('click', () => {
      state.playing = !state.playing;
      playBtn.textContent = state.playing ? '⏸ Pausar' : '▶ Tocar';
    });

    document.getElementById('speedSelect').addEventListener('change', (e) => {
      state.speed = parseFloat(e.target.value);
    });

    document.getElementById('animScrubber').addEventListener('input', (e) => {
      state.playing = false;
      playBtn.textContent = '▶ Tocar';
      const animMeta = FIBA.ANIMATIONS.find((a) => a.id === state.animId) || FIBA.ANIMATIONS[0];
      state.animTime = (parseInt(e.target.value, 10) / 100) * animMeta.duration;
    });

    // Baixar Backup completo de TODOS os clubes e elencos do Studio
    document.getElementById('btnDownloadBackup').addEventListener('click', () => {
      const stamp = new Date().toISOString().slice(0, 10);
      const payload = {
        format: 'fiba-studio-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        clubs: state.clubs
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiba-studio-backup-${stamp}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Backup salvo: fiba-studio-backup-${stamp}.json`);
    });

    // Restaurar Backup completo (.json)
    const inpRestore = document.getElementById('inpRestoreBackup');
    document.getElementById('btnRestoreBackup').addEventListener('click', () => {
      inpRestore.value = '';
      inpRestore.click();
    });
    inpRestore.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          const clubsArr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.clubs) ? parsed.clubs : null);
          if (!clubsArr || !clubsArr.length || !clubsArr[0].players) {
            showToast('Arquivo de backup inválido!');
            return;
          }
          state.clubs = clubsArr;
          state.clubIdx = Math.min(state.clubIdx, state.clubs.length - 1);
          state.playerIdx = Math.min(state.playerIdx, state.clubs[state.clubIdx].players.length - 1);
          saveClubs();
          renderClubSelect();
          renderLeftPanel();
          rebuildPlayer3D();
          showToast(`Backup restaurado (${state.clubs.length} clubes)!`);
        } catch (err) {
          showToast('Erro ao ler arquivo de backup JSON!');
        }
      };
      reader.readAsText(file);
    });

    // Exportar JSON do clube atual (clube.json + dados.json dos 5 jogadores)
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const club = getClub();
      const payload = {
        clube: {
          id: club.id,
          nome: club.name,
          sigla: club.abbr,
          grupo: club.group,
          uniforme_principal: club.homeKit,
          uniforme_reserva: club.awayKit,
          uniforme_goleiro: club.gkKit
        },
        jogadores: club.players.map((p) => ({
          id: p.id,
          nome: p.name,
          posicao: p.position,
          numero: p.number,
          altura_cm: p.height,
          peso_kg: p.weight,
          velocidade_corrida: p.sprintSpeed,
          aceleracao: p.acceleration,
          forca_chute: p.shotPower,
          precisao_chute: p.shotAccuracy,
          precisao_passe: p.passAccuracy,
          capacidade_drible: p.dribbling,
          capacidade_defesa: p.defending
        }))
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiba-${club.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exportado: fiba-${club.id}.json`);
    });

    // Restaurar Padrão do clube atual
    document.getElementById('btnResetClub').addEventListener('click', () => {
      const defaults = FIBA.getDefaultClubs();
      state.clubs[state.clubIdx] = defaults[state.clubIdx];
      saveClubs();
      renderClubSelect();
      renderLeftPanel();
      rebuildPlayer3D();
      showToast('Clube restaurado ao padrão FIBA');
    });
  }

  function boot() {
    state.clubs = loadClubs();
    initThree();
    renderClubSelect();
    renderLeftPanel();
    renderAnimationList();
    bindGlobalUI();
    rebuildPlayer3D();
    requestAnimationFrame(animate);
  }

  window.addEventListener('DOMContentLoaded', boot);
})(window);
