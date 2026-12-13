(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  // ============================================================
  // HELPERS DE GEOMETRIA ESCULPIDA LOW-POLY (ESTILO NBU / PS2)
  // ============================================================

  function skinShade(baseColor, mul) {
    return baseColor.clone().multiplyScalar(mul);
  }

  // Esfera facetada low-poly para articulações (ombros, cotovelos, pulsos, quadris, joelhos, tornozelos)
  function createJointSphere(opts, trackGeo) {
    const geom = trackGeo(new THREE.SphereGeometry(opts.radius, opts.wSegs || 8, opts.hSegs || 6));
    const count = geom.attributes.position.count;
    const cols = new Float32Array(count * 3);
    const c = opts.color ? opts.color : new THREE.Color(1, 1, 1);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mesh = new THREE.Mesh(geom, opts.material);
    if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Constrói malha esculpida por anéis (edge-loops) ao longo de uma trajetória 3D (padrão NBU)
  function buildSculptedLoft(cfg, trackGeo) {
    const rings = cfg.rings;
    const radialSegments = cfg.radialSegments || 8;
    const capBottom = !!cfg.capBottom;
    const capTop = !!cfg.capTop;
    const uOffset = cfg.uOffset || 0;
    const uScale = cfg.uScale !== undefined ? cfg.uScale : 1;
    const symmetricDiagonals = cfg.symmetricDiagonals !== false;
    const baseCol = new THREE.Color(cfg.defaultColor || '#ffffff');
    const tmpCol = new THREE.Color();

    const numRings = rings.length;
    const cols = radialSegments + 1;
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    const centers = rings.map((r) => new THREE.Vector3(r.center[0], r.center[1], r.center[2]));
    const tangents = centers.map((_, idx) => {
      const t = new THREE.Vector3();
      if (idx === 0) t.subVectors(centers[1], centers[0]);
      else if (idx === numRings - 1) t.subVectors(centers[numRings - 1], centers[numRings - 2]);
      else t.subVectors(centers[idx + 1], centers[idx - 1]);
      if (t.lengthSq() < 1e-8) t.set(0, 1, 0);
      return t.normalize();
    });

    for (let rIdx = 0; rIdx < numRings; rIdx++) {
      const ring = rings[rIdx];
      const center = centers[rIdx];
      const up = ring.up ? new THREE.Vector3(ring.up[0], ring.up[1], ring.up[2]).normalize() : tangents[rIdx];
      let fwdHint = ring.forward
        ? new THREE.Vector3(ring.forward[0], ring.forward[1], ring.forward[2]).normalize()
        : new THREE.Vector3(0, 0, 1);

      if (Math.abs(up.dot(fwdHint)) > 0.98) {
        fwdHint = new THREE.Vector3(0, 1, 0);
        if (Math.abs(up.dot(fwdHint)) > 0.98) fwdHint = new THREE.Vector3(1, 0, 0);
      }
      const right = new THREE.Vector3().crossVectors(up, fwdHint).normalize();
      const forward = new THREE.Vector3().crossVectors(right, up).normalize();
      const v = ring.vCoord !== undefined ? ring.vCoord : rIdx / Math.max(1, numRings - 1);

      for (let i = 0; i <= radialSegments; i++) {
        const uRaw = i / radialSegments;
        const theta = uRaw * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        let rx = ring.rx;
        let rz = ring.rz;
        let dx = 0, dy = 0, dz = 0;
        let shade = ring.shade !== undefined ? ring.shade : 1.0;

        if (ring.profile) {
          const pr = ring.profile(theta, uRaw, rIdx);
          if (pr) {
            if (pr.rScale !== undefined) { rx *= pr.rScale; rz *= pr.rScale; }
            if (pr.rxScale !== undefined) rx *= pr.rxScale;
            if (pr.rzScale !== undefined) rz *= pr.rzScale;
            if (pr.dx !== undefined) dx += pr.dx;
            if (pr.dy !== undefined) dy += pr.dy;
            if (pr.dz !== undefined) dz += pr.dz;
            if (pr.shade !== undefined) shade *= pr.shade;
          }
        }

        const localX = sinT * rx + dx;
        const localZ = -cosT * rz + dz;
        const pos = new THREE.Vector3()
          .copy(center)
          .addScaledVector(right, localX)
          .addScaledVector(up, dy)
          .addScaledVector(forward, localZ);

        positions.push(pos.x, pos.y, pos.z);
        uvs.push(uOffset + uRaw * uScale, v);

        if (ring.color) {
          const c = ring.color(theta, uRaw, rIdx, pos);
          if (c instanceof THREE.Color) tmpCol.copy(c);
          else if (Array.isArray(c)) tmpCol.setRGB(c[0], c[1], c[2]);
          else tmpCol.set(c);
        } else {
          tmpCol.copy(baseCol);
        }
        tmpCol.multiplyScalar(shade);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    for (let rIdx = 0; rIdx < numRings - 1; rIdx++) {
      for (let i = 0; i < radialSegments; i++) {
        const a = rIdx * cols + i;
        const b = rIdx * cols + (i + 1);
        const c = (rIdx + 1) * cols + i;
        const d = (rIdx + 1) * cols + (i + 1);
        let flip = (rIdx + i) % 2 === 0;
        if (symmetricDiagonals && i >= radialSegments / 2) flip = !flip;
        if (flip) {
          indices.push(a, c, d, a, d, b);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    if (capBottom) {
      const cIdx = positions.length / 3;
      const c0 = centers[0];
      positions.push(c0.x, c0.y, c0.z);
      uvs.push(0.5, 0);
      const botCol = rings[0].color ? new THREE.Color(rings[0].color(0, 0, 0, c0)) : baseCol.clone();
      botCol.multiplyScalar((rings[0].shade !== undefined ? rings[0].shade : 1.0) * 0.88);
      colors.push(botCol.r, botCol.g, botCol.b);
      for (let i = 0; i < radialSegments; i++) {
        indices.push(cIdx, i, i + 1);
      }
    }

    if (capTop) {
      const cIdx = positions.length / 3;
      const last = numRings - 1;
      const c1 = centers[last];
      positions.push(c1.x, c1.y, c1.z);
      uvs.push(0.5, 1);
      const topCol = rings[last].color ? new THREE.Color(rings[last].color(0, 0, last, c1)) : baseCol.clone();
      topCol.multiplyScalar((rings[last].shade !== undefined ? rings[last].shade : 1.0) * 0.95);
      colors.push(topCol.r, topCol.g, topCol.b);
      const baseOff = last * cols;
      for (let i = 0; i < radialSegments; i++) {
        indices.push(cIdx, baseOff + i + 1, baseOff + i);
      }
    }

    const geom = trackGeo(new THREE.BufferGeometry());
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, cfg.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function symmetricRing(y, leftFivePts) {
    const rightFive = leftFivePts.slice().reverse().map((pt) => [-pt[0], pt[1]]);
    const all = leftFivePts.concat(rightFive).map((pt) => [pt[0], y, pt[1]]);
    return { y: y, pts: all };
  }

  // Constrói malha simétrica de 10 vértices por anel (cabeça esculpida estilo NBU)
  function buildExplicitSymmetricMesh(rows, opts, trackGeo) {
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const cols = rows[0].pts.length;

    const pushVert = (p, uv, col) => {
      positions.push(p[0], p[1], p[2]);
      uvs.push(uv[0], uv[1]);
      colors.push(col[0], col[1], col[2]);
    };

    for (let r = 0; r < rows.length - 1; r++) {
      const row0 = rows[r];
      const row1 = rows[r + 1];
      for (let i = 0; i < cols; i++) {
        const j = (i + 1) % cols;
        const p00 = row0.pts[i];
        const p10 = row0.pts[j];
        const p11 = row1.pts[j];
        const p01 = row1.pts[i];
        const base = positions.length / 3;
        pushVert(p00, opts.uvFn(p00, r, i, i), opts.colorFn(p00, r, i));
        pushVert(p10, opts.uvFn(p10, r, j, i), opts.colorFn(p10, r, j));
        pushVert(p11, opts.uvFn(p11, r + 1, j, i), opts.colorFn(p11, r + 1, j));
        pushVert(p01, opts.uvFn(p01, r + 1, i, i), opts.colorFn(p01, r + 1, i));
        const mirror = i >= cols / 2;
        if (!mirror) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      }
    }

    if (opts.capBottom) {
      const row0 = rows[0];
      const center = [0, row0.y, 0];
      for (let i = 0; i < cols; i++) {
        const j = (i + 1) % cols;
        const base = positions.length / 3;
        const c = opts.colorFn(center, 0, i);
        pushVert(center, [0.05, 0.5], c);
        pushVert(row0.pts[j], [0.05, 0.5], c);
        pushVert(row0.pts[i], [0.05, 0.5], c);
        indices.push(base, base + 1, base + 2);
      }
    }

    if (opts.capTop) {
      const rowTop = rows[rows.length - 1];
      const center = [0, rowTop.y + 0.016, -0.008];
      for (let i = 0; i < cols; i++) {
        const j = (i + 1) % cols;
        const base = positions.length / 3;
        const c = opts.colorFn(center, rows.length - 1, i);
        pushVert(center, [0.05, 0.5], c);
        pushVert(rowTop.pts[i], [0.05, 0.5], c);
        pushVert(rowTop.pts[j], [0.05, 0.5], c);
        indices.push(base, base + 1, base + 2);
      }
    }

    const geom = trackGeo(new THREE.BufferGeometry());
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, opts.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Constrói tronco atlético esculpido (10 vértices por anel) com UV cilíndrico contínuo (frente em u=0.25, costas em u=0.75)
  function buildSculptedTorsoMesh(rows, torsoMat, trackGeo) {
    // 0..4 (+X frente -> costas), 5..9 (-X costas -> frente)
    const colU = [0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90, 1.00, 0.10, 0.20];
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    const pushV = (p, u, v, shade) => {
      positions.push(p[0], p[1], p[2]);
      uvs.push(u, v);
      colors.push(shade, shade, shade);
    };

    for (let r = 0; r < rows.length - 1; r++) {
      const r0 = rows[r];
      const r1 = rows[r + 1];
      for (let i = 0; i < 10; i++) {
        const j = (i + 1) % 10;
        let u0 = colU[i];
        let u1 = colU[j];
        if (i === 7 && j === 8) u0 = 0.00; // costura escondida sob o braço esquerdo (-X)

        const base = positions.length / 3;
        pushV(r0.pts[i], u0, r0.v, r0.shade);
        pushV(r0.pts[j], u1, r0.v, r0.shade);
        pushV(r1.pts[j], u1, r1.v, r1.shade);
        pushV(r1.pts[i], u0, r1.v, r1.shade);

        const mirror = i >= 5;
        if (!mirror) indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      }
    }

    const geom = trackGeo(new THREE.BufferGeometry());
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, torsoMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ============================================================
  // TEXTURAS PROCEDURAIS (FACE + CAMISA UNIFICADA 1024x512)
  // ============================================================

  function createFaceTexture(skinHex, expression) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 512, 512);

    // Sombreamento sutil das bochechas e olhos
    ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
    ctx.fillRect(96, 175, 118, 44);
    ctx.fillRect(298, 175, 118, 44);

    // Olhos (alinhados ao mapeamento frontal da cabeça esculpida)
    function drawEye(cx, cy) {
      if (expression === 'esforco') {
        ctx.strokeStyle = '#141212';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx - 32, cy - 4);
        ctx.lineTo(cx + 32, cy + 4);
        ctx.stroke();
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 32, expression === 'intenso' ? 15 : 19, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#19191b';
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 4, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#191414';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 11);
      ctx.lineTo(cx + 34, cy - 11);
      ctx.stroke();
    }

    drawEye(172, 224);
    drawEye(340, 224);

    // Boca
    ctx.strokeStyle = '#2a1614';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    if (expression === 'comemoracao') {
      ctx.fillStyle = '#5c1418';
      ctx.beginPath();
      ctx.arc(256, 344, 50, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(212, 344, 88, 15);
      ctx.stroke();
    } else if (expression === 'intenso') {
      ctx.fillStyle = '#5c1418';
      ctx.fillRect(206, 338, 100, 30);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(210, 342, 92, 11);
      ctx.fillRect(210, 356, 92, 9);
      ctx.strokeRect(206, 338, 100, 30);
    } else if (expression === 'esforco') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(212, 344, 88, 18);
      ctx.strokeRect(212, 344, 88, 18);
    } else {
      ctx.beginPath();
      ctx.moveTo(214, 352);
      ctx.quadraticCurveTo(256, 360, 298, 350);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // Gera textura unificada 1024x512 para o tronco esculpido (Frente centrada em x=256, Costas centrada em x=768)
  function createUnifiedJerseyTexture(kit, playerName, playerNumber, clubAbbr) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    const c1 = kit.shirtPrimary || '#1d4ed8';
    const c2 = kit.shirtSecondary || '#ffffff';
    const c3 = kit.accent || '#111114';
    const pat = kit.pattern || 'solid';

    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 1024, 512);

    if (pat === 'vstripes') {
      ctx.fillStyle = c2;
      const stripeW = 56;
      for (let x = 28; x < 1024; x += stripeW * 2) {
        ctx.fillRect(x, 0, stripeW, 512);
      }
    } else if (pat === 'hstripes') {
      ctx.fillStyle = c2;
      const stripeH = 64;
      for (let y = 32; y < 512; y += stripeH * 2) {
        ctx.fillRect(0, y, 1024, stripeH);
      }
    } else if (pat === 'sash') {
      ctx.fillStyle = c2;
      // Faixa diagonal frente (0..512)
      ctx.beginPath();
      ctx.moveTo(40, 0); ctx.lineTo(170, 0); ctx.lineTo(480, 512); ctx.lineTo(350, 512);
      ctx.closePath();
      ctx.fill();
      // Faixa diagonal costas (512..1024)
      ctx.beginPath();
      ctx.moveTo(984, 0); ctx.lineTo(854, 0); ctx.lineTo(544, 512); ctx.lineTo(674, 512);
      ctx.closePath();
      ctx.fill();
    } else if (pat === 'tricolor') {
      ctx.fillStyle = c2;
      for (let x = 0; x < 1024; x += 128) ctx.fillRect(x, 0, 50, 512);
      ctx.fillStyle = c3;
      for (let x = 50; x < 1024; x += 128) ctx.fillRect(x, 0, 20, 512);
    } else if (pat === 'chestband') {
      ctx.fillStyle = c2;
      ctx.fillRect(0, 155, 1024, 110);
      if (kit.accent) {
        ctx.fillStyle = c3;
        ctx.fillRect(0, 145, 1024, 14);
        ctx.fillRect(0, 261, 1024, 14);
      }
    }

    // Frisos laterais esportivos nas costuras (x=0, x=512, x=1024)
    ctx.fillStyle = c2;
    ctx.fillRect(0, 0, 18, 512);
    ctx.fillRect(496, 0, 32, 512);
    ctx.fillRect(1006, 0, 18, 512);

    // Gola V contrastante no topo da frente (x=256) e gola redonda nas costas (x=768)
    ctx.fillStyle = c2;
    ctx.beginPath();
    ctx.moveTo(188, 0); ctx.lineTo(324, 0); ctx.lineTo(256, 68);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(700, 0); ctx.lineTo(836, 0); ctx.lineTo(768, 32);
    ctx.closePath();
    ctx.fill();

    // Sombreamento sutil de tecido
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.20)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    const numColor = kit.numberColor || '#ffffff';

    // FRENTE (centrada em x = 256): Escudo no peito esquerdo + Número frontal
    ctx.save();
    ctx.translate(332, 134);
    ctx.fillStyle = c2;
    ctx.strokeStyle = numColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-30, -28); ctx.lineTo(30, -28); ctx.lineTo(30, 5); ctx.lineTo(0, 36); ctx.lineTo(-30, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c1;
    ctx.font = '900 19px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((clubAbbr || 'FIB').slice(0, 3), 0, 0);
    ctx.restore();

    ctx.font = '900 84px "Segoe UI", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(String(playerNumber), 192, 194);
    ctx.fillStyle = numColor;
    ctx.fillText(String(playerNumber), 192, 194);

    // COSTAS (centradas em x = 768): Nome do jogador + Número grande
    const displayName = (playerName || 'ATLETA').toUpperCase().slice(0, 14);
    ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(displayName, 768, 118);
    ctx.fillStyle = numColor;
    ctx.fillText(displayName, 768, 118);

    ctx.font = '900 205px "Segoe UI", Impact, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(String(playerNumber), 768, 294);
    ctx.fillStyle = numColor;
    ctx.fillText(String(playerNumber), 768, 294);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }

  // Cria bola de futsal/futebol 3D
  function createFutsalBall() {
    const group = new THREE.Group();
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#0f172a';
    for (let y = 24; y < 256; y += 64) {
      for (let x = 24; x < 512; x += 64) {
        const offset = (Math.floor(y / 64) % 2) * 32;
        ctx.beginPath();
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2 - Math.PI / 2;
          const px = x + offset + Math.cos(ang) * 16;
          const py = y + Math.sin(ang) * 16;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 8;

    const geo = new THREE.IcosahedronGeometry(0.115, 2);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }

  // Constrói chuteira/tênis esculpido low-poly (perfil anatômico estilo NBU, zero bloco quadrado!)
  function buildSculptedCleat(sideSign, upperMat, soleMat, trimMat, trackGeo) {
    const group = new THREE.Group();
    group.rotation.y = sideSign * 0.06;

    const profile = [
      [0.0, 0.168, 'toe'],
      [0.042, 0.146, 'toe'],
      [0.052, 0.090, 'ball'],
      [0.045, 0.020, 'arch'],
      [0.043, -0.055, 'heel'],
      [0.0, -0.088, 'heel'],
      [-0.043, -0.055, 'heel'],
      [-0.045, 0.020, 'arch'],
      [-0.052, 0.090, 'ball'],
      [-0.042, 0.146, 'toe']
    ];
    const N = profile.length;

    const buildBand = (rBot, rTop, mat, capTop, capBot) => {
      const pos = [];
      const idx = [];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const base = pos.length / 3;
        pos.push(...rBot[i], ...rBot[j], ...rTop[j], ...rTop[i]);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      if (capBot) {
        const cIdx = pos.length / 3;
        pos.push(0, 0.0, 0.03);
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N;
          const b = pos.length / 3;
          pos.push(...rBot[j], ...rBot[i]);
          idx.push(cIdx, b, b + 1);
        }
      }
      if (capTop) {
        const cIdx = pos.length / 3;
        pos.push(0, 0.082, 0.015);
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N;
          const b = pos.length / 3;
          pos.push(...rTop[i], ...rTop[j]);
          idx.push(cIdx, b, b + 1);
        }
      }
      const g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const sole0 = profile.map(([x, z, k]) => [x, k === 'arch' ? 0.007 : 0.0, z]);
    const sole1 = profile.map(([x, z, k]) => [x * 1.02, k === 'toe' ? 0.022 : k === 'heel' ? 0.024 : 0.019, z]);
    const mid2 = profile.map(([x, z, k]) => [
      x * (k === 'toe' ? 0.90 : 0.94),
      k === 'toe' ? 0.044 : k === 'ball' ? 0.056 : k === 'heel' ? 0.068 : 0.060,
      z * 0.96
    ]);
    const top3 = profile.map(([x, z, k]) => [
      x * (k === 'toe' ? 0.62 : 0.80),
      k === 'toe' ? 0.052 : k === 'ball' ? 0.072 : k === 'heel' ? 0.086 : 0.078,
      k === 'toe' ? z * 0.72 : z * 0.88
    ]);

    group.add(buildBand(sole0, sole1, soleMat, false, true));
    group.add(buildBand(sole1, mid2, upperMat, false, false));
    group.add(buildBand(mid2, top3, upperMat, true, false));

    // Cadarço / detalhe superior contrastante
    const tongue = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.032, 0.055, 6)), trimMat);
    tongue.rotation.x = 0.55;
    tongue.position.set(0, 0.074, 0.052);
    group.add(tongue);

    return group;
  }

  // Constrói touca de cabelo anatômica colada por fora do crânio (padrão NBU — zero clipping!)
  function buildHairCapFromRings(hairRows, topPeak, mat, trackGeo, opts) {
    const o = opts || {};
    const skipFrontRows = o.skipFrontRows !== undefined ? o.skipFrontRows : 2;
    const includeSideburns = o.includeSideburns !== false;
    const hPos = [];
    const hIdx = [];

    const pushHQuad = (a, b, c, d, mirror) => {
      const base = hPos.length / 3;
      hPos.push(...a, ...b, ...c, ...d);
      if (!mirror) hIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else hIdx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    };

    for (let r = 0; r < hairRows.length - 1; r++) {
      const r0 = hairRows[r].pts;
      const r1 = hairRows[r + 1].pts;
      for (let i = 0; i < 10; i++) {
        // Deixa aberta apenas a janela frontal do rosto nos anéis abaixo da testa
        if (r < skipFrontRows && (i === 9 || i === 0 || i === 8)) continue;
        if (r === 0 && skipFrontRows >= 2 && (i === 1 || i === 7)) continue;
        const j = (i + 1) % 10;
        pushHQuad(r0[i], r0[j], r1[j], r1[i], i >= 5);
      }
    }

    const rTop = hairRows[hairRows.length - 1].pts;
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      const base = hPos.length / 3;
      hPos.push(...topPeak, ...rTop[i], ...rTop[j]);
      hIdx.push(base, base + 1, base + 2);
    }

    if (includeSideburns) {
      [-1, 1].forEach((s) => {
        const sb0 = [s * 0.082, 0.188, 0.038];
        const sb1 = [s * 0.084, 0.188, 0.016];
        const sb2 = [s * 0.083, 0.128, 0.018];
        const sb3 = [s * 0.081, 0.136, 0.032];
        if (s === 1) pushHQuad(sb0, sb1, sb2, sb3, false);
        else pushHQuad(sb1, sb0, sb3, sb2, false);
      });
    }

    const geom = trackGeo(new THREE.BufferGeometry());
    geom.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
    geom.setIndex(hIdx);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Anéis base calibrados rente ao crânio (+0.003..+0.006 fora — sem folga excessiva e sem clipping)
  function baseHairSkullRows(extraVol) {
    const v = extraVol || 0;
    return [
      // Row 0: Base da nuca
      symmetricRing(0.098, [
        [0.072 + v, 0.030], [0.079 + v, 0.012], [0.083 + v, -0.016], [0.079 + v, -0.090], [0.032 + v, -0.107 - v]
      ]),
      // Row 1: Altura das orelhas / occipital
      symmetricRing(0.148, [
        [0.072 + v, 0.040], [0.082 + v, 0.022], [0.086 + v, -0.010], [0.084 + v, -0.098 - v], [0.034 + v, -0.111 - v]
      ]),
      // Row 2: Linha da testa (hairline)
      symmetricRing(0.192, [
        [0.050 + v, 0.092 + v], [0.076 + v, 0.056 + v], [0.085 + v, 0.008], [0.081 + v, -0.093 - v], [0.033 + v, -0.107 - v]
      ]),
      // Row 3: Coroa superior (rente ao topo do crânio y=0.226)
      symmetricRing(0.232 + v * 0.5, [
        [0.043 + v, 0.064 + v], [0.066 + v, 0.018], [0.066 + v, -0.032], [0.060 + v, -0.075 - v], [0.026 + v, -0.085 - v]
      ])
    ];
  }

  // Constrói qualquer um dos 12 estilos de cabelo esculpidos low-poly
  function buildSculptedHair(hairStyle, hairMat, buzzMat, bandMat, trackGeo) {
    const hairGroup = new THREE.Group();

    if (hairStyle === 'bald') {
      // Careca limpo (crânio esculpido liso sem malha de cabelo)
      return hairGroup;
    }

    if (hairStyle === 'buzz') {
      // Raspado bem rente e semitransparente (sombra de cabelo raspado na máquina!)
      const rows = baseHairSkullRows(-0.001);
      const buzzCap = buildHairCapFromRings(rows, [0, 0.246, -0.008], buzzMat, trackGeo, { includeSideburns: true });
      buzzCap.castShadow = false;
      hairGroup.add(buzzCap);
    } else if (hairStyle === 'hitop') {
      // Hi-Top Fade (corte social de exército): laterais raspadas (sem laterais) e topo reto mais baixo e sólido!
      const topRings = [
        { center: [0, 0.202, -0.004], rx: 0.072, rz: 0.088, shade: 0.90 },
        { center: [0, 0.236, -0.002], rx: 0.076, rz: 0.092, shade: 1.02 },
        { center: [0, 0.266, 0.000], rx: 0.073, rz: 0.088, shade: 1.08 }
      ];
      hairGroup.add(buildSculptedLoft({ rings: topRings, radialSegments: 10, capBottom: false, capTop: true, material: hairMat }, trackGeo));
    } else if (hairStyle === 'mohawk') {
      // Moicano clássico (silhueta original que ficou perfeita, ajustada na nuca)
      const rings = [
        { center: [0, 0.198, 0.058], rx: 0.022, rz: 0.028, shade: 0.95 },
        { center: [0, 0.248, 0.020], rx: 0.030, rz: 0.072, shade: 1.05 },
        { center: [0, 0.260, -0.025], rx: 0.026, rz: 0.068, shade: 1.02 },
        { center: [0, 0.178, -0.104], rx: 0.020, rz: 0.032, shade: 0.88 }
      ];
      hairGroup.add(buildSculptedLoft({ rings: rings, radialSegments: 6, capBottom: true, capTop: true, material: hairMat }, trackGeo));
    } else if (hairStyle === 'pompadour') {
      // Topete clássico anterior (dome + quiff facetados) + cobertura limpa atrás na nuca!
      const rows = baseHairSkullRows(0.0);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.245, -0.008], hairMat, trackGeo, { includeSideburns: true }));
      const dome = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.088, 1)), hairMat);
      dome.scale.set(0.92, 0.64, 1.16);
      dome.position.set(0, 0.218, -0.005);
      const quiff = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.060, 0)), hairMat);
      quiff.scale.set(1.10, 0.68, 1.32);
      quiff.position.set(0, 0.246, 0.048);
      quiff.rotation.x = -0.22;
      hairGroup.add(dome, quiff);
    } else if (hairStyle === 'asadelta') {
      // 1. Asadelta clássico anos 90: divisão central ao meio com duas franjas curvadas formando o "M" na testa + nuca em camadas!
      const rows = baseHairSkullRows(0.002);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.249, -0.008], hairMat, trackGeo, { includeSideburns: true }));
      // Duas mechas frontais divididas ao meio (formato "M" estilo McDonald's caindo para os lados da testa)
      [-1, 1].forEach((s) => {
        const archRings = [
          { center: [s * 0.012, 0.242, 0.010], rx: 0.014, rz: 0.022, shade: 0.96 },
          { center: [s * 0.036, 0.256, 0.064], rx: 0.028, rz: 0.032, shade: 1.08 },
          { center: [s * 0.066, 0.228, 0.092], rx: 0.028, rz: 0.026, shade: 1.04 },
          { center: [s * 0.086, 0.184, 0.072], rx: 0.022, rz: 0.022, shade: 0.96 },
          { center: [s * 0.090, 0.148, 0.042], rx: 0.014, rz: 0.016, shade: 0.88 }
        ];
        hairGroup.add(buildSculptedLoft({ rings: archRings, radialSegments: 6, capBottom: true, capTop: true, material: hairMat }, trackGeo));
      });
      // Camada traseira com leve volume nas laterais/nuca
      const wingRows = [
        symmetricRing(0.060, [[0.052, -0.028], [0.090, -0.036], [0.104, -0.060], [0.086, -0.114], [0.036, -0.124]]),
        symmetricRing(0.108, [[0.065, -0.010], [0.094, -0.016], [0.102, -0.048], [0.086, -0.108], [0.036, -0.118]]),
        symmetricRing(0.158, [[0.072, 0.016], [0.086, 0.006], [0.090, -0.028], [0.082, -0.100], [0.034, -0.110]])
      ];
      hairGroup.add(buildHairCapFromRings(wingRows, [0, 0.165, -0.056], hairMat, trackGeo, { includeSideburns: false, skipFrontRows: 3 }));
    } else if (hairStyle === 'ponytail') {
      // 2. Rabo de Cavalo: cabelo puxado rente + elástico + rabo curvado caindo na nuca
      const rows = baseHairSkullRows(0.001);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.250, -0.008], hairMat, trackGeo, { includeSideburns: true }));
      const tie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.008, 6, 10)), bandMat);
      tie.position.set(0, 0.155, -0.110);
      tie.rotation.x = 0.25;
      hairGroup.add(tie);
      const tailRings = [
        { center: [0, 0.155, -0.108], rx: 0.024, rz: 0.024, shade: 0.96 },
        { center: [0, 0.135, -0.142], rx: 0.035, rz: 0.033, shade: 1.05 },
        { center: [0, 0.068, -0.158], rx: 0.038, rz: 0.035, shade: 1.02 },
        { center: [0, -0.008, -0.146], rx: 0.026, rz: 0.024, shade: 0.92 },
        { center: [0, -0.050, -0.132], rx: 0.011, rz: 0.011, shade: 0.85 }
      ];
      hairGroup.add(buildSculptedLoft({ rings: tailRings, radialSegments: 7, capBottom: true, capTop: true, material: hairMat }, trackGeo));
    } else if (hairStyle === 'medium_band') {
      // 3. Cabelo Médio com Faixa esportiva
      const rows = baseHairSkullRows(0.007);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.262, -0.006], hairMat, trackGeo, { includeSideburns: true }));
      const midBackRings = [
        { center: [0, 0.070, -0.068], rx: 0.092, rz: 0.058, shade: 0.88 },
        { center: [0, 0.126, -0.062], rx: 0.098, rz: 0.064, shade: 0.98 },
        { center: [0, 0.184, -0.048], rx: 0.090, rz: 0.062, shade: 1.04 }
      ];
      hairGroup.add(buildSculptedLoft({ rings: midBackRings, radialSegments: 8, capBottom: true, capTop: false, material: hairMat }, trackGeo));
      const bandRings = [
        { center: [0, 0.175, -0.005], rx: 0.104, rz: 0.124, shade: 0.96 },
        { center: [0, 0.202, -0.005], rx: 0.103, rz: 0.122, shade: 1.05 }
      ];
      hairGroup.add(buildSculptedLoft({ rings: bandRings, radialSegments: 14, capBottom: false, capTop: false, material: bandMat }, trackGeo));
    } else if (hairStyle === 'nago') {
      // 4. Tranças Nagô (Cornrows): base rente + 7 fileiras de tranças esculpidas da testa até a nuca
      const rows = baseHairSkullRows(-0.001);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.245, -0.008], hairMat, trackGeo, { includeSideburns: false }));
      const lanes = [-0.056, -0.037, -0.018, 0, 0.018, 0.037, 0.056];
      lanes.forEach((lx) => {
        const edgeDrop = Math.abs(lx) * 0.42;
        const rB = 0.0105;
        const braidRings = [
          { center: [lx * 0.82, 0.194 - edgeDrop * 0.6, 0.088 - Math.abs(lx) * 0.35], rx: rB * 0.8, rz: rB * 0.8, shade: 0.95 },
          { center: [lx * 0.95, 0.240 - edgeDrop * 0.8, 0.044], rx: rB, rz: rB, shade: 1.06 },
          { center: [lx * 1.00, 0.251 - edgeDrop, -0.014], rx: rB, rz: rB, shade: 1.08 },
          { center: [lx * 0.96, 0.224 - edgeDrop * 0.7, -0.084], rx: rB, rz: rB, shade: 0.98 },
          { center: [lx * 0.88, 0.156 - edgeDrop * 0.3, -0.112], rx: rB * 0.95, rz: rB * 0.95, shade: 0.90 },
          { center: [lx * 0.76, 0.096, -0.107], rx: rB * 0.75, rz: rB * 0.75, shade: 0.84 }
        ];
        hairGroup.add(buildSculptedLoft({ rings: braidRings, radialSegments: 5, capBottom: true, capTop: true, material: hairMat }, trackGeo));
      });
    } else if (hairStyle === 'box_braids') {
      // 5. Tranças Africanas Compridas: touca ajustada + 11 tranças caindo até os ombros
      const rows = baseHairSkullRows(0.002);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.252, -0.008], hairMat, trackGeo, { includeSideburns: false }));
      const angles = [-2.55, -2.20, -1.85, -1.48, -1.10, Math.PI, 1.10, 1.48, 1.85, 2.20, 2.55];
      angles.forEach((ang, idx) => {
        const sx = Math.sin(ang);
        const cz = Math.cos(ang);
        const lenDrop = (idx % 2 === 0) ? -0.072 : -0.044;
        const rS = 0.0135;
        const strandRings = [
          { center: [sx * 0.050, 0.240, cz * 0.060 - 0.010], rx: rS * 0.85, rz: rS * 0.85, shade: 1.05 },
          { center: [sx * 0.089, 0.192, cz * 0.100 - 0.012], rx: rS, rz: rS, shade: 1.02 },
          { center: [sx * 0.102, 0.110, cz * 0.112 - 0.015], rx: rS, rz: rS, shade: 0.95 },
          { center: [sx * 0.110, 0.025, cz * 0.118 - 0.018], rx: rS * 0.95, rz: rS * 0.95, shade: 0.90 },
          { center: [sx * 0.115, lenDrop, cz * 0.120 - 0.020], rx: rS * 0.72, rz: rS * 0.72, shade: 0.84 }
        ];
        hairGroup.add(buildSculptedLoft({ rings: strandRings, radialSegments: 5, capBottom: true, capTop: true, material: hairMat }, trackGeo));
      });
    } else if (hairStyle === 'long_shoulder') {
      // 6. Cabelo Comprido até os Ombros: caimento ajustado nas laterais e costas
      const rows = baseHairSkullRows(0.004);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.256, -0.006], hairMat, trackGeo, { includeSideburns: true }));
      const drapeRows = [
        symmetricRing(-0.042, [[0.064, -0.012], [0.108, -0.020], [0.124, -0.054], [0.102, -0.120], [0.042, -0.130]]),
        symmetricRing(0.026, [[0.068, -0.004], [0.100, -0.012], [0.110, -0.046], [0.094, -0.115], [0.038, -0.125]]),
        symmetricRing(0.105, [[0.072, 0.014], [0.092, 0.004], [0.096, -0.030], [0.088, -0.106], [0.036, -0.116]]),
        symmetricRing(0.175, [[0.068, 0.030], [0.085, 0.018], [0.089, -0.015], [0.084, -0.099], [0.034, -0.110]])
      ];
      hairGroup.add(buildHairCapFromRings(drapeRows, [0, 0.184, -0.048], hairMat, trackGeo, { includeSideburns: false, skipFrontRows: 4 }));
    } else {
      // Curto Clássico (ajustado rente ao crânio com volume natural e costeletas limpas!)
      const rows = baseHairSkullRows(0.003);
      hairGroup.add(buildHairCapFromRings(rows, [0, 0.253, -0.008], hairMat, trackGeo, { includeSideburns: true }));
    }

    hairGroup.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    return hairGroup;
  }

  // ============================================================
  // CONSTRUTOR PRINCIPAL DO JOGADOR 3D (LOW-POLY ESCULPIDO NBU)
  // ============================================================

  FIBA.buildPlayerModel = function (options) {
    const player = options.player;
    const kit = options.kit;
    const clubAbbr = options.clubAbbr || 'FIB';
    const isGK = Boolean(options.isGK);
    const expression = options.expression || 'focado';
    const wireframe = Boolean(options.wireframe);

    const texturesToDispose = [];
    const geometriesToDispose = [];
    const materialsToDispose = [];

    const trackGeo = (g) => { geometriesToDispose.push(g); return g; };
    const trackMat = (m) => { materialsToDispose.push(m); return m; };
    const trackTex = (t) => { texturesToDispose.push(t); return t; };

    const skinHex = player.skinTone || '#b6784b';
    const skinBase = new THREE.Color(skinHex);
    const hairHex = player.hairColor || '#181617';
    const hairStyle = player.hairStyle || 'short';

    const makeFlatMat = (hex, opts) => trackMat(new THREE.MeshStandardMaterial(Object.assign({
      color: hex,
      roughness: 0.64,
      metalness: 0.04,
      flatShading: true,
      wireframe: wireframe
    }, opts || {})));

    const skinMat = trackMat(new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.58,
      metalness: 0.04,
      flatShading: true,
      wireframe: wireframe
    }));

    const hairMat = makeFlatMat(hairHex, { roughness: 0.78 });
    const browMat = makeFlatMat(hairHex, { roughness: 0.80 });
    const shortsMat = makeFlatMat(kit.shortsPrimary || '#111114', { roughness: 0.72, vertexColors: true });
    const shortsTrimMat = makeFlatMat(kit.shortsTrim || '#ffffff', { roughness: 0.65 });
    const socksMat = makeFlatMat(kit.socksPrimary || '#ffffff', { roughness: 0.74, vertexColors: true });
    const shoeUpperMat = makeFlatMat(kit.shirtSecondary === '#ffffff' ? kit.shirtPrimary : kit.shirtSecondary, { roughness: 0.48 });
    const shoeSoleMat = makeFlatMat('#c48b45', { roughness: 0.75 });
    const sleeveColor = kit.pattern === 'sleeves' ? kit.shirtSecondary : kit.shirtPrimary;
    const sleeveMat = makeFlatMat(sleeveColor, { roughness: 0.66, vertexColors: true });
    const gloveMat = makeFlatMat(kit.glovesColor || '#f8fafc', { roughness: 0.50 });
    const glovePalmMat = makeFlatMat('#111827', { roughness: 0.80 });

    // Textura unificada da camisa (frente + costas contínuas no tronco esculpido)
    const jerseyTex = trackTex(createUnifiedJerseyTexture(kit, player.name, player.number, clubAbbr));
    const jerseyMat = trackMat(new THREE.MeshStandardMaterial({
      map: jerseyTex,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
      flatShading: true,
      wireframe: wireframe
    }));

    // Textura facial aplicada aos planos frontais da cabeça esculpida
    const faceTex = trackTex(createFaceTexture(skinHex, expression));
    const faceMat = trackMat(new THREE.MeshStandardMaterial({
      map: faceTex,
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.03,
      flatShading: true,
      wireframe: wireframe
    }));

    // Raiz do jogador + Rig compatível 100% com FIBA.applyAnimationPose
    const root = new THREE.Group();
    const rig = {};

    // 1. PELVE ESCULPIDA EM V (estilo NBU action-figure — sem frestas ao dobrar pernas!)
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.94, 0);
    root.add(pelvis);
    rig.pelvis = pelvis;

    const pelvisRings = [
      { center: [0, -0.155, 0.004], rx: 0.054, rz: 0.088, shade: 0.82 },
      { center: [0, -0.085, 0.006], rx: 0.118, rz: 0.114, shade: 0.91 },
      { center: [0, 0.000, 0.004], rx: 0.172, rz: 0.122, shade: 0.98 },
      { center: [0, 0.072, 0.000], rx: 0.162, rz: 0.114, shade: 1.02 }
    ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => [1, 1, 1] }));
    pelvis.add(buildSculptedLoft({ rings: pelvisRings, radialSegments: 10, capBottom: true, capTop: true, material: shortsMat }, trackGeo));

    // Cós contrastante da cintura
    const waistRing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.166, 0.170, 0.028, 10)), shortsTrimMat);
    waistRing.scale.set(1.0, 1.0, 0.72);
    waistRing.position.set(0, 0.068, 0.002);
    pelvis.add(waistRing);

    // 2. TRONCO ATLÉTICO ESCULPIDO (V-taper peitoral -> cintura, 10 vértices por anel)
    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0);
    pelvis.add(torso);
    rig.torso = torso;

    const torsoRows = [
      Object.assign(symmetricRing(0.000, [[0.046, 0.106], [0.116, 0.084], [0.158, 0.002], [0.114, -0.084], [0.045, -0.104]]), { v: 0.00, shade: 0.88 }),
      Object.assign(symmetricRing(0.110, [[0.050, 0.114], [0.128, 0.092], [0.172, 0.004], [0.124, -0.090], [0.048, -0.110]]), { v: 0.22, shade: 0.94 }),
      Object.assign(symmetricRing(0.245, [[0.054, 0.124], [0.140, 0.102], [0.190, 0.005], [0.136, -0.096], [0.052, -0.116]]), { v: 0.50, shade: 1.02 }),
      Object.assign(symmetricRing(0.375, [[0.058, 0.136], [0.152, 0.108], [0.206, 0.006], [0.148, -0.102], [0.056, -0.122]]), { v: 0.75, shade: 1.06 }),
      Object.assign(symmetricRing(0.475, [[0.048, 0.104], [0.132, 0.078], [0.180, -0.002], [0.128, -0.078], [0.048, -0.096]]), { v: 0.92, shade: 1.02 }),
      Object.assign(symmetricRing(0.520, [[0.022, 0.052], [0.048, 0.036], [0.058, -0.004], [0.048, -0.042], [0.022, -0.052]]), { v: 1.00, shade: 0.95 })
    ];
    torso.add(buildSculptedTorsoMesh(torsoRows, jerseyMat, trackGeo));

    // Pescoço esculpido
    const neckRings = [
      { center: [0, 0.495, 0.000], rx: 0.068, rz: 0.064, shade: 0.96 },
      { center: [0, 0.545, 0.004], rx: 0.059, rz: 0.058, shade: 0.92 },
      { center: [0, 0.595, 0.008], rx: 0.055, rz: 0.056, shade: 0.80 }
    ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => skinShade(skinBase, 1.0) }));
    torso.add(buildSculptedLoft({ rings: neckRings, radialSegments: 8, material: skinMat }, trackGeo));

    // 3. CABEÇA ESCULPIDA (EXATA GEOMETRIA ORGÂNICA DO NBU: 8 anéis simétricos + nariz 3D + sobrancelhas 3D + orelhas)
    const head = new THREE.Group();
    head.position.set(0, 0.578, 0.010);
    torso.add(head);
    rig.head = head;

    const headRows = [
      symmetricRing(0.000, [[0.018, 0.062], [0.038, 0.038], [0.054, -0.002], [0.051, -0.058], [0.024, -0.075]]),
      symmetricRing(0.020, [[0.022, 0.086], [0.048, 0.052], [0.064, 0.002], [0.061, -0.066], [0.027, -0.086]]),
      symmetricRing(0.054, [[0.027, 0.090], [0.059, 0.060], [0.073, 0.005], [0.070, -0.077], [0.029, -0.095]]),
      symmetricRing(0.094, [[0.029, 0.092], [0.066, 0.073], [0.081, 0.010], [0.077, -0.086], [0.031, -0.102]]),
      symmetricRing(0.126, [[0.038, 0.088], [0.065, 0.071], [0.081, 0.019], [0.080, -0.093], [0.032, -0.106]]),
      symmetricRing(0.154, [[0.046, 0.093], [0.072, 0.062], [0.082, 0.022], [0.080, -0.094], [0.032, -0.106]]),
      symmetricRing(0.194, [[0.048, 0.088], [0.072, 0.053], [0.080, 0.007], [0.075, -0.088], [0.030, -0.099]]),
      symmetricRing(0.226, [[0.040, 0.058], [0.061, 0.014], [0.061, -0.033], [0.055, -0.070], [0.024, -0.079]])
    ];
    head.add(buildExplicitSymmetricMesh(headRows, {
      uvFn: (p, _r, _col, quadIdx) => {
        const isFrontFaceQuad = quadIdx === 8 || quadIdx === 9 || quadIdx === 0;
        if (isFrontFaceQuad) {
          const u = THREE.MathUtils.clamp(0.5 + p[0] / 0.175, 0.02, 0.98);
          const v = THREE.MathUtils.clamp(p[1] / 0.200, 0.02, 0.98);
          return [u, v];
        }
        return [0.03, 0.50];
      },
      colorFn: (_p, r, i) => {
        let shade = 1.0;
        if (r === 0) shade = 0.78;
        else if (r === 1 && (i === 0 || i === 9)) shade = 1.03;
        else if ((r === 1 || r === 2) && (i === 1 || i === 2 || i === 7 || i === 8)) shade = 0.90;
        else if (r === 3 && (i === 1 || i === 8)) shade = 1.04;
        return [shade, shade, shade];
      },
      capBottom: true,
      capTop: true,
      material: faceMat
    }, trackGeo));

    // Nariz 3D prismático
    const nosePos = [], noseCol = [], noseIdx = [];
    const addNTri = (a, b, c, sm) => {
      const base = nosePos.length / 3;
      nosePos.push(...a, ...b, ...c);
      const col = skinShade(skinBase, sm);
      noseCol.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
      noseIdx.push(base, base + 1, base + 2);
    };
    const addNQuad = (a, b, c, d, sm) => { addNTri(a, b, c, sm); addNTri(a, c, d, sm); };
    const nTopL = [0.006, 0.148, 0.097], nTopR = [-0.006, 0.148, 0.097];
    const nTipL = [0.011, 0.093, 0.114], nTipR = [-0.011, 0.093, 0.114];
    const nBaseL = [0.013, 0.083, 0.094], nBaseR = [-0.013, 0.083, 0.094];
    const nWingL = [0.018, 0.092, 0.090], nWingR = [-0.018, 0.092, 0.090];
    const nRootL = [0.012, 0.138, 0.086], nRootR = [-0.012, 0.138, 0.086];
    addNQuad(nTipR, nTipL, nTopL, nTopR, 1.05);
    addNQuad(nBaseR, nBaseL, nTipL, nTipR, 0.70);
    addNQuad(nTipL, nWingL, nRootL, nTopL, 0.88);
    addNQuad(nWingR, nTipR, nTopR, nRootR, 0.88);
    addNTri(nBaseL, nWingL, nTipL, 0.80);
    addNTri(nWingR, nBaseR, nTipR, 0.80);
    const noseGeo = trackGeo(new THREE.BufferGeometry());
    noseGeo.setAttribute('position', new THREE.Float32BufferAttribute(nosePos, 3));
    noseGeo.setAttribute('color', new THREE.Float32BufferAttribute(noseCol, 3));
    noseGeo.setIndex(noseIdx);
    noseGeo.computeVertexNormals();
    const noseMesh = new THREE.Mesh(noseGeo, skinMat);
    noseMesh.castShadow = true;
    head.add(noseMesh);

    // Sobrancelhas 3D expressivas
    [-1, 1].forEach((s) => {
      const brow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.009, 0.010)), browMat);
      brow.position.set(s * 0.035, 0.148, 0.091);
      brow.rotation.y = s * -0.26;
      brow.rotation.z = expression === 'intenso' ? s * 0.18 : s * 0.06;
      head.add(brow);
    });

    // Orelhas esculpidas
    [-1, 1].forEach((s) => {
      const earRings = [
        { center: [s * 0.080, 0.082, 0.002], rx: 0.008, rz: 0.012, shade: 0.86 },
        { center: [s * 0.092, 0.108, -0.002], rx: 0.010, rz: 0.017, shade: 1.00 },
        { center: [s * 0.086, 0.130, 0.000], rx: 0.008, rz: 0.013, shade: 0.92 }
      ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => skinShade(skinBase, 0.95) }));
      head.add(buildSculptedLoft({ rings: earRings, radialSegments: 5, capBottom: true, capTop: true, material: skinMat }, trackGeo));
    });

    // Cabelo esculpido facetado (com material semitransparente para raspado e faixa na cor secundária do uniforme)
    const buzzMat = makeFlatMat(hairHex, { roughness: 0.90, transparent: true, opacity: 0.42, depthWrite: false });
    const hairBandMat = makeFlatMat(kit.shirtSecondary || '#ffffff', { roughness: 0.65 });
    head.add(buildSculptedHair(hairStyle, hairMat, buzzMat, hairBandMat, trackGeo));

    // 4. BRAÇOS ARTICULADOS ESCULPIDOS (ombro esfera + manga deltoide + bíceps + cotovelo esfera + antebraço + mão/luva)
    const longSleeves = isGK && kit.longSleeves !== false;

    function buildArm(sideSign) {
      const s = sideSign;
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.205, 0.415, -0.002);
      torso.add(shoulder);

      // Esfera de articulação do ombro (vestida com a cor da manga)
      shoulder.add(createJointSphere({
        radius: 0.066, wSegs: 8, hSegs: 6, material: sleeveMat,
        color: new THREE.Color(1, 1, 1)
      }, trackGeo));

      // Manga curta esculpida no deltoide
      const sleeveRings = [
        { center: [s * 0.036, -0.135, -0.005], rx: 0.064, rz: 0.065, shade: 0.95 },
        { center: [s * 0.022, -0.055, -0.002], rx: 0.072, rz: 0.071, shade: 1.05 },
        { center: [0.0, 0.008, 0.0], rx: 0.064, rz: 0.063, shade: 1.00 },
        { center: [s * -0.040, 0.015, 0.002], rx: 0.050, rz: 0.050, shade: 0.90 }
      ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => [1, 1, 1] }));
      shoulder.add(buildSculptedLoft({ rings: sleeveRings, radialSegments: 7, capBottom: false, capTop: true, material: sleeveMat }, trackGeo));

      // Bíceps muscular até o cotovelo
      const upperRings = [
        { center: [s * 0.054, -0.268, -0.008], rx: 0.044, rz: 0.045, shade: 0.93 },
        { center: [s * 0.044, -0.185, -0.008], rx: 0.055, rz: 0.058, shade: 1.05 },
        { center: [s * 0.032, -0.100, -0.005], rx: 0.059, rz: 0.060, shade: 0.96 }
      ].map((r) => Object.assign({}, r, {
        forward: [0, 0, 1],
        color: () => longSleeves ? [1, 1, 1] : skinShade(skinBase, 1.0)
      }));
      shoulder.add(buildSculptedLoft({
        rings: upperRings, radialSegments: 7, capBottom: true, capTop: false,
        material: longSleeves ? sleeveMat : skinMat
      }, trackGeo));

      // Cotovelo + Antebraço
      const elbow = new THREE.Group();
      elbow.position.set(s * 0.054, -0.268, -0.008);
      shoulder.add(elbow);

      elbow.add(createJointSphere({
        radius: 0.045, wSegs: 7, hSegs: 5,
        material: longSleeves ? sleeveMat : skinMat,
        color: longSleeves ? new THREE.Color(0.96, 0.96, 0.96) : skinShade(skinBase, 0.97)
      }, trackGeo));

      const foreRings = [
        { center: [s * 0.016, -0.232, 0.006], rx: 0.030, rz: 0.026, shade: 0.96 },
        { center: [s * 0.010, -0.118, 0.004], rx: 0.046, rz: 0.044, shade: 1.04 },
        { center: [0.0, 0.016, 0.0], rx: 0.043, rz: 0.044, shade: 0.95 }
      ].map((r) => Object.assign({}, r, {
        forward: [0, 0, 1],
        color: () => longSleeves ? [1, 1, 1] : skinShade(skinBase, 1.0)
      }));
      elbow.add(buildSculptedLoft({
        rings: foreRings, radialSegments: 7, capBottom: true, capTop: true,
        material: longSleeves ? sleeveMat : skinMat
      }, trackGeo));

      // Pulso + Mão esculpida OU Luva de goleiro acolchoada
      const hand = new THREE.Group();
      hand.position.set(s * 0.016, -0.232, 0.006);
      elbow.add(hand);

      if (isGK) {
        // Punho + luva acolchoada anatômica
        const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.038, 0.042, 7)), glovePalmMat);
        cuff.position.y = -0.010;
        const palm = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.054, 1)), gloveMat);
        palm.scale.set(0.86, 1.24, 0.56);
        palm.position.set(0, -0.068, 0.004);
        palm.castShadow = true;
        const grip = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.046, 0)), glovePalmMat);
        grip.scale.set(0.82, 1.10, 0.25);
        grip.position.set(0, -0.068, 0.026);
        const thumb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.052, 6)), gloveMat);
        thumb.position.set(-s * 0.042, -0.052, 0.018);
        thumb.rotation.z = s * 0.48;
        hand.add(cuff, palm, grip, thumb);
      } else {
        hand.add(createJointSphere({ radius: 0.027, wSegs: 6, hSegs: 5, material: skinMat, color: skinShade(skinBase, 0.97) }, trackGeo));
        const palmRings = [
          { center: [0, -0.088, 0.006], rx: 0.016, rz: 0.036, shade: 0.96 },
          { center: [0, -0.048, 0.005], rx: 0.020, rz: 0.042, shade: 1.04 },
          { center: [0, -0.012, 0.002], rx: 0.024, rz: 0.032, shade: 0.98 }
        ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => skinShade(skinBase, 1.0) }));
        hand.add(buildSculptedLoft({ rings: palmRings, radialSegments: 7, capBottom: true, capTop: true, material: skinMat }, trackGeo));
      }

      return { shoulder, elbow, hand };
    }

    const leftArm = buildArm(1);
    const rightArm = buildArm(-1);
    rig.leftShoulder = leftArm.shoulder;
    rig.leftElbow = leftArm.elbow;
    rig.rightShoulder = rightArm.shoulder;
    rig.rightElbow = rightArm.elbow;

    // 5. PERNAS ARTICULADAS ESCULPIDAS (quadril esfera + calção cônico + coxa muscular + joelho esfera + panturrilha/meião + chuteira anatômica)
    function buildLeg(sideSign) {
      const s = sideSign;
      const hip = new THREE.Group();
      hip.position.set(s * 0.098, -0.045, 0.004); // world y = 0.895
      pelvis.add(hip);

      // Esfera arredondada do quadril (encaixe no corte em V da pelve)
      const hipCap = createJointSphere({
        radius: 0.106, wSegs: 8, hSegs: 6, material: shortsMat,
        color: new THREE.Color(0.97, 0.97, 0.97), scale: [1.0, 0.98, 1.04]
      }, trackGeo);
      hipCap.position.set(s * -0.004, 0.008, 0.002);
      hip.add(hipCap);

      // Perna do short esculpida (estilo futebol/futsal mais leve que basquete)
      const shortsRings = [
        { center: [s * 0.026, -0.235, 0.008], rx: 0.108, rz: 0.110, shade: 0.96 },
        { center: [s * 0.012, -0.118, 0.004], rx: 0.104, rz: 0.106, shade: 1.02 },
        { center: [s * -0.004, 0.022, 0.000], rx: 0.102, rz: 0.104, shade: 0.95 }
      ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => [1, 1, 1] }));
      hip.add(buildSculptedLoft({ rings: shortsRings, radialSegments: 8, material: shortsMat }, trackGeo));

      // Barra contrastante do short
      const trimMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.109, 0.111, 0.022, 8)), shortsTrimMat);
      trimMesh.position.set(s * 0.026, -0.232, 0.008);
      hip.add(trimMesh);

      // Coxa muscular (quadríceps) até o joelho
      const thighRings = [
        { center: [s * 0.036, -0.405, 0.012], rx: 0.058, rz: 0.062, shade: 1.04 },
        { center: [s * 0.030, -0.305, 0.010], rx: 0.072, rz: 0.075, shade: 0.98 },
        { center: [s * 0.020, -0.205, 0.006], rx: 0.080, rz: 0.082, shade: 0.85 }
      ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => skinShade(skinBase, 1.0) }));
      hip.add(buildSculptedLoft({ rings: thighRings, radialSegments: 7, capBottom: true, material: skinMat }, trackGeo));

      // Joelho + Panturrilha + Meião esculpido
      const knee = new THREE.Group();
      knee.position.set(s * 0.036, -0.405, 0.012); // world y = 0.490
      hip.add(knee);

      knee.add(createJointSphere({
        radius: 0.059, wSegs: 8, hSegs: 6, material: skinMat,
        color: skinShade(skinBase, 1.0), scale: [0.96, 1.0, 1.05]
      }, trackGeo));

      // Meião de futebol esculpido com curva anatômica da panturrilha
      const shinCenter = (ly) => {
        const t = THREE.MathUtils.clamp((ly - (-0.395)) / 0.395, 0, 1);
        return [THREE.MathUtils.lerp(s * 0.014, 0, t), ly, THREE.MathUtils.lerp(-0.010, 0, t)];
      };

      // Faixa de pele logo abaixo do joelho
      const subKneeRings = [
        { center: shinCenter(-0.068), rx: 0.055, rz: 0.058, shade: 0.96 },
        { center: shinCenter(0.016), rx: 0.058, rz: 0.061, shade: 1.04 }
      ].map((r) => Object.assign({}, r, { forward: [0, 0, 1], color: () => skinShade(skinBase, 1.0) }));
      knee.add(buildSculptedLoft({ rings: subKneeRings, radialSegments: 7, capTop: true, material: skinMat }, trackGeo));

      // Meião até o tornozelo com volume da panturrilha
      const sockSpec = [
        { y: -0.395, rx: 0.042, rz: 0.044, shade: 0.90, kind: 'ankle' },
        { y: -0.275, rx: 0.047, rz: 0.050, shade: 0.98, kind: 'lowCalf' },
        { y: -0.155, rx: 0.061, rz: 0.065, shade: 1.06, kind: 'calf' },
        { y: -0.055, rx: 0.057, rz: 0.060, shade: 1.00, kind: 'top' }
      ];
      const sockRings = sockSpec.map((r) => ({
        center: shinCenter(r.y),
        rx: r.rx,
        rz: r.rz,
        forward: [0, 0, 1],
        profile: (theta) => {
          const isFront = Math.cos(theta) < 0;
          const dz = (r.kind === 'calf' && !isFront) ? -0.012 : 0;
          return { dz: dz, shade: r.shade * (isFront ? 1.04 : 0.92) };
        },
        color: () => [1, 1, 1]
      }));
      knee.add(buildSculptedLoft({ rings: sockRings, radialSegments: 7, material: socksMat }, trackGeo));

      // Faixa superior dobrada do meião
      const bandPos = shinCenter(-0.062);
      const sockBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.060, 0.059, 0.032, 7)), shortsTrimMat);
      sockBand.position.set(bandPos[0], bandPos[1], bandPos[2]);
      knee.add(sockBand);

      // Tornozelo + Chuteira esculpida (sola em world y = 0.00!)
      const ankle = new THREE.Group();
      const ankleLocal = shinCenter(-0.395);
      ankle.position.set(ankleLocal[0], ankleLocal[1], ankleLocal[2]); // world y = 0.095
      knee.add(ankle);

      ankle.add(createJointSphere({
        radius: 0.041, wSegs: 6, hSegs: 5, material: socksMat,
        color: new THREE.Color(0.96, 0.96, 0.96)
      }, trackGeo));

      const cleat = buildSculptedCleat(s, shoeUpperMat, shoeSoleMat, shortsTrimMat, trackGeo);
      cleat.position.set(0, -0.095, 0);
      ankle.add(cleat);

      return { hip, knee, ankle };
    }

    const leftLeg = buildLeg(1);
    const rightLeg = buildLeg(-1);
    rig.leftHip = leftLeg.hip;
    rig.leftKnee = leftLeg.knee;
    rig.leftAnkle = leftLeg.ankle;
    rig.rightHip = rightLeg.hip;
    rig.rightKnee = rightLeg.knee;
    rig.rightAnkle = rightLeg.ankle;

    // Aplica escala biométrica real (altura e peso)
    const heightScale = (player.height || 176) / 176;
    const weightRatio = (player.weight || 72) / 72;
    const widthScale = Math.pow(weightRatio, 0.42);
    root.scale.set(widthScale, heightScale, widthScale);

    // Bola de futsal 3D (irmã do rig para pré-visualização no Studio)
    const ball = createFutsalBall();
    ball.position.set(0.28, 0.115, 0.34);

    return {
      root: root,
      rig: rig,
      ball: ball,
      heightScale: heightScale,
      dispose: function () {
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => m.dispose());
        texturesToDispose.forEach((t) => t.dispose());
      }
    };
  };
})(window);
