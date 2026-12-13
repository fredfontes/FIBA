(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  FIBA.COURT_BOUNDS = {
    halfLength: 16.0,    // 32m comprimento (-16 .. +16)
    halfWidth: 9.0,      // 18m largura (-9 .. +9)
    goalHalfWidth: 1.75, // Gol com 3.5m de largura
    goalHeight: 2.15,    // Gol com 2.15m de altura
    goalDepth: 1.25,
    areaRadius: 5.0,     // Área penal de futsal (semicírculo)
    centerCircleRadius: 3.0,
    penaltySpotDist: 5.2,
    doublePenaltyDist: 8.5,
    isField: false
  };

  FIBA.FIELD_BOUNDS = {
    halfLength: 42.0,       // 84m comprimento (-42 .. +42)
    halfWidth: 26.0,        // 52m largura (-26 .. +26)
    goalHalfWidth: 3.66,    // 7.32m largura oficial FIFA
    goalHeight: 2.44,       // 2.44m altura oficial FIFA
    goalDepth: 2.20,
    areaRadius: 13.5,
    boxDepth: 13.2,         // Grande Área retangular
    boxHalfWidth: 15.2,
    sixYardDepth: 4.5,      // Pequena Área
    sixYardHalfWidth: 7.4,
    centerCircleRadius: 7.5,
    penaltySpotDist: 9.0,
    doublePenaltyDist: 9.0,
    isField: true
  };

  // Retorna a cor de quadra do clube: se a cor principal for branca/muito clara, usa a cor secundária!
  function getCourtClubColors(club) {
    const rawPrimary = (club && club.homeKit && club.homeKit.shirtPrimary) || '#1d4ed8';
    const rawSecondary = (club && club.homeKit && club.homeKit.shirtSecondary) || '#ffffff';
    const rawAccent = (club && club.homeKit && (club.homeKit.accent || club.homeKit.numberColor)) || '#facc15';

    const c = new THREE.Color(rawPrimary);
    const isWhite = c.r > 0.86 && c.g > 0.86 && c.b > 0.86;
    return {
      primary: isWhite ? rawSecondary : rawPrimary,
      secondary: isWhite ? rawPrimary : rawSecondary,
      accent: rawAccent
    };
  }

  function createFutsalFloorTexture(club, arenaMode) {
    const B = FIBA.COURT_BOUNDS;
    const isCyber = arenaMode === 'clandestino';
    const isSuburbio = arenaMode === 'suburbio';
    const w = 1600;
    const h = 900;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    let seed = isCyber ? 404 : isSuburbio ? 717 : 909;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    if (isSuburbio) {
      // Quadra de cimento / concreto puro de bairro com juntas de dilatação e rachaduras sutis
      ctx.fillStyle = '#8b8f8c';
      ctx.fillRect(0, 0, w, h);
      const pad = 64;
      ctx.fillStyle = '#7e8380';
      ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

      for (let i = 0; i < 7500; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const v = Math.floor(rand() * 34) - 17;
        ctx.fillStyle = v > 0 ? `rgba(255,255,255,${(v / 260).toFixed(3)})` : `rgba(0,0,0,${(-v / 210).toFixed(3)})`;
        ctx.fillRect(x, y, 4, 4);
      }
      // Juntas de dilatação do concreto
      ctx.strokeStyle = 'rgba(42, 45, 43, 0.36)';
      ctx.lineWidth = 2;
      for (let gx = 160; gx < w; gx += 160) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 150; gy < h; gy += 150) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }
      // Rachaduras no cimento ao ar livre
      ctx.strokeStyle = 'rgba(32, 34, 32, 0.48)';
      ctx.lineWidth = 1.7;
      for (let c = 0; c < 16; c++) {
        let cx = rand() * w, cy = rand() * h;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += (rand() - 0.5) * 75;
          cy += (rand() - 0.5) * 75;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    } else if (isCyber) {
      // Asfalto urbano cyberpunk noturno
      ctx.fillStyle = '#151822';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        const x = rand() * w, y = rand() * h;
        const v = 18 + Math.floor(rand() * 24);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 10})`;
        ctx.fillRect(x, y, 3, 3);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 2;
      for (let gx = 80; gx < w; gx += 80) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (let gy = 75; gy < h; gy += 75) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }
    } else {
      // Ginásio Oficial FIBA: piso de madeira envernizada
      const courtCols = getCourtClubColors(club);
      ctx.fillStyle = courtCols.primary;
      ctx.fillRect(0, 0, w, h);

      const pad = 64;
      ctx.fillStyle = '#c98e4e';
      ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);

      const plankH = 16;
      for (let y = pad; y < h - pad; y += plankH) {
        let x = pad - Math.floor(rand() * 60);
        while (x < w - pad) {
          const pw = 85 + Math.floor(rand() * 80);
          const lum = (rand() - 0.5) * 24;
          const r = Math.min(255, Math.max(0, 204 + lum));
          const g = Math.min(255, Math.max(0, 144 + lum * 0.8));
          const b = Math.min(255, Math.max(0, 78 + lum * 0.5));
          ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
          ctx.fillRect(Math.max(pad, x), y, Math.min(pw, w - pad - Math.max(pad, x)), plankH);
          ctx.strokeStyle = 'rgba(90, 52, 20, 0.20)';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.max(pad, x), y, Math.min(pw, w - pad - Math.max(pad, x)), plankH);
          x += pw;
        }
      }
    }

    // Conversão mundo -> canvas
    const pad = 64;
    const cw = w - pad * 2;
    const ch = h - pad * 2;
    const sx = cw / (B.halfLength * 2);
    const sy = ch / (B.halfWidth * 2);
    const toX = (wx) => pad + (wx + B.halfLength) * sx;
    const toY = (wz) => pad + (wz + B.halfWidth) * sy;

    // No Ginásio Oficial FIBA: preenche o círculo central e as duas áreas dos goleiros com a cor do clube mandante
    // (se a cor principal for branca, usa automaticamente a cor secundária!)
    const courtCols = getCourtClubColors(club);
    const clubPrimary = courtCols.primary;
    const clubSecondary = courtCols.secondary;
    const clubAccent = courtCols.accent;
    const areaR = B.areaRadius * sx;
    const centerR = 3.0 * sx;

    if (!isCyber && !isSuburbio) {
      ctx.save();
      ctx.fillStyle = clubPrimary;
      ctx.globalAlpha = 0.88;

      // Círculo central pintado na cor do clube
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), centerR, 0, Math.PI * 2);
      ctx.fill();

      // Área do goleiro esquerda (semicírculo) pintada na cor do clube
      ctx.beginPath();
      ctx.arc(toX(-B.halfLength), toY(0), areaR, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();

      // Área do goleiro direita (semicírculo) pintada na cor do clube
      ctx.beginPath();
      ctx.arc(toX(B.halfLength), toY(0), areaR, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Cor das linhas
    const lineColor = isCyber ? '#22d3ee' : isSuburbio ? 'rgba(241, 245, 249, 0.78)' : 'rgba(255, 255, 255, 0.94)';
    const accentLine = isCyber ? '#ec4899' : lineColor;

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = isCyber ? 7 : 6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Retângulo limite da quadra
    ctx.strokeRect(pad, pad, cw, ch);

    // Linha central (na quadra oficial de futsal, o traço não corta por dentro do círculo central — para na borda do círculo!)
    ctx.beginPath();
    if (!isCyber && !isSuburbio) {
      ctx.moveTo(toX(0), pad);
      ctx.lineTo(toX(0), toY(0) - centerR);
      ctx.moveTo(toX(0), toY(0) + centerR);
      ctx.lineTo(toX(0), h - pad);
    } else {
      ctx.moveTo(toX(0), pad);
      ctx.lineTo(toX(0), h - pad);
    }
    ctx.stroke();

    // Círculo central (R = 3.0m)
    ctx.strokeStyle = accentLine;
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), centerR, 0, Math.PI * 2);
    ctx.stroke();

    // Mascote no círculo central (exatamente o mesmo desenho vetorial do escudo, grande e sem nome/sigla)
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;

    if (!isCyber && !isSuburbio && club && typeof FIBA.renderMascotOnlySVG === 'function') {
      const cx = toX(0);
      const cy = toY(0);
      // Anel interno contrastante
      ctx.save();
      ctx.strokeStyle = clubSecondary;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(cx, cy, centerR * 0.90, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const svgStr = FIBA.renderMascotOnlySVG(club, 512);
      const img = new Image();
      img.onload = () => {
        const drawSize = centerR * 1.72;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, centerR * 0.94, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
        ctx.restore();
        tex.needsUpdate = true;
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    } else {
      ctx.fillStyle = accentLine;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.font = "900 54px 'Russo One', Impact, sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isCyber ? 'rgba(34, 211, 238, 0.16)' : 'rgba(255, 255, 255, 0.12)';
      ctx.fillText(club ? club.abbr : 'FIBA', toX(0), toY(0));
      ctx.restore();
    }

    // Áreas penais (semicírculos de futsal nas duas pontas)
    ctx.strokeStyle = lineColor;
    // Esquerda (x = -halfLength)
    ctx.beginPath();
    ctx.arc(toX(-B.halfLength), toY(0), areaR, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    // Direita (x = +halfLength)
    ctx.beginPath();
    ctx.arc(toX(B.halfLength), toY(0), areaR, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.stroke();

    // Marcas de pênalti (6m) e tiro livre 10m
    ctx.fillStyle = lineColor;
    [-1, 1].forEach((dir) => {
      const gx = dir * B.halfLength;
      ctx.beginPath();
      ctx.arc(toX(gx - dir * B.penaltySpotDist), toY(0), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(gx - dir * B.doublePenaltyDist), toY(0), 5, 0, Math.PI * 2);
      ctx.fill();
    });

    return tex;
  }

  function createGoal(side, isCyber, isSuburbio, bounds) {
    const B = bounds || FIBA.COURT_BOUNDS;
    const g = new THREE.Group();
    const gw = B.goalHalfWidth * 2;
    const gh = B.goalHeight;
    const gd = B.goalDepth;
    const r = 0.065;

    const postMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x22d3ee : isSuburbio ? 0xe2e8f0 : 0xffffff,
      emissive: isCyber ? 0x0ea5e9 : 0x000000,
      emissiveIntensity: isCyber ? 0.55 : 0,
      roughness: 0.3,
      metalness: isCyber ? 0.6 : 0.25
    });

    // Traves verticais
    const postGeo = new THREE.CylinderGeometry(r, r, gh, 12);
    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(0, gh / 2, -B.goalHalfWidth);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(0, gh / 2, B.goalHalfWidth);
    p2.castShadow = true;

    // Travessão
    const barGeo = new THREE.CylinderGeometry(r, r, gw + r * 2, 12);
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, gh, 0);
    bar.castShadow = true;

    // Estrutura traseira
    const backDir = side; // -1 para gol esquerdo (vai para -x), +1 para gol direito (vai para +x)
    const backBarMat = new THREE.MeshStandardMaterial({ color: isCyber ? 0xec4899 : 0x94a3b8, roughness: 0.5 });
    const depthGeo = new THREE.CylinderGeometry(0.035, 0.035, gd, 8);
    [-B.goalHalfWidth, B.goalHalfWidth].forEach((zPos) => {
      const topSupport = new THREE.Mesh(depthGeo, backBarMat);
      topSupport.rotation.z = Math.PI / 2;
      topSupport.position.set(backDir * (gd / 2), gh, zPos);
      g.add(topSupport);

      const botSupport = new THREE.Mesh(depthGeo, backBarMat);
      botSupport.rotation.z = Math.PI / 2;
      botSupport.position.set(backDir * (gd / 2), 0.04, zPos);
      g.add(botSupport);

      const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gh, 8), backBarMat);
      backPost.position.set(backDir * gd, gh / 2, zPos);
      g.add(backPost);
    });

    // Rede (wireframe leve + transparência)
    const netMat = new THREE.MeshBasicMaterial({
      color: isCyber ? 0x38bdf8 : 0xf8fafc,
      wireframe: true,
      transparent: true,
      opacity: isCyber ? 0.55 : 0.42
    });
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh, 12, 8), netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(backDir * gd, gh / 2, 0);
    g.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(gd, gw, 5, 12), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(backDir * (gd / 2), gh, 0);
    g.add(topNet);

    [-1, 1].forEach((sz) => {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(gd, gh, 5, 8), netMat);
      sideNet.position.set(backDir * (gd / 2), gh / 2, sz * B.goalHalfWidth);
      g.add(sideNet);
    });

    g.add(p1, p2, bar);
    g.position.set(side * B.halfLength, 0, 0);
    return g;
  }

  FIBA.buildArenaScene = function (scene, homeClub, arenaMode) {
    const B = FIBA.COURT_BOUNDS;
    const isCyber = arenaMode === 'clandestino';
    const isSuburbio = arenaMode === 'suburbio';
    const group = new THREE.Group();

    // Céu / fundo e fog
    if (isCyber) {
      scene.background = new THREE.Color(0x060713);
      scene.fog = new THREE.FogExp2(0x060713, 0.015);
    } else if (isSuburbio) {
      scene.background = new THREE.Color(0x7cb8e8); // Céu azul de fim de tarde no bairro
      scene.fog = new THREE.FogExp2(0x9bc7e6, 0.0085);
    } else {
      scene.background = new THREE.Color(0x0c1426);
      scene.fog = new THREE.FogExp2(0x0c1426, 0.011);
    }

    // Iluminação limpa e natural (padrão NBU/new — sem cones/bolhas artificiais)
    const hemi = new THREE.HemisphereLight(
      isCyber ? 0x67e8f9 : isSuburbio ? 0xfff7ed : 0xe0f2fe,
      isCyber ? 0x1e1b4b : isSuburbio ? 0x4b5563 : 0x1e293b,
      isSuburbio ? 0.95 : 0.78
    );
    group.add(hemi);

    const keyLight = new THREE.DirectionalLight(isSuburbio ? 0xfff1d6 : 0xffffff, isCyber ? 0.9 : 1.15);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 18;
    keyLight.shadow.camera.bottom = -18;
    group.add(keyLight);

    if (isCyber) {
      const neon1 = new THREE.PointLight(0x22d3ee, 1.4, 32);
      neon1.position.set(-12, 7, -8);
      const neon2 = new THREE.PointLight(0xec4899, 1.4, 32);
      neon2.position.set(12, 7, 8);
      group.add(neon1, neon2);
    }

    // Piso da quadra (brilho natural de sinteco/taco envernizado no ginásio, idêntico ao NBU/new)
    const floorTex = createFutsalFloorTexture(homeClub, arenaMode);
    const totalW = B.halfLength * 2 + 2.8;
    const totalD = B.halfWidth * 2 + 2.8;
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: isCyber ? 0.72 : isSuburbio ? 0.96 : 0.22,
      metalness: isCyber ? 0.08 : isSuburbio ? 0.0 : 0.14
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalW, totalD), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    // Chão envolvente
    const outerGroundMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0a0c16 : isSuburbio ? 0x57534e : 0x111827,
      roughness: 0.95
    });
    const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.02;
    outerGround.receiveShadow = true;
    group.add(outerGround);

    group.userData.floor = floor;
    group.userData.outerGround = outerGround;

    // Gols nas duas pontas
    group.add(createGoal(-1, isCyber, isSuburbio));
    group.add(createGoal(1, isCyber, isSuburbio));

    // Cenário específico de cada uma das 3 Arenas
    const arenaCols = getCourtClubColors(homeClub);
    const clubPrimary = new THREE.Color(arenaCols.primary);
    const clubSecondary = new THREE.Color(arenaCols.secondary);

    if (isSuburbio) {
      // QUADRA DE BAIRRO: alambrado metálico, muros grafitados, casinhas brasileiras, árvores e postes de luz!
      const fenceMat = new THREE.MeshBasicMaterial({ color: 0xd6d3d1, wireframe: true, transparent: true, opacity: 0.48 });
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.5 });

      // Alambrado atrás dos gols e fundo
      const backFence = new THREE.Mesh(new THREE.PlaneGeometry(38, 4.2, 34, 6), fenceMat);
      backFence.position.set(0, 2.1, -11.4);
      group.add(backFence);

      [-1, 1].forEach((side) => {
        const endFence = new THREE.Mesh(new THREE.PlaneGeometry(22.8, 4.2, 20, 6), fenceMat);
        endFence.rotation.y = Math.PI / 2;
        endFence.position.set(side * 19.0, 2.1, 0);
        group.add(endFence);
      });

      // Muro baixo de bairro atrás do alambrado com blocos coloridos de grafite
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb8, roughness: 0.92 });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(40, 1.35, 0.4), wallMat);
      wall.position.set(0, 0.68, -12.3);
      wall.receiveShadow = true;
      group.add(wall);

      const graffitiColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf97316, 0xa855f7];
      for (let i = 0; i < 10; i++) {
        const gMat = new THREE.MeshBasicMaterial({ color: graffitiColors[i % graffitiColors.length] });
        const patch = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.85), gMat);
        patch.position.set(-18 + i * 4.0, 0.72, -12.08);
        group.add(patch);
      }

      // Casinhas de bairro brasileiras do outro lado da rua
      const houseColors = [0xf59e0b, 0x38bdf8, 0xfb7185, 0xa3e635, 0xe2e8f0, 0xfdba74];
      for (let i = 0; i < 8; i++) {
        const hx = -21 + i * 6.0;
        const hh = 3.8 + (i % 3) * 1.4;
        const house = new THREE.Mesh(
          new THREE.BoxGeometry(4.6, hh, 4.5),
          new THREE.MeshStandardMaterial({ color: houseColors[i % houseColors.length], roughness: 0.85 })
        );
        house.position.set(hx, hh / 2, -23.5 - (i % 2) * 1.5);
        house.castShadow = true;
        group.add(house);

        // Telhado cerâmico
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(3.6, 1.4, 4),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9 })
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.set(hx, hh + 0.7, -23.5 - (i % 2) * 1.5);
        group.add(roof);
      }

      // Postes de iluminação da quadra
      [-12, 0, 12].forEach((px) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8.5, 8), poleMat);
        pole.position.set(px, 4.25, -11.6);
        group.add(pole);
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.25, 0.5),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        lamp.position.set(px, 8.4, -11.2);
        group.add(lamp);
      });

      // Árvores low-poly nas laterais
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
      [-23, -21, 21, 23].forEach((tx, idx) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.8, 6), trunkMat);
        trunk.position.set(tx, 1.4, -8 + idx * 3);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7, 0), leafMat);
        crown.position.set(tx, 3.6, -8 + idx * 3);
        group.add(trunk, crown);
      });

      // Rua asfaltada de bairro fora da quadra + calçada/meio-fio
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b2d32, roughness: 0.92 });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(110, 8.2), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, -0.01, -16.8);
      road.receiveShadow = true;
      group.add(road);

      // Faixa tracejada amarela da rua
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      for (let dx = -44; dx <= 44; dx += 5.5) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.16), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(dx, 0.005, -16.8);
        group.add(dash);
      }

      // Helper para criar carro low-poly estilizado
      const createCar = (bodyColor) => {
        const car = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.2 });
        const cabinMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.5 });
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.9 });
        const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.72, 1.55), bodyMat);
        chassis.position.y = 0.55;
        chassis.castShadow = true;
        car.add(chassis);

        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 1.38), cabinMat);
        cabin.position.set(-0.15, 1.15, 0);
        cabin.castShadow = true;
        car.add(cabin);

        const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
        [[-1.05, -0.78], [-1.05, 0.78], [1.05, -0.78], [1.05, 0.78]].forEach(([wx, wz]) => {
          const wMesh = new THREE.Mesh(wGeo, wheelMat);
          wMesh.rotation.x = Math.PI / 2;
          wMesh.position.set(wx, 0.32, wz);
          car.add(wMesh);
        });

        // Faróis (+X) e lanternas (-X)
        [-0.5, 0.5].forEach((lz) => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), headMat);
          hl.position.set(1.71, 0.62, lz);
          car.add(hl);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.26), tailMat);
          tl.position.set(-1.71, 0.62, lz);
          car.add(tl);
        });
        return car;
      };

      // Carros estacionados ao longo do meio-fio fora do alambrado
      const parkedSpecs = [
        { x: -16.5, z: -14.2, color: 0xe2e8f0, rotY: 0 },
        { x: -9.0,  z: -14.2, color: 0xdc2626, rotY: 0 },
        { x: 6.5,   z: -14.2, color: 0x2563eb, rotY: Math.PI },
        { x: 15.0,  z: -14.2, color: 0x94a3b8, rotY: 0 },
        { x: -21.2, z: 3.5,   color: 0xf59e0b, rotY: Math.PI / 2 },
        { x: 21.2,  z: -2.0,  color: 0x16a34a, rotY: -Math.PI / 2 }
      ];
      parkedSpecs.forEach((ps) => {
        const c = createCar(ps.color);
        c.position.set(ps.x, 0, ps.z);
        c.rotation.y = ps.rotY;
        group.add(c);
      });

      // Carros passando em movimento na rua (2 mãos de direção)
      const movingCars = [];
      const movingSpecs = [
        { x: -34, z: -15.6, dir: 1,  speed: 8.5, color: 0xfacc15 },
        { x: 8,   z: -15.6, dir: 1,  speed: 7.2, color: 0x38bdf8 },
        { x: 28,  z: -18.2, dir: -1, speed: 9.2, color: 0xf43f5e },
        { x: -12, z: -18.2, dir: -1, speed: 7.8, color: 0xf8fafc }
      ];
      movingSpecs.forEach((ms) => {
        const c = createCar(ms.color);
        c.position.set(ms.x, 0, ms.z);
        c.rotation.y = ms.dir > 0 ? 0 : Math.PI;
        c.userData = { dir: ms.dir, speed: ms.speed };
        group.add(c);
        movingCars.push(c);
      });
      group.userData.movingCars = movingCars;
    } else if (isCyber) {
      // ARENA CLANDESTINA CYBERPUNK: alambrado neon, arranha-céus futuristas e painéis luminosos
      const fenceMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.38 });
      const backFence = new THREE.Mesh(new THREE.PlaneGeometry(38, 4.5, 32, 6), fenceMat);
      backFence.position.set(0, 2.25, -11.2);
      group.add(backFence);

      const neonRail = new THREE.Mesh(
        new THREE.BoxGeometry(38, 0.14, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xec4899 })
      );
      neonRail.position.set(0, 4.5, -11.2);
      group.add(neonRail);

      // Arranha-céus Cyberpunk ao fundo
      for (let i = 0; i < 12; i++) {
        const bx = -28 + i * 5.2;
        const bh = 9 + ((i * 7) % 14);
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, bh, 4.2),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.4 })
        );
        bldg.position.set(bx, bh / 2, -20 - (i % 3) * 3.5);
        group.add(bldg);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(3.9, 0.25, 0.12),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22d3ee : 0xec4899 })
        );
        strip.position.set(bx, bh - 1.2, -17.8 - (i % 3) * 3.5);
        group.add(strip);
      }
    } else {
      // GINÁSIO OFICIAL FIBA: placas de publicidade (laterais + fundos atrás dos gols),
      // arquibancadas laterais e atrás dos gols, caminhos nos cantos e entradas de túneis!
      const createAdBoardTexture = (labelA, labelB, bgHex, accentHex) => {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgHex;
        ctx.fillRect(0, 0, 1024, 128);
        ctx.fillStyle = accentHex;
        ctx.fillRect(0, 0, 1024, 12);
        ctx.fillRect(0, 116, 1024, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let i = 0; i < 1024; i += 256) {
          ctx.fillRect(i, 12, 4, 104);
        }
        ctx.font = "900 44px 'Russo One', Impact, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(labelA, 256, 66);
        ctx.fillStyle = '#facc15';
        ctx.fillText(labelB, 768, 66);
        const t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding;
        return t;
      };

      const clubHex = arenaCols.primary;
      const clubAbbr = homeClub ? homeClub.abbr : 'FIBA';
      const adTexLong = createAdBoardTexture(`FIBA FUTSAL 5×5`, `${clubAbbr} • GINÁSIO OFICIAL`, '#0f172a', clubHex);
      const adTexEnd = createAdBoardTexture(`CAMPEONATO FIBA`, `${clubAbbr} ARENA`, '#111827', '#f97316');

      const adMatLong = new THREE.MeshStandardMaterial({ map: adTexLong, roughness: 0.35 });
      const adMatEnd = new THREE.MeshStandardMaterial({ map: adTexEnd, roughness: 0.35 });
      const adBackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

      // Placas de propaganda na lateral do fundo (z = -11.0, deixando caminhos abertos nos cantos para os túneis)
      const adSideFar = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.92, 0.24), [adBackMat, adBackMat, adBackMat, adBackMat, adMatLong, adBackMat]);
      adSideFar.position.set(0, 0.46, -11.0);
      group.add(adSideFar);

      // Placas baixas na lateral próxima (z = +11.0, discretas para não obstruir a câmera)
      const adSideNear = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.45, 0.20), [adBackMat, adBackMat, adBackMat, adBackMat, adBackMat, adMatLong]);
      adSideNear.position.set(0, 0.225, 11.0);
      group.add(adSideNear);

      // Placas de propaganda ao fundo da quadra atrás dos gols (esquerda x = -18.2 e direita x = +18.2)
      [-1, 1].forEach((side) => {
        const endAd = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.92, 16.0),
          [side < 0 ? adMatEnd : adBackMat, side > 0 ? adMatEnd : adBackMat, adBackMat, adBackMat, adBackMat, adBackMat]
        );
        endAd.position.set(side * 18.2, 0.46, 0);
        group.add(endAd);
      });

      const stepMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.5 });
      const crowdGroup = new THREE.Group();
      const specGeo = new THREE.BoxGeometry(0.45, 0.72, 0.38);

      // 1) Arquibancada LATERAL (4 degraus, largura 28m -> deixa corredor aberto nos cantos para entrada dos túneis!)
      for (let row = 0; row < 4; row++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.7, 1.3), stepMat);
        step.position.set(0, 0.9 + row * 0.75, -12.4 - row * 1.25);
        group.add(step);

        for (let sx = -13.0; sx <= 13.0; sx += 1.25) {
          const isHomeFan = ((Math.abs(Math.round(sx * 3)) + row) % 3) !== 0;
          const sMat = new THREE.MeshStandardMaterial({
            color: isHomeFan ? clubPrimary : clubSecondary,
            roughness: 0.7
          });
          const fan = new THREE.Mesh(specGeo, sMat);
          fan.position.set(sx + (row % 2) * 0.25, 1.65 + row * 0.75, -12.4 - row * 1.25);
          fan.userData.baseY = fan.position.y;
          fan.userData.phase = sx * 0.7 + row;
          crowdGroup.add(fan);
        }
      }

      // 2) Arquibancadas ATRÁS DOS GOLS (esquerda x = -19.6..-23.8 e direita x = +19.6..+23.8)
      [-1, 1].forEach((side) => {
        for (let row = 0; row < 4; row++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 16.4), stepMat);
          step.position.set(side * (19.6 + row * 1.25), 0.9 + row * 0.75, 0);
          group.add(step);

          for (let sz = -7.4; sz <= 7.4; sz += 1.25) {
            const isHomeFan = ((Math.abs(Math.round(sz * 3)) + row + (side > 0 ? 1 : 0)) % 3) !== 0;
            const sMat = new THREE.MeshStandardMaterial({
              color: isHomeFan ? clubPrimary : clubSecondary,
              roughness: 0.7
            });
            const fan = new THREE.Mesh(specGeo, sMat);
            fan.position.set(side * (19.6 + row * 1.25), 1.65 + row * 0.75, sz + (row % 2) * 0.22);
            fan.userData.baseY = fan.position.y;
            fan.userData.phase = sz * 0.8 + row + side;
            crowdGroup.add(fan);
          }
        }
      });

      group.add(crowdGroup);
      group.userData.crowdGroup = crowdGroup;

      // 3) Caminhos nos cantos entre as arquibancadas laterais e as dos fundos + Entradas de Túneis!
      const walkwayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
      const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
      const tunnelVoidMat = new THREE.MeshBasicMaterial({ color: 0x030712 });
      const tunnelTrimMat = new THREE.MeshStandardMaterial({
        color: clubPrimary,
        emissive: clubPrimary,
        emissiveIntensity: 0.35
      });

      [-1, 1].forEach((side) => {
        // Caminho pavimentado no canto ligando a quadra ao túnel (entre lateral z=-11 e fundo x=±18.2)
        const walkway = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.2), walkwayMat);
        walkway.rotation.x = -Math.PI / 2;
        walkway.position.set(side * 16.5, 0.005, -13.0);
        group.add(walkway);

        // Portal do Túnel de acesso dos atletas
        const tunnelGroup = new THREE.Group();
        const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.65, 2.2), tunnelWallMat);
        frameTop.position.set(0, 3.05, 0);
        const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.1, 2.2), tunnelWallMat);
        pillarL.position.set(-1.62, 1.55, 0);
        const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.1, 2.2), tunnelWallMat);
        pillarR.position.set(1.62, 1.55, 0);
        const darkOpening = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.75), tunnelVoidMat);
        darkOpening.position.set(0, 1.38, 0.85);
        const trimBar = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.16), tunnelTrimMat);
        trimBar.position.set(0, 2.78, 1.12);

        // Corrimãos laterais do caminho do túnel
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 2.8), railMat);
        railL.position.set(-1.65, 0.45, 2.4);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 2.8), railMat);
        railR.position.set(1.65, 0.45, 2.4);

        tunnelGroup.add(frameTop, pillarL, pillarR, darkOpening, trimBar, railL, railR);
        tunnelGroup.position.set(side * 16.6, 0, -14.8);
        tunnelGroup.rotation.y = side < 0 ? 0.35 : -0.35;
        group.add(tunnelGroup);
      });

      // Painel luminoso superior FIBA
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(10, 1.8, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x090f1f, emissive: 0x1d4ed8, emissiveIntensity: 0.25 })
      );
      board.position.set(0, 6.2, -16.8);
      group.add(board);
    }

    scene.add(group);
    return group;
  };

  // =========================================================================
  // ESTÁDIO 3D DE FUTEBOL DE CAMPO (11x11 — GRAMADO NATURAL + ARQUIBANCADAS)
  // =========================================================================
  function createFieldGrassTexture() {
    const B = FIBA.FIELD_BOUNDS;
    const w = 2048;
    const h = 1280;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const pad = 76;
    const cw = w - pad * 2;
    const ch = h - pad * 2;
    const sx = cw / (B.halfLength * 2);
    const sy = ch / (B.halfWidth * 2);
    const toX = (wx) => pad + (wx + B.halfLength) * sx;
    const toY = (wz) => pad + (wz + B.halfWidth) * sy;

    // Gramado externo
    ctx.fillStyle = '#256c35';
    ctx.fillRect(0, 0, w, h);

    // Faixas alternadas de grama aparada (14 faixas verticais)
    const stripes = 14;
    const sw = cw / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2e8540' : '#277637';
      ctx.fillRect(pad + i * sw, pad, sw + 1, ch);
    }

    // Textura sutil da grama
    let seed = 313;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 9000; i++) {
      const gx = rand() * w, gy = rand() * h;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(gx, gy, 3, 3);
    }

    // Linhas oficiais brancas FIFA
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';

    // Retângulo do campo
    ctx.strokeRect(pad, pad, cw, ch);

    // Linha de meio-campo e círculo central (R = 7.5m)
    ctx.beginPath(); ctx.moveTo(toX(0), pad); ctx.lineTo(toX(0), h - pad); ctx.stroke();
    ctx.beginPath(); ctx.arc(toX(0), toY(0), B.centerCircleRadius * sx, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(toX(0), toY(0), 7, 0, Math.PI * 2); ctx.fill();

    // Grandes Áreas, Pequenas Áreas, Marca de Pênalti e Meia-Lua
    [-1, 1].forEach((dir) => {
      const gx = dir * B.halfLength;
      const bx = dir < 0 ? toX(gx) : toX(gx - B.boxDepth);
      ctx.strokeRect(bx, toY(-B.boxHalfWidth), B.boxDepth * sx, B.boxHalfWidth * 2 * sy);

      const sbx = dir < 0 ? toX(gx) : toX(gx - B.sixYardDepth);
      ctx.strokeRect(sbx, toY(-B.sixYardHalfWidth), B.sixYardDepth * sx, B.sixYardHalfWidth * 2 * sy);

      const penX = toX(gx - dir * B.penaltySpotDist);
      ctx.beginPath(); ctx.arc(penX, toY(0), 6, 0, Math.PI * 2); ctx.fill();

      // Meia-lua matematicamente encostada na linha frontal da grande área!
      const dxArc = B.boxDepth - B.penaltySpotDist;
      const arcRadiusWorld = 7.0;
      const arcR = arcRadiusWorld * sx;
      const arcAngle = Math.acos(Math.min(0.99, dxArc / arcRadiusWorld));
      ctx.beginPath();
      if (dir < 0) ctx.arc(penX, toY(0), arcR, -arcAngle, arcAngle);
      else ctx.arc(penX, toY(0), arcR, Math.PI - arcAngle, Math.PI + arcAngle);
      ctx.stroke();
    });

    // Arcos de escanteio nos 4 cantos
    const cR = 1.6 * sx;
    ctx.beginPath(); ctx.arc(pad, pad, cR, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w - pad, pad, cR, Math.PI / 2, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(w - pad, h - pad, cR, Math.PI, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(pad, h - pad, cR, Math.PI * 1.5, Math.PI * 2); ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  FIBA.buildStadiumScene = function (scene, homeClub) {
    const B = FIBA.FIELD_BOUNDS;
    const group = new THREE.Group();

    // Céu de estádio ao entardecer/noite iluminada
    scene.background = new THREE.Color(0x0d1b34);
    scene.fog = new THREE.FogExp2(0x0d1b34, 0.0042);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x14532d, 0.88);
    group.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.18);
    sun.position.set(28, 46, 32);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 140;
    sun.shadow.camera.left = -52;
    sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    group.add(sun);

    // Gramado oficial 11x11
    const fieldTex = createFieldGrassTexture();
    const totalW = B.halfLength * 2 + 6.0;
    const totalD = B.halfWidth * 2 + 6.0;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 0.92, metalness: 0.02 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 140),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.95 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.03;
    outerGround.receiveShadow = true;
    group.add(outerGround);

    group.userData.floor = floor;
    group.userData.outerGround = outerGround;

    // Gols oficiais FIFA (7.32m x 2.44m)
    group.add(createGoal(-1, false, false, B));
    group.add(createGoal(1, false, false, B));

    // Bandeirinhas de escanteio nos 4 cantos
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const flagClothMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), flagPoleMat);
      pole.position.set(sx * B.halfLength, 0.75, sz * B.halfWidth);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.3), flagClothMat);
      cloth.position.set(sx * B.halfLength + 0.22, 1.32, sz * B.halfWidth);
      group.add(pole, cloth);
    });

    // Placas de publicidade + Arquibancadas do Estádio nas laterais e atrás dos gols
    const arenaCols = getCourtClubColors(homeClub);
    const clubPrimary = new THREE.Color(arenaCols.primary);
    const clubSecondary = new THREE.Color(arenaCols.secondary);
    const adMat = new THREE.MeshStandardMaterial({ color: clubPrimary, roughness: 0.45 });
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    // Placas laterais e de fundo
    const adFar = new THREE.Mesh(new THREE.BoxGeometry(76, 1.1, 0.35), adMat);
    adFar.position.set(0, 0.55, -(B.halfWidth + 3.4));
    group.add(adFar);

    [-1, 1].forEach((side) => {
      const adEnd = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 44), adMat);
      adEnd.position.set(side * (B.halfLength + 3.8), 0.55, 0);
      group.add(adEnd);
    });

    // Arquibancadas de estádio (5 degraus ao fundo e atrás dos dois gols) + torcida animada
    const crowdGroup = new THREE.Group();
    const specGeo = new THREE.BoxGeometry(0.6, 0.9, 0.5);
    for (let row = 0; row < 5; row++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(76, 1.1, 2.0), stepMat);
      step.position.set(0, 1.2 + row * 1.15, -(B.halfWidth + 5.8 + row * 2.0));
      group.add(step);

      for (let x = -35; x <= 35; x += 2.6) {
        const fan = new THREE.Mesh(specGeo, new THREE.MeshStandardMaterial({ color: ((Math.abs(x) + row) % 3 === 0) ? clubSecondary : clubPrimary, roughness: 0.7 }));
        fan.position.set(x, 2.2 + row * 1.15, -(B.halfWidth + 5.8 + row * 2.0));
        fan.userData = { baseY: fan.position.y, phase: x * 0.4 + row };
        crowdGroup.add(fan);
      }
    }

    [-1, 1].forEach((side) => {
      for (let row = 0; row < 5; row++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 46), stepMat);
        step.position.set(side * (B.halfLength + 6.2 + row * 2.0), 1.2 + row * 1.15, 0);
        group.add(step);

        for (let z = -20; z <= 20; z += 2.6) {
          const fan = new THREE.Mesh(specGeo, new THREE.MeshStandardMaterial({ color: ((Math.abs(z) + row) % 3 === 0) ? clubSecondary : clubPrimary, roughness: 0.7 }));
          fan.position.set(side * (B.halfLength + 6.2 + row * 2.0), 2.2 + row * 1.15, z);
          fan.userData = { baseY: fan.position.y, phase: z * 0.4 + row };
          crowdGroup.add(fan);
        }
      }
    });
    group.add(crowdGroup);
    group.userData.crowdGroup = crowdGroup;

    // 4 Torres de refletores nos cantos do estádio
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.5 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 22, 8), towerMat);
      tower.position.set(sx * (B.halfLength + 12), 11, sz * (B.halfWidth + 10));
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.8, 0.6), lampMat);
      head.position.set(sx * (B.halfLength + 11.2), 21.8, sz * (B.halfWidth + 9.2));
      head.lookAt(0, 0, 0);
      group.add(tower, head);
    });

    scene.add(group);
    return group;
  };
})(window);
