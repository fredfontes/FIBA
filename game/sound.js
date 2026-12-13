(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  // Motor de Áudio Procedural Web Audio API (zero dependências externas)
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.settings = {
        musicOn: true,
        musicVol: 0.4,
        crowdOn: true,
        crowdVol: 0.35,
        sfxOn: true,
        sfxVol: 0.85
      };
      this.musicAudio = null;
      this.menuMusicWanted = false;
      this.currentTrackIdx = 0;
      this.hasStartedFirstTrack = false;
      this.onTrackChange = null;
      this.menuTracks = [
        'kurtabble - Breakin Doll.mp3',
        'kurtabble - Intra Force.mp3',
        'kurtabble - Over There.mp3',
        'kurtabble - Untitled Project 01.mp3',
        'kurtabble - We Gonna Move That.mp3'
      ];
      this.crowdAudio = null;
      this.crowdStartAudio = null;
      this.crowdFadeTimer = null;
      this.crowdMode = null; // 'field' | 'court'
      this.fileCooldowns = {};
      this.activeSfx = new Set();
      this._pausedCrowd = null;
    }

    playAudioFile(path, vol, cooldownMs) {
      if (!this.settings.sfxOn) return;
      const now = performance.now();
      const cd = cooldownMs || 350;
      if (this.fileCooldowns[path] && now - this.fileCooldowns[path] < cd) return;
      this.fileCooldowns[path] = now;
      try {
        const audio = new Audio(path);
        audio.volume = Math.max(0, Math.min(1, (vol || 0.5) * this.settings.sfxVol));
        audio.playbackRate = 0.94 + Math.random() * 0.14;
        this.activeSfx.add(audio);
        const cleanup = () => this.activeSfx.delete(audio);
        audio.addEventListener('ended', cleanup);
        audio.addEventListener('error', cleanup);
        audio.play().catch(cleanup);
      } catch (e) {
        // ignore playback errors before interaction
      }
    }

    playStepCut(isField) {
      const file = isField ? './game/sounds/effects/boots_run.mp3' : './game/sounds/effects/sneaker.mp3';
      this.playAudioFile(file, 0.45, 420);
    }

    playStepReception(isField) {
      const file = isField ? './game/sounds/effects/boots_reception.mp3' : './game/sounds/effects/sneaker_reception.mp3';
      this.playAudioFile(file, 0.52, 320);
    }

    playGoalkeeperCatch() {
      this.playAudioFile('./game/sounds/effects/goalkeeper_catch.mp3', 0.72, 220);
    }

    playPass(power) {
      const vol = Math.max(0.48, Math.min(0.95, 0.55 + (power || 0.5) * 0.32));
      this.playAudioFile('./game/sounds/effects/pass.mp3', vol, 90);
    }

    playShoot(power) {
      const vol = Math.max(0.55, Math.min(1.0, 0.62 + (power || 0.8) * 0.30));
      this.playAudioFile('./game/sounds/effects/shoot.mp3', vol, 90);
    }

    playNet() {
      this.playAudioFile('./game/sounds/effects/net.mp3', 0.78, 250);
    }

    playSupportersNormal() {
      if (!this.settings.crowdOn) return;
      this.playAudioFile('./game/sounds/effects/supporters_normal.mp3', Math.min(1, this.settings.crowdVol * 1.0), 900);
    }

    playSupportersWow() {
      if (!this.settings.crowdOn) return;
      this.playAudioFile('./game/sounds/effects/supporters_wow.mp3', Math.min(1, this.settings.crowdVol * 1.15), 1200);
    }

    playEndgame() {
      this.stopCrowd();
      this.playAudioFile('./game/sounds/effects/endgame.mp3', 0.78, 500);
      if (this.settings.crowdOn) {
        this.playAudioFile('./game/sounds/effects/crowd_end.mp3', Math.min(1, this.settings.crowdVol * 1.05), 500);
      }
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    applySettings(s) {
      this.settings = Object.assign({}, this.settings, s);
      if (this.crowdAudio) {
        this.crowdAudio.volume = this.settings.crowdOn ? Math.max(0, Math.min(1, this.settings.crowdVol * 0.70)) : 0;
        if (!this.settings.crowdOn && !this.crowdAudio.paused) this.crowdAudio.pause();
        else if (this.settings.crowdOn && this.crowdAudio.paused && this.crowdMode && !this._pausedCrowd) this.crowdAudio.play().catch(() => {});
      }
      if (this.crowdStartAudio) {
        this.crowdStartAudio.volume = this.settings.crowdOn ? Math.max(0, Math.min(1, this.settings.crowdVol * 0.70)) : 0;
        if (!this.settings.crowdOn && !this.crowdStartAudio.paused) this.crowdStartAudio.pause();
      }
      if (this.musicAudio) {
        this.musicAudio.volume = Math.max(0, Math.min(1, this.settings.musicVol));
      }
      if (!this.settings.musicOn) {
        this.pauseMenuMusic();
      } else if (this.menuMusicWanted) {
        this.startMenuMusic();
      }
    }

    playTone(freq, duration, type, vol, slideTo) {
      if (!this.settings.sfxOn) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      const v = (vol || 0.2) * this.settings.sfxVol;
      gain.gain.setValueAtTime(Math.max(0.001, v), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise(duration, vol, filterFreq) {
      if (!this.settings.sfxOn) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      const gain = ctx.createGain();
      gain.gain.value = (vol || 0.25) * this.settings.sfxVol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    }

    playClick() {
      this.playTone(540, 0.06, 'triangle', 0.16, 780);
    }

    playKick(power) {
      const p = Math.max(0.3, Math.min(1.4, power || 0.8));
      if (p >= 0.9) {
        this.playShoot(p);
        return;
      }
      this.playTone(150 * p, 0.11, 'sine', 0.32 * p, 45);
      this.playNoise(0.07, 0.18 * p, 600);
    }

    playPostClang() {
      this.playTone(620, 0.28, 'triangle', 0.28, 590);
      this.playTone(930, 0.22, 'sine', 0.18, 900);
    }

    playTackle() {
      this.playNoise(0.16, 0.30, 420);
      this.playTone(110, 0.14, 'sawtooth', 0.20, 48);
    }

    playSlideTackle() {
      this.playAudioFile('./game/sounds/effects/slide_tackle.mp3', 0.78, 180);
    }

    playTackleSuccess() {
      this.playAudioFile('./game/sounds/effects/tackle.mp3', 0.80, 140);
    }

    playWhistle() {
      this.playAudioFile('./game/sounds/effects/referee_whistle.wav', 0.68, 220);
    }

    playCountdown(isGo) {
      this.playTone(isGo ? 880 : 440, isGo ? 0.26 : 0.12, 'square', 0.18);
    }

    playGoal() {
      this.playNet();
      this.playSupportersWow();
    }

    playBuzzer() {
      this.playEndgame();
    }

    playMenuTrackAt(index) {
      const len = this.menuTracks.length;
      const idx = ((index % len) + len) % len;
      this.currentTrackIdx = idx;
      this.hasStartedFirstTrack = true;
      const src = './game/sounds/musics/' + encodeURIComponent(this.menuTracks[idx]);

      if (!this.musicAudio) {
        this.musicAudio = new Audio();
        this.musicAudio.addEventListener('ended', () => {
          if (this.menuMusicWanted && this.settings.musicOn) {
            this.playMenuTrackAt(this.currentTrackIdx + 1);
          }
        });
      }

      this.musicAudio.src = src;
      this.musicAudio.volume = Math.max(0, Math.min(1, this.settings.musicVol));
      if (this.onTrackChange) this.onTrackChange(this.getCurrentTrackLabel(), this.settings.musicOn);
      this.musicAudio.play().catch(() => {
        // Aguardando primeiro gesto do usuário (autoplay policy)
      });
    }

    playNextMenuTrack() {
      if (!this.menuMusicWanted || !this.settings.musicOn) return;
      if (!this.hasStartedFirstTrack) {
        this.playMenuTrackAt(0);
      } else {
        this.playMenuTrackAt(this.currentTrackIdx + 1);
      }
    }

    getCurrentTrackLabel() {
      const idx = this.currentTrackIdx >= 0 ? this.currentTrackIdx : 0;
      return this.menuTracks[idx].replace(/\.mp3$/i, '');
    }

    skipMenuTrack() {
      this.menuMusicWanted = true;
      if (!this.settings.musicOn) return;
      this.playMenuTrackAt(this.currentTrackIdx + 1);
    }

    prevMenuTrack() {
      this.menuMusicWanted = true;
      if (!this.settings.musicOn) return;
      this.playMenuTrackAt(this.currentTrackIdx - 1);
    }

    playRandomPauseMusic() {
      this.menuMusicWanted = true;
      if (!this.settings.musicOn) return;
      const idx = Math.floor(Math.random() * this.menuTracks.length);
      this.playMenuTrackAt(idx);
    }

    startMenuMusic() {
      this.menuMusicWanted = true;
      if (!this.settings.musicOn) return;

      if (this.musicAudio && this.musicAudio.src) {
        this.musicAudio.volume = Math.max(0, Math.min(1, this.settings.musicVol));
        if (this.musicAudio.paused) {
          this.musicAudio.play().catch(() => {});
        }
        return;
      }
      this.playNextMenuTrack();
    }

    pauseMenuMusic() {
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
    }

    stopMenuMusic() {
      this.menuMusicWanted = false;
      if (this.musicAudio) {
        this.musicAudio.pause();
      }
    }

    // Som de início da partida até o primeiro toque de bola (effects/crowd_start.mp3)
    startCrowdIntro() {
      this.stopCrowd();
      if (!this.settings.crowdOn) return;
      try {
        this.crowdStartAudio = new Audio('./game/sounds/effects/crowd_start.mp3');
        this.crowdStartAudio.loop = true;
        this.crowdStartAudio.volume = Math.max(0, Math.min(1, this.settings.crowdVol * 0.70));
        this.crowdStartAudio.play().catch(() => {});
      } catch (e) {}
    }

    // Após o primeiro toque de bola: crossfade suave de crowd_start.mp3 para musics/supporters.mp3 (campo) ou musics/city.mp3 (quadras)
    startMatchAmbience(isField) {
      if (this.crowdFadeTimer) {
        clearInterval(this.crowdFadeTimer);
        this.crowdFadeTimer = null;
      }
      this.crowdMode = isField ? 'field' : 'court';
      const src = isField ? './game/sounds/musics/supporters.mp3' : './game/sounds/musics/city.mp3';
      if (this.crowdAudio && this.crowdAudio.datasetSrc === src && !this.crowdAudio.paused) return;

      const outgoing = this.crowdStartAudio;
      this.crowdStartAudio = null;

      if (this.crowdAudio) {
        try { this.crowdAudio.pause(); } catch (e) {}
      }

      const targetVol = this.settings.crowdOn ? Math.max(0, Math.min(1, this.settings.crowdVol)) : 0;
      const incoming = new Audio(src);
      incoming.datasetSrc = src;
      incoming.loop = true;
      incoming.volume = 0;
      this.crowdAudio = incoming;
      if (this.settings.crowdOn) {
        incoming.play().catch(() => {});
      }

      const outStartVol = outgoing ? outgoing.volume : 0;
      const steps = 28; // ~1.4s de crossfade suave (50ms por passo)
      let step = 0;
      this.crowdFadeTimer = setInterval(() => {
        step++;
        const t = Math.min(1, step / steps);
        const curTarget = this.settings.crowdOn ? Math.max(0, Math.min(1, this.settings.crowdVol * 0.70)) : 0;
        if (this.crowdAudio === incoming) {
          incoming.volume = curTarget * t;
        }
        if (outgoing) {
          outgoing.volume = Math.max(0, outStartVol * (1 - t));
        }
        if (t >= 1) {
          clearInterval(this.crowdFadeTimer);
          this.crowdFadeTimer = null;
          if (outgoing) {
            try { outgoing.pause(); } catch (e) {}
          }
        }
      }, 50);
    }

    startCrowd() {
      this.startCrowdIntro();
    }

    pauseAllMatchAudio() {
      // Para todos os efeitos sonoros ativos da partida
      this.activeSfx.forEach((a) => {
        try { a.pause(); a.currentTime = 0; } catch (e) {}
      });
      this.activeSfx.clear();

      // Pausa torcida / ambiente da partida (crowd_start, supporters, city)
      this._pausedCrowd = {
        start: !!(this.crowdStartAudio && !this.crowdStartAudio.paused),
        main: !!(this.crowdAudio && !this.crowdAudio.paused)
      };
      if (this.crowdStartAudio && !this.crowdStartAudio.paused) {
        try { this.crowdStartAudio.pause(); } catch (e) {}
      }
      if (this.crowdAudio && !this.crowdAudio.paused) {
        try { this.crowdAudio.pause(); } catch (e) {}
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }

    resumeAllMatchAudio() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.settings.crowdOn && this._pausedCrowd) {
        if (this.crowdAudio) {
          this.crowdAudio.play().catch(() => {});
        } else if (this.crowdStartAudio) {
          this.crowdStartAudio.play().catch(() => {});
        }
      }
      this._pausedCrowd = null;
    }

    stopCrowd() {
      this._pausedCrowd = null;
      this.crowdMode = null;
      if (this.crowdFadeTimer) {
        clearInterval(this.crowdFadeTimer);
        this.crowdFadeTimer = null;
      }
      if (this.crowdStartAudio) {
        try { this.crowdStartAudio.pause(); } catch (e) {}
        this.crowdStartAudio = null;
      }
      if (this.crowdAudio) {
        try { this.crowdAudio.pause(); } catch (e) {}
        this.crowdAudio = null;
      }
    }
  }

  FIBA.sound = new SoundEngine();
})(window);
