(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  function hexToRgb(hex) {
    const c = new THREE.Color(hex || '#ffffff');
    return { r: c.r, g: c.g, b: c.b };
  }

  function colorDist(h1, h2) {
    const a = hexToRgb(h1), b = hexToRgb(h2);
    return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  }

  function clamp(v, mn, mx) {
    return Math.max(mn, Math.min(mx, v));
  }

  class FutsalMatchEngine {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.opts = Object.assign({
        homeClub: null,
        awayClub: null,
        humanSide: 'home',       // 'home' (esquerda, ataca +X) | 'away' (direita, ataca -X)
        arena: 'oficial',        // 'oficial' | 'suburbio' | 'clandestino'
        format: '5v5',           // '11v11' | '5v5' | '3v3' | '1v1'
        homeFormation: null,
        awayFormation: null,
        halfMinutes: 2,
        difficulty: 'normal',
        cameraMode: 'live',
        renderFilter: 'ps2',
        courtReflection: true,
        demoMode: false,
        onHUDUpdate: null,
        onBanner: null,
        onCountdown: null,
        onHalfTime: null,
        onMatchEnd: null
      }, options || {});

      this.humanSide = this.opts.humanSide === 'away' ? 'away' : 'home';
      this.isField = this.opts.arena === 'campo' || this.opts.format === '11v11';
      this.B = this.isField ? FIBA.FIELD_BOUNDS : FIBA.COURT_BOUNDS;
      // Bairro (suburbio) e Cyberpunk (clandestino) são ambos modos CLANDESTINOS SEM REGRAS!
      this.isClandestino = !this.isField && (this.opts.arena === 'clandestino' || this.opts.arena === 'suburbio');
      this.formations = {
        home: this.opts.homeFormation || (this.opts.homeClub && this.opts.homeClub.formation) || '4-3-3',
        away: this.opts.awayFormation || (this.opts.awayClub && this.opts.awayClub.formation) || '4-4-2'
      };
      this.playStyles = {
        home: (this.opts.homeClub && this.opts.homeClub.playStyle) || 'equilibrado',
        away: (this.opts.awayClub && this.opts.awayClub.playStyle) || 'equilibrado'
      };
      // Estado de substituições (Regra do Brasileirão no Campo: 5 trocas em até 3 janelas; intervalo não conta janela!)
      this.subState = {
        home: { used: 0, windows: 0, windowOpenInPause: false, bench: [], subbedOutIds: new Set() },
        away: { used: 0, windows: 0, windowOpenInPause: false, bench: [], subbedOutIds: new Set() }
      };
      this.aiCoachTimer = 18.0;
      this.aiTacticSwitched = false;
      this.inHalfTimeBreak = false;
      this.pendingSubAnnouncements = [];
      this.pendingOffside = null;
      this.destroyed = false;
      this.paused = false;
      this.rafId = null;
      this.lastTs = 0;

      // Estado da partida
      this.score = { home: 0, away: 0 };
      this.fouls = { home: 0, away: 0 };
      this.stats = {
        shots: { home: 0, away: 0 },
        onTarget: { home: 0, away: 0 },
        passes: { home: 0, away: 0 },
        tackles: { home: 0, away: 0 },
        saves: { home: 0, away: 0 },
        possessionTime: { home: 0, away: 0 },
        cards: { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } }
      };
      this.half = 1;
      this.timeRemaining = this.opts.halfMinutes * 60;
      // Fases: 'countdown' | 'playing' | 'goal' | 'setpiece_setup' | 'setpiece_ready' | 'ended'
      this.phase = this.opts.demoMode ? 'playing' : 'countdown';
      this.phaseTimer = this.opts.demoMode ? 0 : 2.6;
      this.lastCountdownNum = 4;

      // Estado de Bola Parada (Falta / Escanteio / Pênalti / Tiro Livre 10m)
      this.setPiece = null;

      // Controles com suavização analógica contínua (infinitas direções intermediárias)
      this.keys = {};
      this.joyVec = { x: 0, z: 0 };
      this.smoothInputActive = false;
      this.smoothInputAngle = Math.PI / 2;
      this.lastWTapTs = 0;
      this.superSprintTimer = 0;
      this.lastQTapTs = 0;
      this.shotCharging = false;
      this.shotCharge = 0;
      this.shotCurveMode = false;
      this.passCharging = false;
      this.passCharge = 0;
      this.passOneTwoMode = false;
      this.lobCharging = false;
      this.lobCharge = 0;
      this.lobSpecialMode = false;
      this.throughCharging = false;
      this.throughCharge = 0;
      this.eComboUsed = false;
      this.oneTwoTarget = null;
      this.oneTwoTimer = 0;
      this.autoReturnPass = null;   // { passer, receiver, timer, holdTime } para tabelinha automática E+S
      this.aerialAssist = null;     // { target, timer } para assistência aérea E+A (voleio/bicicleta)
      this.passAssist = null;       // { target, timer } para recepção perfeita no pé (exceto E solto)

      // Objetos 3D e entidades
      this.players = [];
      this.activePlayer = null;
      this.ballOwner = null;
      this.lastTouchTeam = 'home';
      this.ballPos = new THREE.Vector3(0, 0.13, 0);
      this.ballVel = new THREE.Vector3(0, 0, 0);
      this.ballSpin = 0; // Efeito lateral (efeito Magnus para chutes com curva E+D)
      this.ballLockTimer = 0;
      this.lastPassFromHuman = false;
      this.kickoffWaiting = false;
      this.kickoffSide = 'home';
      this.kickoffHoldTimer = 0;
      this.gkBackpassQueue = null; // { action: 'shoot'|'lob', timer } comando antecipado no recuo ao goleiro
      this.matchFirstTouchDone = false;
      this.lastActionWasShot = false;
      this.goalReturnState = null; // { kickoffSide, elapsed, duration, title }
      this.cornerShortFollow = null; // { player, team, timer } para CPU após Tática 5 de escanteio

      this.initThree();
      this.initEntities();
      this.resetPositions('home');

      if (!this.opts.demoMode) {
        this.bindInputs();
        FIBA.sound.startCrowd();
      }
      this.loop = this.loop.bind(this);
      this.rafId = requestAnimationFrame(this.loop);
    }

    initThree() {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, this.isField ? 280 : 160);
      this.camera.position.set(0, this.isField ? 24 : 14.5, this.isField ? 34 : 19.5);
      this.cameraTarget = new THREE.Vector3(0, 0.5, 0);
      this.camera.lookAt(this.cameraTarget);

      this.arenaGroup = this.isField
        ? FIBA.buildStadiumScene(this.scene, this.opts.homeClub)
        : FIBA.buildArenaScene(this.scene, this.opts.homeClub, this.opts.arena);

      // Reflexo planar real na quadra + Pós-processamento de filtros (padrão NBU/new)
      this._initReflection();
      this._initPostProcessing();
      this.setRenderFilter(this.opts.renderFilter || 'ps2');
      this.setCourtReflection(this.opts.courtReflection !== false);

      // Bola de Futsal 3D
      const ballGeo = new THREE.IcosahedronGeometry(0.13, 2);
      const ballMat = new THREE.MeshStandardMaterial({
        color: this.isClandestino ? 0x38bdf8 : 0xf8fafc,
        emissive: this.isClandestino ? 0x0ea5e9 : 0x000000,
        emissiveIntensity: this.isClandestino ? 0.35 : 0,
        roughness: 0.35
      });
      this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
      this.ballMesh.castShadow = true;
      this.scene.add(this.ballMesh);

      // Sombra projetada da bola no piso
      this.ballShadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.16, 16),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
      );
      this.ballShadow.rotation.x = -Math.PI / 2;
      this.ballShadow.position.y = 0.015;
      this.scene.add(this.ballShadow);

      // Anel indicador do jogador controlado (oco sem posse / preenchido com posse!)
      this.activeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 28),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
      );
      this.activeRing.rotation.x = -Math.PI / 2;
      this.activeRing.position.y = 0.022;
      this.scene.add(this.activeRing);

      this.activeRingFill = new THREE.Mesh(
        new THREE.CircleGeometry(0.45, 28),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
      );
      this.activeRingFill.rotation.x = -Math.PI / 2;
      this.activeRingFill.position.y = 0.023;
      this.activeRingFill.visible = false;
      this.scene.add(this.activeRingFill);
      this._projVec = new THREE.Vector3();

      // Seta de mira 3D para bolas paradas (Falta / Escanteio)
      this.aimArrow = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
      );
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(0, 0.03, 1.25);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.55, 3),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.set(0, 0.03, 2.55);
      this.aimArrow.add(shaft, tip);
      this.aimArrow.visible = false;
      this.scene.add(this.aimArrow);

      this.onResize = () => {
        if (this.destroyed) return;
        const cw = this.container.clientWidth || window.innerWidth;
        const ch = this.container.clientHeight || window.innerHeight;
        this.renderer.setSize(cw, ch);
        this.camera.aspect = cw / ch;
        this.camera.updateProjectionMatrix();
        this.setRenderFilter(this.renderFilter);
      };
      window.addEventListener('resize', this.onResize);
    }

    _initReflection() {
      const isCyber = this.opts.arena === 'clandestino';
      this.mirrorCamera = new THREE.PerspectiveCamera(42, this.camera.aspect, 0.2, 160);
      this.reflectionRT = new THREE.WebGLRenderTarget(640, 360, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true
      });

      const refW = this.B.halfLength * 2 + 2.8;
      const refD = this.B.halfWidth * 2 + 2.8;
      this.mirrorMatrix = new THREE.Matrix4();
      this.reflectionMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: {
          uReflectionMap: { value: this.reflectionRT.texture },
          uOpacity: { value: isCyber ? 0.24 : 0.32 },
          uMirrorMatrix: { value: this.mirrorMatrix }
        },
        vertexShader: `
          uniform mat4 uMirrorMatrix;
          varying vec4 vMirrorClip;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vMirrorClip = uMirrorMatrix * worldPos;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform sampler2D uReflectionMap;
          uniform float uOpacity;
          varying vec4 vMirrorClip;
          varying vec2 vUv;
          void main() {
            vec2 refUV = (vMirrorClip.xy / vMirrorClip.w) * 0.5 + 0.5;
            if (refUV.x < 0.0 || refUV.x > 1.0 || refUV.y < 0.0 || refUV.y > 1.0) discard;
            vec4 refl = texture2D(uReflectionMap, clamp(refUV, 0.002, 0.998));
            float edgeX = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
            float edgeY = smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.97, vUv.y);
            float luma = dot(refl.rgb, vec3(0.299, 0.587, 0.114));
            float alpha = uOpacity * edgeX * edgeY * (0.65 + 0.55 * luma);
            gl_FragColor = vec4(refl.rgb * 1.06, clamp(alpha, 0.0, 0.48));
          }
        `
      });

      this.reflectionMesh = new THREE.Mesh(new THREE.PlaneGeometry(refW, refD), this.reflectionMat);
      this.reflectionMesh.rotation.x = -Math.PI / 2;
      this.reflectionMesh.position.y = 0.008;
      this.reflectionMesh.renderOrder = 2;
      this.scene.add(this.reflectionMesh);
    }

    _initPostProcessing() {
      this.postRT = new THREE.WebGLRenderTarget(640, 360, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true
      });
      this.postScene = new THREE.Scene();
      this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      this.postMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tDiffuse: { value: this.postRT.texture },
          uMode: { value: 0 }, // 0=clean, 1=pixel, 2=psx, 3=ps2
          uResolution: { value: new THREE.Vector2(640, 360) },
          uTime: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D tDiffuse;
          uniform int uMode;
          uniform vec2 uResolution;
          uniform float uTime;
          varying vec2 vUv;

          float bayer4x4(vec2 p) {
            vec2 f = mod(floor(p), 4.0);
            int idx = int(f.x) + int(f.y) * 4;
            if (idx == 0)  return  0.0 / 16.0;
            if (idx == 1)  return  8.0 / 16.0;
            if (idx == 2)  return  2.0 / 16.0;
            if (idx == 3)  return 10.0 / 16.0;
            if (idx == 4)  return 12.0 / 16.0;
            if (idx == 5)  return  4.0 / 16.0;
            if (idx == 6)  return 14.0 / 16.0;
            if (idx == 7)  return  6.0 / 16.0;
            if (idx == 8)  return  3.0 / 16.0;
            if (idx == 9)  return 11.0 / 16.0;
            if (idx == 10) return  1.0 / 16.0;
            if (idx == 11) return  9.0 / 16.0;
            if (idx == 12) return 15.0 / 16.0;
            if (idx == 13) return  7.0 / 16.0;
            if (idx == 14) return 13.0 / 16.0;
            return 5.0 / 16.0;
          }

          void main() {
            vec3 col = texture2D(tDiffuse, vUv).rgb;
            // Correção de gama + leve ganho de brilho para PS2, PSX e Bordas Pixeladas ficarem claros e vivos
            col = pow(max(col, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;

            if (uMode == 1) {
              // BORDAS PIXELADAS
              vec2 px = 1.0 / uResolution;
              vec3 cL = pow(max(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 cR = pow(max(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 cU = pow(max(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 cD = pow(max(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              float edge = length(cR - cL) + length(cU - cD);
              col = mix(col, col * 0.76, smoothstep(0.42, 1.05, edge) * 0.36);
            } else if (uMode == 2) {
              // PSX / PS1 RETRO: Bayer 4x4 dithering + quantização 5-bit + scanlines CRT
              vec2 pixCoord = vUv * uResolution;
              float dither = (bayer4x4(pixCoord) - 0.5) / 26.0;
              col = floor((col + dither) * 31.0 + 0.5) / 31.0;
              float scan = 0.96 + 0.04 * sin(pixCoord.y * 3.14159 * 2.0);
              col *= scan;
              vec2 centered = vUv * 2.0 - 1.0;
              float vig = 1.0 - dot(centered, centered) * 0.07;
              col *= vig;
            } else if (uMode == 3) {
              // PS2 ARCADE 2000s: bloom dourado + saturação arcade + interlace 480i sutil
              vec2 px = 2.0 / uResolution;
              vec3 b1 = pow(max(texture2D(tDiffuse, vUv + vec2(px.x, px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 b2 = pow(max(texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 b3 = pow(max(texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 b4 = pow(max(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb, vec3(0.0)), vec3(1.0 / 1.42)) * 1.12;
              vec3 blur = (b1 + b2 + b3 + b4) * 0.25;
              vec3 bloom = max(blur - vec3(0.72), vec3(0.0)) * 0.38;
              col += bloom * vec3(1.06, 1.00, 0.90);
              float luma = dot(col, vec3(0.299, 0.587, 0.114));
              col = mix(vec3(luma), col, 1.10);
              float interlace = 0.985 + 0.015 * sin(vUv.y * uResolution.y * 3.14159 + uTime * 8.0);
              col *= interlace;
            }

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
          }
        `
      });

      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
      this.postScene.add(quad);
    }

    setRenderFilter(filterKey) {
      this.renderFilter = filterKey || 'clean';
      const cw = Math.max(1, this.container.clientWidth || window.innerWidth);
      const ch = Math.max(1, this.container.clientHeight || window.innerHeight);
      const aspect = cw / ch;

      let modeIdx = 0;
      let targetH = 0;
      let nearest = false;
      if (this.renderFilter === 'pixel') {
        modeIdx = 1; targetH = 270; nearest = true;
      } else if (this.renderFilter === 'psx') {
        modeIdx = 2; targetH = 216; nearest = true;
      } else if (this.renderFilter === 'ps2') {
        modeIdx = 3; targetH = 420; nearest = false;
      }

      if (this.postMat && this.postRT) {
        this.postMat.uniforms.uMode.value = modeIdx;
        if (targetH > 0) {
          const targetW = Math.max(160, Math.round(targetH * aspect));
          this.postRT.setSize(targetW, targetH);
          const filt = nearest ? THREE.NearestFilter : THREE.LinearFilter;
          this.postRT.texture.minFilter = filt;
          this.postRT.texture.magFilter = filt;
          this.postRT.texture.needsUpdate = true;
          this.postMat.uniforms.uResolution.value.set(targetW, targetH);
        }
      }

      if (this.renderer && this.renderer.domElement) {
        this.renderer.domElement.style.imageRendering = nearest ? 'pixelated' : 'auto';
      }

      // No modo PS2 realça o brilho reflexivo do verniz da quadra (igual ao NBU/new)!
      if (this.reflectionMat) {
        const isCyber = this.opts.arena === 'clandestino';
        const isSuburb = this.opts.arena === 'suburbio';
        this.reflectionMat.uniforms.uOpacity.value = isSuburb
          ? 0.0
          : this.renderFilter === 'ps2'
            ? (isCyber ? 0.28 : 0.36)
            : (isCyber ? 0.22 : 0.30);
      }
    }

    setCourtReflection(enabled) {
      this.courtReflection = Boolean(enabled);
      if (this.reflectionMesh) {
        // Quadra de cimento do bairro e gramado de campo são foscos -> sem reflexo!
        this.reflectionMesh.visible = !this.isField && this.opts.arena !== 'suburbio' && this.courtReflection;
      }
    }

    _renderReflectionPass() {
      if (this.isField || this.opts.arena === 'suburbio' || !this.courtReflection || !this.reflectionRT || !this.reflectionMesh) return;

      this.mirrorCamera.fov = this.camera.fov;
      this.mirrorCamera.aspect = this.camera.aspect;
      this.mirrorCamera.near = this.camera.near;
      this.mirrorCamera.far = this.camera.far;
      this.mirrorCamera.updateProjectionMatrix();
      this.mirrorCamera.position.set(this.camera.position.x, -this.camera.position.y, this.camera.position.z);
      this.mirrorCamera.up.set(0, 1, 0);
      this.mirrorCamera.lookAt(this.cameraTarget.x, -this.cameraTarget.y, this.cameraTarget.z);
      this.mirrorCamera.updateMatrixWorld();
      this.mirrorMatrix.multiplyMatrices(this.mirrorCamera.projectionMatrix, this.mirrorCamera.matrixWorldInverse);
      this.reflectionMat.uniforms.uMirrorMatrix.value.copy(this.mirrorMatrix);

      const floor = this.arenaGroup && this.arenaGroup.userData.floor;
      const outer = this.arenaGroup && this.arenaGroup.userData.outerGround;
      const prevFloor = floor ? floor.visible : false;
      const prevOuter = outer ? outer.visible : false;
      const prevRing = this.activeRing ? this.activeRing.visible : false;
      const prevRingFill = this.activeRingFill ? this.activeRingFill.visible : false;
      const prevArrow = this.aimArrow ? this.aimArrow.visible : false;

      if (floor) floor.visible = false;
      if (outer) outer.visible = false;
      this.reflectionMesh.visible = false;
      if (this.activeRing) this.activeRing.visible = false;
      if (this.activeRingFill) this.activeRingFill.visible = false;
      if (this.aimArrow) this.aimArrow.visible = false;

      this.renderer.setRenderTarget(this.reflectionRT);
      this.renderer.clear();
      this.renderer.render(this.scene, this.mirrorCamera);
      this.renderer.setRenderTarget(null);

      if (floor) floor.visible = prevFloor;
      if (outer) outer.visible = prevOuter;
      this.reflectionMesh.visible = true;
      if (this.activeRing) this.activeRing.visible = prevRing;
      if (this.activeRingFill) this.activeRingFill.visible = prevRingFill;
      if (this.aimArrow) this.aimArrow.visible = prevArrow;
    }

    initEntities() {
      const home = this.opts.homeClub;
      const away = this.opts.awayClub;
      const useAwayReserve = colorDist(home.homeKit.shirtPrimary, away.homeKit.shirtPrimary) < 0.42;

      const pickIndices = this.opts.format === '1v1' ? [3]
        : this.opts.format === '3v3' ? [0, 2, 4]
        : this.opts.format === '11v11' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
        : [0, 1, 2, 3, 4];

      const addTeam = (club, side, kitField) => {
        const formDef = FIBA.FORMATIONS && FIBA.FORMATIONS[this.formations[side]];
        const starterSet = new Set(pickIndices);
        this.subState[side].bench = club.players.filter((_, idx) => !starterSet.has(idx));
        this.subState[side].kitField = kitField;
        this.subState[side].club = club;

        pickIndices.forEach((pIdx, slotIdx) => {
          const pData = club.players[pIdx] || club.players[0];
          const isGK = pData.position === 'GOL' && this.opts.format !== '1v1';
          const slotInfo = (this.isField && formDef && formDef.slots[slotIdx]) ? formDef.slots[slotIdx] : null;
          const kit = isGK ? club.gkKit : club[kitField];
          const model = FIBA.buildPlayerModel({
            player: pData,
            kit: kit,
            clubAbbr: club.abbr,
            isGK: isGK,
            expression: 'focado',
            wireframe: false
          });
          if (model.ball) model.ball.visible = false;
          this.scene.add(model.root);

          // Resistência individual determina com quanta stamina o jogador já começa a partida!
          const resStat = pData.resistencia !== undefined ? pData.resistencia : 80;
          const startStam = clamp(Math.round(52 + (resStat / 100) * 52), 68, 100);

          this.players.push({
            id: `${side}_${pData.id}`,
            side: side, // 'home' (ataca +X) | 'away' (ataca -X)
            data: pData,
            isGK: isGK,
            slotIdx: slotIdx,
            roleType: slotInfo ? slotInfo.roleType : (isGK ? 'GK' : 'CM'),
            model: model,
            pos: new THREE.Vector3(),
            vel: new THREE.Vector3(),
            facing: side === 'home' ? Math.PI / 2 : -Math.PI / 2,
            stamina: startStam,
            maxStamina: startStam,
            animId: isGK ? 'gk_idle' : 'idle',
            animTime: Math.random(),
            actionLock: 0,
            stunTimer: 0,
            dribbleBoost: 0,
            stealImmunity: 0,
            challengeCooldown: 0,
            slideTackleTimer: 0,
            gkHoldingHands: false,
            dribbleMove: null, // { type, timer, duration, dirX, dirZ, sideSign }
            sneakerCooldown: 0,
            prevMoveX: 0,
            prevMoveZ: 0,
            homeAnchor: new THREE.Vector3(),
            setPieceTarget: new THREE.Vector3()
          });
        });
      };

      addTeam(home, 'home', 'homeKit');
      addTeam(away, 'away', useAwayReserve ? 'awayKit' : 'homeKit');

      this.activePlayer = this.players.find((p) => p.side === this.humanSide && !p.isGK) || this.players[0];
    }

    getFormationPos(side, role, slotIdx) {
      if (this.isField && FIBA.FORMATIONS) {
        const form = FIBA.FORMATIONS[this.formations[side]] || FIBA.FORMATIONS['4-3-3'];
        const slot = form.slots[slotIdx || 0] || form.slots[0];
        const attackDir = side === 'home' ? 1 : -1;
        // Na saída de bola, todos os jogadores começam no próprio campo (x <= -1.2 no lado próprio)
        const rawX = slot.x * attackDir * (this.B.halfLength * 0.85);
        const ownX = side === 'home' ? Math.min(-1.8, rawX * 0.55 - this.B.halfLength * 0.34) : Math.max(1.8, rawX * 0.55 + this.B.halfLength * 0.34);
        const ownZ = slot.z * (this.B.halfWidth * 0.85);
        if (slot.roleType === 'GK') return new THREE.Vector3(-attackDir * (this.B.halfLength - 1.8), 0, 0);
        return new THREE.Vector3(ownX, 0, ownZ);
      }
      const dir = side === 'home' ? -1 : 1; // home defende -X, ataca +X
      if (role === 'GOL') return new THREE.Vector3(dir * (this.B.halfLength - 1.15), 0, 0);
      if (role === 'FIX' || role === 'ZAG') return new THREE.Vector3(dir * 8.4, 0, 0);
      if (role === 'ALA-E' || role === 'PON-E') return new THREE.Vector3(dir * 4.5, 0, -5.0);
      if (role === 'ALA-D' || role === 'MEI-A') return new THREE.Vector3(dir * 4.5, 0, 5.0);
      return new THREE.Vector3(dir * 1.8, 0, 0.25 * dir);
    }

    resetPositions(kickoffSide) {
      this.ballOwner = null;
      this.ballPos.set(0, 0.13, 0);
      this.ballVel.set(0, 0, 0);
      this.ballSpin = 0;
      this.ballLockTimer = 0.25;
      this.shotCharging = false;
      this.shotCharge = 0;
      this.shotCurveMode = false;
      this.passCharging = false;
      this.passCharge = 0;
      this.passOneTwoMode = false;
      this.lobCharging = false;
      this.lobCharge = 0;
      this.lobSpecialMode = false;
      this.throughCharging = false;
      this.throughCharge = 0;
      this.eComboUsed = false;
      this.autoReturnPass = null;
      this.aerialAssist = null;
      this.passAssist = null;
      this.setPiece = null;
      if (this.aimArrow) this.aimArrow.visible = false;

      const kickDir = kickoffSide === 'home' ? -1 : 1; // lado próprio de quem dá a saída
      const kickLine = this.players.filter((p) => p.side === kickoffSide && !p.isGK);
      const kicker1 = kickLine.find((p) => p.roleType === 'ST' || p.data.position === 'PIV' || p.data.position === 'ATA') || kickLine[0] || this.players.find((p) => p.side === kickoffSide);
      const kicker2 = kickLine.find((p) => p !== kicker1 && (p.roleType === 'ST' || p.roleType === 'AM' || p.data.position === 'ALA-D' || p.data.position === 'MEI-A')) || kickLine.find((p) => p !== kicker1) || null;
      const minOppR = (this.B.centerCircleRadius || 3.0) + 0.85;

      this.players.forEach((p) => {
        const fp = this.getFormationPos(p.side, p.data.position, p.slotIdx);
        p.homeAnchor.copy(fp);
        p.pos.copy(fp);

        if (p === kicker1) {
          p.pos.set(kickDir * 0.45, 0, 0);
        } else if (p === kicker2) {
          p.pos.set(kickDir * 0.55, 0, 1.45);
        } else if (p.side !== kickoffSide && !p.isGK) {
          const oppDir = p.side === 'home' ? -1 : 1;
          if (Math.hypot(p.pos.x, p.pos.z) < minOppR) {
            p.pos.x = oppDir * minOppR;
          }
        }

        p.vel.set(0, 0, 0);
        p.facing = p.side === 'home' ? Math.PI / 2 : -Math.PI / 2;
        p.actionLock = 0;
        p.stunTimer = 0;
        p.stealImmunity = 0.5;
        p.challengeCooldown = 0;
        p.slideTackleTimer = 0;
        p.gkHoldingHands = false;
        p.dribbleMove = null;
        p.model.root.position.copy(p.pos);
        p.model.root.rotation.y = p.facing;
      });

      // A posse já começa com o cobrador da saída de bola!
      if (kicker1) {
        this.ballOwner = kicker1;
        this.lastTouchTeam = kickoffSide;
      }
      this.kickoffSide = kickoffSide;
      this.kickoffWaiting = true;
      this.kickoffHoldTimer = kickoffSide !== this.humanSide ? 1.25 : 0;
      this.gkBackpassQueue = null;

      if (kickoffSide === this.humanSide && kicker1) {
        this.activePlayer = kicker1;
      } else {
        const humanLine = this.players.find((p) => p.side === this.humanSide && p.data.position === 'PIV')
          || this.players.find((p) => p.side === this.humanSide && !p.isGK);
        if (humanLine) this.activePlayer = humanLine;
      }
    }

    getProjectedActiveTag() {
      if (!this.activePlayer || this.opts.demoMode) return null;
      const ap = this.activePlayer;
      this._projVec.set(ap.pos.x, 0.04, ap.pos.z + 0.88);
      this._projVec.project(this.camera);
      if (this._projVec.z > 1) return null;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      return {
        x: (this._projVec.x * 0.5 + 0.5) * w,
        y: (-this._projVec.y * 0.5 + 0.5) * h,
        label: `${ap.data.name} ${ap.data.number}`.toUpperCase()
      };
    }

    bindInputs() {
      this.onKeyDown = (e) => {
        if (this.destroyed) return;
        if (this.paused) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        const wasDown = !!this.keys[e.code];
        this.keys[e.code] = true;

        if (!wasDown) {
          if (e.code === 'KeyE') {
            this.eComboUsed = false;
          }
          if (this.phase === 'playing') {
            if (e.code === 'KeyW' && !this.keys.KeyE) {
              const now = performance.now();
              if (now - this.lastWTapTs < 340) {
                this.superSprintTimer = 0.55;
              }
              this.lastWTapTs = now;
            }
            if (this.kickoffWaiting && this.kickoffSide === this.humanSide && !this.opts.demoMode) {
              if (['KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE'].includes(e.code)) {
                this.eComboUsed = true;
                this.handleKickoffCommand(e.code);
                return;
              }
            }
            if (e.code === 'KeyE' && this.activePlayer && this.ballOwner === this.activePlayer) {
              this.throughCharging = true;
              this.throughCharge = 0.18;
            }
            if (e.code === 'KeyW' && this.keys.KeyE) {
              this.eComboUsed = true;
              this.throughCharging = false;
              this.throughCharge = 0;
              this.handleActionEW();
            }
            if (e.code === 'KeyS') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionS(); }
            if (e.code === 'KeyA') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionA(); }
            if (e.code === 'KeyQ') this.handleActionQ();
            if (e.code === 'KeyD') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionDDown(); }
          } else if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            if (this.setPiece.kind === 'corner') {
              if (e.code === 'Digit1') { this.executeCornerTactic(1); return; }
              if (e.code === 'Digit2') { this.executeCornerTactic(2); return; }
              if (e.code === 'Digit3') { this.executeCornerTactic(3); return; }
              if (e.code === 'Digit4') { this.executeCornerTactic(4); return; }
              if (e.code === 'Digit5') { this.executeCornerTactic(5); return; }
            }
            if (e.code === 'KeyE' && this.setPiece.kind !== 'penalty') {
              this.throughCharging = true;
              this.throughCharge = 0.18;
            }
            if (e.code === 'KeyS') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceS(); }
            if (e.code === 'KeyA') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceA(); }
            if (e.code === 'KeyD') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceDDown(); }
          }
        }
      };

      this.onKeyUp = (e) => {
        if (this.destroyed) return;
        this.keys[e.code] = false;
        if (e.code === 'KeyE') {
          const ePower = clamp(this.throughCharge || 0.25, 0.22, 1.0);
          this.throughCharging = false;
          this.throughCharge = 0;
          if (!this.eComboUsed && !this.paused) {
            if (this.phase === 'playing') {
              this.handleActionETap(ePower);
            } else if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide && this.setPiece.kind !== 'penalty') {
              this.handleSetPieceETap(ePower);
            }
          }
        }
        if (e.code === 'KeyS' && this.passCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPiecePass();
          } else {
            this.releasePass();
          }
        }
        if (e.code === 'KeyA' && this.lobCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPieceLob();
          } else {
            this.releaseLob();
          }
        }
        if (e.code === 'KeyD' && this.shotCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPieceShot();
          } else {
            this.releaseShot();
          }
        }
      };

      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
    }

    setVirtualKey(code, pressed) {
      if (pressed && !this.keys[code] && !this.paused) {
        this.keys[code] = true;
        if (code === 'KeyE') this.eComboUsed = false;
        if (this.phase === 'playing') {
          if (code === 'KeyW' && !this.keys.KeyE) {
            const now = performance.now();
            if (now - this.lastWTapTs < 340) {
              this.superSprintTimer = 0.55;
            }
            this.lastWTapTs = now;
          }
          if (this.kickoffWaiting && this.kickoffSide === this.humanSide && !this.opts.demoMode) {
            if (['KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE'].includes(code)) {
              this.eComboUsed = true;
              this.handleKickoffCommand(code);
              return;
            }
          }
          if (code === 'KeyE' && this.activePlayer && this.ballOwner === this.activePlayer) {
            this.throughCharging = true;
            this.throughCharge = 0.18;
          }
          if (code === 'KeyW' && this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; this.handleActionEW(); }
          if (code === 'KeyS') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionS(); }
          if (code === 'KeyA') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionA(); }
          if (code === 'KeyQ') this.handleActionQ();
          if (code === 'KeyD') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleActionDDown(); }
        } else if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
          if (code === 'KeyE' && this.setPiece.kind !== 'penalty') {
            this.throughCharging = true;
            this.throughCharge = 0.18;
          }
          if (code === 'KeyS') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceS(); }
          if (code === 'KeyA') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceA(); }
          if (code === 'KeyD') { if (this.keys.KeyE) { this.eComboUsed = true; this.throughCharging = false; this.throughCharge = 0; } this.handleSetPieceDDown(); }
        }
      } else if (!pressed) {
        this.keys[code] = false;
        if (code === 'KeyE') {
          const ePower = clamp(this.throughCharge || 0.25, 0.22, 1.0);
          this.throughCharging = false;
          this.throughCharge = 0;
          if (!this.eComboUsed && !this.paused) {
            if (this.phase === 'playing') {
              this.handleActionETap(ePower);
            } else if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide && this.setPiece.kind !== 'penalty') {
              this.handleSetPieceETap(ePower);
            }
          }
        }
        if (code === 'KeyS' && this.passCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPiecePass();
          } else {
            this.releasePass();
          }
        }
        if (code === 'KeyA' && this.lobCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPieceLob();
          } else {
            this.releaseLob();
          }
        }
        if (code === 'KeyD' && this.shotCharging) {
          if (this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide) {
            this.releaseSetPieceShot();
          } else {
            this.releaseShot();
          }
        }
      }
    }

    setJoystick(x, z) {
      this.joyVec.x = x;
      this.joyVec.z = z;
    }

    togglePause(force) {
      this.paused = typeof force === 'boolean' ? force : !this.paused;
      if (!this.paused) {
        // Fecha qualquer janela de substituição aberta durante esta pausa
        this.subState.home.windowOpenInPause = false;
        this.subState.away.windowOpenInPause = false;
        this.inHalfTimeBreak = false;
        // Exibe na tela da partida as substituições feitas durante a pausa!
        if (this.pendingSubAnnouncements.length) {
          const msg = this.pendingSubAnnouncements.join('  •  ');
          this.pendingSubAnnouncements = [];
          this.banner(msg, 'info');
        }
      }
      return this.paused;
    }

    // ===== SUBSTITUIÇÕES (REGRA DO BRASILEIRÃO) & MUDANÇA DE TÁTICA =====

    getTeamRosterState(side) {
      const st = this.subState[side];
      return {
        side: side,
        isField: this.isField,
        formation: this.formations[side],
        playStyle: this.playStyles[side],
        used: st.used,
        maxSubs: this.isField ? 5 : 99,
        windows: st.windows,
        maxWindows: this.isField ? 3 : 99,
        inHalfTimeBreak: this.inHalfTimeBreak,
        starters: this.players.filter((p) => p.side === side),
        bench: st.bench.slice()
      };
    }

    canSubstitute(side) {
      if (!this.isField) return { ok: true }; // Futsal: substituições livres/volantes
      const st = this.subState[side];
      if (st.used >= 5) return { ok: false, reason: 'Limite de 5 substituições atingido (Regra do Brasileirão).' };
      // Intervalo NÃO consome janela de parada! E múltiplas trocas na mesma pausa contam como 1 janela!
      const needsNewWindow = !this.inHalfTimeBreak && !st.windowOpenInPause;
      if (needsNewWindow && st.windows >= 3) {
        return { ok: false, reason: 'Limite de 3 janelas de substituição atingido (Regra do Brasileirão).' };
      }
      return { ok: true };
    }

    substitutePlayer(side, outPlayerId, benchPlayerId) {
      const chk = this.canSubstitute(side);
      if (!chk.ok) return chk;
      const st = this.subState[side];
      const outIdx = this.players.findIndex((p) => p.side === side && p.id === outPlayerId);
      const benchIdx = st.bench.findIndex((b) => b.id === benchPlayerId);
      if (outIdx < 0 || benchIdx < 0) return { ok: false, reason: 'Jogador não encontrado.' };

      const outP = this.players[outIdx];
      const inData = st.bench[benchIdx];
      if (outP.isGK !== (inData.position === 'GOL')) {
        return { ok: false, reason: 'Goleiro só pode ser substituído por outro goleiro.' };
      }

      // Contabiliza substituição e janela (intervalo ou mesma pausa não soma nova janela!)
      st.used++;
      if (this.isField && !this.inHalfTimeBreak && !st.windowOpenInPause) {
        st.windows++;
        st.windowOpenInPause = true;
      }

      // Remove reserva do banco; no Futsal quem sai volta ao banco, no Campo quem sai não pode voltar!
      st.bench.splice(benchIdx, 1);
      if (!this.isField) {
        st.bench.push(outP.data);
      } else {
        st.subbedOutIds.add(outP.data.id);
      }

      // Reconstrói o modelo 3D com a aparência/cabelo/número do jogador que entra!
      const club = st.club;
      const kit = outP.isGK ? club.gkKit : club[st.kitField];
      const newModel = FIBA.buildPlayerModel({
        player: inData,
        kit: kit,
        clubAbbr: club.abbr,
        isGK: outP.isGK,
        expression: 'focado',
        wireframe: false
      });
      if (newModel.ball) newModel.ball.visible = false;
      newModel.root.position.copy(outP.pos);
      newModel.root.rotation.y = outP.facing;

      if (outP.model && outP.model.root) {
        this.scene.remove(outP.model.root);
        if (outP.model.dispose) outP.model.dispose();
      }
      this.scene.add(newModel.root);

      const resStat = inData.resistencia !== undefined ? inData.resistencia : 80;
      const freshStam = clamp(Math.round(56 + (resStat / 100) * 48), 72, 100);
      const outName = outP.data.name;

      outP.id = `${side}_${inData.id}`;
      outP.data = inData;
      outP.model = newModel;
      outP.stamina = freshStam;
      outP.maxStamina = freshStam;
      outP.stunTimer = 0;
      outP.actionLock = 0;
      outP.dribbleMove = null;

      const subText = `SUBSTITUIÇÃO (${club.abbr}): SAI #${outP.data.number === inData.number ? '' : ''}${outName.toUpperCase()} ⇄ ENTRA #${inData.number} ${inData.name.toUpperCase()}`;
      if (this.paused) {
        this.pendingSubAnnouncements.push(subText);
      } else {
        this.banner(subText, 'info');
      }
      return { ok: true, outName: outName, inName: inData.name };
    }

    setTeamFormation(side, newFormation) {
      if (!FIBA.FORMATIONS || !FIBA.FORMATIONS[newFormation]) return;
      this.formations[side] = newFormation;
      const formDef = FIBA.FORMATIONS[newFormation];
      this.players.forEach((p) => {
        if (p.side === side && formDef.slots[p.slotIdx]) {
          p.roleType = formDef.slots[p.slotIdx].roleType;
        }
      });
      const club = side === 'home' ? this.opts.homeClub : this.opts.awayClub;
      this.banner(`TÁTICA (${club.abbr}): ${newFormation}`, 'info');
    }

    // IA técnica: faz substituições automáticas de jogadores cansados e muda tática se estiver perdendo!
    updateAICoach(dt, forceHalfTime) {
      if (this.opts.demoMode) return;
      const cpuSide = this.humanSide === 'home' ? 'away' : 'home';
      const humSide = this.humanSide;

      if (!forceHalfTime) {
        this.aiCoachTimer -= dt;
        if (this.aiCoachTimer > 0) return;
        this.aiCoachTimer = 20.0 + Math.random() * 8.0;
      }

      // 1) Ajuste tático automático no 2º tempo conforme placar!
      if (this.isField && this.half === 2 && !this.aiTacticSwitched) {
        if (this.score[cpuSide] < this.score[humSide]) {
          this.aiTacticSwitched = true;
          this.playStyles[cpuSide] = 'ofensivo';
          const aggForm = Math.random() < 0.5 ? '4-2-4' : '3-3-4';
          this.setTeamFormation(cpuSide, aggForm);
        } else if (this.score[cpuSide] > this.score[humSide] && this.timeRemaining < (this.opts.halfMinutes * 60) * 0.45) {
          this.aiTacticSwitched = true;
          this.playStyles[cpuSide] = 'defensivo';
          this.setTeamFormation(cpuSide, '4-5-1');
        }
      }

      // 2) Substituição automática de jogador cansado (ou reforço ofensivo se perdendo)
      const chk = this.canSubstitute(cpuSide);
      if (!chk.ok) return;
      const st = this.subState[cpuSide];
      const fieldBench = st.bench.filter((b) => b.position !== 'GOL');
      if (!fieldBench.length) return;

      const cpuOutfield = this.players.filter((p) => p.side === cpuSide && !p.isGK && this.ballOwner !== p);
      if (!cpuOutfield.length) return;
      cpuOutfield.sort((a, b) => (a.maxStamina + a.stamina) - (b.maxStamina + b.stamina));
      const mostTired = cpuOutfield[0];
      const needTiredSub = mostTired.maxStamina < 76 || mostTired.stamina < 58 || (forceHalfTime && mostTired.maxStamina < 86);
      const needOffensiveSub = this.half === 2 && this.score[cpuSide] < this.score[humSide] && st.used < 3;

      if (needTiredSub || needOffensiveSub) {
        // Escolhe reserva da mesma posição ou atacante se estiver perdendo
        let chosen = fieldBench.find((b) => b.position === mostTired.data.position);
        if (needOffensiveSub && !needTiredSub) {
          chosen = fieldBench.find((b) => ['ATA', 'PON-E', 'PON-D', 'MEI-A'].includes(b.position)) || fieldBench[0];
        }
        chosen = chosen || fieldBench[0];
        if (chosen) {
          this.substitutePlayer(cpuSide, mostTired.id, chosen.id);
          // Fecha a janela da IA após a troca automática
          if (!forceHalfTime) st.windowOpenInPause = false;
        }
      }
    }

    // ESC durante animações de bola parada (lateral/falta/escanteio) ou retorno de gol pula direto para a cobrança!
    skipCurrentAnimation() {
      if (this.phase === 'setpiece_setup' && this.setPiece) {
        const sp = this.setPiece;
        sp.fetchStage = 'done';
        sp.foulAdjustDone = true;
        sp.helperPlayer = null;
        sp.setupTimer = 0;
        this.ballVel.set(0, 0, 0);
        if (sp.kind === 'goalkick') {
          this.players.forEach((p) => {
            p.pos.copy(p.setPieceTarget);
            p.vel.set(0, 0, 0);
            p.model.root.position.copy(p.pos);
          });
          this.completeGoalKickSetup(sp);
          return true;
        }
        this.players.forEach((p) => {
          p.pos.copy(p.setPieceTarget);
          p.vel.set(0, 0, 0);
          p.facing = sp.takers.includes(p)
            ? sp.aimAngle
            : Math.atan2(sp.spot.x - p.pos.x, sp.spot.z - p.pos.z);
          p.animId = p.isGK ? 'gk_idle' : (p.setPieceRole === 'wall' ? 'barreira_falta' : (sp.kind === 'throwin' && !this.isField && sp.takers.includes(p) ? 'idle_bola' : 'idle'));
          p.model.root.position.copy(p.pos);
          p.model.root.rotation.y = p.facing;
        });
        if (sp.kind === 'throwin' && this.isField && sp.takers[0]) {
          const tk = sp.takers[0];
          this.ballPos.set(tk.pos.x + Math.sin(sp.aimAngle) * 0.25, 1.48, tk.pos.z + Math.cos(sp.aimAngle) * 0.25);
        } else {
          this.ballPos.set(sp.spot.x, 0.13, sp.spot.z);
        }
        this.phase = 'setpiece_ready';
        if (sp.team === this.humanSide && !this.opts.demoMode) {
          this.activePlayer = sp.takers[sp.activeTakerIdx];
          if (sp.kind === 'throwin') {
            this.banner(
              this.isField
                ? 'ARREMESSO LATERAL (MÃOS): S Curto • A/D Longo • Setas Mirar'
                : 'LATERAL (COM O PÉ): S Toque • A Alto • D Forte • Setas Mirar',
              'info'
            );
          } else {
            const label = sp.kind === 'corner' ? 'ESCANTEIO' : sp.kind === 'penalty' ? 'PÊNALTI' : 'FALTA';
            this.banner(`${label}: D Chute • E+D Curva • S Toque • E+S Troca • A Alto • E+A Profund.`, 'info');
          }
        }
        return true;
      }
      if ((this.phase === 'goal' || this.phase === 'goal_return') && this.goalReturnState) {
        const ks = this.goalReturnState.kickoffSide;
        this.goalReturnState = null;
        this.resetPositions(ks);
        this.phase = 'playing';
        if (ks === this.humanSide) {
          this.sfx('playWhistle', false);
          this.banner('SAÍDA DE BOLA!', 'info');
        }
        return true;
      }
      return false;
    }

    setCameraMode(mode) {
      this.opts.cameraMode = mode;
    }

    getRawInputVec() {
      let ix = this.joyVec.x;
      let iz = this.joyVec.z;
      if (this.keys.ArrowRight) ix += 1;
      if (this.keys.ArrowLeft) ix -= 1;
      if (this.keys.ArrowDown) iz += 1;
      if (this.keys.ArrowUp) iz -= 1;
      const len = Math.hypot(ix, iz);
      if (len > 0.05) return { x: ix / len, z: iz / len, active: true, isJoy: Math.hypot(this.joyVec.x, this.joyVec.z) > 0.05 };
      return { x: 0, z: 0, active: false, isJoy: false };
    }

    // Interpola suavemente o ângulo de direção para criar pontos intermediários contínuos entre as 8 setas
    updateSmoothInput(dt) {
      const raw = this.getRawInputVec();
      if (!raw.active) {
        this.smoothInputActive = false;
        return;
      }
      const targetAngle = Math.atan2(raw.x, raw.z);
      if (raw.isJoy || !this.smoothInputActive) {
        // Joystick analógico ou arrancada a partir do repouso: resposta imediata
        this.smoothInputAngle = targetAngle;
      } else {
        // Já em movimento: transita de forma ágil pelos ângulos intermediários (mais rápido nas reversões)
        const diff = Math.atan2(Math.sin(targetAngle - this.smoothInputAngle), Math.cos(targetAngle - this.smoothInputAngle));
        const turnRate = Math.abs(diff) > 2.1 ? 14.5 : 8.5;
        const maxStep = turnRate * dt;
        if (Math.abs(diff) <= maxStep) {
          this.smoothInputAngle = targetAngle;
        } else {
          this.smoothInputAngle += Math.sign(diff) * maxStep;
        }
      }
      this.smoothInputActive = true;
    }

    getInputDir() {
      if (this.smoothInputActive) {
        return {
          x: Math.sin(this.smoothInputAngle),
          z: Math.cos(this.smoothInputAngle),
          active: true
        };
      }
      const refFacing = this.activePlayer ? this.activePlayer.facing : Math.PI / 2;
      return { x: Math.sin(refFacing), z: Math.cos(refFacing), active: false };
    }

    findBestPassTarget(passer, aimDir, minDist) {
      const mates = this.players.filter((p) => p.side === passer.side && p !== passer);
      if (!mates.length) return null;
      const minD = minDist !== undefined ? minDist : 1.0;
      let best = null, bestScore = -1e9;
      mates.forEach((m) => {
        const dx = m.pos.x - passer.pos.x;
        const dz = m.pos.z - passer.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minD) return;
        const dot = (dx / dist) * aimDir.x + (dz / dist) * aimDir.z;
        let sc = dot * 2.5 - dist * 0.055;
        if (this.oneTwoTarget === m && this.oneTwoTimer > 0) sc += 2.2;
        if (sc > bestScore) { bestScore = sc; best = m; }
      });
      return best;
    }

    // ===== COMANDOS DE JOGO ABERTO =====

    // Saída de bola obrigatória: qualquer comando toca para o companheiro mais próximo;
    // se apertar A apontando para trás (ArrowLeft), lança no peito do goleiro que domina no peito e joga com os pés!
    onFirstKickoffTouch() {
      if (!this.matchFirstTouchDone && !this.opts.demoMode) {
        this.matchFirstTouchDone = true;
        // Campo (11x11) e Quadra de Futsal Oficial tocam musics/supporters.mp3; Bairro e Cyberpunk tocam musics/city.mp3
        const useSupporters = this.isField || !this.isClandestino;
        FIBA.sound.startMatchAmbience(useSupporters);
      }
    }

    handleKickoffCommand(code) {
      const p = this.ballOwner;
      if (!p || p.side !== this.humanSide) return;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();

      const aimingBack = this.humanSide === 'home'
        ? (!!this.keys.ArrowLeft || this.joyVec.x < -0.35)
        : (!!this.keys.ArrowRight || this.joyVec.x > 0.35);
      if (code === 'KeyA' && aimingBack) {
        const gk = this.players.find((m) => m.side === this.humanSide && m.isGK);
        if (gk) {
          this.ballOwner = null;
          this.ballLockTimer = 0.22;
          this.ballSpin = 0;
          this.lastTouchTeam = this.humanSide;
          this.lastPassFromHuman = true;
          this.stats.passes[this.humanSide]++;
          this.passAssist = { target: gk, timer: 2.2, lead: false, chestControl: true };

          const dx = gk.pos.x - p.pos.x;
          const dz = gk.pos.z - p.pos.z;
          const dist = Math.max(1.0, Math.hypot(dx, dz));
          const flightTime = clamp(dist / 13.5, 0.55, 1.05);
          // Bola chega exatamente na altura do peito do goleiro (~1.25m)
          const vy = (1.25 - 0.18 + 0.5 * 16.5 * flightTime * flightTime) / flightTime;

          this.ballPos.set(p.pos.x + (dx / dist) * 0.48, 0.18, p.pos.z + (dz / dist) * 0.48);
          this.ballVel.set(dx / flightTime, vy, dz / flightTime);

          p.facing = Math.atan2(dx, dz);
          p.animId = 'lancamento_alto';
          p.animTime = 0;
          p.actionLock = 0.36;
          this.activePlayer = gk;
          this.sfx('playKick', 0.95);
          this.banner('RECUO NO PEITO DO GOLEIRO!', 'info');
          return;
        }
      }

      // Qualquer outro comando na saída de bola: toca para o companheiro mais próximo!
      const mates = this.players.filter((m) => m.side === this.humanSide && m !== p && !m.isGK);
      mates.sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos));
      const nearest = mates[0] || this.players.find((m) => m.side === this.humanSide && m !== p);
      this.executePass(p, nearest, false, false, false);
    }

    // E + W com o goleiro segurando a bola nas mãos: coloca a bola no pé para sair jogando!
    handleActionEW() {
      const p = this.activePlayer;
      if (!p || !p.isGK || this.ballOwner !== p || !p.gkHoldingHands) return;
      p.gkHoldingHands = false;
      this.sfx('playKick', 0.45);
      this.banner('GOLEIRO NO PÉ — SAI JOGANDO!', 'info');
    }

    // E (toque ou segurado com a posse, inclusive no Tiro de Meta): Lançamento rasteiro (enfiada) com força proporcional ao tempo pressionado!
    // Detecta um companheiro próximo na direção e lança SEMPRE levemente à frente dele (nunca exatamente na reta/pé dele)!
    handleActionETap(power) {
      const p = this.activePlayer;
      if (!p || p.stunTimer > 0 || this.ballOwner !== p) return;
      const pwr = clamp(power !== undefined ? power : 0.45, 0.22, 1.0);
      const attackDir = p.side === 'home' ? 1 : -1;
      const dir = this.getInputDir();

      // Permite frente, diagonais e cima/baixo (apenas impede recuo para trás do próprio ataque)
      let aimX = dir.active ? dir.x : attackDir;
      let aimZ = dir.active ? dir.z : 0;
      if (aimX * attackDir < 0) aimX = 0;
      if (Math.hypot(aimX, aimZ) < 0.1) aimX = attackDir;
      const aimLen = Math.hypot(aimX, aimZ);
      aimX /= aimLen;
      aimZ /= aimLen;

      // Detecta o melhor companheiro próximo na direção apontada (mais força prioriza alvos mais distantes!)
      const mates = this.players.filter((m) => m.side === p.side && m !== p && !m.isGK);
      const minDist = pwr > 0.68 ? 5.5 : 1.0;
      const target = this.findBestPassTarget(p, { x: aimX, z: aimZ }, minDist)
        || this.findBestPassTarget(p, { x: aimX, z: aimZ }, 1.0)
        || mates.slice().sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
      if (!target) return;

      // Lança SEMPRE levemente à frente do companheiro no sentido do ataque/corrida (distância cresce com a força segurada!)
      const leadFwd = (this.isField ? 3.8 : 2.2) + pwr * (this.isField ? 4.8 : 2.4);
      const leadSide = Math.abs(aimZ) > 0.35 ? Math.sign(aimZ) * (this.isField ? 1.4 : 0.85) : 0;
      const spaceX = clamp(target.pos.x + attackDir * leadFwd, -this.B.halfLength + 2.0, this.B.halfLength - 2.0);
      const spaceZ = clamp(target.pos.z + leadSide, -this.B.halfWidth + 1.2, this.B.halfWidth - 1.2);

      p.gkHoldingHands = false;
      this.ballOwner = null;
      this.ballLockTimer = 0.20;
      this.ballSpin = 0;
      this.passAssist = null; // Enfiada de botão E solto NÃO tem recepção automática (jogador corre para pegar!)
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastTouchTeam = p.side;
      this.lastPassFromHuman = true;
      this.stats.passes[p.side]++;

      const dx = spaceX - p.pos.x;
      const dz = spaceZ - p.pos.z;
      const dist = Math.max(0.6, Math.hypot(dx, dz));
      const speed = clamp(dist * (1.15 + pwr * 0.45) + 3.8 + pwr * 5.2, 11.5, 25.5);

      this.ballPos.set(p.pos.x + (dx / dist) * 0.5, 0.14, p.pos.z + (dz / dist) * 0.5);
      this.ballVel.set((dx / dist) * speed, 0.25, (dz / dist) * speed);

      p.facing = Math.atan2(dx, dz);
      p.animId = 'passe_curto_chapa';
      p.animTime = 0;
      p.actionLock = 0.34;

      // Impulso inicial no companheiro para correr e pegar no espaço vazio
      const runDx = spaceX - target.pos.x;
      const runDz = spaceZ - target.pos.z;
      const runD = Math.max(0.2, Math.hypot(runDx, runDz));
      target.vel.x = (runDx / runD) * 7.8;
      target.vel.z = (runDz / runD) * 7.8;
      this.activePlayer = target;

      this.sfx('playPass', 0.78 + pwr * 0.25);
      this.banner('ENFIADA NO ESPAÇO!', 'info');
    }

    // S: Carrega força do passe enquanto pressionado (com bola) / Trocar jogador imediato (sem bola)
    // E+S: Tabelinha automática
    handleActionS() {
      const p = this.activePlayer;
      if (!p || p.stunTimer > 0) return;

      if (this.ballOwner === p) {
        this.passCharging = true;
        this.passCharge = 0.18;
        this.passOneTwoMode = !!this.keys.KeyE;
      } else {
        // S sem bola: alterna para o jogador mais próximo da bola (inclusive o goleiro!).
        // Se estiver pressionando alguma seta junto com S, prioriza o jogador mais próximo da bola naquela direção!
        const candidates = this.players.filter((x) => x.side === this.humanSide && x !== p);
        if (!candidates.length) return;
        const dir = this.getRawInputVec();
        if (dir.active) {
          const scored = candidates.map((c) => {
            const vx = c.pos.x - p.pos.x;
            const vz = c.pos.z - p.pos.z;
            const vLen = Math.max(0.05, Math.hypot(vx, vz));
            const dot = (vx * dir.x + vz * dir.z) / vLen;
            const distBall = c.pos.distanceTo(this.ballPos);
            return { c: c, dot: dot, distBall: distBall };
          });
          const inDir = scored.filter((item) => item.dot > 0.20);
          if (inDir.length) {
            inDir.sort((a, b) => (a.distBall + (1 - a.dot) * 3.8) - (b.distBall + (1 - b.dot) * 3.8));
            this.activePlayer = inDir[0].c;
            return;
          }
        }
        candidates.sort((a, b) => a.pos.distanceTo(this.ballPos) - b.pos.distanceTo(this.ballPos));
        this.activePlayer = candidates[0];
      }
    }

    releasePass() {
      const p = this.activePlayer;
      this.passCharging = false;
      const power = clamp(this.passCharge, 0.2, 1.0);
      const isOneTwo = this.passOneTwoMode || !!this.keys.KeyE;
      this.passCharge = 0;
      this.passOneTwoMode = false;
      if (!p || this.ballOwner !== p) return;

      const dir = this.getInputDir();
      // Quanto mais tempo segurar S, prioriza também alvos mais distantes naquela direção e aplica mais força!
      const minDist = power > 0.72 ? 4.0 : 0.9;
      const target = this.findBestPassTarget(p, dir, minDist) || this.findBestPassTarget(p, dir, 0.9);
      this.executePass(p, target, false, isOneTwo, false, power);
    }

    // A: Carrega força do lançamento alto enquanto pressionado (com bola) / Carrinho imediato (sem bola)
    // E+A: Assistência aérea na área para Voleio ou Bicicleta (ou reposição rasteira do goleiro)!
    handleActionA() {
      const p = this.activePlayer;
      if (!p || p.stunTimer > 0) return;

      if (this.ballOwner === p) {
        this.lobCharging = true;
        this.lobCharge = 0.18;
        this.lobSpecialMode = !!this.keys.KeyE;
      } else if (!this.ballOwner && this.isBallHeadingToGK(this.humanSide)) {
        // Comando antecipado de cruzamento/lançamento de primeira enquanto a bola recuada chega ao goleiro!
        this.gkBackpassQueue = { action: 'lob', timer: 1.85 };
      } else if (p.challengeCooldown <= 0) {
        this.executeSlideTackle(p);
      }
    }

    releaseLob() {
      const p = this.activePlayer;
      this.lobCharging = false;
      const power = clamp(this.lobCharge, 0.2, 1.0);
      const isSpecial = this.lobSpecialMode || !!this.keys.KeyE;
      this.lobCharge = 0;
      this.lobSpecialMode = false;
      if (!p || this.ballOwner !== p) return;

      if (p.isGK && p.gkHoldingHands) {
        const dir = this.getInputDir();
        const target = this.findBestPassTarget(p, dir, power > 0.65 ? 5.0 : 1.2) || this.findBestPassTarget(p, dir, 1.2);
        p.gkHoldingHands = false;
        if (isSpecial) {
          this.executePass(p, target, false, false, true, power);
          this.banner('REPOSIÇÃO RASTEIRA!', 'info');
        } else {
          this.executePass(p, target, true, false, false, power);
          this.banner('LANÇAMENTO DO GOLEIRO!', 'info');
        }
        return;
      }

      if (isSpecial) {
        this.executeAerialAssist(p, power);
        return;
      }
      const dir = this.getInputDir();
      const minDist = power > 0.68 ? 5.5 : 1.2;
      const target = this.findBestPassTarget(p, dir, minDist) || this.findBestPassTarget(p, dir, 1.2);
      this.executePass(p, target, true, false, false, power);
    }

    // E+A: Assistência aérea para companheiro finalizar de Bicicleta (à frente da bola) ou Voleio (atrás da bola)!
    executeAerialAssist(passer, power) {
      const attackDir = passer.side === 'home' ? 1 : -1;
      const boxX = attackDir * (this.B.halfLength - (this.isField ? 6.5 : 3.6));
      const mates = this.players.filter((m) => m.side === passer.side && m !== passer && !m.isGK);
      if (!mates.length) return;

      // Escolhe o melhor companheiro na direção apontada ou o mais próximo da área adversária
      const dir = this.getInputDir();
      let target = null;
      if (dir.active) {
        target = this.findBestPassTarget(passer, dir, 1.5);
      }
      if (!target) {
        mates.sort((a, b) => Math.hypot(a.pos.x - boxX, a.pos.z) - Math.hypot(b.pos.x - boxX, b.pos.z));
        target = mates[0];
      }

      // Ponto aéreo de assistência próximo ao companheiro (levemente adiantado, sem nunca chutar direto pro gol!)
      const boxLimitX = this.B.halfLength - (this.isField ? 4.2 : 2.6);
      const leadX = this.isField ? 2.4 : 1.35;
      const destX = clamp(target.pos.x + attackDir * leadX, -boxLimitX, boxLimitX);
      const destZ = clamp(target.pos.z * 0.88, -this.B.halfWidth + 1.8, this.B.halfWidth - 1.8);

      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.ballSpin = 0;
      this.passAssist = null;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastActionWasShot = false;
      this.lastTouchTeam = passer.side;
      this.lastPassFromHuman = true;
      this.stats.passes[passer.side]++;

      const dx = destX - passer.pos.x;
      const dz = destZ - passer.pos.z;
      const dist = Math.max(1.2, Math.hypot(dx, dz));
      const pwr = clamp(power !== undefined ? power : 0.45, 0.2, 1.0);
      // Velocidade horizontal suave de cruzamento/assistência em arco alto (não chute forte!)
      const cruiseSpeed = this.isField ? (8.2 + pwr * 4.4) : (6.6 + pwr * 3.0);
      const flightTime = clamp(dist / cruiseSpeed, 0.78, 1.75);
      // Arco alto por cima da marcação chegando descendo na altura ideal de voleio/bicicleta (~1.68m)
      const vy = clamp((1.68 - 0.24 + 0.5 * 16.5 * flightTime * flightTime) / flightTime, 7.2, 14.2);

      this.ballPos.set(passer.pos.x + (dx / dist) * 0.5, 0.24, passer.pos.z + (dz / dist) * 0.5);
      this.ballVel.set(dx / flightTime, vy, dz / flightTime);

      passer.facing = Math.atan2(dx, dz);
      passer.animId = 'lancamento_alto';
      passer.animTime = 0;
      passer.actionLock = 0.40;

      // Seleção do jogador só troca quando a bola estiver chegando perto do destino final!
      this.aerialAssist = {
        side: passer.side,
        passer: passer,
        target: target,
        dest: new THREE.Vector3(destX, 0, destZ),
        flightTime: flightTime,
        elapsed: 0,
        switched: false,
        timer: flightTime + 1.4
      };
      this.sfx('playPass', 0.95);
      this.banner('ASSISTÊNCIA AÉREA!', 'info');
    }

    // Q: 5 Dribles especiais com a posse de bola (Q+→ Elástico, Q+← Giro 360°, Q+↑ Puxada Cima, Q+↓ Puxada Baixo, Q+Q Salto nos Tornozelos)
    // Sem a bola: Bote em pé limpo / Cercar
    handleActionQ() {
      const p = this.activePlayer;
      if (!p || p.stunTimer > 0) return;

      if (this.ballOwner === p && !p.gkHoldingHands) {
        const now = performance.now();
        const isDoubleQ = (now - this.lastQTapTs) < 340;
        this.lastQTapTs = now;

        const atkDir = p.side === 'home' ? 1 : -1;
        let type = 'elastico';
        let animId = 'drible_elastico';
        let duration = 0.56;
        let label = 'ELÁSTICO!';
        let sideSign = p.pos.z >= 0 ? -1 : 1;

        if (isDoubleQ) {
          // 5) Q apertado duas vezes rápidas: salta sobre o adversário com a bola presa entre os tornozelos!
          type = 'salto_tornozelos';
          animId = 'drible_salto_tornozelos';
          duration = 0.64;
          label = 'SALTO COM A BOLA NOS TORNOZELOS!';
        } else if ((atkDir > 0 && (this.keys.ArrowRight || this.joyVec.x > 0.45)) || (atkDir < 0 && (this.keys.ArrowLeft || this.joyVec.x < -0.45))) {
          // 1) Q + Frente: Elástico (empurra fora, puxa dentro, corpo esquiva pro lado e volta atrás do adversário em velocidade)
          type = 'elastico';
          animId = 'drible_elastico';
          duration = 0.56;
          label = 'ELÁSTICO!';
        } else if ((atkDir > 0 && (this.keys.ArrowLeft || this.joyVec.x < -0.45)) || (atkDir < 0 && (this.keys.ArrowRight || this.joyVec.x > 0.45))) {
          // 2) Q + Trás: Giro 360° protegendo a bola com leve avanço pelo adversário
          type = 'giro_360';
          animId = 'drible_360';
          duration = 0.62;
          label = 'GIRO 360°!';
        } else if (this.keys.ArrowUp || this.joyVec.z < -0.45) {
          // 3) Q + Cima: Puxa a bola para cima passando o pé pela bola
          type = 'puxada_cima';
          animId = 'drible_puxada_cima';
          duration = 0.46;
          sideSign = -1;
          label = 'PUXADA PRA CIMA!';
        } else if (this.keys.ArrowDown || this.joyVec.z > 0.45) {
          // 4) Q + Baixo: Puxa a bola para baixo passando o pé pela bola
          type = 'puxada_baixo';
          animId = 'drible_puxada_baixo';
          duration = 0.46;
          sideSign = 1;
          label = 'PUXADA PRA BAIXO!';
        } else {
          // Q sem seta: finta / elástico padrão
          type = 'elastico';
          animId = 'drible_elastico';
          duration = 0.52;
          label = 'ELÁSTICO!';
        }

        p.animId = animId;
        p.animTime = 0;
        p.actionLock = duration;
        p.dribbleBoost = duration + 0.25;
        p.stealImmunity = Math.max(p.stealImmunity, duration + 0.18);
        p.dribbleMove = {
          type: type,
          elapsed: 0,
          duration: duration,
          atkDir: atkDir,
          sideSign: sideSign,
          startFacing: p.facing
        };

        // Desequilibra marcador adversário bem próximo (ankle breaker baseado em DRI vs DEF!)
        this.players.forEach((opp) => {
          if (opp.side !== p.side && !opp.isGK && opp.pos.distanceTo(p.pos) < 2.2) {
            const driPower = (p.data.dribbling || 80) + (type === 'salto_tornozelos' ? 14 : 8);
            const defPower = (opp.data.defending || 75);
            if (driPower + (Math.random() * 18 - 9) >= defPower) {
              opp.stunTimer = Math.max(opp.stunTimer, 0.55);
            }
          }
        });

        this.sfx('playKick', 0.55);
        this.banner(label, 'info');
      } else {
        // Sem a bola: se o adversário (ou bola solta) está dentro da nossa área, Q manda o GOLEIRO sair em cima da bola!
        const oppThreatInBox = (!this.ballOwner || this.ballOwner.side !== this.humanSide) && this.isBallInOwnBox(this.humanSide);
        if (oppThreatInBox) {
          const gk = this.players.find((pl) => pl.side === this.humanSide && pl.isGK);
          if (gk) {
            if (p === gk) {
              this.executeGKDiveGrab(gk);
            } else {
              gk.gkRushTimer = 1.65;
              this.banner('GOLEIRO SAI NA BOLA!', 'info');
            }
            return;
          }
        }
        if (p.challengeCooldown <= 0) {
          this.executeStandingTackle(p);
        }
      }
    }

    isBallInOwnBox(side) {
      const ownGoalX = side === 'home' ? -this.B.halfLength : this.B.halfLength;
      if (this.isField) {
        return Math.abs(this.ballPos.x - ownGoalX) <= (this.B.boxDepth || 13.5) + 1.5
          && Math.abs(this.ballPos.z) <= (this.B.boxHalfWidth || 12.5) + 1.0;
      }
      return Math.hypot(this.ballPos.x - ownGoalX, this.ballPos.z) <= (this.B.areaRadius || 5.8) + 1.2;
    }

    // Goleiro se joga com os braços abertos tentando agarrar a bola (saída no Q ou manual com S + D/Q)!
    executeGKDiveGrab(gk) {
      if (gk.challengeCooldown > 0) return;
      gk.gkRushTimer = 0;
      gk.challengeCooldown = 0.90;
      const dx = this.ballPos.x - gk.pos.x;
      const dz = this.ballPos.z - gk.pos.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const nx = dx / d;
      const nz = dz / d;
      gk.facing = Math.atan2(nx, nz);
      gk.vel.set(nx * 7.8, 0, nz * 7.8);
      gk.animId = Math.abs(nz) > 0.55 ? 'gk_defesa_rasteira' : 'gk_defesa_cruz';
      gk.animTime = 0;
      gk.actionLock = 0.52;

      if (d < 2.25) {
        const victim = this.ballOwner;
        if (!victim || victim.side !== gk.side) {
          const gkPower = (gk.data.defending || 80) + (gk.data.acceleration || 76) * 0.25 + 10 + (Math.random() * 20 - 10);
          const offPower = victim ? ((victim.data.dribbling || 78) + (victim.dribbleBoost > 0 ? 18 : 0) + (Math.random() * 20 - 10)) : 40;
          if (!victim || gkPower >= offPower) {
            if (victim) victim.stunTimer = 0.45;
            this.ballOwner = gk;
            gk.gkHoldingHands = true;
            this.lastTouchTeam = gk.side;
            this.ballLockTimer = 0.28;
            gk.stealImmunity = 0.80;
            this.passAssist = null;
            this.stats.saves[gk.side]++;
            this.sfx('playGoalkeeperCatch');
            this.sfx('playSupportersNormal');
            this.banner('SAÍDA CORAJOSA DO GOLEIRO!', 'info');
            if (gk.side === this.humanSide && !this.opts.demoMode) this.activePlayer = gk;
          } else if (victim) {
            victim.stealImmunity = 0.45;
          }
        }
      }
    }

    // D: Iniciar carga de chute (com bola) / Tentar tomar a bola encostado no adversário (sem bola) ou defesa GK
    handleActionDDown() {
      const p = this.activePlayer;
      if (!p || p.stunTimer > 0) return;

      if (this.ballOwner === p) {
        this.shotCharging = true;
        this.shotCharge = 0.15;
        this.shotCurveMode = !!this.keys.KeyE;
      } else if (!this.ballOwner && this.isBallHeadingToGK(this.humanSide)) {
        // Comando antecipado de chute de primeira para frente enquanto a bola recuada chega ao goleiro!
        this.gkBackpassQueue = { action: 'shoot', timer: 1.85 };
      } else if (p.isGK) {
        this.executeGKDiveGrab(p);
      } else if (p.challengeCooldown <= 0) {
        this.executeStandingTackle(p);
      }
    }

    executeFakeShot(p) {
      p.animId = 'drible_finta';
      p.animTime = 0;
      p.actionLock = 0.30;
      p.dribbleBoost = 0.55;
      p.stealImmunity = 0.5;
      this.players.forEach((opp) => {
        if (opp.side !== p.side && opp.pos.distanceTo(p.pos) < 2.6) {
          opp.stunTimer = 0.55;
        }
      });
      this.banner('FINTA DE CHUTE!', 'info');
      this.sfx('playKick', 0.45);
    }

    releaseShot() {
      const p = this.activePlayer;
      this.shotCharging = false;
      const power = clamp(this.shotCharge, 0.25, 1.0);
      this.shotCharge = 0;
      const isFinesse = !!this.keys.KeyE || this.shotCurveMode;
      this.shotCurveMode = false;
      if (!p || this.ballOwner !== p) return;

      if (p.isGK && p.gkHoldingHands) {
        this.executeGKPunt(p, power);
        return;
      }

      if (isFinesse) {
        // E + D: Chute colocado fazendo curva no ângulo!
        this.executeFinesseAngleShot(p, power);
        return;
      }
      this.executeShot(p, power, null, false);
    }

    // E + D com a posse: Chute colocado com curva no ângulo!
    executeFinesseAngleShot(shooter, power) {
      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastActionWasShot = true;
      this.lastTouchTeam = shooter.side;
      this.lastPassFromHuman = false;
      this.stats.shots[shooter.side]++;

      const attackDir = shooter.side === 'home' ? 1 : -1;
      const targetGoalX = attackDir * this.B.halfLength;

      // Mira no ângulo superior (canto oposto ou escolhido pelas setas Up/Down)
      let cornerSign = shooter.pos.z >= 0 ? -1 : 1;
      if (this.keys.ArrowUp) cornerSign = -1;
      else if (this.keys.ArrowDown) cornerSign = 1;

      const targetZ = cornerSign * (this.B.goalHalfWidth - 0.26);
      // Abre o ângulo inicial para fora e aplica efeito Magnus (curva) fechando no ângulo!
      const preCurveZ = targetZ - cornerSign * 1.45;
      let dx = targetGoalX - shooter.pos.x;
      let dz = preCurveZ - shooter.pos.z;
      const dist = Math.max(0.6, Math.hypot(dx, dz));
      dx /= dist;
      dz /= dist;

      const statPower = (shooter.data.shotPower || 80) / 100;
      const speed = (14.2 + power * 9.2) * (0.88 + statPower * 0.24);
      // Trajetória bem mais alta buscando o ângulo superior do gol!
      const vy = 5.4 + power * 3.2;

      this.ballPos.set(shooter.pos.x + dx * 0.5, 0.22, shooter.pos.z + dz * 0.5);
      this.ballVel.set(dx * speed, vy, dz * speed);
      // Curva acentuada em direção ao ângulo escolhido
      this.ballSpin = cornerSign * attackDir * 11.2;

      shooter.facing = Math.atan2(dx, dz);
      shooter.animId = 'chute_bico_trivela';
      shooter.animTime = 0;
      shooter.actionLock = 0.45;
      this.sfx('playKick', 1.15);
      this.banner('COLOCADA NO ÂNGULO!', 'info');
    }

    // Goleiro com a bola nas mãos + D (com pressão/força): joga ao ar e chuta para frente!
    executeGKPunt(gk, power) {
      const pwr = power !== undefined ? clamp(power, 0.25, 1.0) : 0.72;
      gk.gkHoldingHands = false;
      this.ballOwner = null;
      this.ballLockTimer = 0.25;
      this.ballSpin = 0;
      this.passAssist = null;
      this.kickoffWaiting = false;
      this.lastTouchTeam = gk.side;
      this.lastPassFromHuman = false;

      const dir = gk.side === this.humanSide && !this.opts.demoMode
        ? this.getInputDir()
        : { x: gk.side === 'home' ? 1 : -1, z: (Math.random() - 0.5) * 0.4 };
      const len = Math.max(0.05, Math.hypot(dir.x, dir.z));
      const dx = dir.x / len;
      const dz = dir.z / len;

      const statFactor = 0.86 + ((gk.data.shotPower || 75) / 100) * 0.26;
      const speed = (12.2 + pwr * 12.8) * statFactor;
      const vy = 4.8 + pwr * 4.4;
      this.ballPos.set(gk.pos.x + dx * 0.55, 0.85, gk.pos.z + dz * 0.55);
      this.ballVel.set(dx * speed, vy, dz * speed);

      gk.facing = Math.atan2(dx, dz);
      gk.animId = 'gk_chutao_ar';
      gk.animTime = 0;
      gk.actionLock = 0.58;
      this.sfx('playKick', 0.92 + pwr * 0.35);
      this.banner('CHUTÃO DO GOLEIRO!', 'info');
    }

    isBallHeadingToGK(side) {
      if (this.ballOwner || this.lastTouchTeam !== side) return false;
      const gk = this.players.find((pl) => pl.side === side && pl.isGK);
      if (!gk) return false;
      if (this.passAssist && this.passAssist.target === gk) return true;
      const toGkX = gk.pos.x - this.ballPos.x;
      const toGkZ = gk.pos.z - this.ballPos.z;
      const dist = Math.hypot(toGkX, toGkZ);
      if (dist < 1.2) return true;
      const velSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (velSpd < 1.2) return false;
      const dot = (toGkX * this.ballVel.x + toGkZ * this.ballVel.z) / (dist * velSpd);
      return dot > 0.55 && dist < (this.isField ? 36 : 18);
    }

    executeGKFirstTimeClear(gk, mode) {
      const attackDir = gk.side === 'home' ? 1 : -1;
      const aim = (gk.side === this.humanSide && !this.opts.demoMode && this.smoothInputActive)
        ? this.getInputDir()
        : { x: attackDir, z: (Math.random() - 0.5) * 0.45 };
      let dx = aim.x * attackDir > 0.25 ? aim.x : attackDir;
      let dz = aim.z;
      const len = Math.max(0.05, Math.hypot(dx, dz));
      dx /= len;
      dz /= len;

      gk.gkHoldingHands = false;
      this.ballOwner = null;
      this.ballLockTimer = 0.26;
      this.ballSpin = 0;
      this.passAssist = null;
      this.lastTouchTeam = gk.side;
      this.lastActionWasShot = false;
      this.lastPassFromHuman = (gk.side === this.humanSide && !this.opts.demoMode);

      if (mode === 'header') {
        const speed = 13.5 + Math.random() * 2.5;
        this.ballPos.set(gk.pos.x + dx * 0.45, Math.max(1.45, this.ballPos.y), gk.pos.z + dz * 0.45);
        this.ballVel.set(dx * speed, 4.6, dz * speed);
        gk.facing = Math.atan2(dx, dz);
        gk.animId = 'gk_cabeceio_frente';
        gk.animTime = 0;
        gk.actionLock = 0.52;
        this.sfx('playKick', 0.85);
        this.banner('GOLEIRO CABECEIA PRA FRENTE!', 'info');
      } else if (mode === 'lob') {
        const speed = 16.8;
        this.ballPos.set(gk.pos.x + dx * 0.52, 0.22, gk.pos.z + dz * 0.52);
        this.ballVel.set(dx * speed, 7.6, dz * speed);
        gk.facing = Math.atan2(dx, dz);
        gk.animId = 'lancamento_alto';
        gk.animTime = 0;
        gk.actionLock = 0.48;
        this.sfx('playKick', 1.15);
        this.banner('GOLEIRO LANÇA DE PRIMEIRA!', 'info');
      } else {
        const speed = 20.5;
        this.ballPos.set(gk.pos.x + dx * 0.52, 0.22, gk.pos.z + dz * 0.52);
        this.ballVel.set(dx * speed, 5.2, dz * speed);
        gk.facing = Math.atan2(dx, dz);
        gk.animId = 'chute_padrao';
        gk.animTime = 0;
        gk.actionLock = 0.48;
        this.sfx('playKick', 1.25);
        this.banner('GOLEIRO CHUTA DE PRIMEIRA!', 'info');
      }
    }

    // Saída de bola variada da IA: toque pro lado no círculo, pra frente, pra trás ou lançamento no peito do goleiro!
    executeAIKickoff(p) {
      const attackDir = p.side === 'home' ? 1 : -1;
      const mates = this.players.filter((m) => m.side === p.side && m !== p && !m.isGK);
      const gk = this.players.find((m) => m.side === p.side && m.isGK);
      const style = (this.playStyles && this.playStyles[p.side]) || 'equilibrado';

      // Peso das 4 variações conforme estilo do time
      const r = Math.random();
      const sideCut = style === 'ofensivo' ? 0.34 : 0.32;
      const fwdCut = sideCut + (style === 'ofensivo' ? 0.32 : style === 'defensivo' ? 0.14 : 0.24);
      const backCut = fwdCut + (style === 'defensivo' ? 0.32 : 0.26);

      if (r < sideCut && mates.length) {
        // 1) Toque para o lado dentro do círculo central (para o 2º cobrador)
        const sideMate = mates.slice().sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
        this.executePass(p, sideMate, false, false, false, 0.36);
      } else if (r < fwdCut && mates.length) {
        // 2) Toque para frente (em direção ao ataque)
        const fwdMate = mates.slice().sort((a, b) => (b.pos.x * attackDir) - (a.pos.x * attackDir))[0];
        this.executePass(p, fwdMate, false, false, false, 0.55);
      } else if (r < backCut && mates.length) {
        // 3) Toque para trás (meio-campista / zagueiro atrás do círculo)
        const backMates = mates.filter((m) => (m.pos.x - p.pos.x) * attackDir < -1.0);
        const backTarget = (backMates.length ? backMates : mates)
          .slice()
          .sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
        this.executePass(p, backTarget, false, false, false, 0.52);
      } else if (gk) {
        // 4) Lançamento alto para trás no peito do goleiro!
        this.executePass(p, gk, true, false, false, 0.62);
        if (this.passAssist) this.passAssist.chestControl = true;
      } else if (mates.length) {
        this.executePass(p, mates[0], false, false, false, 0.45);
      }
    }

    // ===== SISTEMA DE DISPUTA: CAPACIDADE DEFENSIVA VS OFENSIVA =====

    // Bote limpo em pé (botão Q sem bola): disputa técnica DEF vs DRI, nunca faz falta
    executeStandingTackle(actor) {
      actor.challengeCooldown = 0.70;
      actor.animId = 'marcando_defesa';
      actor.actionLock = 0.28;

      const victim = this.ballOwner;
      if (!victim || victim.side === actor.side || victim.stealImmunity > 0) return;

      const dist = actor.pos.distanceTo(victim.pos);
      if (dist > 1.55) return;

      // Capacidade defensiva vs capacidade ofensiva (drible + agilidade)
      const defPower = (actor.data.defending || 75) + (actor.data.acceleration || 75) * 0.2 + (Math.random() * 24 - 12);
      const offPower = (victim.data.dribbling || 78) + (victim.dribbleBoost > 0 ? 22 : 0) + (victim.data.acceleration || 75) * 0.2 + (Math.random() * 24 - 12);

      if (defPower > offPower) {
        this.ballOwner = actor;
        this.lastTouchTeam = actor.side;
        this.ballLockTimer = 0.20;
        actor.stealImmunity = 0.65;
        victim.stunTimer = 0.35;
        this.stats.tackles[actor.side]++;
        this.sfx('playTackleSuccess');
        if (actor.side === this.humanSide && !this.opts.demoMode) this.activePlayer = actor;
      } else {
        // Atacante protege e escapa sem truncar o jogo!
        victim.stealImmunity = 0.55;
        actor.actionLock = 0.38;
      }
    }

    // Ombrada física (botão A sem bola): disputa física DEF + peso vs DRI + peso
    executeShoulderCharge(actor) {
      const dir = actor.side === this.humanSide && !this.opts.demoMode
        ? this.getInputDir()
        : { x: Math.sin(actor.facing), z: Math.cos(actor.facing) };

      actor.challengeCooldown = 0.85;
      actor.animId = 'ombrada_carga';
      actor.animTime = 0;
      actor.actionLock = 0.38;
      actor.vel.x = dir.x * 7.2;
      actor.vel.z = dir.z * 7.2;
      actor.facing = Math.atan2(dir.x, dir.z);
      this.sfx('playTackle');

      const victim = this.ballOwner;
      if (!victim || victim.side === actor.side || victim.stealImmunity > 0) return;
      if (actor.pos.distanceTo(victim.pos) > 1.65) return;

      const defPower = (actor.data.defending || 75) * 0.72 + (actor.data.weight || 75) * 0.45 + (Math.random() * 26 - 13);
      const offPower = (victim.data.dribbling || 78) * 0.68 + (victim.data.weight || 75) * 0.42 + (victim.dribbleBoost > 0 ? 22 : 0) + (Math.random() * 26 - 13);

      if (this.isClandestino || defPower > offPower) {
        victim.stunTimer = this.isClandestino ? 1.05 : 0.48;
        victim.vel.x = dir.x * (this.isClandestino ? 8.5 : 4.0);
        victim.vel.z = dir.z * (this.isClandestino ? 8.5 : 4.0);
        this.ballOwner = actor;
        this.lastTouchTeam = actor.side;
        this.ballLockTimer = 0.22;
        actor.stealImmunity = 0.70;
        this.stats.tackles[actor.side]++;
        this.sfx('playTackleSuccess');
        if (actor.side === this.humanSide && !this.opts.demoMode) this.activePlayer = actor;
        if (this.isClandestino) this.banner('OMBRADA SEM FALTA!', 'info');
      } else {
        // Atacante segura no corpo e continua fluindo
        victim.stealImmunity = 0.60;
        actor.stunTimer = 0.30;
      }
    }

    // Carrinho (botão D sem bola):
    // REGRA EXATA DO USUÁRIO:
    // - Se bola fora de posse (ou interceptação de chute rasteiro): NUNCA é falta!
    // - Se bola em posse de adversário e carrinho acerta o portador (fora do modo clandestino): É FALTA!
    executeSlideTackle(actor) {
      const dir = actor.side === this.humanSide && !this.opts.demoMode
        ? this.getInputDir()
        : { x: Math.sin(actor.facing), z: Math.cos(actor.facing) };

      actor.challengeCooldown = 1.15;
      actor.animId = 'carrinho_bote';
      actor.animTime = 0;
      actor.actionLock = 0.50;
      actor.slideTackleTimer = 0.42;
      actor.vel.x = dir.x * 9.2;
      actor.vel.z = dir.z * 9.2;
      actor.facing = Math.atan2(dir.x, dir.z);
      this.sfx('playSlideTackle');

      // Caso 1: Bola fora de posse (inclui interceptação de chute rasteiro ou passe livre) -> NUNCA É FALTA!
      if (!this.ballOwner) {
        const distBall = Math.hypot(actor.pos.x - this.ballPos.x, actor.pos.z - this.ballPos.z);
        if (distBall < 1.65 && this.ballPos.y < 0.85) {
          this.ballOwner = actor;
          this.lastTouchTeam = actor.side;
          this.ballLockTimer = 0.24;
          actor.stealImmunity = 0.65;
          this.stats.tackles[actor.side]++;
          this.sfx('playTackleSuccess');
          this.banner('INTERCEPTAÇÃO LIMPA!', 'info');
          if (actor.side === this.humanSide && !this.opts.demoMode) this.activePlayer = actor;
        }
        return;
      }

      // Caso 2: Bola EM POSSE de adversário
      const victim = this.ballOwner;
      if (victim.side === actor.side) return;
      if (actor.pos.distanceTo(victim.pos) < 1.75) {
        if (this.isClandestino) {
          // Clandestino: sem faltas!
          victim.stunTimer = 1.2;
          victim.vel.x = dir.x * 9.5;
          victim.vel.z = dir.z * 9.5;
          this.ballOwner = actor;
          this.lastTouchTeam = actor.side;
          actor.stealImmunity = 0.70;
          this.stats.tackles[actor.side]++;
          this.sfx('playTackleSuccess');
          if (actor.side === this.humanSide && !this.opts.demoMode) this.activePlayer = actor;
          this.banner('CARRINHO LIBERADO!', 'info');
        } else {
          // Modo Oficial / Quadra de Bairro: carrinho no portador em posse é FALTA!
          victim.stunTimer = 0.85;
          victim.vel.x = dir.x * 4.5;
          victim.vel.z = dir.z * 4.5;
          this.callFoul(actor.side, victim.pos.clone());
        }
      }
    }

    // ===== SISTEMA COMPLETO DE BOLA PARADA (FALTA & ESCANTEIO) =====

    callFoul(offendingSide, foulPos) {
      if (this.isClandestino) return;
      this.fouls[offendingSide]++;
      this.sfx('playWhistle', true);

      // Cartões em faltas mais duras (carrinho / pênalti)
      const cardRoll = Math.random();
      if (cardRoll < 0.08) {
        this.stats.cards[offendingSide].red++;
      } else if (cardRoll < 0.48) {
        this.stats.cards[offendingSide].yellow++;
      }

      const victimSide = offendingSide === 'home' ? 'away' : 'home';
      const defGoalX = offendingSide === 'home' ? -this.B.halfLength : this.B.halfLength;
      const inBox = this.isField
        ? (Math.abs(foulPos.x - defGoalX) < this.B.boxDepth && Math.abs(foulPos.z) < this.B.boxHalfWidth)
        : (Math.hypot(foulPos.x - defGoalX, foulPos.z) < this.B.areaRadius);

      let kind = 'foul';
      let spot = new THREE.Vector3(
        clamp(foulPos.x, -this.B.halfLength + 1.8, this.B.halfLength - 1.8),
        0,
        clamp(foulPos.z, -this.B.halfWidth + 1.2, this.B.halfWidth - 1.2)
      );

      if (inBox) {
        kind = 'penalty';
        spot.set(defGoalX - Math.sign(defGoalX) * this.B.penaltySpotDist, 0, 0);
        this.banner('PÊNALTI!', 'foul');
      } else if (!this.isField && this.fouls[offendingSide] >= 5) {
        kind = 'freekick10m';
        spot.set(defGoalX - Math.sign(defGoalX) * this.B.doublePenaltyDist, 0, 0);
        this.banner('5ª FALTA! TIRO LIVRE 10m!', 'foul');
      } else {
        this.banner(this.isField ? 'FALTA — FORMANDO BARREIRA' : `FALTA (${this.fouls[offendingSide]}/5) — FORMANDO BARREIRA`, 'foul');
      }

      this.startSetPiece(kind, victimSide, spot);
    }

    // Encontra uma zona aberta próxima ao ponto base com menos adversários ao redor (para atacantes rápidos se desmarcarem)
    findOpenSpaceNear(baseX, baseZ, oppSide) {
      const opps = this.players.filter((o) => o.side === oppSide && !o.isGK);
      const radius = this.isField ? 7.5 : 3.4;
      let bestX = baseX, bestZ = baseZ, bestScore = -1e9;
      const offsets = [
        [0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius],
        [radius * 0.7, radius * 0.7], [radius * 0.7, -radius * 0.7],
        [-radius * 0.7, radius * 0.7], [-radius * 0.7, -radius * 0.7]
      ];
      for (let i = 0; i < offsets.length; i++) {
        const cx = clamp(baseX + offsets[i][0], -this.B.halfLength + 2.4, this.B.halfLength - 2.4);
        const cz = clamp(baseZ + offsets[i][1], -this.B.halfWidth + 1.6, this.B.halfWidth - 1.6);
        let minOpp = 99;
        for (let j = 0; j < opps.length; j++) {
          const d = Math.hypot(opps[j].pos.x - cx, opps[j].pos.z - cz);
          if (d < minOpp) minOpp = d;
        }
        if (minOpp > bestScore) {
          bestScore = minOpp;
          bestX = cx;
          bestZ = cz;
        }
      }
      return new THREE.Vector3(bestX, 0, bestZ);
    }

    completeGoalKickSetup(sp) {
      const gk = sp.takers[0];
      this.finishSetPiece();
      if (!gk) return;
      gk.pos.copy(sp.spot);
      gk.vel.set(0, 0, 0);
      gk.facing = gk.side === 'home' ? Math.PI / 2 : -Math.PI / 2;
      // No futsal: reposição com a mão (gkHoldingHands = true); no campo: bola no chão na pequena área (com os pés)!
      gk.gkHoldingHands = !this.isField;
      gk.actionLock = gk.side === this.humanSide ? 0.15 : 0.75;
      gk.animId = gk.gkHoldingHands ? 'gk_segurando_bola' : 'gk_idle';
      this.ballPos.set(gk.pos.x, gk.gkHoldingHands ? 1.05 : 0.13, gk.pos.z);
      this.ballVel.set(0, 0, 0);
      this.ballSpin = 0;
      this.passAssist = null;
      this.ballOwner = gk;
      this.lastTouchTeam = gk.side;
      this.ballLockTimer = 0.25;
      if (gk.side === this.humanSide && !this.opts.demoMode) {
        this.activePlayer = gk;
        this.banner(
          this.isField
            ? 'TIRO DE META: S Toca • A Lançamento • D Chute (Segure p/ força)'
            : 'REPOSIÇÃO DO GOLEIRO (MÃOS): S Toca • A Alto • E+A Rasteiro • D Chutão • E+W No Pé',
          'info'
        );
      }
    }

    startSetPiece(kind, team, spot) {
      this.ballOwner = null;
      this.ballSpin = 0;
      this.shotCharging = false;
      this.shotCharge = 0;
      this.shotCurveMode = false;
      const isGoalKick = kind === 'goalkick';
      const usesBallFetch = (kind === 'throwin' || kind === 'corner' || isGoalKick);
      // No lateral, escanteio e tiro de meta, mantemos a bola rolando/voando até bater na placa de publicidade e rebater!
      if (!usesBallFetch) {
        this.ballVel.set(0, 0, 0);
        this.ballPos.set(spot.x, 0.13, spot.z);
      } else {
        // Se saiu devagar conduzida no pé, dá um pequeno impulso natural para fora da linha
        if (Math.hypot(this.ballVel.x, this.ballVel.z) < 1.2) {
          if (kind === 'throwin') this.ballVel.z = Math.sign(spot.z || 1) * 2.4;
          else this.ballVel.x = Math.sign(spot.x || 1) * 2.4;
        }
      }

      const attackDir = team === 'home' ? 1 : -1;
      const targetGoal = new THREE.Vector3(attackDir * this.B.halfLength, 0, 0);
      const toGoal = new THREE.Vector3().subVectors(targetGoal, spot);
      const distToGoal = Math.max(0.5, toGoal.length());
      toGoal.normalize();
      const perp = new THREE.Vector3(-toGoal.z, 0, toGoal.x);

      // Escolhe cobradores: no tiro de meta é o GOLEIRO; no lateral 1 jogador + opção; no pênalti 1 cobrador; demais 2 cobradores!
      const atkLine = this.players.filter((p) => p.side === team && !p.isGK);
      atkLine.sort((a, b) => a.pos.distanceTo(spot) - b.pos.distanceTo(spot));
      const teamGK = this.players.find((p) => p.side === team && p.isGK);
      const taker1 = (isGoalKick && teamGK) ? teamGK : (atkLine[0] || this.players.find((p) => p.side === team));
      const isThrowIn = kind === 'throwin';
      const isPenalty = kind === 'penalty';
      const isOffside = kind === 'offside';
      const taker2 = (isThrowIn || isPenalty || isGoalKick || isOffside) ? null : (atkLine[1] || null);
      const throwinOption = isThrowIn ? (atkLine[1] || null) : null;
      const takers = taker2 ? [taker1, taker2] : [taker1];

      let initialAimAngle = Math.atan2(toGoal.x, toGoal.z);

      if (isGoalKick) {
        taker1.setPieceTarget.copy(spot);
        initialAimAngle = team === 'home' ? Math.PI / 2 : -Math.PI / 2;
      } else if (isOffside) {
        // Impedimento: 1 jogador vai até a posição marcada para tocar ou lançar a bola!
        taker1.setPieceTarget.set(
          clamp(spot.x - attackDir * 0.85, -this.B.halfLength + 1.0, this.B.halfLength - 1.0),
          0,
          clamp(spot.z, -this.B.halfWidth + 1.0, this.B.halfWidth - 1.0)
        );
        initialAimAngle = team === 'home' ? Math.PI / 2 : -Math.PI / 2;
      } else if (isThrowIn) {
        // Cobrador fica logo atrás da linha lateral (fora de campo/quadra) voltado para dentro!
        // No futsal, a bola fica exatamente em cima da linha e ele cobra com os pés!
        const edgeSign = spot.z >= 0 ? 1 : -1;
        taker1.setPieceTarget.set(
          clamp(spot.x, -this.B.halfLength + 1.2, this.B.halfLength - 1.2),
          0,
          edgeSign * (this.B.halfWidth + 0.45)
        );
        // Companheiro se aproxima por dentro do campo/quadra para dar opção limpa de cobrança!
        if (throwinOption) {
          const optX = clamp(spot.x + attackDir * (this.isField ? 4.8 : 2.6), -this.B.halfLength + 2.2, this.B.halfLength - 2.2);
          const optZ = clamp(spot.z - edgeSign * (this.isField ? 4.4 : 2.7), -this.B.halfWidth + 1.5, this.B.halfWidth - 1.5);
          throwinOption.setPieceRole = 'throwin_option';
          throwinOption.setPieceTarget.set(optX, 0, optZ);
          initialAimAngle = Math.atan2(optX - spot.x, optZ - spot.z);
        }
      } else if (isPenalty) {
        // Pênalti: SOMENTE o cobrador (atrás da marca) e o goleiro adversário ficam dentro da área!
        taker1.setPieceTarget.set(
          clamp(spot.x - attackDir * 1.55, -this.B.halfLength + 1.0, this.B.halfLength - 1.0),
          0,
          spot.z
        );
      } else {
        // Cobrador 1 atrás da bola, Cobrador 2 colado ao lado (pronto para toque curto S ou troca E+S!)
        taker1.setPieceTarget.set(
          clamp(spot.x - toGoal.x * 0.95, -this.B.halfLength + 0.5, this.B.halfLength - 0.5),
          0,
          clamp(spot.z - toGoal.z * 0.95, -this.B.halfWidth + 0.5, this.B.halfWidth - 0.5)
        );
        if (taker2) {
          const sideSign = spot.z >= 0 ? -1 : 1;
          taker2.setPieceTarget.set(
            clamp(spot.x + perp.x * 1.35 * sideSign - toGoal.x * 0.35, -this.B.halfLength + 0.5, this.B.halfLength - 0.5),
            0,
            clamp(spot.z + perp.z * 1.35 * sideSign - toGoal.z * 0.35, -this.B.halfWidth + 0.5, this.B.halfWidth - 0.5)
          );
        }
      }

      // Companheiros em jogada ensaiada:
      // No PÊNALTI, todos os demais ficam FORA da grande área (e da meia-lua) prontos para invadir no rebote!
      // No ESCANTEIO, a maioria dos jogadores ALTOS se posiciona dentro da área (1ª trave, pênalti, 2ª trave, pequena área)!
      const otherAtk = isGoalKick ? atkLine : ((isPenalty || isOffside) ? atkLine.slice(1) : atkLine.slice(2));
      const defSide = team === 'home' ? 'away' : 'home';
      const penEdgeBase = this.isField ? ((this.B.boxDepth || 13.5) + 1.35) : ((this.B.areaRadius || 5.8) + 1.45);
      const penArcClear = (zVal) => (this.isField && Math.abs(zVal) < 5.2 ? 2.4 : 0);

      if (isPenalty) {
        otherAtk.forEach((mate, idx) => {
          const isEdgeRunner = idx < Math.max(2, Math.ceil(otherAtk.length * 0.72));
          const sideSpread = (idx % 2 === 0 ? 1 : -1) * (1.8 + Math.floor(idx / 2) * (this.isField ? 2.6 : 1.7));
          const zPos = clamp(sideSpread, -this.B.halfWidth + 1.8, this.B.halfWidth - 1.8);
          const extraDepth = isEdgeRunner ? penArcClear(zPos) : (this.isField ? 9.5 : 4.2);
          const xPos = clamp(targetGoal.x - attackDir * (penEdgeBase + extraDepth), -this.B.halfLength + 2.5, this.B.halfLength - 2.5);
          mate.setPieceRole = 'penalty_wait';
          mate.setPieceTarget.set(xPos, 0, zPos);
        });
      } else if (kind === 'corner') {
        const byHeight = otherAtk.slice().sort((a, b) => (b.data.height || 176) - (a.data.height || 176));
        const cornerSign = spot.z >= 0 ? 1 : -1;
        const boxCount = this.isField ? Math.max(5, Math.ceil(byHeight.length * 0.68)) : Math.min(2, byHeight.length);
        const boxSlotsField = [
          { dx: 5.8, dz: cornerSign * 2.4 },   // 1ª trave / pequena área
          { dx: 9.2, dz: 0.0 },                // marca do pênalti
          { dx: 6.2, dz: -cornerSign * 3.0 },  // 2ª trave
          { dx: 10.5, dz: cornerSign * 4.2 },  // entrada 1º pau
          { dx: 10.8, dz: -cornerSign * 3.8 }, // entrada 2º pau
          { dx: 7.8, dz: cornerSign * 0.8 },   // miolo da área
          { dx: 12.2, dz: 0.0 }                // meia-lua
        ];
        const boxSlotsCourt = [
          { dx: 3.4, dz: cornerSign * 1.4 },
          { dx: 4.6, dz: -cornerSign * 1.6 },
          { dx: 7.2, dz: 0.0 }
        ];
        const slots = this.isField ? boxSlotsField : boxSlotsCourt;
        byHeight.forEach((mate, idx) => {
          if (idx < boxCount) {
            const sl = slots[idx % slots.length];
            const bx = clamp(targetGoal.x - attackDir * sl.dx, -this.B.halfLength + 1.8, this.B.halfLength - 1.8);
            const bz = clamp(sl.dz, -this.B.halfWidth + 1.8, this.B.halfWidth - 1.8);
            mate.setPieceRole = 'open_run';
            mate.setPieceTarget.set(bx, 0, bz);
          } else {
            // Mais baixos/rápidos ficam na sobra da meia-lua e cobertura defensiva
            const coverDepth = this.isField ? (16.5 + (idx - boxCount) * 8.5) : 9.5;
            const bx = clamp(targetGoal.x - attackDir * coverDepth, -this.B.halfLength + 3.0, this.B.halfLength - 3.0);
            const bz = (idx % 2 === 0 ? -1 : 1) * (this.isField ? 4.5 : 2.2);
            mate.setPieceRole = 'tactical_walk';
            mate.setPieceTarget.set(bx, 0, bz);
          }
        });
      } else {
        otherAtk.forEach((mate, idx) => {
          let baseX, baseZ;
          if (this.isField && FIBA.getTacticalTarget) {
            const tact = FIBA.getTacticalTarget(this.formations[team], mate.slotIdx, team, true, spot, this.B, this.playStyles[team]);
            baseX = tact.x;
            baseZ = tact.z;
          } else {
            baseX = clamp(targetGoal.x - attackDir * (4.8 + idx * 2.4), -this.B.halfLength + 2, this.B.halfLength - 2);
            baseZ = idx % 2 === 0 ? -2.8 : 2.8;
          }
          const isOpenRunner = (mate.data.sprintSpeed || 75) >= 80 || mate.roleType === 'W' || mate.roleType === 'ST' || mate.roleType === 'AM';
          mate.setPieceRole = isOpenRunner ? 'open_run' : 'tactical_walk';
          if (isOpenRunner) {
            mate.setPieceTarget.copy(this.findOpenSpaceNear(baseX, baseZ, defSide));
          } else {
            mate.setPieceTarget.set(baseX, 0, baseZ);
          }
        });
      }
      taker1.setPieceRole = 'taker';
      if (taker2) taker2.setPieceRole = 'taker';
      const atkGK = this.players.find((p) => p.side === team && p.isGK);
      if (atkGK && !isGoalKick) {
        // Escanteio no final: perdendo + mais da metade do 2º tempo + time agressivo/ataque alto -> GOLEIRO VAI PARA A ÁREA!
        const isLosing = this.score[team] < this.score[defSide];
        const pastHalf2nd = this.half === 2 && this.timeRemaining <= (this.opts.halfMinutes * 60) * 0.5;
        const avgAtk = atkLine.reduce((sum, pl) => sum + ((pl.data.shotPower || 75) + (pl.data.shotAccuracy || 75)) * 0.5, 0) / Math.max(1, atkLine.length);
        const aggressiveOrHighAtk = this.playStyles[team] === 'ofensivo' || avgAtk >= 81;

        if (kind === 'corner' && isLosing && pastHalf2nd && aggressiveOrHighAtk) {
          atkGK.setPieceRole = 'open_run';
          atkGK.setPieceTarget.set(
            clamp(targetGoal.x - attackDir * (this.isField ? 8.2 : 4.2), -this.B.halfLength + 2.0, this.B.halfLength - 2.0),
            0,
            (spot.z >= 0 ? -1 : 1) * (this.isField ? 2.6 : 1.4)
          );
          this.banner('GOLEIRO VAI PARA A ÁREA NO ESCANTEIO!', 'goal');
        } else {
          atkGK.setPieceRole = 'gk';
          atkGK.setPieceTarget.copy(this.getFormationPos(team, 'GOL', atkGK.slotIdx));
        }
      }

      // Time defensor: barreira progressiva por distância!
      // Quanto mais perto da pequena área, mais jogadores (até 4); quanto mais perto do meio de campo, menos (até 0).
      const defLine = this.players.filter((p) => p.side === defSide && !p.isGK);
      let wallCount = 0;
      if (kind === 'foul' && defLine.length > 0) {
        if (this.isField) {
          if (distToGoal <= 18.5) wallCount = 4;
          else if (distToGoal <= 24.5) wallCount = 3;
          else if (distToGoal <= 30.5) wallCount = 2;
          else if (distToGoal <= 36.5) wallCount = 1;
          else wallCount = 0;
        } else {
          if (distToGoal <= 8.5) wallCount = 4;
          else if (distToGoal <= 11.5) wallCount = 3;
          else if (distToGoal <= 14.5) wallCount = 2;
          else if (distToGoal <= 17.0) wallCount = 1;
          else wallCount = 0;
        }
        wallCount = Math.min(4, wallCount, defLine.length);
      }
      const hasWall = wallCount > 0;
      const wallDist = Math.min(this.isField ? 7.8 : 4.6, distToGoal * 0.45);
      const wallCenter = new THREE.Vector3(
        spot.x + toGoal.x * wallDist,
        0,
        spot.z + toGoal.z * wallDist
      );

      if (hasWall) {
        defLine.sort((a, b) => a.pos.distanceTo(wallCenter) - b.pos.distanceTo(wallCenter));
        for (let i = 0; i < wallCount; i++) {
          const offset = (i - (wallCount - 1) / 2) * 0.72;
          defLine[i].setPieceRole = 'wall';
          defLine[i].setPieceTarget.set(
            clamp(wallCenter.x + perp.x * offset, -this.B.halfLength + 1.2, this.B.halfLength - 1.2),
            0,
            clamp(wallCenter.z + perp.z * offset, -this.B.halfWidth + 1.0, this.B.halfWidth - 1.0)
          );
        }
        // Restante dos defensores marca os atacantes ou mantém posição tática
        for (let i = wallCount; i < defLine.length; i++) {
          const markTarget = otherAtk[i - wallCount];
          if (markTarget) {
            defLine[i].setPieceRole = 'mark';
            defLine[i].setPieceTarget.set(
              clamp(markTarget.setPieceTarget.x + attackDir * 1.15, -this.B.halfLength + 1.6, this.B.halfLength - 1.6),
              0,
              clamp(markTarget.setPieceTarget.z * 0.88, -this.B.halfWidth + 1.2, this.B.halfWidth - 1.2)
            );
          } else {
            defLine[i].setPieceRole = 'tactical_walk';
            defLine[i].setPieceTarget.set(targetGoal.x - attackDir * 5.2, 0, (i % 2 === 0 ? -2.2 : 2.2));
          }
        }
      } else {
        // Sem barreira (escanteio, lateral, pênalti, tiro livre 10m): defensores marcam adversários ou se posicionam taticamente
        defLine.forEach((d, idx) => {
          if (isPenalty) {
            // Todos os defensores ficam FORA da grande área (e da meia-lua) prontos para invadir no rebote!
            const isEdgeDef = idx < Math.max(2, Math.ceil(defLine.length * 0.78));
            const sideSpread = (idx % 2 === 0 ? -1 : 1) * (2.6 + Math.floor(idx / 2) * (this.isField ? 2.6 : 1.7));
            const zPos = clamp(sideSpread, -this.B.halfWidth + 1.6, this.B.halfWidth - 1.6);
            const extraDepth = isEdgeDef ? penArcClear(zPos) : (this.isField ? 6.5 : 3.2);
            d.setPieceRole = 'penalty_wait';
            d.setPieceTarget.set(
              clamp(targetGoal.x - attackDir * (penEdgeBase + extraDepth), -this.B.halfLength + 2.5, this.B.halfLength - 2.5),
              0,
              zPos
            );
          } else if (kind === 'freekick10m') {
            d.setPieceRole = 'tactical_walk';
            d.setPieceTarget.set(spot.x - attackDir * 3.5, 0, (idx - 1.5) * 2.2);
          } else {
            const markTarget = otherAtk[idx];
            if (markTarget && (d.data.defending || 75) >= 74) {
              d.setPieceRole = 'mark';
              d.setPieceTarget.set(
                clamp(markTarget.setPieceTarget.x + attackDir * 1.2, -this.B.halfLength + 1.6, this.B.halfLength - 1.6),
                0,
                clamp(markTarget.setPieceTarget.z * 0.9, -this.B.halfWidth + 1.2, this.B.halfWidth - 1.2)
              );
            } else {
              d.setPieceRole = 'tactical_walk';
              d.setPieceTarget.set(targetGoal.x - attackDir * (3.8 + (idx % 2) * 2.4), 0, (idx - 1.5) * 2.2);
            }
          }
        });
      }

      const defGK = this.players.find((p) => p.side === defSide && p.isGK);
      if (defGK) {
        defGK.setPieceTarget.set(
          targetGoal.x - attackDir * (isPenalty ? 0.65 : 0.9),
          0,
          isPenalty ? 0 : clamp(spot.z * 0.12, -0.7, 0.7)
        );
      }

      this.setPiece = {
        kind: kind,
        team: team,
        spot: spot.clone(),
        takers: takers,
        throwinOption: throwinOption,
        activeTakerIdx: 0,
        hasWall: hasWall,
        wallCenter: wallCenter,
        aimAngle: initialAimAngle,
        setupTimer: (usesBallFetch || isOffside) ? 1.55 : 1.25,
        aiTimer: (isThrowIn || isOffside) ? 1.35 : 1.05,
        fetchStage: usesBallFetch ? 'fetch' : 'done', // 'fetch' -> 'pickup' -> 'carry' -> 'place' -> 'done'
        fetchTimer: 0,
        fetchMaxWait: 3.8,
        adBoardHit: false,
        helperPlayer: null,
        helperPassDone: false,
        foulAdjustBall: (kind === 'foul' || isOffside) && Math.random() < 0.55,
        foulAdjustTimer: 0.68,
        foulAdjustDone: false
      };

      if (team === this.humanSide && !this.opts.demoMode) {
        this.activePlayer = taker1;
      }

      this.phase = 'setpiece_setup';
    }

    // S na bola parada: E+S troca batedor; segurar S carrega força/distância do passe rasteiro!
    handleSetPieceS() {
      const sp = this.setPiece;
      if (!sp) return;

      if (this.keys.KeyE && sp.takers.length > 1 && sp.kind !== 'corner') {
        // Alterna o batedor!
        const oldTaker = sp.takers[sp.activeTakerIdx];
        sp.activeTakerIdx = 1 - sp.activeTakerIdx;
        const newTaker = sp.takers[sp.activeTakerIdx];

        // Trocam suavemente de posição ao redor da bola
        const tmp = oldTaker.pos.clone();
        oldTaker.pos.copy(newTaker.pos);
        newTaker.pos.copy(tmp);
        this.activePlayer = newTaker;
        this.sfx('playClick');
        this.banner(`COBRADOR: ${newTaker.data.name.toUpperCase()}`, 'info');
        return;
      }

      this.passCharging = true;
      this.passCharge = 0.18;
      this.passOneTwoMode = false;
    }

    releaseSetPiecePass() {
      const sp = this.setPiece;
      this.passCharging = false;
      const power = clamp(this.passCharge, 0.22, 1.0);
      this.passCharge = 0;
      this.passOneTwoMode = false;
      if (!sp) return;

      if (sp.kind === 'corner') {
        this.executeCornerTactic(5, power);
        return;
      }

      const taker = sp.takers[sp.activeTakerIdx];
      const dir = this.getSetPieceAimVec();
      const minDist = power > 0.68 ? 4.5 : 0.4;
      const target = this.findBestPassTarget(taker, dir, minDist)
        || this.findBestPassTarget(taker, dir, 0.4)
        || sp.throwinOption;
      const wasFieldThrowIn = sp.kind === 'throwin' && this.isField;
      const wasThrowIn = sp.kind === 'throwin';
      const spotCopy = sp.spot.clone();
      this.finishSetPiece();
      this.executePass(taker, target, false, false, false, power);
      if (wasThrowIn) {
        this.ballPos.x = spotCopy.x;
        this.ballPos.z = clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15);
      }
      if (wasFieldThrowIn) {
        this.ballPos.y = 1.55;
        this.ballVel.y = 2.2 + power * 1.4;
        taker.animId = 'arremesso_lateral';
        taker.animTime = 0;
        taker.actionLock = 0.58;
      }
    }

    // A na bola parada: segurar A carrega força/distância do lançamento alto (E+A = profundidade rasteira)!
    handleSetPieceA() {
      const sp = this.setPiece;
      if (!sp) return;
      this.lobCharging = true;
      this.lobCharge = 0.18;
      this.lobSpecialMode = !!this.keys.KeyE;
    }

    releaseSetPieceLob() {
      const sp = this.setPiece;
      this.lobCharging = false;
      const power = clamp(this.lobCharge, 0.22, 1.0);
      const isThroughGround = this.lobSpecialMode || !!this.keys.KeyE;
      this.lobCharge = 0;
      this.lobSpecialMode = false;
      if (!sp) return;

      if (sp.kind === 'corner') {
        this.executeCornerTactic(isThroughGround ? 4 : 1, power);
        return;
      }

      const taker = sp.takers[sp.activeTakerIdx];
      const dir = this.getSetPieceAimVec();
      const wasThrowIn = sp.kind === 'throwin';
      const wasFieldThrowIn = wasThrowIn && this.isField;
      const spotCopy = sp.spot.clone();
      const minDist = power > 0.68 ? 6.0 : 1.5;
      const target = this.findBestPassTarget(taker, dir, minDist)
        || this.findBestPassTarget(taker, dir, 1.2)
        || sp.throwinOption;
      this.finishSetPiece();
      if (wasFieldThrowIn) {
        this.banner('ARREMESSO LATERAL LONGO!', 'info');
        this.executePass(taker, target, true, false, false, power);
        this.ballPos.set(spotCopy.x, 1.60, clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15));
        taker.animId = 'arremesso_lateral';
        taker.animTime = 0;
        taker.actionLock = 0.58;
      } else if (isThroughGround) {
        this.banner('PASSE EM PROFUNDIDADE!', 'info');
        this.executePass(taker, target, false, false, true, power);
        if (wasThrowIn) this.ballPos.set(spotCopy.x, 0.16, clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15));
      } else {
        this.banner('LANÇAMENTO ALTO!', 'info');
        this.executePass(taker, target, true, false, false, power);
        if (wasThrowIn) this.ballPos.set(spotCopy.x, 0.16, clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15));
      }
    }

    // E (toque ou segurado na bola parada): lançamento rasteiro em profundidade com força/distância proporcional ao tempo segurado!
    handleSetPieceETap(power) {
      const sp = this.setPiece;
      if (!sp) return;
      const pwr = clamp(power !== undefined ? power : 0.45, 0.22, 1.0);
      const taker = sp.takers[sp.activeTakerIdx];
      const dir = this.getSetPieceAimVec();
      const wasThrowIn = sp.kind === 'throwin';
      const wasFieldThrowIn = wasThrowIn && this.isField;
      const spotCopy = sp.spot.clone();
      const minDist = pwr > 0.68 ? 5.2 : 1.0;
      const target = this.findBestPassTarget(taker, dir, minDist)
        || this.findBestPassTarget(taker, dir, 1.0)
        || sp.throwinOption;
      this.finishSetPiece();
      if (!target) {
        this.executePass(taker, null, false, false, true, pwr);
        return;
      }
      const attackDir = taker.side === 'home' ? 1 : -1;
      const leadFwd = (this.isField ? 3.4 : 2.0) + pwr * (this.isField ? 4.8 : 2.4);
      const spaceX = clamp(target.pos.x + attackDir * leadFwd, -this.B.halfLength + 1.8, this.B.halfLength - 1.8);
      const spaceZ = clamp(target.pos.z + dir.z * (this.isField ? 1.3 : 0.7), -this.B.halfWidth + 1.2, this.B.halfWidth - 1.2);

      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.ballSpin = 0;
      this.passAssist = null;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastTouchTeam = taker.side;
      this.lastPassFromHuman = true;
      this.stats.passes[taker.side]++;

      const startX = wasThrowIn ? spotCopy.x : taker.pos.x;
      const startZ = wasThrowIn ? clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15) : taker.pos.z;
      const dx = spaceX - startX;
      const dz = spaceZ - startZ;
      const dist = Math.max(0.6, Math.hypot(dx, dz));
      const speed = clamp(dist * (1.15 + pwr * 0.45) + 4.0 + pwr * 5.5, 11.5, 26.5);

      this.ballPos.set(startX + (dx / dist) * 0.45, wasFieldThrowIn ? 1.50 : 0.14, startZ + (dz / dist) * 0.45);
      this.ballVel.set((dx / dist) * speed, wasFieldThrowIn ? (1.4 + pwr * 1.2) : 0.24, (dz / dist) * speed);
      taker.facing = Math.atan2(dx, dz);
      taker.animId = wasFieldThrowIn ? 'arremesso_lateral' : 'passe_curto_chapa';
      taker.animTime = 0;
      taker.actionLock = 0.42;
      this.activePlayer = target;
      this.sfx('playPass', 0.78 + pwr * 0.25);
      this.banner('LANÇAMENTO RASTEIRO!', 'info');
    }

    // D na bola parada: começa a carregar força do chute / cobrança longa (E+D = bola com curva!)
    handleSetPieceDDown() {
      this.shotCharging = true;
      this.shotCharge = 0.15;
      this.shotCurveMode = !!this.keys.KeyE;
    }

    // Executa uma das 5 Táticas Oficiais de Escanteio (para jogador humano ou IA), modulando força/distância se power for informado
    executeCornerTactic(tacticNum, power) {
      const sp = this.setPiece;
      if (!sp || sp.kind !== 'corner') return;
      const pwr = clamp(power !== undefined ? power : 0.62, 0.25, 1.0);
      const taker = sp.takers[sp.activeTakerIdx] || sp.takers[0];
      const team = sp.team;
      const attackDir = team === 'home' ? 1 : -1;
      const goalX = attackDir * this.B.halfLength;
      const cornerZSign = sp.spot.z >= 0 ? 1 : -1;
      const boxD = this.B.boxDepth || this.B.areaRadius;
      const sixD = this.B.sixYardDepth || 2.2;
      const sixW = this.B.sixYardHalfWidth || this.B.goalHalfWidth;

      let destX, destZ, isLow = false, label = '';

      if (tacticNum === 5) {
        // Tática 5: companheiro vem correndo para receber curto quase na região da cobrança de escanteio!
        const shortMate = sp.takers[1] || this.players.find((m) => m.side === team && m !== taker && !m.isGK);
        this.finishSetPiece();
        if (shortMate) {
          // Posiciona/impulsiona o companheiro correndo em direção à região do escanteio
          const nearX = goalX - attackDir * (this.isField ? 4.2 : 2.2);
          const nearZ = cornerZSign * (this.B.halfWidth - (this.isField ? 4.0 : 2.0));
          const rdx = nearX - shortMate.pos.x, rdz = nearZ - shortMate.pos.z;
          const rd = Math.max(0.2, Math.hypot(rdx, rdz));
          shortMate.vel.set((rdx / rd) * 6.4, 0, (rdz / rd) * 6.4);
          this.executePass(taker, shortMate, false, false, false, 0.35);
          if (team === 'away') {
            this.cornerShortFollow = { player: shortMate, team: team, timer: 1.6 };
          }
        }
        this.banner('ESCANTEIO CURTO!', 'info');
        return;
      }

      if (tacticNum === 1) {
        // Tática 1: Cruzamento alto para o meio da área
        destX = goalX - attackDir * (boxD * 0.58);
        destZ = 0;
        label = 'CRUZAMENTO NO MEIO DA ÁREA!';
      } else if (tacticNum === 2) {
        // Tática 2: Cruzamento alto para a SEGUNDA TRAVE (mais distante), dentro da pequena área
        destX = goalX - attackDir * (sixD * 0.72);
        destZ = -cornerZSign * (sixW * 0.72);
        label = 'CRUZAMENTO NA 2ª TRAVE!';
      } else if (tacticNum === 3) {
        // Tática 3: Cruzamento alto para a PRIMEIRA TRAVE (mais próxima), dentro da pequena área
        destX = goalX - attackDir * (sixD * 0.72);
        destZ = cornerZSign * (sixW * 0.72);
        label = 'CRUZAMENTO NA 1ª TRAVE!';
      } else {
        // Tática 4: Cruzamento RASTEIRO para a meia-lua / começo da grande área
        destX = goalX - attackDir * (boxD + (this.isField ? 2.4 : 1.4));
        destZ = 0;
        isLow = true;
        label = 'CRUZAMENTO RASTEIRO NA MEIA-LUA!';
      }

      this.finishSetPiece();
      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.ballSpin = isLow ? 0 : (-cornerZSign * attackDir * 6.5);
      this.kickoffWaiting = false;
      this.lastTouchTeam = team;
      this.lastPassFromHuman = (team === 'home' && !this.opts.demoMode);
      this.stats.passes[team]++;

      const dx = destX - taker.pos.x;
      const dz = destZ - taker.pos.z;
      const dist = Math.max(1.0, Math.hypot(dx, dz));

      if (isLow) {
        const spd = clamp(dist * (1.15 + pwr * 0.42) + 4.2 + pwr * 3.5, 11.5, 24.5);
        this.ballPos.set(taker.pos.x + (dx / dist) * 0.5, 0.14, taker.pos.z + (dz / dist) * 0.5);
        this.ballVel.set((dx / dist) * spd, 0.30, (dz / dist) * spd);
      } else {
        const spdDiv = (this.isField ? 10.5 : 8.0) + pwr * (this.isField ? 4.8 : 3.2);
        const flightTime = clamp(dist / spdDiv, 0.68, 1.55);
        const vy = (1.75 + pwr * 0.35 - 0.20 + 0.5 * 16.5 * flightTime * flightTime) / flightTime;
        this.ballPos.set(taker.pos.x + (dx / dist) * 0.5, 0.20, taker.pos.z + (dz / dist) * 0.5);
        this.ballVel.set(dx / flightTime, clamp(vy, 7.0, 13.6), dz / flightTime);
      }

      // Seleciona o companheiro mais próximo do ponto alvo para atacar a bola
      const mates = this.players.filter((m) => m.side === team && m !== taker && !m.isGK);
      mates.sort((a, b) => Math.hypot(a.pos.x - destX, a.pos.z - destZ) - Math.hypot(b.pos.x - destX, b.pos.z - destZ));
      if (mates[0]) {
        this.passAssist = { target: mates[0], timer: 2.2, lead: false };
        if (team === this.humanSide && !this.opts.demoMode) this.activePlayer = mates[0];
      }

      taker.facing = Math.atan2(dx, dz);
      taker.animId = isLow ? 'passe_curto_chapa' : 'lancamento_alto';
      taker.animTime = 0;
      taker.actionLock = 0.42;
      this.sfx('playKick', isLow ? 1.0 : 1.15);
      this.banner(label, 'info');
    }

    releaseSetPieceShot() {
      const sp = this.setPiece;
      this.shotCharging = false;
      const power = clamp(this.shotCharge, 0.25, 1.0);
      const useCurve = this.shotCurveMode || !!this.keys.KeyE;
      this.shotCharge = 0;
      this.shotCurveMode = false;
      if (!sp) return;

      if (sp.kind === 'corner') {
        this.executeCornerTactic(useCurve ? 2 : 3, power);
        return;
      }
      if (sp.kind === 'throwin') {
        const taker = sp.takers[sp.activeTakerIdx];
        const dir = this.getSetPieceAimVec();
        const minDist = power > 0.65 ? 5.0 : 1.2;
        const target = this.findBestPassTarget(taker, dir, minDist) || this.findBestPassTarget(taker, dir, 1.2) || sp.throwinOption;
        const wasFieldThrowIn = this.isField;
        const spotCopy = sp.spot.clone();
        this.finishSetPiece();
        this.executePass(taker, target, wasFieldThrowIn, false, !wasFieldThrowIn, power);
        this.ballPos.set(spotCopy.x, wasFieldThrowIn ? 1.60 : 0.16, clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15));
        if (wasFieldThrowIn) {
          taker.animId = 'arremesso_lateral';
          taker.animTime = 0;
          taker.actionLock = 0.58;
        }
        return;
      }

      const taker = sp.takers[sp.activeTakerIdx];
      const hasWall = sp.hasWall;
      const aimAngle = sp.aimAngle;
      this.finishSetPiece();
      this.executeSetPieceShot(taker, power, useCurve, hasWall, aimAngle);
    }

    getSetPieceAimVec() {
      const ang = this.setPiece ? this.setPiece.aimAngle : this.smoothInputAngle;
      return { x: Math.sin(ang), z: Math.cos(ang) };
    }

    finishSetPiece() {
      this.setPiece = null;
      this.phase = 'playing';
      this.shotCharging = false;
      this.shotCharge = 0;
      this.passCharging = false;
      this.passCharge = 0;
      this.lobCharging = false;
      this.lobCharge = 0;
      this.throughCharging = false;
      this.throughCharge = 0;
      if (this.aimArrow) this.aimArrow.visible = false;
    }

    executeSetPieceShot(taker, power, useCurve, hasWall, aimAngle) {
      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.lastTouchTeam = taker.side;
      this.stats.shots[taker.side]++;

      const attackDir = taker.side === 'home' ? 1 : -1;
      const targetGoalX = attackDir * this.B.halfLength;

      let dx = Math.sin(aimAngle);
      let dz = Math.cos(aimAngle);

      // Se for chute com curva (E+D): abre o ângulo por fora da barreira e aplica efeito Magnus (ballSpin)
      let spin = 0;
      if (useCurve) {
        // Curva para dentro em direção ao gol (se está em z > 0, abre para +z e curva para -z; se z <= 0, abre para -z e curva para +z)
        const curveSign = taker.pos.z >= 0 ? -1 : 1;
        const openAngle = (hasWall ? 0.30 : 0.24) * (-curveSign * attackDir);
        const ca = Math.cos(openAngle), sa = Math.sin(openAngle);
        const rx = dx * ca - dz * sa;
        const rz = dx * sa + dz * ca;
        dx = rx; dz = rz;
        // Spin lateral que dobra a trajetória de volta para o gol
        spin = curveSign * (hasWall ? 11.5 : 9.8);
        if (taker.side === 'home') {
          this.banner(hasWall ? 'CHUTE COM CURVA POR FORA DA BARREIRA!' : 'CHUTE COM CURVA!', 'info');
        }
      } else {
        // Mira direta usando o ângulo contínuo da seta 3D de bola parada (todos os ângulos intermediários!)
        if (taker.side !== this.humanSide || this.opts.demoMode) {
          const aimZ = (Math.random() - 0.5) * this.B.goalHalfWidth * 1.6;
          const gx = targetGoalX - taker.pos.x;
          const gz = aimZ - taker.pos.z;
          const d = Math.max(0.5, Math.hypot(gx, gz));
          dx = gx / d; dz = gz / d;
        }
      }

      const statPower = (taker.data.shotPower || 80) / 100;
      const speed = (14.5 + power * 11.5) * (0.88 + statPower * 0.26);
      const vy = (useCurve ? 5.2 : 2.2) + power * 3.6;

      this.ballPos.set(taker.pos.x + dx * 0.55, 0.20, taker.pos.z + dz * 0.55);
      this.ballVel.set(dx * speed, vy, dz * speed);
      this.ballSpin = spin;

      taker.facing = Math.atan2(dx, dz);
      taker.animId = useCurve ? 'chute_bico_trivela' : 'chute_padrao';
      taker.animTime = 0;
      taker.actionLock = 0.45;
      this.sfx('playKick', 1.25);

      // Se havia jogadores aguardando na borda da grande área (pênalti), eles invadem a área imediatamente para o rebote!
      this.players.forEach((pl) => {
        if (pl.setPieceRole === 'penalty_wait') {
          pl.setPieceRole = null;
          pl.vel.x = attackDir * 5.2;
          pl.facing = Math.atan2(targetGoalX - pl.pos.x, -pl.pos.z);
        }
      });
    }

    // ===== PASSES & CHUTES =====

    executePass(passer, target, isLob, isOneTwo, isThroughGround, passPower) {
      const wasHoldingHands = !!passer.gkHoldingHands;
      passer.gkHoldingHands = false;
      this.ballOwner = null;
      this.ballLockTimer = 0.20;
      this.ballSpin = 0;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastActionWasShot = false;
      this.passAssist = target ? { target: target, timer: 2.0, lead: !!isThroughGround } : null;
      this.lastTouchTeam = passer.side;
      this.lastPassFromHuman = (passer.side === this.humanSide && !this.opts.demoMode);
      this.stats.passes[passer.side]++;

      const attackDir = passer.side === 'home' ? 1 : -1;
      const pwr = passPower !== undefined ? clamp(passPower, 0.2, 1.0) : 0.45;
      let dx = Math.sin(passer.facing);
      let dz = Math.cos(passer.facing);
      let speed = isThroughGround ? 18.0 : isLob ? 12.0 : (10.5 + pwr * 12.5);

      // Checagem de Impedimento no Futebol de Campo (11x11) no instante do passe
      this.pendingOffside = null;
      if (this.isField && target && target.side === passer.side && !passer.isGK) {
        const tX = target.pos.x * attackDir;
        const bX = passer.pos.x * attackDir;
        if (tX > 0.5 && tX > bX + 0.4) {
          const oppXs = this.players
            .filter((o) => o.side !== passer.side)
            .map((o) => o.pos.x * attackDir)
            .sort((a, b) => b - a);
          const secondLastDef = oppXs.length >= 2 ? oppXs[1] : this.B.halfLength;
          if (tX > secondLastDef + 0.55) {
            this.pendingOffside = { target: target, offendingSide: passer.side, spot: target.pos.clone() };
          }
        }
      }

      if (target) {
        // Passe preciso direto no pé do receptor (ou levemente à frente em profundidade)
        const leadX = isThroughGround ? attackDir * 2.4 : 0;
        dx = (target.pos.x + leadX) - passer.pos.x;
        dz = target.pos.z - passer.pos.z;
        const dist = Math.max(0.5, Math.hypot(dx, dz));
        dx /= dist;
        dz /= dist;
        if (isThroughGround) {
          speed = clamp(dist * 1.50 + 5.5 + pwr * 4.0, 13.5, 24.0);
        } else if (isLob) {
          // Força do lançamento A escala diretamente com o tempo pressionado!
          const baseLob = dist * 0.95 + 4.0;
          speed = clamp(baseLob * (0.72 + pwr * 0.68) + pwr * 4.2, 9.0, 23.0);
        } else {
          // Força do passe S escala diretamente com o tempo pressionado!
          const baseSpd = dist * 1.15 + 4.2;
          speed = clamp(baseSpd * (0.78 + pwr * 0.72) + pwr * 4.5, 9.5, 24.5);
        }
        passer.facing = Math.atan2(dx, dz);
      }

      this.ballPos.set(passer.pos.x + dx * 0.48, 0.16, passer.pos.z + dz * 0.48);
      this.ballVel.set(
        dx * speed,
        isLob ? (4.6 + pwr * 5.2) : 0.30,
        dz * speed
      );

      passer.animId = (passer.isGK && wasHoldingHands) ? 'gk_reposicao_mao' : (isLob ? 'lancamento_alto' : 'passe_curto_chapa');
      passer.animTime = 0;
      passer.actionLock = 0.34;
      if (isLob) {
        this.sfx('playShoot', 0.72 + pwr * 0.35);
      } else {
        this.sfx('playPass', isThroughGround ? 0.95 : pwr);
      }

      if (isOneTwo && target && passer.side === this.humanSide) {
        this.oneTwoTarget = passer;
        this.oneTwoTimer = 3.5;
        // Usuário CONTINUA controlando quem tocou (passer) para se desmarcar!
        // A IA assume o receptor (receiver) e devolve automaticamente assim que o jogador ficar livre de marcação!
        this.autoReturnPass = {
          passer: passer,
          receiver: target,
          timer: 3.4,
          holdTime: 0,
          received: false
        };
        this.activePlayer = passer;
        this.banner('TABELINHA — SE DESMARQUE!', 'info');
      } else if (target && passer.side === this.humanSide && !this.opts.demoMode) {
        this.activePlayer = target;
      }
    }

    executeShot(shooter, power, specialType, useCurve) {
      shooter.gkHoldingHands = false;
      this.ballOwner = null;
      this.ballLockTimer = 0.22;
      this.ballSpin = 0;
      this.passAssist = null;
      this.kickoffWaiting = false;
      this.onFirstKickoffTouch();
      this.lastActionWasShot = true;
      this.lastTouchTeam = shooter.side;
      this.lastPassFromHuman = false;
      this.stats.shots[shooter.side]++;

      let dx, dz;
      if (shooter.side === this.humanSide && !this.opts.demoMode && !specialType) {
        // Chute humano vai EXATAMENTE na direção em que o jogador está mirando (podendo sair para tiro de meta!)
        const aim = this.getInputDir();
        const len = Math.max(0.05, Math.hypot(aim.x, aim.z));
        dx = aim.x / len;
        dz = aim.z / len;
      } else {
        const targetGoalX = shooter.side === 'home' ? this.B.halfLength : -this.B.halfLength;
        const aimDir = shooter.side === this.humanSide && !this.opts.demoMode
          ? this.getInputDir()
          : { x: targetGoalX - shooter.pos.x, z: (Math.random() - 0.5) * 2.4, active: true };
        const aimZ = clamp(aimDir.z * (this.B.goalHalfWidth * 0.92), -this.B.goalHalfWidth * 0.92, this.B.goalHalfWidth * 0.92);
        dx = targetGoalX - shooter.pos.x;
        dz = aimZ - shooter.pos.z;
        const dist = Math.max(0.5, Math.hypot(dx, dz));
        dx /= dist;
        dz /= dist;
      }
      shooter.facing = Math.atan2(dx, dz);

      const statPower = (shooter.data.shotPower || 80) / 100;
      const statAcc = (shooter.data.shotAccuracy || 80) / 100;
      let speed = (13.8 + power * 10.5) * (0.86 + statPower * 0.28);
      let vy = 1.5 + power * 3.6;
      let anim = 'chute_padrao';

      if (specialType === 'bico') {
        speed *= 1.18; vy = 1.3 + power * 2.1; anim = 'chute_bico_trivela';
        if (shooter.side === 'home') this.banner('CHUTE DE BICO!', 'info');
      } else if (specialType === 'voleio') {
        speed *= 1.15; vy = 2.8 + power * 2.5; anim = 'finalizacao_voleio';
        if (shooter.side === 'home') this.banner('VOLEIO ACROBÁTICO!', 'info');
      } else if (specialType === 'cavadinha') {
        speed *= 0.68; vy = 6.2; anim = 'finalizacao_cavadinha';
        if (shooter.side === 'home') this.banner('CAVADINHA!', 'info');
      } else if (specialType === 'bicicleta') {
        speed *= 1.14; vy = 3.2; anim = 'finalizacao_bicicleta_calcanhar';
        if (shooter.side === 'home') this.banner('BICICLETA 180°!', 'info');
      }

      const spread = (1 - statAcc) * 0.20;
      this.ballPos.set(shooter.pos.x + dx * 0.5, 0.22, shooter.pos.z + dz * 0.5);
      this.ballVel.set(
        dx * speed,
        vy,
        dz * speed + (Math.random() - 0.5) * spread * speed
      );
      if (useCurve) this.ballSpin = (shooter.pos.z >= 0 ? -1 : 1) * 8.5;

      shooter.animId = anim;
      shooter.animTime = 0;
      shooter.actionLock = 0.45;
      this.sfx('playKick', 1.2);
    }

    banner(text, tone) {
      if (this.opts.onBanner && !this.opts.demoMode) {
        this.opts.onBanner(text, tone || 'info');
      }
    }

    sfx(method) {
      if (this.opts.demoMode) return;
      const fn = FIBA.sound && FIBA.sound[method];
      if (typeof fn === 'function') {
        const args = Array.prototype.slice.call(arguments, 1);
        fn.apply(FIBA.sound, args);
      }
    }

    updateCountdown(dt) {
      this.phaseTimer -= dt;
      const num = Math.ceil(this.phaseTimer);
      if (num !== this.lastCountdownNum && num >= 0) {
        this.lastCountdownNum = num;
        if (num > 0) {
          this.sfx('playCountdown', false);
          if (this.opts.onCountdown) this.opts.onCountdown(String(num), false);
        } else {
          this.sfx('playWhistle', false);
          if (this.opts.onCountdown) this.opts.onCountdown('VALENDO!', true);
        }
      }
      if (this.phaseTimer <= -0.35) {
        if (this.opts.onCountdown) this.opts.onCountdown('', false);
        this.phase = 'playing';
      }
    }

    updateSetPiece(dt) {
      const sp = this.setPiece;
      if (!sp) return;

      const isFetchKind = (sp.kind === 'throwin' || sp.kind === 'corner' || sp.kind === 'goalkick');
      // Em bolas paradas normais (ou quando o lateral/escanteio já foi posicionado), mantém a bola no ponto da cobrança
      if (!isFetchKind || sp.fetchStage === 'done' || sp.fetchStage === 'place') {
        this.ballPos.set(sp.spot.x, 0.13, sp.spot.z);
        this.ballVel.set(0, 0, 0);
      }

      // Helper: define animação de cada jogador na bola parada (andando / marcando_defesa / idle / gk_idle)
      const applySetPieceAnim = (p, isMoving) => {
        if (p.isGK) {
          p.animId = isMoving ? 'andando' : 'gk_idle';
          return;
        }
        if (isMoving) {
          p.animId = 'andando';
          return;
        }
        if (p.setPieceRole === 'wall') {
          p.animId = 'barreira_falta';
          p.facing = Math.atan2(sp.spot.x - p.pos.x, sp.spot.z - p.pos.z);
          return;
        }
        // Se estiver próximo de um jogador adversário (fora dos cobradores na bola), entra em postura de marcação!
        const isTaker = sp.takers.includes(p);
        if (!isTaker) {
          let nearestOpp = null;
          let minD = 99;
          for (let i = 0; i < this.players.length; i++) {
            const o = this.players[i];
            if (o.side !== p.side && !o.isGK) {
              const d = p.pos.distanceTo(o.pos);
              if (d < minD) { minD = d; nearestOpp = o; }
            }
          }
          if (nearestOpp && minD < 2.35) {
            p.animId = 'marcando_defesa';
            p.facing = Math.atan2(nearestOpp.pos.x - p.pos.x, nearestOpp.pos.z - p.pos.z);
            return;
          }
        }
        p.animId = 'idle';
      };

      if (this.phase === 'setpiece_setup') {
        // Movimentação suave e orgânica (sem paradas bruscas):
        // No lateral: a bola segue rolando até a placa de publicidade, rebate conforme a força,
        // o cobrador busca a bola, se abaixa para pegar com a mão (pegar_bola_chao) e coloca na linha (futsal) ou cobra com as mãos (campo)!
        sp.setupTimer -= dt;
        const primaryTaker = sp.takers[0];
        const adBoardZ = this.B.halfWidth + (this.isField ? 4.2 : 2.35);
        const adBoardX = this.B.halfLength + (this.isField ? 4.5 : 2.45);

        if (isFetchKind && sp.fetchStage === 'fetch') {
          sp.fetchMaxWait -= dt;
          // Física viva da bola fora da linha até bater e rebater na placa de publicidade (lateral ou fundo)!
          this.ballVel.y -= 16.5 * dt;
          this.ballPos.addScaledVector(this.ballVel, dt);
          if (this.ballPos.y < 0.13) {
            this.ballPos.y = 0.13;
            if (Math.abs(this.ballVel.y) > 1.1) this.ballVel.y = -this.ballVel.y * 0.54;
            else this.ballVel.y = 0;
            this.ballVel.x *= Math.pow(0.32, dt);
            this.ballVel.z *= Math.pow(0.32, dt);
          }
          // Colisão com placa lateral (Z)
          if (Math.abs(this.ballPos.z) >= adBoardZ) {
            const sgn = Math.sign(this.ballPos.z || 1);
            this.ballPos.z = sgn * adBoardZ;
            const impactSpd = Math.abs(this.ballVel.z);
            this.ballVel.z = -sgn * impactSpd * 0.52;
            this.ballVel.x *= 0.72;
            if (impactSpd > 2.2) {
              this.ballVel.y = Math.max(this.ballVel.y * 0.4, Math.min(2.2, impactSpd * 0.16));
              if (!sp.adBoardHit) {
                sp.adBoardHit = true;
                this.sfx('playKick', 0.55);
              }
            }
          }
          // Colisão com placa de fundo atrás dos gols (X — escanteio!)
          if (Math.abs(this.ballPos.x) >= adBoardX) {
            const sgn = Math.sign(this.ballPos.x || 1);
            this.ballPos.x = sgn * adBoardX;
            const impactSpd = Math.abs(this.ballVel.x);
            this.ballVel.x = -sgn * impactSpd * 0.52;
            this.ballVel.z *= 0.72;
            if (impactSpd > 2.2) {
              this.ballVel.y = Math.max(this.ballVel.y * 0.4, Math.min(2.2, impactSpd * 0.16));
              if (!sp.adBoardHit) {
                sp.adBoardHit = true;
                this.sfx('playKick', 0.55);
              }
            }
          }
          this.ballMesh.rotation.x += this.ballVel.z * dt * 3.0;
          this.ballMesh.rotation.z -= this.ballVel.x * dt * 3.0;

          // Se a bola rebatida na placa entrou de volta em campo e está desacelerando quase parando:
          // o jogador em campo mais próximo vai até ela e chuta de volta para o cobrador!
          const curBallSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
          const ballBackInField = Math.abs(this.ballPos.z) < this.B.halfWidth - 0.35 && Math.abs(this.ballPos.x) < this.B.halfLength - 0.35;
          if (sp.adBoardHit && !sp.helperPassDone && !sp.helperPlayer && ballBackInField && curBallSpd < 3.6) {
            const candidates = this.players.filter((pl) => !pl.isGK && pl !== primaryTaker);
            candidates.sort((a, b) => Math.hypot(a.pos.x - this.ballPos.x, a.pos.z - this.ballPos.z) - Math.hypot(b.pos.x - this.ballPos.x, b.pos.z - this.ballPos.z));
            if (candidates[0] && Math.hypot(candidates[0].pos.x - this.ballPos.x, candidates[0].pos.z - this.ballPos.z) < (this.isField ? 12.0 : 6.5)) {
              sp.helperPlayer = candidates[0];
              sp.fetchMaxWait = Math.max(sp.fetchMaxWait, 3.2);
            }
          }
        }

        this.players.forEach((p) => {
          // Jogador em campo mais próximo chuta a bola rebatida de volta para o cobrador (lateral ou escanteio)!
          if (isFetchKind && sp.fetchStage === 'fetch' && sp.helperPlayer === p) {
            const dx = this.ballPos.x - p.pos.x;
            const dz = this.ballPos.z - p.pos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.90) {
              const tx = primaryTaker ? primaryTaker.pos.x : sp.spot.x;
              const tz = primaryTaker ? primaryTaker.pos.z : sp.spot.z;
              const kx = tx - this.ballPos.x;
              const kz = tz - this.ballPos.z;
              const kd = Math.max(0.4, Math.hypot(kx, kz));
              const passSpd = clamp(kd * 1.35 + 2.8, 5.5, 10.5);
              this.ballVel.set((kx / kd) * passSpd, 1.15, (kz / kd) * passSpd);
              p.facing = Math.atan2(kx, kz);
              p.animId = 'passe_curto_chapa';
              p.animTime = 0;
              p.vel.multiplyScalar(0.3);
              this.sfx('playPass', 0.45);
              sp.helperPassDone = true;
              sp.helperPlayer = null;
            } else {
              const spd = 5.4;
              p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, Math.min(1, dt * 6.5));
              p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, Math.min(1, dt * 6.5));
              p.pos.addScaledVector(p.vel, dt);
              this.clampPlayerToCourt(p);
              p.facing = Math.atan2(dx, dz);
              p.animId = Math.hypot(p.vel.x, p.vel.z) > 4.2 ? 'correndo' : 'andando';
            }
            return;
          }

          // Fluxo especial do cobrador (lateral ou escanteio): buscar bola -> abaixar e pegar -> voltar correndo à marca -> colocar no chão (futsal/escanteio)
          if (isFetchKind && p === primaryTaker) {
            if (sp.fetchStage === 'fetch') {
              // Se um jogador em campo está indo devolver a bola rebatida, o cobrador já se posiciona perto da linha esperando!
              const targetX = sp.helperPlayer ? p.setPieceTarget.x : clamp(this.ballPos.x, -adBoardX + 0.35, adBoardX - 0.35);
              const targetZ = sp.helperPlayer ? p.setPieceTarget.z : clamp(this.ballPos.z, -adBoardZ + 0.35, adBoardZ - 0.35);
              const dx = targetX - p.pos.x;
              const dz = targetZ - p.pos.z;
              const d = Math.hypot(dx, dz);
              const dBall = Math.hypot(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
              const ballSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
              if ((!sp.helperPlayer && dBall < 0.92 && ballSpd < 7.5 && this.ballPos.y < 1.1) || sp.fetchMaxWait <= 0) {
                sp.fetchStage = 'pickup';
                sp.fetchTimer = 0.66;
                sp.helperPlayer = null;
                this.ballVel.set(0, 0, 0);
                this.ballPos.y = 0.13;
                p.vel.set(0, 0, 0);
                p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
                p.animId = 'pegar_bola_chao';
                p.animTime = 0;
              } else if (d > 0.25) {
                const spd = d > 2.0 ? 5.8 : 4.4;
                p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / Math.max(0.1, d)) * spd, Math.min(1, dt * 6.5));
                p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / Math.max(0.1, d)) * spd, Math.min(1, dt * 6.5));
                p.pos.addScaledVector(p.vel, dt);
                p.pos.x = clamp(p.pos.x, -adBoardX + 0.25, adBoardX - 0.25);
                p.pos.z = clamp(p.pos.z, -adBoardZ + 0.25, adBoardZ - 0.25);
                p.facing = Math.atan2(dx, dz);
                p.animId = Math.hypot(p.vel.x, p.vel.z) > 4.4 ? 'correndo' : 'andando';
              } else {
                p.vel.multiplyScalar(0.7);
                p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
                p.animId = 'idle';
              }
              return;
            }
            if (sp.fetchStage === 'pickup') {
              sp.fetchTimer -= dt;
              p.vel.multiplyScalar(0.7);
              p.animId = 'pegar_bola_chao';
              const lift = clamp(1 - sp.fetchTimer / 0.66, 0, 1);
              this.ballPos.set(
                p.pos.x + Math.sin(p.facing) * 0.34,
                0.13 + Math.max(0, (lift - 0.45) * 1.8) * 0.95,
                p.pos.z + Math.cos(p.facing) * 0.34
              );
              if (sp.fetchTimer <= 0) {
                sp.fetchStage = 'carry';
              }
              return;
            }
            if (sp.fetchStage === 'carry') {
              const dx = p.setPieceTarget.x - p.pos.x;
              const dz = p.setPieceTarget.z - p.pos.z;
              const d = Math.hypot(dx, dz);
              if (d > 0.30) {
                // Volta CORRENDO para a posição de cobrança, na mesma velocidade com que buscou a bola!
                const spd = d > 1.6 ? 5.8 : 4.2;
                p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, Math.min(1, dt * 6.5));
                p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, Math.min(1, dt * 6.5));
                p.pos.addScaledVector(p.vel, dt);
                p.facing = Math.atan2(dx, dz);
                p.animId = 'gk_andando_bola_mao';
                p.animTime += dt * 0.65; // passos mais rápidos acompanhando a corrida com a bola nas mãos!
                this.ballPos.set(p.pos.x + Math.sin(p.facing) * 0.34, 1.08, p.pos.z + Math.cos(p.facing) * 0.34);
              } else {
                p.vel.set(0, 0, 0);
                p.pos.copy(p.setPieceTarget);
                p.facing = sp.aimAngle;
                if (sp.kind === 'corner' || (sp.kind === 'throwin' && !this.isField) || (sp.kind === 'goalkick' && this.isField)) {
                  // Escanteio, lateral no Futsal ou tiro de meta no Campo: abaixa rapidamente para colocar a bola na marca/linha!
                  sp.fetchStage = 'place';
                  sp.fetchTimer = 0.44;
                  p.animId = 'pegar_bola_chao';
                  p.animTime = 0;
                } else {
                  sp.fetchStage = 'done';
                }
              }
              return;
            }
            if (sp.fetchStage === 'place') {
              sp.fetchTimer -= dt;
              p.vel.set(0, 0, 0);
              p.animId = 'pegar_bola_chao';
              this.ballPos.set(sp.spot.x, 0.13, sp.spot.z);
              if (sp.fetchTimer <= 0) {
                sp.fetchStage = 'done';
                p.animId = 'idle_bola';
              }
              return;
            }
          }

          // Na cobrança de falta ou impedimento, às vezes o cobrador se abaixa (pegar_bola_chao) para posicionar a bola!
          if ((sp.kind === 'foul' || sp.kind === 'offside') && p === primaryTaker && sp.foulAdjustBall && !sp.foulAdjustDone) {
            const dSpot = p.pos.distanceTo(p.setPieceTarget);
            if (dSpot <= 0.35) {
              sp.foulAdjustTimer -= dt;
              p.vel.multiplyScalar(0.7);
              p.facing = Math.atan2(sp.spot.x - p.pos.x, sp.spot.z - p.pos.z);
              p.animId = 'pegar_bola_chao';
              if (sp.foulAdjustTimer <= 0) {
                sp.foulAdjustDone = true;
                p.animId = 'idle';
              }
              return;
            }
          }

          const dx = p.setPieceTarget.x - p.pos.x;
          const dz = p.setPieceTarget.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.22) {
            const isRunner = p.setPieceRole === 'open_run';
            const isThrowTaker = sp.kind === 'throwin' && p.setPieceRole === 'taker';
            const isThrowOpt = p.setPieceRole === 'throwin_option';
            const moveSpeed = isRunner ? 5.8 : isThrowTaker ? 4.6 : isThrowOpt ? 4.4 : 3.4;
            const desiredVx = (dx / d) * Math.min(moveSpeed, d * 2.6);
            const desiredVz = (dz / d) * Math.min(moveSpeed, d * 2.6);
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, desiredVx, Math.min(1, dt * 6.0));
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, desiredVz, Math.min(1, dt * 6.0));
            p.pos.addScaledVector(p.vel, dt);
            this.clampPlayerToCourt(p);
            p.facing = Math.atan2(dx, dz);
            p.animId = p.isGK ? 'andando' : ((isRunner || (isThrowTaker && d > 4.0)) && Math.hypot(p.vel.x, p.vel.z) > 4.2 ? 'correndo' : 'andando');
          } else {
            p.vel.multiplyScalar(0.75);
            p.facing = Math.atan2(sp.spot.x - p.pos.x, sp.spot.z - p.pos.z);
            applySetPieceAnim(p, false);
          }
        });

        const foulReady = !((sp.kind === 'foul' || sp.kind === 'offside') && sp.foulAdjustBall && !sp.foulAdjustDone && sp.setupTimer > -1.2);
        const offsideArrived = sp.kind !== 'offside' || !primaryTaker || primaryTaker.pos.distanceTo(primaryTaker.setPieceTarget) < 0.55 || sp.setupTimer <= -2.2;
        const readyToStart = isFetchKind
          ? (sp.fetchStage === 'done')
          : (sp.setupTimer <= 0 && foulReady && offsideArrived);

        if (readyToStart) {
          if (sp.kind === 'goalkick') {
            this.completeGoalKickSetup(sp);
            return;
          }
          this.phase = 'setpiece_ready';
          if (sp.team === this.humanSide && !this.opts.demoMode) {
            if (sp.kind === 'throwin') {
              this.banner(
                this.isField
                  ? 'ARREMESSO LATERAL (MÃOS): S Curto • A/D Longo • Setas Mirar'
                  : 'LATERAL (COM O PÉ): S Toque • A Alto • D Forte • Setas Mirar',
                'info'
              );
            } else if (sp.kind === 'offside') {
              this.banner('IMPEDIMENTO — COBRANÇA: S Tocar • A Lançar Alto • E+A Profundidade', 'info');
            } else {
              const label = sp.kind === 'corner' ? 'ESCANTEIO'
                : sp.kind === 'penalty' ? 'PÊNALTI'
                : 'FALTA';
              this.banner(`${label}: D Chute • E+D Curva • S Toque • E+S Troca • A Alto • E+A Profund.`, 'info');
            }
          }
        }
        return;
      }

      // No arremesso lateral em Campo (11x11), o cobrador segura a bola com as mãos acima da linha!
      if (sp.kind === 'throwin' && this.isField && sp.takers[0]) {
        const tk = sp.takers[0];
        this.ballPos.set(tk.pos.x + Math.sin(sp.aimAngle) * 0.25, 1.48, tk.pos.z + Math.cos(sp.aimAngle) * 0.25);
      }

      // Fase 'setpiece_ready': cada jogador se comporta conforme sua característica:
      // - open_run: corre para zona aberta sem marcação
      // - tactical_walk: caminha suavemente para posição da formação
      // - mark: acompanha e marca adversário próximo
      const tNow = performance.now() * 0.0012;
      this.players.forEach((p, idx) => {
        const isTaker = sp.takers.includes(p);
        if (isTaker) {
          p.vel.multiplyScalar(0.7);
          p.animId = (sp.kind === 'throwin' && !this.isField) ? 'idle_bola' : 'idle';
          return;
        }
        if (p.side === sp.team && !p.isGK && sp.kind !== 'penalty' && sp.kind !== 'freekick10m') {
          const isRunner = p.setPieceRole === 'open_run';
          const driftAmp = isRunner ? 2.1 : 0.75;
          const stratX = clamp(p.setPieceTarget.x + Math.sin(tNow + idx * 1.7) * driftAmp, -this.B.halfLength + 2.0, this.B.halfLength - 2.0);
          const stratZ = clamp(p.setPieceTarget.z + Math.cos(tNow * 0.9 + idx * 2.1) * driftAmp, -this.B.halfWidth + 1.5, this.B.halfWidth - 1.5);
          const dx = stratX - p.pos.x;
          const dz = stratZ - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.25) {
            const spd = isRunner ? 4.8 : 2.1;
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, Math.min(1, dt * 4.5));
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, Math.min(1, dt * 4.5));
            p.pos.addScaledVector(p.vel, dt);
            this.clampPlayerToCourt(p);
            p.facing = Math.atan2(dx, dz);
            p.animId = isRunner ? 'correndo' : 'andando';
            return;
          }
        }
        p.vel.multiplyScalar(0.75);
        applySetPieceAnim(p, false);
      });

      const taker = sp.takers[sp.activeTakerIdx];
      if (sp.team === this.humanSide && !this.opts.demoMode) {
        this.activePlayer = taker;
        const raw = this.getRawInputVec();
        if (raw.active) {
          // Rotação suave e gradual da mira para qualquer ângulo intermediário na bola parada!
          const targetAngle = Math.atan2(raw.x, raw.z);
          const diff = Math.atan2(Math.sin(targetAngle - sp.aimAngle), Math.cos(targetAngle - sp.aimAngle));
          const maxStep = 2.65 * dt;
          if (Math.abs(diff) <= maxStep) sp.aimAngle = targetAngle;
          else sp.aimAngle += Math.sign(diff) * maxStep;
        }
        taker.facing = sp.aimAngle;
        if (this.shotCharging) {
          this.shotCharge = Math.min(1.0, this.shotCharge + dt * 1.15);
        }
        if (this.passCharging) {
          this.passCharge = Math.min(1.0, this.passCharge + dt * 1.25);
        }
        if (this.lobCharging) {
          this.lobCharge = Math.min(1.0, this.lobCharge + dt * 1.20);
        }
        if (this.throughCharging) {
          this.throughCharge = Math.min(1.0, this.throughCharge + dt * 1.25);
        }
        if (this.aimArrow) {
          this.aimArrow.visible = true;
          this.aimArrow.position.set(sp.spot.x, 0.02, sp.spot.z);
          this.aimArrow.rotation.y = sp.aimAngle;
        }
      } else {
        // Bola parada da CPU (ou modo demo)
        if (this.aimArrow) this.aimArrow.visible = false;
        sp.aiTimer -= dt;
        if (sp.aiTimer <= 0) {
          if (sp.kind === 'corner') {
            // CPU escolhe entre as 5 táticas de escanteio!
            const tactic = 1 + Math.floor(Math.random() * 5);
            this.executeCornerTactic(tactic);
            return;
          }
          if (sp.kind === 'throwin') {
            // CPU cobra lateral com calma: prioriza o companheiro que se aproximou para dar opção!
            const opt = sp.throwinOption;
            const mate = (opt && Math.random() < 0.72)
              ? opt
              : (this.findBestPassTarget(taker, { x: Math.sin(sp.aimAngle), z: Math.cos(sp.aimAngle) }, 0.8) || opt);
            const wasFieldThrowIn = this.isField;
            const spotCopy = sp.spot.clone();
            this.finishSetPiece();
            this.executePass(taker, mate, wasFieldThrowIn && Math.random() < 0.35, false, false, 0.48);
            this.ballPos.set(spotCopy.x, wasFieldThrowIn ? 1.55 : 0.16, clamp(spotCopy.z, -this.B.halfWidth + 0.15, this.B.halfWidth - 0.15));
            if (wasFieldThrowIn) {
              this.ballVel.y = Math.max(this.ballVel.y, 2.5);
              taker.animId = 'arremesso_lateral';
              taker.animTime = 0;
              taker.actionLock = 0.58;
            }
            return;
          }
          if (sp.kind === 'offside') {
            // CPU na cobrança de impedimento: sempre toca curto ou lança longo para um companheiro!
            const mate = this.findBestPassTarget(taker, { x: Math.sin(sp.aimAngle), z: Math.cos(sp.aimAngle) }, 1.2);
            const isLob = Math.random() < 0.52;
            this.finishSetPiece();
            this.executePass(taker, mate, isLob, false, false, isLob ? 0.68 : 0.50);
            return;
          }
          const r = Math.random();
          if (sp.kind === 'penalty' || sp.kind === 'freekick10m' || (sp.kind === 'foul' && r < 0.5)) {
            const useCurve = sp.hasWall && Math.random() < 0.65;
            const aimAngle = sp.aimAngle;
            const hasWall = sp.hasWall;
            this.finishSetPiece();
            this.executeSetPieceShot(taker, 0.55 + Math.random() * 0.35, useCurve, hasWall, aimAngle);
          } else if (r < 0.78) {
            const mate = this.findBestPassTarget(taker, { x: Math.sin(sp.aimAngle), z: Math.cos(sp.aimAngle) }, 0.4);
            this.finishSetPiece();
            this.executePass(taker, mate, sp.kind === 'corner', false, false);
          } else {
            const mate = this.findBestPassTarget(taker, { x: Math.sin(sp.aimAngle), z: Math.cos(sp.aimAngle) }, 1.2);
            this.finishSetPiece();
            this.executePass(taker, mate, false, false, true);
          }
        }
      }
    }

    updatePlayerMovement(p, dt) {
      if (p.stealImmunity > 0) p.stealImmunity -= dt;
      if (p.challengeCooldown > 0) p.challengeCooldown -= dt;
      if (p.slideTackleTimer > 0) {
        p.slideTackleTimer -= dt;
        // Durante o carrinho em bola solta/chute rasteiro, pode interceptar no meio do deslize!
        if (!this.ballOwner && this.ballPos.y < 0.85) {
          const d = Math.hypot(p.pos.x - this.ballPos.x, p.pos.z - this.ballPos.z);
          if (d < 1.35) {
            this.ballOwner = p;
            this.lastTouchTeam = p.side;
            this.ballLockTimer = 0.22;
            p.stealImmunity = 0.65;
            this.stats.tackles[p.side]++;
            this.sfx('playTackleSuccess');
            if (p.side === this.humanSide && !this.opts.demoMode) this.activePlayer = p;
          }
        }
      }

      if (p.stunTimer > 0) {
        p.stunTimer -= dt;
        p.vel.multiplyScalar(0.88);
        p.pos.addScaledVector(p.vel, dt);
        this.clampPlayerToCourt(p);
        p.animId = 'ombrada_carga';
        return;
      }

      if (p.actionLock > 0) p.actionLock -= dt;
      if (p.dribbleBoost > 0) p.dribbleBoost -= dt;

      // Coreografia física dos 5 dribles especiais do botão Q
      if (p.dribbleMove) {
        const dm = p.dribbleMove;
        dm.elapsed += dt;
        const u = clamp(dm.elapsed / dm.duration, 0, 1);

        if (dm.type === 'elastico') {
          // Desloca o corpo para o lado (u: 0..0.48) esquivando do adversário e volta para trás dele em velocidade para frente!
          const latVel = u < 0.48 ? dm.sideSign * 6.8 : -dm.sideSign * 6.4;
          const fwdVel = dm.atkDir * (5.2 + u * 4.2);
          p.vel.set(fwdVel, 0, latVel);
          p.facing = Math.atan2(fwdVel, latVel * 0.35);
        } else if (dm.type === 'giro_360') {
          // Giro 360° completo com leve avanço protegido passando pelo adversário
          p.vel.set(dm.atkDir * 4.2, 0, dm.sideSign * 1.4 * Math.sin(u * Math.PI));
          p.facing = dm.startFacing + u * Math.PI * 2;
        } else if (dm.type === 'puxada_cima' || dm.type === 'puxada_baixo') {
          // Puxada lateral rápida passando o pé pela bola
          const zSign = dm.type === 'puxada_cima' ? -1 : 1;
          p.vel.set(dm.atkDir * 3.2, 0, zSign * 7.8);
          p.facing = Math.atan2(p.vel.x, p.vel.z);
        } else if (dm.type === 'salto_tornozelos') {
          // Salta sobre o adversário em velocidade avançando com a bola entre os tornozelos!
          p.vel.set(dm.atkDir * 6.8, 0, 0);
          p.facing = dm.atkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }

        if (dm.elapsed >= dm.duration) {
          p.dribbleMove = null;
          p.facing = dm.atkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
      }

      const isHuman = !this.opts.demoMode && p === this.activePlayer;
      const resVal = p.data.resistencia !== undefined ? p.data.resistencia : 80;
      const fatigueRate = clamp(1.32 - (resVal / 100) * 0.58, 0.68, 1.15);
      // Redução real de velocidade quando a stamina ou o teto de energia (fadiga acumulada) caem!
      const capFactor = p.maxStamina >= 55 ? 1.0 : (0.78 + ((p.maxStamina - 18) / 37) * 0.22);
      const curFactor = p.stamina >= 35 ? 1.0 : (0.82 + (p.stamina / 35) * 0.18);
      const fatigueSpeedMult = clamp(capFactor * curFactor, 0.66, 1.0);
      const baseSpeed = (3.8 + ((p.data.sprintSpeed || 78) / 100) * 1.65) * fatigueSpeedMult;

      if (isHuman) {
        // Na saída de bola, o cobrador aguarda o toque obrigatório sem sair andando da marca central
        if (this.kickoffWaiting && this.kickoffSide === this.humanSide && this.ballOwner === p) {
          p.vel.set(0, 0, 0);
          const dir = this.getInputDir();
          if (dir.active) p.facing = Math.atan2(dir.x, dir.z);
          p.animId = 'idle_bola';
          return;
        }
        const dir = this.getInputDir();
        if (this.superSprintTimer > 0) this.superSprintTimer -= dt;
        const canTurbo = p.stamina > 6;
        const superSprinting = this.superSprintTimer > 0 && canTurbo && dir.active;
        const sprinting = !superSprinting && !!this.keys.KeyW && canTurbo && dir.active;
        const jockey = !!this.keys.KeyQ && this.ballOwner !== p;

        if (superSprinting) {
          p.stamina = Math.max(0, p.stamina - 11.6 * dt);
          p.maxStamina = Math.max(18, p.maxStamina - 1.9 * fatigueRate * dt);
        } else if (sprinting) {
          p.stamina = Math.max(0, p.stamina - 4.8 * dt);
          p.maxStamina = Math.max(18, p.maxStamina - 0.84 * fatigueRate * dt);
        } else {
          p.stamina = Math.min(p.maxStamina, p.stamina + 16 * dt);
        }

        // Bônus do turbo também reduz quando o teto de stamina está desgastado
        const turboEfficiency = clamp((p.maxStamina - 15) / 60, 0.35, 1.0);
        const sprintMult = superSprinting
          ? (1.0 + 0.92 * turboEfficiency)
          : sprinting
            ? (1.0 + 0.56 * turboEfficiency)
            : 1.0;
        const mult = sprintMult * (p.dribbleBoost > 0 ? 1.24 : 1.0) * (jockey ? 0.78 : 1.0);
        // Se este jogador está recebendo um passe assistido (não é enfiada de E solto), ajusta automaticamente para dominar no pé!
        const isReceivingPass = this.passAssist && this.passAssist.target === p && !this.ballOwner;
        if (isReceivingPass && !dir.active && p.actionLock <= 0.05) {
          const bdx = this.ballPos.x - p.pos.x;
          const bdz = this.ballPos.z - p.pos.z;
          const bd = Math.hypot(bdx, bdz);
          if (bd > 0.25) {
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, (bdx / bd) * baseSpeed * 0.95, 0.25);
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, (bdz / bd) * baseSpeed * 0.95, 0.25);
            p.facing = Math.atan2(bdx, bdz);
          } else {
            p.vel.multiplyScalar(0.7);
          }
        } else if (dir.active && p.actionLock <= 0.05) {
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, dir.x * baseSpeed * mult, 0.26);
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, dir.z * baseSpeed * mult, 0.26);
          p.facing = Math.atan2(dir.x, dir.z);
        } else if (p.actionLock <= 0.05) {
          p.vel.multiplyScalar(0.82);
        } else {
          p.vel.multiplyScalar(0.92);
        }

        if (this.shotCharging) {
          this.shotCharge = Math.min(1.0, this.shotCharge + dt * 1.15);
        }
        if (this.passCharging) {
          this.passCharge = Math.min(1.0, this.passCharge + dt * 1.35);
        }
        if (this.lobCharging) {
          this.lobCharge = Math.min(1.0, this.lobCharge + dt * 1.25);
        }
        if (this.throughCharging) {
          this.throughCharge = Math.min(1.0, this.throughCharge + dt * 1.25);
        }
      } else {
        this.updateAI(p, dt, baseSpeed);
        // IA também consome stamina e acumula fadiga ao correr em alta velocidade!
        if (!p.isGK) {
          const aiSpd = Math.hypot(p.vel.x, p.vel.z);
          if (aiSpd > baseSpeed * 0.78) {
            p.stamina = Math.max(0, p.stamina - 3.0 * dt);
            p.maxStamina = Math.max(18, p.maxStamina - 0.56 * fatigueRate * dt);
          } else {
            p.stamina = Math.min(p.maxStamina, p.stamina + 13 * dt);
          }
        }
      }

      // Na saída de bola, o cobrador humano não libera andando; apenas via toque obrigatório!
      p.pos.addScaledVector(p.vel, dt);
      this.clampPlayerToCourt(p);

      // Regra de saída de bola:
      // 1) NENHUM jogador pode passar da linha de meio de campo (x = 0) antes do passe inicial!
      // 2) Adversários NÃO podem entrar no círculo central antes do toque na bola!
      if (this.kickoffWaiting && !p.isGK) {
        if (p.side === 'home' && p.pos.x > -0.35) {
          p.pos.x = -0.35;
          if (p.vel.x > 0) p.vel.x = 0;
        } else if (p.side === 'away' && p.pos.x < 0.35) {
          p.pos.x = 0.35;
          if (p.vel.x < 0) p.vel.x = 0;
        }
        if (p.side !== this.kickoffSide) {
          const distCenter = Math.hypot(p.pos.x, p.pos.z);
          const minR = (this.B.centerCircleRadius || 3.0) + 0.35;
          if (distCenter < minR) {
            const oppDir = p.side === 'home' ? -1 : 1;
            if (distCenter > 0.05) {
              p.pos.x = (p.pos.x / distCenter) * minR;
              p.pos.z = (p.pos.z / distCenter) * minR;
            } else {
              p.pos.x = oppDir * minR;
            }
            p.vel.multiplyScalar(0.2);
          }
        }
      }

      // Animação conforme estado + som aleatório de chuteira (boots_run no campo) ou tênis (sneaker nas quadras)
      if (p.sneakerCooldown > 0) p.sneakerCooldown -= dt;
      const spd = Math.hypot(p.vel.x, p.vel.z);
      if (spd > 1.8 && !this.opts.demoMode) {
        const nx = p.vel.x / spd;
        const nz = p.vel.z / spd;
        if (Math.hypot(p.prevMoveX, p.prevMoveZ) > 0.5) {
          const dot = nx * p.prevMoveX + nz * p.prevMoveZ;
          if (dot < 0.55 && p.sneakerCooldown <= 0) {
            const chance = isHuman ? 0.48 : 0.16;
            if (Math.random() < chance) {
              FIBA.sound.playStepCut(this.isField);
            }
            p.sneakerCooldown = 0.65 + Math.random() * 0.55;
          }
        }
        p.prevMoveX = nx;
        p.prevMoveZ = nz;
      } else if (spd <= 0.6) {
        p.prevMoveX = 0;
        p.prevMoveZ = 0;
      }

      if (p.actionLock <= 0) {
        if (p.isGK) {
          if (this.ballOwner === p && p.gkHoldingHands) {
            p.animId = spd > 0.55 ? 'gk_andando_bola_mao' : 'gk_segurando_bola';
          } else {
            p.animId = spd > 4.6 ? 'correndo' : spd > 1.2 ? 'andando' : 'gk_idle';
          }
        } else if (this.ballOwner === p) {
          if (spd > 5.4) p.animId = 'conduzindo_correndo';
          else if (spd > 0.6) p.animId = 'conduzindo_andando';
          else p.animId = 'idle_bola';
        } else if (isHuman && this.keys.KeyQ) {
          p.animId = 'marcando_defesa';
        } else if (spd > 5.4) {
          p.animId = 'correndo';
        } else if (spd > 0.6) {
          p.animId = 'andando';
        } else {
          p.animId = 'idle';
        }
      }
    }

    updateAI(p, dt, baseSpeed) {
      const diffMult = this.opts.difficulty === 'dificil' ? 1.10 : this.opts.difficulty === 'facil' ? 0.80 : 0.94;
      const attackDir = p.side === 'home' ? 1 : -1;
      const oppGoalX = attackDir * this.B.halfLength;
      const ownGoalX = -attackDir * this.B.halfLength;

      // Goleiro IA
      if (p.isGK) {
        // Se foi acionado pelo botão Q para sair na bola dentro da área, corre para cima e se joga com os braços!
        if (p.gkRushTimer > 0 && (!this.ballOwner || this.ballOwner.side !== p.side)) {
          p.gkRushTimer -= dt;
          const dx = this.ballPos.x - p.pos.x;
          const dz = this.ballPos.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 2.10 && p.actionLock <= 0) {
            this.executeGKDiveGrab(p);
            return;
          }
          const rushSpd = 7.6;
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / Math.max(0.1, d)) * rushSpd, 0.25);
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / Math.max(0.1, d)) * rushSpd, 0.25);
          p.facing = Math.atan2(dx, dz);
          return;
        }
        p.gkRushTimer = 0;

        const targetX = ownGoalX + attackDir * 1.15;
        const targetZ = clamp(this.ballPos.z * 0.68, -this.B.goalHalfWidth + 0.35, this.B.goalHalfWidth - 0.35);
        p.vel.x = clamp((targetX - p.pos.x) * 5.0, -5.5, 5.5);
        p.vel.z = clamp((targetZ - p.pos.z) * 5.8 * diffMult, -6.5 * diffMult, 6.5 * diffMult);
        p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);

        if (this.ballOwner === p && p.actionLock <= 0) {
          const mate = this.players.find((m) => m.side === p.side && !m.isGK);
          this.executePass(p, mate, true, false, false);
        }
        return;
      }

      // Se esta IA é o receptor da tabelinha E+S, protege a bola virado para o passador aguardando ele se desmarcar!
      if (this.autoReturnPass && this.autoReturnPass.receiver === p && this.ballOwner === p) {
        p.vel.multiplyScalar(0.75);
        p.facing = Math.atan2(this.autoReturnPass.passer.pos.x - p.pos.x, this.autoReturnPass.passer.pos.z - p.pos.z);
        return;
      }

      // IA com a bola
      if (this.ballOwner === p) {
        // Saída de bola da IA: aguarda um respiro tático no círculo central e executa jogada variada!
        if (this.kickoffWaiting && p.side === this.kickoffSide) {
          if (this.kickoffHoldTimer > 0) {
            this.kickoffHoldTimer -= dt;
            p.vel.multiplyScalar(0.75);
            p.facing = p.side === 'home' ? Math.PI / 2 : -Math.PI / 2;
            p.animId = 'idle_bola';
            return;
          }
          this.sfx('playWhistle', false);
          this.executeAIKickoff(p);
          return;
        }

        const distGoal = Math.hypot(oppGoalX - p.pos.x, p.pos.z);
        const shootRange = this.isField ? 17.5 : 8.8;
        if (distGoal < shootRange && Math.random() < 0.045 * diffMult) {
          this.executeShot(p, 0.55 + Math.random() * 0.4, null, false);
          return;
        }

        // Nas formações 4-2-4 e 3-3-4, os extremos de ataque avançam até quase o fundo e cruzam ou cortam em diagonal!
        const formDef = this.isField && FIBA.FORMATIONS ? FIBA.FORMATIONS[this.formations[p.side]] : null;
        if (formDef && formDef.aggressiveWingers && p.roleType === 'W') {
          const nearEndline = Math.abs(oppGoalX - p.pos.x) < 12.5;
          if (nearEndline && Math.abs(p.pos.z) > 10.0 && Math.random() < 0.065) {
            const striker = this.players.find((m) => m.side === p.side && m.roleType === 'ST');
            if (striker) {
              this.executePass(p, striker, true, false, false);
              return;
            }
          }
          // Avança agressivamente até a linha de fundo e entra na diagonal para a área!
          const tx = oppGoalX - attackDir * 5.2;
          const tz = nearEndline ? Math.sign(p.pos.z) * 5.2 : p.pos.z * 0.92;
          const dx = tx - p.pos.x, dz = tz - p.pos.z;
          const d = Math.max(0.1, Math.hypot(dx, dz));
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * baseSpeed * 1.04 * diffMult, 0.16);
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * baseSpeed * 1.04 * diffMult, 0.16);
          p.facing = Math.atan2(p.vel.x, p.vel.z);
          return;
        }

        const nearestOpp = this.players
          .filter((o) => o.side !== p.side)
          .sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];

        if (nearestOpp && nearestOpp.pos.distanceTo(p.pos) < 2.6 && Math.random() < 0.048) {
          const mate = this.findBestPassTarget(p, { x: attackDir, z: 0 }, 1.8);
          if (mate) {
            this.executePass(p, mate, false, false, false);
            return;
          }
        }

        const tx = oppGoalX - attackDir * (this.isField ? 8.0 : 2.5);
        const tz = clamp(p.pos.z * 0.85, -this.B.halfWidth * 0.45, this.B.halfWidth * 0.45);
        const dx = tx - p.pos.x, dz = tz - p.pos.z;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * baseSpeed * 0.92 * diffMult, 0.14);
        p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * baseSpeed * 0.92 * diffMult, 0.14);
        p.facing = Math.atan2(p.vel.x, p.vel.z);
        return;
      }

      // Se este jogador é o alvo da assistência aérea E+A, corre para o ponto na área!
      if (this.aerialAssist && this.aerialAssist.target === p && !this.ballOwner) {
        const dx = this.aerialAssist.dest.x - p.pos.x;
        const dz = this.aerialAssist.dest.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.35) {
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * baseSpeed * 1.25, 0.25);
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * baseSpeed * 1.25, 0.25);
          p.facing = Math.atan2(dx, dz);
        }
        return;
      }

      // Pausa orgânica durante Tiro de Meta ou Defesa do Goleiro (goleiro com a bola nas mãos):
      // Companheiros ofensivos/rápidos correm para zonas abertas sem marcação; demais caminham para a formação tática;
      // adversários recuam/caminham para marcar os atacantes!
      if (this.ballOwner && this.ballOwner.isGK && this.ballOwner.gkHoldingHands) {
        const gk = this.ballOwner;
        if (p.side === gk.side) {
          const isFastAttacker = (p.data.sprintSpeed || 75) >= 81 || p.roleType === 'W' || p.roleType === 'ST';
          let baseX, baseZ;
          if (this.isField && FIBA.getTacticalTarget) {
            const tact = FIBA.getTacticalTarget(this.formations[p.side], p.slotIdx, p.side, true, gk.pos, this.B, this.playStyles[p.side]);
            baseX = tact.x; baseZ = tact.z;
          } else {
            baseX = clamp(p.homeAnchor.x + attackDir * 4.5, -this.B.halfLength + 2.5, this.B.halfLength - 2.5);
            baseZ = p.homeAnchor.z;
          }
          const goalPt = isFastAttacker ? this.findOpenSpaceNear(baseX, baseZ, p.side === 'home' ? 'away' : 'home') : new THREE.Vector3(baseX, 0, baseZ);
          const dx = goalPt.x - p.pos.x, dz = goalPt.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.45) {
            const spd = isFastAttacker ? baseSpeed * 0.92 : baseSpeed * 0.48;
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, 0.10);
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, 0.10);
            p.facing = Math.atan2(dx, dz);
          } else {
            p.vel.multiplyScalar(0.84);
            p.facing = Math.atan2(gk.pos.x - p.pos.x, gk.pos.z - p.pos.z);
          }
        } else {
          // Adversário: caminha para marcar o atacante mais próximo fora da área ou guarda sua posição tática
          const oppAtk = this.players
            .filter((m) => m.side === gk.side && !m.isGK)
            .sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
          const tx = oppAtk ? clamp(oppAtk.pos.x - attackDir * 1.4, -this.B.halfLength + 3, this.B.halfLength - 3) : p.homeAnchor.x;
          const tz = oppAtk ? oppAtk.pos.z : p.homeAnchor.z;
          const dx = tx - p.pos.x, dz = tz - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.65) {
            const spd = baseSpeed * 0.50; // caminha suavemente para marcar
            p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, 0.10);
            p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, 0.10);
            p.facing = Math.atan2(dx, dz);
          } else {
            p.vel.multiplyScalar(0.82);
            if (oppAtk) {
              p.facing = Math.atan2(oppAtk.pos.x - p.pos.x, oppAtk.pos.z - p.pos.z);
              p.animId = 'marcando_defesa';
            }
          }
        }
        return;
      }

      // IA sem a bola: pressão de marcação depende do perfil do time, momento de jogo, característica individual e modo (Campo vs Futsal)!
      const teamLine = this.players.filter((x) => x.side === p.side && !x.isGK);
      teamLine.sort((a, b) => a.pos.distanceTo(this.ballPos) - b.pos.distanceTo(this.ballPos));
      const oppHasBall = !!(this.ballOwner && this.ballOwner.side !== p.side);
      const carrierSpd = oppHasBall ? Math.hypot(this.ballOwner.vel.x, this.ballOwner.vel.z) : 0;
      const isDefProfile = (p.data.defending || 72) >= 76
        || ['CB', 'FB', 'CDM'].includes(p.roleType)
        || ['FIX', 'ZAG', 'LAT-E', 'LAT-D', 'VOL'].includes(p.data.position);

      // 1) Perfil do time (ofensivo pressiona mais alto; defensivo espera mais posicional no próprio campo)
      const teamStyle = (this.playStyles && this.playStyles[p.side]) || 'equilibrado';
      const inOwnHalf = (this.ballPos.x * attackDir) < 0;
      const styleFactor = teamStyle === 'ofensivo' ? 1.12
        : teamStyle === 'defensivo' ? (inOwnHalf ? 1.04 : 0.84)
        : 0.98;

      // 2) Momento do jogo (início de 1º/2º tempo mais cadenciado; perdendo no fim do 2º tempo aperta mais!)
      const halfTotal = Math.max(30, this.opts.halfMinutes * 60);
      const halfProgress = clamp(1 - this.timeRemaining / halfTotal, 0, 1);
      const oppSide = p.side === 'home' ? 'away' : 'home';
      const isLosing = this.score[p.side] < this.score[oppSide];
      const isWinning = this.score[p.side] > this.score[oppSide];
      let momentFactor = 1.0;
      if (halfProgress < 0.25) {
        momentFactor = 0.88; // Início de 1º ou 2º tempo: marcação mais posicional / estudo
      } else if (this.half === 2 && halfProgress > 0.60 && isLosing) {
        momentFactor = 1.14; // Reta final perdendo: abafa!
      } else if (this.half === 2 && isWinning) {
        momentFactor = 0.92; // Administrando placar: mais posicional
      }

      // 3) Característica individual do defensor próximo
      const indivFactor = 0.92 + ((p.data.defending || 75) / 100) * 0.14 + ((p.data.acceleration || 75) / 100) * 0.08;
      const pressIntensity = clamp(styleFactor * momentFactor * indivFactor, 0.78, 1.24);

      const distToBall = p.pos.distanceTo(this.ballPos);
      // No Futsal (quadra menor), marcação é bem mais posicional e arcade (só 1 marcador, raio curto, sem correria exagerada!)
      const pressRadius = this.isField ? (14.5 * styleFactor) : 6.2;
      const allowSecondPresser = this.isField && pressIntensity > 1.06;
      const isDefPresser = oppHasBall && carrierSpd > 0.55 && isDefProfile
        && distToBall < pressRadius
        && (teamLine[0] === p || (allowSecondPresser && teamLine[1] === p));
      const isChaser = (teamLine[0] === p && (!this.ballOwner || this.ballOwner.side !== p.side)) || isDefPresser;

      let tx, tz;
      if (isChaser) {
        tx = this.ballPos.x;
        tz = this.ballPos.z;
        if (this.ballOwner && this.ballOwner.side !== p.side && p.challengeCooldown <= 0 && p.actionLock <= 0) {
          const distToOwner = p.pos.distanceTo(this.ballOwner.pos);
          if (distToOwner < 1.48 && this.ballOwner.stealImmunity <= 0) {
            const roll = Math.random();
            if (roll < 0.022 * diffMult) {
              // Bote limpo em pé (Q) — disputa DEF vs DRI
              this.executeStandingTackle(p);
              return;
            } else if (roll < 0.032 * diffMult) {
              // Ombrada física (A) — disputa DEF + peso vs DRI + peso
              this.executeShoulderCharge(p);
              return;
            } else if (roll < (this.isClandestino ? 0.055 : 0.036) * diffMult) {
              // Carrinho (D) — mais raro para as faltas serem menos frequentes!
              this.executeSlideTackle(p);
              return;
            }
          }
        }
      } else if (this.isField && FIBA.getTacticalTarget) {
        const teamHasBall = !!(this.ballOwner && this.ballOwner.side === p.side);
        const tact = FIBA.getTacticalTarget(this.formations[p.side], p.slotIdx, p.side, teamHasBall, this.ballPos, this.B, this.playStyles[p.side]);
        tx = tact.x;
        tz = tact.z;
      } else {
        const teamHasBall = this.ballOwner && this.ballOwner.side === p.side;
        const shiftX = teamHasBall ? attackDir * 5.0 : -attackDir * 2.5;
        tx = clamp(p.homeAnchor.x + shiftX + this.ballPos.x * 0.35, -this.B.halfLength + 2.5, this.B.halfLength - 2.5);
        tz = clamp(p.homeAnchor.z + this.ballPos.z * 0.25, -this.B.halfWidth + 1.4, this.B.halfWidth - 1.4);
      }

      const dx = tx - p.pos.x, dz = tz - p.pos.z;
      const d = Math.hypot(dx, dz);
      // Mantém leve distância de contenção (1.15m) se adversário tem a bola para não grudar e truncar!
      const stopDist = (isChaser && this.ballOwner && this.ballOwner.side !== p.side) ? 1.15 : 0.35;
      if (d > stopDist) {
        const hasStamina = p.stamina > 12;
        let speedMult;
        if (this.isField) {
          // Campo 11x11: defensores próximos correm com intensidade escalada pelo perfil + momento + atributo
          speedMult = isDefPresser
            ? (hasStamina ? clamp(1.16 * pressIntensity, 1.02, 1.38) : 0.98)
            : isChaser
              ? (hasStamina && oppHasBall ? clamp(1.06 * pressIntensity, 0.94, 1.24) : 0.96)
              : 0.84;
        } else {
          // Futsal / Quadras: mais posicional e arcade, sem correria exagerada na marcação!
          speedMult = isDefPresser
            ? (hasStamina ? clamp(0.98 * pressIntensity, 0.90, 1.12) : 0.88)
            : isChaser
              ? (hasStamina && oppHasBall ? clamp(0.94 * pressIntensity, 0.86, 1.06) : 0.88)
              : 0.78;
        }
        const spd = baseSpeed * speedMult * diffMult;
        const accelLerp = (isDefPresser && this.isField) ? 0.18 : 0.13;
        p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * spd, accelLerp);
        p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * spd, accelLerp);
        p.facing = Math.atan2(dx, dz);
      } else {
        p.vel.multiplyScalar(0.80);
        p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
      }
    }

    clampPlayerToCourt(p) {
      // Permite ao jogador ultrapassar as linhas laterais e de fundo (inclusive saindo com a bola e dando lateral ao adversário!)
      const margin = 1.15;
      p.pos.x = clamp(p.pos.x, -this.B.halfLength - margin, this.B.halfLength + margin);
      p.pos.z = clamp(p.pos.z, -this.B.halfWidth - margin, this.B.halfWidth + margin);
    }

    updateBall(dt) {
      if (this.ballLockTimer > 0) this.ballLockTimer -= dt;

      if (this.ballOwner) {
        const p = this.ballOwner;
        const fx = Math.sin(p.facing);
        const fz = Math.cos(p.facing);
        if (p.isGK && p.gkHoldingHands) {
          // Goleiro segurando a bola com as mãos na altura do peito!
          this.ballPos.set(p.pos.x + fx * 0.36, 1.05, p.pos.z + fz * 0.36);
        } else if (p.dribbleMove) {
          const dm = p.dribbleMove;
          const u = clamp(dm.elapsed / dm.duration, 0, 1);
          if (dm.type === 'elastico') {
            // Bola grudada no pé: vai para fora e puxa seco para dentro!
            const flick = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : -Math.sin(((u - 0.45) / 0.55) * Math.PI);
            this.ballPos.set(p.pos.x + dm.atkDir * 0.52, 0.13, p.pos.z + dm.sideSign * flick * 0.65);
          } else if (dm.type === 'giro_360') {
            // Bola protegida colada ao corpo durante o giro 360°
            this.ballPos.set(p.pos.x + fx * 0.38, 0.13, p.pos.z + fz * 0.38);
          } else if (dm.type === 'puxada_cima' || dm.type === 'puxada_baixo') {
            const zSign = dm.type === 'puxada_cima' ? -1 : 1;
            const cut = Math.sin(u * Math.PI);
            this.ballPos.set(p.pos.x + dm.atkDir * 0.46, 0.13, p.pos.z + zSign * (0.28 + cut * 0.42));
          } else if (dm.type === 'salto_tornozelos') {
            // Bola sobe presa entre os tornozelos durante o salto sobre o adversário!
            const jump = Math.sin(u * Math.PI);
            this.ballPos.set(p.pos.x + dm.atkDir * 0.16, 0.18 + jump * 0.85, p.pos.z);
          } else {
            this.ballPos.set(p.pos.x + fx * 0.50, 0.13, p.pos.z + fz * 0.50);
          }
        } else {
          this.ballPos.set(p.pos.x + fx * 0.50, 0.13, p.pos.z + fz * 0.50);
        }
        this.ballVel.copy(p.vel);
        this.ballSpin = 0;
        this.ballMesh.rotation.x += Math.hypot(p.vel.x, p.vel.z) * dt * 2.5;
        // Se o portador sair de campo/quadra com a bola nos pés, marca lateral/escanteio/tiro de meta para o adversário!
        if (this.phase === 'playing') {
          this.checkGoalsAndBounds();
        }
      } else {
        // Efeito Magnus (curva na bola em chutes E+D!)
        if (Math.abs(this.ballSpin) > 0.05) {
          const horizSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
          if (horizSpd > 1.5) {
            // Vetor perpendicular no plano XZ
            const nx = -this.ballVel.z / horizSpd;
            const nz = this.ballVel.x / horizSpd;
            this.ballVel.x += nx * this.ballSpin * dt;
            this.ballVel.z += nz * this.ballSpin * dt;
          }
          this.ballSpin *= Math.pow(0.45, dt);
        }

        // Gravidade e movimento
        this.ballVel.y -= 16.5 * dt;
        this.ballPos.addScaledVector(this.ballVel, dt);

        if (this.ballPos.y < 0.13) {
          this.ballPos.y = 0.13;
          if (Math.abs(this.ballVel.y) > 1.2) {
            this.ballVel.y = -this.ballVel.y * 0.56;
          } else {
            this.ballVel.y = 0;
          }
          this.ballVel.x *= Math.pow(0.32, dt);
          this.ballVel.z *= Math.pow(0.32, dt);
        }
        this.ballMesh.rotation.x += this.ballVel.z * dt * 3.0;
        this.ballMesh.rotation.z -= this.ballVel.x * dt * 3.0;

        this.checkGoalsAndBounds();

        // Assistência aérea E+A: troca a seleção para o jogador mais próximo quando a bola chega perto do destino
        // e finaliza de BICICLETA (se o jogador estiver à frente da bola) ou VOLEIO (se estiver atrás da bola)!
        if (this.aerialAssist && !this.ballOwner && this.phase === 'playing') {
          const aa = this.aerialAssist;
          aa.elapsed += dt;
          aa.timer -= dt;

          // Quando a bola estiver chegando perto do destino final, passa o controle para o companheiro mais próximo da bola
          const distToDest = Math.hypot(aa.dest.x - this.ballPos.x, aa.dest.z - this.ballPos.z);
          const arrivingThreshold = this.isField ? 5.8 : 3.4;
          const isArriving = (aa.elapsed >= aa.flightTime * 0.62) || (distToDest < arrivingThreshold && this.ballVel.y <= 1.2);
          if (!aa.switched && isArriving) {
            aa.switched = true;
            const mates = this.players.filter((m) => m.side === aa.side && !m.isGK && m !== aa.passer);
            if (mates.length) {
              mates.sort((a, b) => Math.hypot(a.pos.x - this.ballPos.x, a.pos.z - this.ballPos.z) - Math.hypot(b.pos.x - this.ballPos.x, b.pos.z - this.ballPos.z));
              aa.target = mates[0];
              if (aa.side === this.humanSide && !this.opts.demoMode) {
                this.activePlayer = mates[0];
              }
            }
          }

          if (aa.elapsed > 0.28 && this.ballLockTimer <= 0 && this.ballPos.y > 0.45 && this.ballPos.y < 2.65) {
            // Verifica o jogador controlado (ou o alvo) e demais companheiros próximos da bola no ar
            const candidates = this.players.filter((m) => m.side === aa.side && !m.isGK && m !== aa.passer && m.stunTimer <= 0);
            candidates.sort((a, b) => Math.hypot(a.pos.x - this.ballPos.x, a.pos.z - this.ballPos.z) - Math.hypot(b.pos.x - this.ballPos.x, b.pos.z - this.ballPos.z));
            const receiver = candidates[0];
            if (receiver) {
              const dXZ = Math.hypot(receiver.pos.x - this.ballPos.x, receiver.pos.z - this.ballPos.z);
              if (dXZ < 1.85) {
                const attackDir = receiver.side === 'home' ? 1 : -1;
                // À frente da bola (no sentido do ataque) = BICICLETA; atrás da bola = VOLEIO!
                const isAheadOfBall = (receiver.pos.x - this.ballPos.x) * attackDir > 0.08;
                this.aerialAssist = null;
                if (receiver.side === this.humanSide && !this.opts.demoMode) {
                  this.activePlayer = receiver;
                }
                this.executeShot(receiver, 0.88, isAheadOfBall ? 'bicicleta' : 'voleio', false);
                return;
              }
            }
          }
          if (aa.timer <= 0) this.aerialAssist = null;
        }

        // Correção suave de trajetória em passes assistidos para chegar perfeitamente no pé do receptor!
        if (this.passAssist && !this.ballOwner && this.phase === 'playing') {
          this.passAssist.timer -= dt;
          const t = this.passAssist.target;
          const toX = t.pos.x - this.ballPos.x;
          const toZ = t.pos.z - this.ballPos.z;
          const d = Math.hypot(toX, toZ);
          const horizSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
          if (d > 0.35 && horizSpd > 1.5 && !this.passAssist.lead) {
            const desiredVx = (toX / d) * horizSpd;
            const desiredVz = (toZ / d) * horizSpd;
            this.ballVel.x = THREE.MathUtils.lerp(this.ballVel.x, desiredVx, Math.min(1, dt * 6.5));
            this.ballVel.z = THREE.MathUtils.lerp(this.ballVel.z, desiredVz, Math.min(1, dt * 6.5));
          }
          if (this.passAssist.timer <= 0) this.passAssist = null;
        }

        // Domínio de bola LIVRE (nunca rouba de quem já tem posse!)
        if (!this.ballOwner && this.ballLockTimer <= 0 && this.phase === 'playing') {
          for (let i = 0; i < this.players.length; i++) {
            const p = this.players[i];
            if (p.stunTimer > 0) continue;
            const isAssistedTarget = this.passAssist && this.passAssist.target === p;
            const reach = p.isGK ? 1.05 : isAssistedTarget ? 1.08 : 0.72;
            const maxH = p.isGK ? 2.1 : isAssistedTarget ? 1.35 : 1.05;
            const dXZ = Math.hypot(p.pos.x - this.ballPos.x, p.pos.z - this.ballPos.z);
            if (dXZ < reach && this.ballPos.y < maxH) {
              const ballSpeed = Math.hypot(this.ballVel.x, this.ballVel.z);
              const isBackpassFromOwnTeam = (this.lastTouchTeam === p.side);
              const wasChestBackpass = !!(this.passAssist && this.passAssist.chestControl && this.passAssist.target === p);
              const isHighBall = this.ballPos.y > 0.72;

              // REGRA DO RECUO PARA O GOLEIRO: nunca pode defender/pegar com as mãos bola recuada ou cruzada para trás pelo próprio time!
              if (p.isGK && isBackpassFromOwnTeam) {
                this.pendingOffside = null;
                this.lastActionWasShot = false;
                const queued = (p.side === this.humanSide && this.gkBackpassQueue) ? this.gkBackpassQueue : null;
                if (p.side === this.humanSide) this.gkBackpassQueue = null;

                if (isHighBall || wasChestBackpass) {
                  // Bola alta recuada/cruzada: cabeceia para frente ou mata no peito!
                  const nearestOpp = this.players
                    .filter((o) => o.side !== p.side && !o.isGK)
                    .sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
                  const underPressure = !!(nearestOpp && nearestOpp.pos.distanceTo(p.pos) < 5.5);
                  const shouldHeader = !!queued || (!wasChestBackpass && (underPressure || (this.ballPos.y > 1.15 && Math.random() < 0.52)));
                  if (shouldHeader) {
                    this.executeGKFirstTimeClear(p, 'header');
                    break;
                  }
                  // Mata no peito e coloca no chão para jogar com os pés
                  this.ballOwner = p;
                  this.ballSpin = 0;
                  this.passAssist = null;
                  this.lastTouchTeam = p.side;
                  p.stealImmunity = 0.45;
                  p.gkHoldingHands = false;
                  p.animId = 'gk_dominio_peito';
                  p.animTime = 0;
                  p.actionLock = 0.52;
                  this.banner('DOMÍNIO NO PEITO — JOGA COM OS PÉS!', 'info');
                  if (p.side === this.humanSide && !this.opts.demoMode) this.activePlayer = p;
                  break;
                } else {
                  // Bola rasteira recuada: se apertou A (cruzar) ou D (chutar) no caminho, chuta de primeira para frente!
                  if (queued) {
                    this.executeGKFirstTimeClear(p, queued.action);
                    break;
                  }
                  // Caso contrário, sempre domina com o pé (sem usar as mãos!)
                  this.ballOwner = p;
                  this.ballSpin = 0;
                  this.passAssist = null;
                  this.lastTouchTeam = p.side;
                  p.stealImmunity = 0.45;
                  p.gkHoldingHands = false;
                  p.animId = 'conduzindo_andando';
                  p.animTime = 0;
                  p.actionLock = 0.22;
                  if (this.lastPassFromHuman) {
                    this.lastPassFromHuman = false;
                    if (Math.random() < 0.65) {
                      FIBA.sound.playStepReception(this.isField);
                    }
                  }
                  if (p.side === this.humanSide && !this.opts.demoMode) this.activePlayer = p;
                  break;
                }
              }

              if (p.isGK) {
                this.sfx('playGoalkeeperCatch');
                if (this.lastActionWasShot || ballSpeed > 8.5) {
                  this.stats.saves[p.side]++;
                  p.animId = this.ballPos.y > 0.9 ? 'gk_defesa_aerea' : 'gk_defesa_rasteira';
                  p.animTime = 0;
                  p.actionLock = 0.55;
                  this.banner('DEFESAÇA DO GOLEIRO!', 'info');
                  this.sfx('playSupportersNormal');
                }
                this.lastActionWasShot = false;
              }
              // Checa impedimento no Futebol de Campo (11x11)
              if (this.pendingOffside && this.pendingOffside.target === p) {
                const off = this.pendingOffside;
                this.pendingOffside = null;
                this.sfx('playWhistle', true);
                this.banner('IMPEDIMENTO!', 'foul');
                const defSide = off.offendingSide === 'home' ? 'away' : 'home';
                this.startSetPiece('offside', defSide, off.spot);
                break;
              }
              this.pendingOffside = null;
              this.gkBackpassQueue = null;

              this.ballOwner = p;
              this.ballSpin = 0;
              this.passAssist = null;
              this.lastTouchTeam = p.side;
              p.stealImmunity = 0.45;
              if (p.isGK) {
                p.gkHoldingHands = true;
              }
              if (this.lastPassFromHuman) {
                this.lastPassFromHuman = false;
                if (Math.random() < 0.65) {
                  FIBA.sound.playStepReception(this.isField);
                }
              }
              const keepRunnerControl = this.autoReturnPass && this.autoReturnPass.receiver === p;
              if (p.side === this.humanSide && !this.opts.demoMode && !keepRunnerControl) {
                this.activePlayer = p;
              }
              break;
            }
          }
        }
      }

      this.ballMesh.position.copy(this.ballPos);
      this.ballShadow.position.set(this.ballPos.x, 0.016, this.ballPos.z);
      const sScale = clamp(1.1 - this.ballPos.y * 0.14, 0.45, 1.1);
      this.ballShadow.scale.set(sScale, sScale, 1);
    }

    checkGoalsAndBounds() {
      const B = this.B;
      const inGoalZ = Math.abs(this.ballPos.z) < B.goalHalfWidth - 0.08;
      const inGoalY = this.ballPos.y < B.goalHeight - 0.08;

      if (this.ballPos.x > B.halfLength + 0.12) {
        if (inGoalZ && inGoalY) { this.onGoalScored('home'); return; }
        if (Math.abs(this.ballPos.z) < B.goalHalfWidth + 0.18 && this.ballPos.y < B.goalHeight + 0.18) {
          this.ballPos.x = B.halfLength - 0.12;
          this.ballVel.x = -Math.abs(this.ballVel.x) * 0.68;
          this.sfx('playPostClang');
          this.sfx('playSupportersNormal');
          this.banner('NA TRAVE!', 'info');
        } else {
          // Bola bate na rede pelo lado de fora ou passa rente ao gol
          if (Math.abs(this.ballPos.z) < B.goalHalfWidth + 1.35 && this.ballPos.y < B.goalHeight + 0.6) {
            this.sfx('playNet');
            this.sfx('playSupportersNormal');
          }
          this.handleOutOfBounds('end_right');
        }
      } else if (this.ballPos.x < -B.halfLength - 0.12) {
        if (inGoalZ && inGoalY) { this.onGoalScored('away'); return; }
        if (Math.abs(this.ballPos.z) < B.goalHalfWidth + 0.18 && this.ballPos.y < B.goalHeight + 0.18) {
          this.ballPos.x = -B.halfLength + 0.12;
          this.ballVel.x = Math.abs(this.ballVel.x) * 0.68;
          this.sfx('playPostClang');
          this.sfx('playSupportersNormal');
          this.banner('NA TRAVE!', 'info');
        } else {
          if (Math.abs(this.ballPos.z) < B.goalHalfWidth + 1.35 && this.ballPos.y < B.goalHeight + 0.6) {
            this.sfx('playNet');
            this.sfx('playSupportersNormal');
          }
          this.handleOutOfBounds('end_left');
        }
      } else if (Math.abs(this.ballPos.z) > B.halfWidth + 0.12) {
        this.handleOutOfBounds('side');
      }
    }

    handleOutOfBounds(edge) {
      const B = this.B;
      const restartTeam = this.lastTouchTeam === 'home' ? 'away' : 'home';

      if (edge === 'side') {
        // Bola exatamente EM CIMA da linha lateral (no futsal cobra com os pés sobre a linha; no campo arremesso com as mãos)
        const sideSpot = new THREE.Vector3(
          clamp(this.ballPos.x, -B.halfLength + 1.2, B.halfLength - 1.2),
          0,
          Math.sign(this.ballPos.z || 1) * B.halfWidth
        );
        this.sfx('playWhistle', false);
        this.banner(this.isField ? 'ARREMESSO LATERAL' : 'LATERAL NA LINHA!', 'info');
        this.startSetPiece('throwin', restartTeam, sideSpot);
        return;
      }

      const isCorner = (edge === 'end_right' && this.lastTouchTeam === 'away') ||
                       (edge === 'end_left' && this.lastTouchTeam === 'home');
      if (isCorner) {
        // ESCANTEIO: mesmas regras completas de bola parada (2 cobradores, jogada ensaiada, D/E+D/S/E+S/A/E+A)!
        const cornerSpot = new THREE.Vector3(
          (edge === 'end_right' ? 1 : -1) * (B.halfLength - 0.55),
          0,
          (this.ballPos.z >= 0 ? 1 : -1) * (B.halfWidth - 0.55)
        );
        this.sfx('playWhistle', false);
        if (this.lastActionWasShot || Math.abs(this.ballPos.z) < B.goalHalfWidth + 2.5) {
          this.sfx('playSupportersNormal');
        }
        this.lastActionWasShot = false;
        this.banner('ESCANTEIO — JOGADA ENSAIADA!', 'info');
        this.startSetPiece('corner', restartTeam, cornerSpot);
      } else {
        // Tiro de meta / Reposição do goleiro: bola rebate na placa, goleiro busca (ou jogador próximo devolve) e posiciona!
        const gkSide = edge === 'end_right' ? 'away' : 'home';
        const gkSpot = new THREE.Vector3(
          (gkSide === 'home' ? -1 : 1) * (this.isField ? (B.halfLength - 4.2) : (B.halfLength - 1.8)),
          0,
          0
        );
        this.sfx('playWhistle', false);
        if (this.lastActionWasShot || Math.abs(this.ballPos.z) < B.goalHalfWidth + 2.5) {
          this.sfx('playSupportersNormal');
        }
        this.lastActionWasShot = false;
        this.banner(this.isField ? 'TIRO DE META' : 'REPOSIÇÃO DO GOLEIRO', 'info');
        this.startSetPiece('goalkick', gkSide, gkSpot);
      }
    }

    onGoalScored(scoringSide) {
      if (this.phase !== 'playing') return;
      this.score[scoringSide]++;
      this.stats.onTarget[scoringSide]++;
      this.phase = 'goal';
      this.phaseTimer = 1.65; // Comemoração e reações visíveis -> depois retorno orgânico com splash de placar grande!
      this.ballOwner = null;
      this.ballSpin = 0;
      this.ballVel.multiplyScalar(0.25);
      this.sfx('playGoal');

      const club = scoringSide === 'home' ? this.opts.homeClub : this.opts.awayClub;
      const title = `GOL DO ${club.name.toUpperCase()} (${club.abbr})!`;
      this.banner(title, 'goal');

      this.goalReturnState = {
        kickoffSide: scoringSide === 'home' ? 'away' : 'home',
        elapsed: 0,
        duration: 3.1,
        title: title
      };

      this.players.forEach((p) => {
        if (p.side === scoringSide) {
          p.animId = 'comemoracao_gol';
          p.animTime = 0;
          p.actionLock = 1.55;
          p.goalReaction = 'celebrate';
        } else {
          // Time que sofreu o gol reage aleatoriamente (sem ficar travado!):
          p.animTime = 0;
          p.actionLock = 1.55;
          if (p.isGK) {
            // Goleiro continua no chão após o salto e levanta devagar!
            p.goalReaction = 'gk_rise';
            p.animId = 'gk_levantando_chao';
            p.vel.multiplyScalar(0.35);
          } else {
            if (sp.kind === 'offside') {
            // CPU na cobrança de impedimento: sempre toca curto ou lança longo para um companheiro!
            const mate = this.findBestPassTarget(taker, { x: Math.sin(sp.aimAngle), z: Math.cos(sp.aimAngle) }, 1.2);
            const isLob = Math.random() < 0.52;
            this.finishSetPiece();
            this.executePass(taker, mate, isLob, false, false, isLob ? 0.68 : 0.50);
            return;
          }
          const r = Math.random();
            if (r < 0.32) {
              p.goalReaction = 'kneel';
              p.animId = 'reacao_gol_ajoelhado';
              p.vel.multiplyScalar(0.45);
            } else if (r < 0.66) {
              p.goalReaction = 'hands_head';
              p.animId = 'reacao_gol_maos_cabeca';
              p.vel.multiplyScalar(0.55);
            } else {
              // Continua desacelerando suavemente da corrida até começar a andar!
              p.goalReaction = 'decelerate';
              if (Math.hypot(p.vel.x, p.vel.z) < 1.5) {
                p.vel.set(Math.sin(p.facing) * 2.8, 0, Math.cos(p.facing) * 2.8);
              }
            }
          }
        }
      });
    }

    // Inicia o retorno orgânico dos jogadores após o gol (sem teletransporte!):
    // Defesa e meio-campo voltam CORRENDO; Ataque começa CAMINHANDO e depois ACELERA!
    startGoalReturnPhase() {
      const gr = this.goalReturnState;
      if (!gr) { this.resetPositions('home'); this.phase = 'playing'; return; }
      const kickoffSide = gr.kickoffSide;
      const kickDir = kickoffSide === 'home' ? -1 : 1;
      const kickLine = this.players.filter((p) => p.side === kickoffSide && !p.isGK);
      const kicker1 = kickLine.find((p) => p.roleType === 'ST' || p.data.position === 'PIV' || p.data.position === 'ATA') || kickLine[0];
      const kicker2 = kickLine.find((p) => p !== kicker1 && (p.roleType === 'ST' || p.roleType === 'AM' || p.data.position === 'ALA-D' || p.data.position === 'MEI-A')) || kickLine.find((p) => p !== kicker1) || null;
      const minOppR = (this.B.centerCircleRadius || 3.0) + 0.85;

      this.players.forEach((p) => {
        const fp = this.getFormationPos(p.side, p.data.position, p.slotIdx);
        if (p === kicker1) fp.set(kickDir * 0.45, 0, 0);
        else if (p === kicker2) fp.set(kickDir * 0.55, 0, 1.45);
        else if (p.side !== kickoffSide && !p.isGK && Math.hypot(fp.x, fp.z) < minOppR) {
          fp.x = (p.side === 'home' ? -1 : 1) * minOppR;
        }
        p.setPieceTarget.copy(fp);
        p.isAttackerReturn = (p.roleType === 'ST' || p.roleType === 'W' || p.roleType === 'AM' || p.data.position === 'PIV' || p.data.position === 'ATA' || p.data.position === 'PON-E' || p.data.position === 'PON-D');
      });

      this.ballPos.set(0, 0.13, 0);
      this.ballVel.set(0, 0, 0);
      this.phase = 'goal_return';
    }

    updateGoalReturn(dt) {
      const gr = this.goalReturnState;
      if (!gr) { this.phase = 'playing'; return; }
      gr.elapsed += dt;
      const tNorm = clamp(gr.elapsed / gr.duration, 0, 1);

      this.players.forEach((p) => {
        const dx = p.setPieceTarget.x - p.pos.x;
        const dz = p.setPieceTarget.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.25) {
          // Defesa e meio-campo voltam CORRENDO; Atacantes começam CAMINHANDO e depois ACELERAM!
          let spd;
          if (p.isAttackerReturn) {
            spd = tNorm < 0.42 ? 2.6 : 6.8 + (tNorm - 0.42) * 5.0;
          } else {
            spd = 7.4;
          }
          const stepSpd = Math.min(spd, Math.max(2.2, d * 2.2));
          p.vel.x = THREE.MathUtils.lerp(p.vel.x, (dx / d) * stepSpd, Math.min(1, dt * 6.0));
          p.vel.z = THREE.MathUtils.lerp(p.vel.z, (dz / d) * stepSpd, Math.min(1, dt * 6.0));
          p.pos.addScaledVector(p.vel, dt);
          this.clampPlayerToCourt(p);
          p.facing = Math.atan2(dx, dz);
          const curSpd = Math.hypot(p.vel.x, p.vel.z);
          p.animId = p.isGK ? 'andando' : (curSpd > 4.2 ? 'correndo' : 'andando');
        } else {
          p.vel.multiplyScalar(0.7);
          p.facing = p.side === 'home' ? Math.PI / 2 : -Math.PI / 2;
          p.animId = p.isGK ? 'gk_idle' : 'idle';
        }
      });

      if (gr.elapsed >= gr.duration) {
        const ks = gr.kickoffSide;
        this.goalReturnState = null;
        this.resetPositions(ks);
        this.phase = 'playing';
        if (ks === this.humanSide) {
          this.sfx('playWhistle', false);
          this.banner('SAÍDA DE BOLA!', 'info');
        }
      }
    }

    updateCamera(dt) {
      const target = new THREE.Vector3(this.ballPos.x * 0.58, 0.4, this.ballPos.z * 0.32);
      const desired = new THREE.Vector3();

      if (this.opts.demoMode) {
        const t = performance.now() * 0.00025;
        desired.set(Math.sin(t) * 14, 11.5, 16.5 + Math.cos(t) * 2.5);
        this.camera.position.lerp(desired, 0.05);
        this.cameraTarget.set(this.ballPos.x * 0.35, 0.5, this.ballPos.z * 0.25);
        this.camera.lookAt(this.cameraTarget);
        return;
      }

      if (this.isField) {
        if (this.opts.cameraMode === 'lateral') {
          desired.set(this.ballPos.x * 0.78, 25.0, this.ballPos.z * 0.55 + 31.0);
        } else if (this.opts.cameraMode === 'dinamica') {
          desired.set(this.ballPos.x * 0.85 - 9.0, 17.5, this.ballPos.z * 0.65 + 22.0);
        } else {
          desired.set(this.ballPos.x * 0.74, 21.5, this.ballPos.z * 0.50 + 27.5);
        }
        this.camera.position.lerp(desired, Math.min(1, dt * 5.0));
        this.cameraTarget.set(this.ballPos.x * 0.78, 0.5, this.ballPos.z * 0.52);
        this.camera.lookAt(this.cameraTarget);
        return;
      }

      if (this.opts.cameraMode === 'lateral') {
        desired.set(this.ballPos.x * 0.65, 15.5, 19.5);
      } else if (this.opts.cameraMode === 'dinamica') {
        desired.set(this.ballPos.x * 0.72 - 5.5, 10.5, this.ballPos.z * 0.45 + 13.5);
      } else {
        desired.set(this.ballPos.x * 0.55, 13.2, 17.6 + this.ballPos.z * 0.22);
      }

      this.camera.position.lerp(desired, Math.min(1, dt * 5.0));
      this.cameraTarget.copy(target);
      this.camera.lookAt(this.cameraTarget);
    }

    loop(ts) {
      if (this.destroyed) return;
      this.rafId = requestAnimationFrame(this.loop);

      const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
      this.lastTs = ts;

      if (!this.paused) {
        this.updateSmoothInput(dt);
        if (this.oneTwoTimer > 0) this.oneTwoTimer -= dt;
        if (this.gkBackpassQueue) {
          this.gkBackpassQueue.timer -= dt;
          if (this.gkBackpassQueue.timer <= 0 || this.ballOwner) this.gkBackpassQueue = null;
        }

        // Tabelinha (E+S): o jogador continua controlando quem tocou (passer);
        // a IA domina com o receptor e devolve automaticamente assim que o jogador ficar livre de marcação!
        if (this.autoReturnPass && this.phase === 'playing') {
          this.autoReturnPass.timer -= dt;
          const arp = this.autoReturnPass;
          if (this.ballOwner === arp.receiver) {
            arp.received = true;
            arp.holdTime += dt;
            // Verifica se o jogador (passer) está livre de marcação (nenhum adversário a menos de 2.2m)
            const nearestMarker = this.players
              .filter((o) => o.side !== arp.passer.side)
              .reduce((minD, o) => Math.min(minD, o.pos.distanceTo(arp.passer.pos)), 99);
            const isFree = nearestMarker > 2.2 && arp.holdTime >= 0.22;
            const mustRelease = arp.holdTime >= 1.9 || nearestMarker > 1.7 && arp.holdTime >= 1.0;

            if (isFree || mustRelease) {
              this.autoReturnPass = null;
              this.executePass(arp.receiver, arp.passer, false, false, true);
              this.activePlayer = arp.passer;
              this.banner('DEVOLUÇÃO LIVRE!', 'info');
            }
          } else if (arp.timer <= 0 || (this.ballOwner && this.ballOwner.side !== arp.passer.side)) {
            this.autoReturnPass = null;
          }
        }

        // Anima carros passando na rua da Quadra de Bairro
        if (this.arenaGroup && this.arenaGroup.userData.movingCars) {
          this.arenaGroup.userData.movingCars.forEach((car) => {
            car.position.x += car.userData.dir * car.userData.speed * dt;
            if (car.userData.dir > 0 && car.position.x > 48) car.position.x = -48;
            if (car.userData.dir < 0 && car.position.x < -48) car.position.x = 48;
          });
        }

        if (this.phase === 'countdown') {
          this.updateCountdown(dt);
        } else if (this.phase === 'setpiece_setup' || this.phase === 'setpiece_ready') {
          this.updateSetPiece(dt);
          this.ballMesh.position.copy(this.ballPos);
          this.ballShadow.position.set(this.ballPos.x, 0.016, this.ballPos.z);
        } else if (this.phase === 'playing') {
          if (!this.opts.demoMode) {
            this.timeRemaining -= dt;
            if (this.timeRemaining <= 0) {
              this.timeRemaining = 0;
              if (this.half === 1) {
                // Toca o apito (referee_whistle.wav), exibe o aviso de FIM DO 1º TEMPO e após 1.65s abre o menu de intervalo!
                this.halftimePending = {
                  homeScore: this.score.home,
                  awayScore: this.score.away,
                  stats: this.stats,
                  fouls: { home: this.fouls.home, away: this.fouls.away }
                };
                this.ballOwner = null;
                this.phase = 'halftime_outro';
                this.phaseTimer = 1.65;
                this.sfx('playWhistle', true);
                this.banner('FIM DO 1º TEMPO!', 'goal');
              } else {
                this.phase = 'ended';
                this.sfx('playBuzzer');
                FIBA.sound.stopCrowd();
                if (this.opts.onMatchEnd) {
                  this.opts.onMatchEnd({
                    homeScore: this.score.home,
                    awayScore: this.score.away,
                    stats: this.stats,
                    fouls: this.fouls
                  });
                }
              }
            }
          }

          if (this.ballOwner) {
            this.stats.possessionTime[this.ballOwner.side] += dt;
          }
          this.updateAICoach(dt, false);
          this.players.forEach((p) => this.updatePlayerMovement(p, dt));
          this.updateBall(dt);
        } else if (this.phase === 'halftime_outro') {
          this.phaseTimer -= dt;
          // Jogadores desaceleram naturalmente após o apito do fim do 1º tempo
          this.players.forEach((p) => {
            p.vel.multiplyScalar(Math.pow(0.25, dt));
            p.pos.addScaledVector(p.vel, dt);
            this.clampPlayerToCourt(p);
            const s = Math.hypot(p.vel.x, p.vel.z);
            p.animId = p.isGK ? (s > 0.6 ? 'andando' : 'gk_idle') : (s > 0.5 ? 'andando' : 'idle');
          });
          if (this.phaseTimer <= 0) {
            const htData = this.halftimePending;
            this.halftimePending = null;
            this.half = 2;
            this.fouls.home = 0;
            this.fouls.away = 0;
            this.timeRemaining = this.opts.halfMinutes * 60;
            // Intervalo: jogadores recarregam uma parte da stamina do turbo para o 2º tempo!
            this.players.forEach((pl) => {
              pl.maxStamina = Math.min(100, (pl.maxStamina !== undefined ? pl.maxStamina : 100) + 28);
              pl.stamina = pl.maxStamina;
            });
            this.phase = 'countdown';
            this.phaseTimer = 2.4;
            this.lastCountdownNum = 4;
            this.resetPositions('away');
            this.inHalfTimeBreak = true;
            this.updateAICoach(0, true);
            if (this.opts.onHalfTime && htData) {
              this.paused = true;
              this.opts.onHalfTime(htData);
            }
          }
        } else if (this.phase === 'goal') {
          this.phaseTimer -= dt;
          // Durante a comemoração, jogadores que sofreram o gol reagem e desaceleram naturalmente (sem travar!)
          this.players.forEach((p) => {
            if (p.goalReaction === 'decelerate') {
              p.vel.multiplyScalar(Math.pow(0.28, dt));
              p.pos.addScaledVector(p.vel, dt);
              this.clampPlayerToCourt(p);
              const s = Math.hypot(p.vel.x, p.vel.z);
              p.animId = s > 3.2 ? 'correndo' : s > 0.35 ? 'andando' : 'idle';
            } else if (p.goalReaction === 'hands_head' || p.goalReaction === 'kneel' || p.goalReaction === 'gk_rise') {
              p.vel.multiplyScalar(Math.pow(0.08, dt));
              p.pos.addScaledVector(p.vel, dt);
              this.clampPlayerToCourt(p);
            } else if (p.goalReaction === 'celebrate') {
              p.vel.multiplyScalar(Math.pow(0.35, dt));
              p.pos.addScaledVector(p.vel, dt);
              this.clampPlayerToCourt(p);
            }
          });
          if (this.phaseTimer <= 0) {
            this.startGoalReturnPhase();
          }
        } else if (this.phase === 'goal_return') {
          this.updateGoalReturn(dt);
          this.ballMesh.position.copy(this.ballPos);
          this.ballShadow.position.set(this.ballPos.x, 0.016, this.ballPos.z);
        }

        // Seguimento da Tática 5 de escanteio da CPU: após receber curto perto do escanteio, cruza alto ou rasteiro na meia-lua!
        if (this.cornerShortFollow && this.phase === 'playing') {
          this.cornerShortFollow.timer -= dt;
          const cf = this.cornerShortFollow;
          if (this.ballOwner === cf.player) {
            this.cornerShortFollow = null;
            const mate = this.players.find((m) => m.side === cf.team && m !== cf.player && !m.isGK);
            if (mate) {
              const highCross = Math.random() < 0.6;
              this.executePass(cf.player, mate, highCross, false, !highCross, 0.72);
            }
          } else if (cf.timer <= 0) {
            this.cornerShortFollow = null;
          }
        }

        // Atualiza rig e animações 3D dos jogadores
        this.players.forEach((p) => {
          const meta = FIBA.ANIMATIONS.find((a) => a.id === p.animId) || FIBA.ANIMATIONS[0];
          p.animTime = (p.animTime + dt) % meta.duration;
          FIBA.applyAnimationPose(p.model, p.animId, p.animTime / meta.duration);
          if (p.model.ball) p.model.ball.visible = false;
          p.model.root.position.copy(p.pos);
          p.model.root.rotation.y = p.facing;
        });

        // Anima torcida no Ginásio FIBA
        if (this.arenaGroup && this.arenaGroup.userData.crowdGroup) {
          const t = ts * 0.005;
          const amp = this.phase === 'goal' ? 0.24 : 0.05;
          this.arenaGroup.userData.crowdGroup.children.forEach((fan) => {
            fan.position.y = fan.userData.baseY + Math.abs(Math.sin(t + fan.userData.phase)) * amp;
          });
        }

        // Anel do jogador controlado (preenchido com posse!)
        if (this.activePlayer && !this.opts.demoMode) {
          const ap = this.activePlayer;
          this.activeRing.visible = true;
          this.activeRing.position.set(ap.pos.x, 0.024, ap.pos.z);
          this.activeRingFill.visible = (this.ballOwner === ap);
          this.activeRingFill.position.set(ap.pos.x, 0.023, ap.pos.z);
        } else {
          this.activeRing.visible = false;
          this.activeRingFill.visible = false;
        }

        this.updateCamera(dt);

        if (this.opts.onHUDUpdate && !this.opts.demoMode) {
          this.opts.onHUDUpdate({
            score: this.score,
            fouls: this.fouls,
            half: this.half,
            timeRemaining: this.timeRemaining,
            activePlayer: this.activePlayer,
            activeTag: this.getProjectedActiveTag(),
            shotCharging: this.shotCharging,
            shotCharge: this.shotCharge,
            shotCurveMode: this.shotCurveMode,
            passCharging: this.passCharging,
            passCharge: this.passCharge,
            lobCharging: this.lobCharging,
            lobCharge: this.lobCharge,
            lobSpecialMode: this.lobSpecialMode,
            throughCharging: this.throughCharging,
            throughCharge: this.throughCharge,
            setPieceActive: this.phase === 'setpiece_ready' && this.setPiece && this.setPiece.team === this.humanSide,
            setPieceKind: this.setPiece ? this.setPiece.kind : null,
            goalSplash: (this.phase === 'goal' || this.phase === 'goal_return') && this.goalReturnState
              ? { title: this.goalReturnState.title }
              : null,
            radar: this.isField ? {
              hl: this.B.halfLength,
              hw: this.B.halfWidth,
              ball: { x: this.ballPos.x, z: this.ballPos.z },
              players: this.players.map((pl) => ({ x: pl.pos.x, z: pl.pos.z, side: pl.side, active: pl === this.activePlayer }))
            } : null
          });
        }
      }

      // 1) Passe de reflexo planar real na quadra (Ginásio FIBA e Clandestino)
      this._renderReflectionPass();

      // 2) Render final com filtro WebGL (PS2 / Bordas Pixeladas / PSX) ou Low-Poly HD direto
      if (this.postMat && this.postRT && this.renderFilter && this.renderFilter !== 'clean') {
        this.postMat.uniforms.uTime.value = ts * 0.001;
        this.renderer.setRenderTarget(this.postRT);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
        this.renderer.render(this.postScene, this.postCamera);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    destroy() {
      this.destroyed = true;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      window.removeEventListener('resize', this.onResize);
      if (this.onKeyDown) window.removeEventListener('keydown', this.onKeyDown);
      if (this.onKeyUp) window.removeEventListener('keyup', this.onKeyUp);
      if (!this.opts.demoMode) FIBA.sound.stopCrowd();
      if (this.reflectionRT) this.reflectionRT.dispose();
      if (this.postRT) this.postRT.dispose();
      if (this.reflectionMat) this.reflectionMat.dispose();
      if (this.postMat) this.postMat.dispose();
      this.players.forEach((p) => { if (p.model && p.model.dispose) p.model.dispose(); });
      if (this.renderer) {
        this.renderer.dispose();
        if (this.renderer.domElement && this.renderer.domElement.parentNode) {
          this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
        }
      }
    }
  }

  FIBA.FutsalMatchEngine = FutsalMatchEngine;
})(window);
