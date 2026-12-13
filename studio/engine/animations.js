(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  // Catálogo oficial das 26 animações do PRD (20 Linha + 6 Goleiro)
  FIBA.ANIMATIONS = [
    // Jogadores de Linha (20)
    { id: 'idle', label: '1. Idle (Sem Bola)', group: 'linha', loop: true, duration: 1.8, showBall: false },
    { id: 'andando', label: '2. Andando', group: 'linha', loop: true, duration: 1.1, showBall: false },
    { id: 'correndo', label: '3. Correndo', group: 'linha', loop: true, duration: 0.65, showBall: false },
    { id: 'idle_bola', label: '4. Idle c/ Bola (Pisada)', group: 'linha', loop: true, duration: 1.8, showBall: true },
    { id: 'conduzindo_andando', label: '5. Conduzindo Andando', group: 'linha', loop: true, duration: 1.1, showBall: true },
    { id: 'conduzindo_correndo', label: '6. Conduzindo Correndo', group: 'linha', loop: true, duration: 0.65, showBall: true },
    { id: 'marcando_defesa', label: '7. Marcando Defesa', group: 'linha', loop: true, duration: 1.0, showBall: false },
    { id: 'carrinho_bote', label: '8. Carrinho / Bote', group: 'linha', loop: true, duration: 1.2, showBall: true },
    { id: 'ombrada_carga', label: '9. Ombrada / Carga', group: 'linha', loop: true, duration: 0.9, showBall: false },
    { id: 'passe_curto_chapa', label: '10. Passe Curto (Chapa)', group: 'linha', loop: true, duration: 0.9, showBall: true },
    { id: 'lancamento_alto', label: '11. Lançamento Alto', group: 'linha', loop: true, duration: 1.1, showBall: true },
    { id: 'drible_finta', label: '12. Drible / Finta', group: 'linha', loop: true, duration: 0.95, showBall: true },
    { id: 'drible_elastico', label: '12a. Drible Elástico (Q+→)', group: 'linha', loop: true, duration: 0.56, showBall: true },
    { id: 'drible_360', label: '12b. Giro 360° Roulette (Q+←)', group: 'linha', loop: true, duration: 0.62, showBall: true },
    { id: 'drible_puxada_cima', label: '12c. Puxada Pedalada Cima (Q+↑)', group: 'linha', loop: true, duration: 0.48, showBall: true },
    { id: 'drible_puxada_baixo', label: '12d. Puxada Pedalada Baixo (Q+↓)', group: 'linha', loop: true, duration: 0.48, showBall: true },
    { id: 'drible_salto_tornozelos', label: '12e. Salto Bola nos Tornozelos (Q+Q)', group: 'linha', loop: true, duration: 0.64, showBall: true },
    { id: 'chute_padrao', label: '13. Chute Padrão', group: 'linha', loop: true, duration: 1.0, showBall: true },
    { id: 'chute_bico_trivela', label: '14. Chute de Bico / Trivela', group: 'linha', loop: true, duration: 0.85, showBall: true },
    { id: 'finalizacao_voleio', label: '15. Finalização Voleio', group: 'linha', loop: true, duration: 1.2, showBall: true },
    { id: 'finalizacao_cavadinha', label: '16. Finalização Cavadinha', group: 'linha', loop: true, duration: 1.0, showBall: true },
    { id: 'finalizacao_bicicleta_calcanhar', label: '17. Bicicleta / Calcanhar 180°', group: 'linha', loop: true, duration: 1.35, showBall: true },
    { id: 'comemoracao_vitoria_1', label: '18. Comemoração Vitória 1', group: 'linha', loop: true, duration: 1.4, showBall: false },
    { id: 'comemoracao_vitoria_2', label: '19. Comemoração Vitória 2 (Joelhos)', group: 'linha', loop: true, duration: 1.5, showBall: false },
    { id: 'comemoracao_gol', label: '20. Comemoração de Gol', group: 'linha', loop: true, duration: 1.2, showBall: false },
    { id: 'reacao_gol_ajoelhado', label: '20a. Reação Gol (Ajoelhado)', group: 'linha', loop: false, duration: 1.5, showBall: false },
    { id: 'reacao_gol_maos_cabeca', label: '20b. Reação Gol (Mãos na Cabeça)', group: 'linha', loop: true, duration: 1.4, showBall: false },
    { id: 'gk_levantando_chao', label: '26a. GK Levantando do Chão', group: 'goleiro', loop: false, duration: 1.6, showBall: false },

    // Exclusivas de Goleiro (6)
    { id: 'gk_idle', label: '21. GK Idle (Prontidão)', group: 'goleiro', loop: true, duration: 1.4, showBall: false },
    { id: 'gk_defesa_rasteira', label: '22. GK Defesa Rasteira', group: 'goleiro', loop: true, duration: 1.3, showBall: true },
    { id: 'gk_defesa_aerea', label: '23. GK Defesa Aérea (Ponte)', group: 'goleiro', loop: true, duration: 1.35, showBall: true },
    { id: 'gk_defesa_cruz', label: '24. GK Saída em X (Cruz)', group: 'goleiro', loop: true, duration: 1.25, showBall: true },
    { id: 'gk_reposicao_mao', label: '25. GK Reposição c/ Mão', group: 'goleiro', loop: true, duration: 1.15, showBall: true },
    { id: 'gk_comemoracao_defesa', label: '26. GK Comemoração Defesa', group: 'goleiro', loop: true, duration: 1.2, showBall: false },
    { id: 'gk_segurando_bola', label: '27. GK Segurando Bola (Mãos)', group: 'goleiro', loop: true, duration: 1.4, showBall: true },
    { id: 'gk_andando_bola_mao', label: '27a. GK Andando c/ Bola na Mão', group: 'goleiro', loop: true, duration: 1.0, showBall: true },
    { id: 'gk_chutao_ar', label: '28. GK Chutão no Ar (Drop-Kick)', group: 'goleiro', loop: false, duration: 0.95, showBall: true },
    { id: 'gk_dominio_peito', label: '29. GK Domínio no Peito', group: 'goleiro', loop: false, duration: 0.85, showBall: true },
    { id: 'gk_cabeceio_frente', label: '29a. GK Cabeceio pra Frente', group: 'goleiro', loop: false, duration: 0.72, showBall: true },
    { id: 'arremesso_lateral', label: '30. Arremesso Lateral (Mãos)', group: 'linha', loop: false, duration: 0.9, showBall: true },
    { id: 'barreira_falta', label: '31. Barreira na Falta', group: 'linha', loop: true, duration: 1.4, showBall: false },
    { id: 'pegar_bola_chao', label: '32. Abaixar / Pegar Bola no Chão', group: 'linha', loop: false, duration: 0.72, showBall: true }
  ];

  function resetRig(rig) {
    rig.pelvis.position.set(0, 0.94, 0);
    rig.pelvis.rotation.set(0, 0, 0);
    rig.torso.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);

    rig.leftShoulder.rotation.set(0, 0, 0);
    rig.leftElbow.rotation.set(0, 0, 0);
    rig.rightShoulder.rotation.set(0, 0, 0);
    rig.rightElbow.rotation.set(0, 0, 0);

    rig.leftHip.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0, 0, 0);
    rig.leftAnkle.rotation.set(0, 0, 0);

    rig.rightHip.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0, 0, 0);
    rig.rightAnkle.rotation.set(0, 0, 0);
  }

  // Aplica a pose para o instante normalizado u (0..1)
  FIBA.applyAnimationPose = function (model, animId, u) {
    const rig = model.rig;
    const ball = model.ball;
    const hs = model.heightScale || 1;
    resetRig(rig);

    const a = u * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const s2 = Math.sin(a * 2);

    const meta = FIBA.ANIMATIONS.find((x) => x.id === animId) || FIBA.ANIMATIONS[0];
    ball.visible = meta.showBall;
    ball.position.set(0.24, 0.115, 0.38);
    ball.rotation.set(0, 0, 0);

    switch (animId) {
      case 'idle': {
        rig.pelvis.position.y = 0.94 + s * 0.015;
        rig.torso.rotation.x = 0.04 + s * 0.02;
        rig.leftShoulder.rotation.set(0.06, 0, 0.14);
        rig.rightShoulder.rotation.set(0.06, 0, -0.14);
        rig.leftElbow.rotation.x = -0.22;
        rig.rightElbow.rotation.x = -0.22;
        rig.leftHip.rotation.set(-0.04, 0, 0.04);
        rig.rightHip.rotation.set(-0.04, 0, -0.04);
        rig.leftKnee.rotation.x = 0.08;
        rig.rightKnee.rotation.x = 0.08;
        break;
      }

      case 'andando':
      case 'conduzindo_andando': {
        const stride = 0.45;
        rig.pelvis.position.y = 0.93 + Math.abs(s) * 0.025;
        rig.pelvis.rotation.y = s * 0.08;
        rig.torso.rotation.x = animId === 'conduzindo_andando' ? 0.14 : 0.06;
        rig.torso.rotation.y = -s * 0.1;

        rig.leftHip.rotation.x = s * stride;
        rig.leftKnee.rotation.x = Math.max(0, -c * 0.55);
        rig.rightHip.rotation.x = -s * stride;
        rig.rightKnee.rotation.x = Math.max(0, c * 0.55);

        rig.leftShoulder.rotation.set(-s * 0.4, 0, 0.12);
        rig.leftElbow.rotation.x = -0.35;
        rig.rightShoulder.rotation.set(s * 0.4, 0, -0.12);
        rig.rightElbow.rotation.x = -0.35;

        if (animId === 'conduzindo_andando') {
          ball.position.set(0.06 * s, 0.115, 0.42 + Math.max(0, s) * 0.18);
          ball.rotation.x = u * Math.PI * 4;
        }
        break;
      }

      case 'correndo':
      case 'conduzindo_correndo': {
        const stride = 0.95;
        rig.pelvis.position.y = 0.89 + Math.abs(s) * 0.065;
        rig.pelvis.rotation.y = s * 0.14;
        rig.torso.rotation.x = 0.24;
        rig.torso.rotation.y = -s * 0.18;
        rig.head.rotation.x = -0.14;

        rig.leftHip.rotation.x = s * stride;
        rig.leftKnee.rotation.x = Math.max(0.15, -c * 1.15);
        rig.rightHip.rotation.x = -s * stride;
        rig.rightKnee.rotation.x = Math.max(0.15, c * 1.15);

        rig.leftShoulder.rotation.set(-s * 0.9, 0, 0.18);
        rig.leftElbow.rotation.x = -1.15;
        rig.rightShoulder.rotation.set(s * 0.9, 0, -0.18);
        rig.rightElbow.rotation.x = -1.15;

        if (animId === 'conduzindo_correndo') {
          ball.position.set(0.08 * s, 0.115, 0.52 + Math.max(0, s) * 0.26);
          ball.rotation.x = u * Math.PI * 8;
        }
        break;
      }

      case 'idle_bola': {
        // Pisada clássica de futsal: pé direito apoiado em cima da bola
        rig.pelvis.position.y = 0.92 + s * 0.012;
        rig.torso.rotation.x = 0.12;
        rig.torso.rotation.y = -0.14;
        rig.leftShoulder.rotation.set(0.15, 0, 0.28);
        rig.leftElbow.rotation.x = -0.45;
        rig.rightShoulder.rotation.set(0.12, 0, -0.24);
        rig.rightElbow.rotation.x = -0.35;

        rig.leftHip.rotation.set(-0.08, 0, 0.06);
        rig.leftKnee.rotation.x = 0.14;

        rig.rightHip.rotation.set(-0.68, 0, -0.06);
        rig.rightKnee.rotation.x = 0.72;
        rig.rightAnkle.rotation.x = -0.12;

        ball.position.set(-0.14, 0.115, 0.34);
        ball.rotation.x = s * 0.35;
        break;
      }

      case 'marcando_defesa': {
        // Base agachada e braços abertos cercando
        rig.pelvis.position.set(s * 0.1, 0.76 + Math.abs(s2) * 0.02, 0);
        rig.torso.rotation.x = 0.32;
        rig.head.rotation.x = -0.22;

        rig.leftShoulder.rotation.set(0.25, 0, 0.85);
        rig.leftElbow.rotation.x = -0.65;
        rig.rightShoulder.rotation.set(0.25, 0, -0.85);
        rig.rightElbow.rotation.x = -0.65;

        rig.leftHip.rotation.set(-0.55, 0, 0.24);
        rig.leftKnee.rotation.x = 0.95;
        rig.rightHip.rotation.set(-0.55, 0, -0.24);
        rig.rightKnee.rotation.x = 0.95;
        break;
      }

      case 'carrinho_bote': {
        // Deslize rente ao piso estendendo a perna direita
        const p = Math.sin(Math.min(1, u * 1.4) * Math.PI);
        rig.pelvis.position.set(0, 0.94 - p * 0.68, p * 0.25);
        rig.pelvis.rotation.set(-p * 1.05, p * 0.35, -p * 0.45);
        rig.torso.rotation.x = p * 0.35;
        rig.head.rotation.x = p * 0.45;

        rig.rightHip.rotation.x = -p * 0.2;
        rig.rightKnee.rotation.x = 0.08;
        rig.leftHip.rotation.set(-p * 0.65, 0, p * 0.35);
        rig.leftKnee.rotation.x = p * 1.35;

        rig.leftShoulder.rotation.set(p * 0.6, 0, p * 0.85);
        rig.rightShoulder.rotation.set(-p * 0.4, 0, -p * 0.65);

        ball.position.set(-0.18 + p * 0.22, 0.115, 0.72 + p * 0.45);
        ball.rotation.x = u * Math.PI * 5;
        break;
      }

      case 'ombrada_carga': {
        const hit = Math.sin(u * Math.PI);
        rig.pelvis.position.set(-hit * 0.24, 0.86, hit * 0.14);
        rig.pelvis.rotation.y = 0.55;
        rig.torso.rotation.z = hit * 0.32;
        rig.torso.rotation.x = 0.22;
        rig.rightShoulder.rotation.set(0.35, 0, -0.35);
        rig.rightElbow.rotation.x = -1.2;
        rig.leftShoulder.rotation.set(-0.3, 0, 0.45);
        rig.leftElbow.rotation.x = -0.8;
        rig.leftHip.rotation.set(-0.35, 0, 0.2);
        rig.leftKnee.rotation.x = 0.55;
        rig.rightHip.rotation.set(0.25, 0, -0.15);
        rig.rightKnee.rotation.x = 0.35;
        break;
      }

      case 'passe_curto_chapa': {
        const kick = Math.sin(u * Math.PI * 2);
        rig.pelvis.position.y = 0.90;
        rig.torso.rotation.x = 0.14;
        rig.torso.rotation.y = -kick * 0.25;
        rig.leftHip.rotation.set(-0.15, 0, 0.1);
        rig.leftKnee.rotation.x = 0.28;

        rig.rightHip.rotation.set(-kick * 0.75, 0.55, -0.12);
        rig.rightKnee.rotation.x = Math.max(0.1, kick < 0 ? -kick * 0.85 : 0.15);

        rig.leftShoulder.rotation.set(0.25, 0, 0.45);
        rig.rightShoulder.rotation.set(-0.2, 0, -0.35);

        const release = Math.max(0, u - 0.35) / 0.65;
        ball.position.set(-0.08, 0.115, 0.35 + release * 1.1);
        ball.rotation.x = release * Math.PI * 6;
        break;
      }

      case 'lancamento_alto': {
        const swing = u < 0.4 ? -u / 0.4 : (u - 0.4) / 0.6;
        rig.pelvis.position.y = 0.90;
        rig.torso.rotation.x = -0.12 * Math.max(0, swing);
        rig.torso.rotation.z = 0.18;
        rig.leftHip.rotation.set(-0.15, 0, 0.14);
        rig.leftKnee.rotation.x = 0.25;

        rig.rightHip.rotation.x = swing < 0 ? -swing * 0.85 : -swing * 1.25;
        rig.rightKnee.rotation.x = swing < 0 ? -swing * 1.1 : 0.12;

        rig.leftShoulder.rotation.set(-0.4, 0, 0.75);
        rig.rightShoulder.rotation.set(0.4, 0, -0.55);

        const fly = Math.max(0, u - 0.42) / 0.58;
        ball.position.set(-0.1, 0.115 + Math.sin(fly * Math.PI) * 1.15, 0.36 + fly * 1.25);
        ball.rotation.x = -fly * Math.PI * 5;
        break;
      }

      case 'drible_finta': {
        // Corte rápido esquerda-direita (elástico/pedalada)
        rig.pelvis.position.set(s * 0.28, 0.82 + Math.abs(c) * 0.04, 0);
        rig.pelvis.rotation.y = s * 0.35;
        rig.torso.rotation.x = 0.26;
        rig.torso.rotation.z = -s * 0.24;
        rig.leftShoulder.rotation.set(0.3, 0, 0.65);
        rig.leftElbow.rotation.x = -0.7;
        rig.rightShoulder.rotation.set(0.3, 0, -0.65);
        rig.rightElbow.rotation.x = -0.7;

        rig.leftHip.rotation.set(-0.45, 0, 0.22);
        rig.leftKnee.rotation.x = 0.75;
        rig.rightHip.rotation.set(-0.45 - Math.max(0, s) * 0.4, 0, -0.22);
        rig.rightKnee.rotation.x = 0.75;

        ball.position.set(s * 0.42, 0.115, 0.42);
        ball.rotation.z = -s * Math.PI * 2;
        break;
      }

      case 'drible_elastico': {
        // Elástico: pé direito empurra para fora (u: 0..0.45) e puxa seco para dentro (u: 0.45..1)
        const flick = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : -Math.sin(((u - 0.45) / 0.55) * Math.PI);
        rig.pelvis.position.set(flick * 0.14, 0.87, 0);
        rig.torso.rotation.set(0.24, -flick * 0.35, -flick * 0.22);
        rig.leftHip.rotation.set(0.22, 0, 0.12);
        rig.leftKnee.rotation.x = 0.45;
        rig.rightHip.rotation.set(-0.35 - Math.abs(flick) * 0.25, flick * 0.55, -flick * 0.45);
        rig.rightKnee.rotation.x = 0.35;
        rig.rightAnkle.rotation.y = flick * 0.5;
        rig.leftShoulder.rotation.set(0.2, 0, 0.55);
        rig.rightShoulder.rotation.set(-0.2, 0, -0.55);
        ball.position.set(0.22 + flick * 0.36, 0.115, 0.44);
        break;
      }

      case 'drible_360': {
        // Giro 360° (Roulette) protegendo a bola com os braços abertos
        rig.pelvis.position.y = 0.88 + Math.sin(u * Math.PI) * 0.04;
        rig.pelvis.rotation.y = u * Math.PI * 2;
        rig.torso.rotation.x = 0.20;
        rig.leftHip.rotation.set(Math.sin(u * Math.PI * 2) * 0.45, 0, 0.12);
        rig.leftKnee.rotation.x = 0.42;
        rig.rightHip.rotation.set(-Math.sin(u * Math.PI * 2) * 0.45, 0, -0.12);
        rig.rightKnee.rotation.x = 0.42;
        rig.leftShoulder.rotation.set(0.1, 0, 0.65);
        rig.rightShoulder.rotation.set(0.1, 0, -0.65);
        ball.position.set(Math.sin(u * Math.PI * 2) * 0.26, 0.115, 0.36);
        break;
      }

      case 'drible_puxada_cima':
      case 'drible_puxada_baixo': {
        // Passa o pé por cima da bola (pedalada) e puxa seco para o lado!
        const dirSign = animId === 'drible_puxada_cima' ? -1 : 1;
        const stepOver = Math.sin(u * Math.PI * 2);
        const cut = Math.sin(u * Math.PI);
        rig.pelvis.position.set(dirSign * cut * 0.14, 0.86, 0);
        rig.torso.rotation.set(0.22, dirSign * cut * 0.32, -dirSign * cut * 0.20);
        rig.rightHip.rotation.set(-0.55 * cut, dirSign * stepOver * 0.5, dirSign * 0.38 * cut);
        rig.rightKnee.rotation.x = 0.55 * cut;
        rig.leftHip.rotation.set(0.24, 0, -dirSign * 0.14);
        rig.leftKnee.rotation.x = 0.40;
        rig.leftShoulder.rotation.set(0.15, 0, 0.52);
        rig.rightShoulder.rotation.set(-0.15, 0, -0.52);
        ball.position.set(dirSign * cut * 0.34, 0.115, 0.42);
        break;
      }

      case 'drible_salto_tornozelos': {
        // Salto com a bola presa entre os dois tornozelos (salta sobre o carrinho/adversário!)
        const jump = Math.sin(u * Math.PI);
        rig.pelvis.position.y = 0.90 + jump * 0.72;
        rig.torso.rotation.x = 0.28 * jump;
        rig.leftHip.rotation.set(-0.45 * jump, 0, -0.14 * jump);
        rig.rightHip.rotation.set(-0.45 * jump, 0, 0.14 * jump);
        rig.leftKnee.rotation.x = 0.95 * jump;
        rig.rightKnee.rotation.x = 0.95 * jump;
        rig.leftShoulder.rotation.set(-0.4 * jump, 0, 0.75 * jump);
        rig.rightShoulder.rotation.set(-0.4 * jump, 0, -0.75 * jump);
        ball.position.set(0, 0.16 + jump * 0.78, 0.16);
        break;
      }

      case 'chute_padrao':
      case 'chute_bico_trivela': {
        const isBico = animId === 'chute_bico_trivela';
        const wind = u < 0.38 ? u / 0.38 : 1 - (u - 0.38) / 0.62;
        const follow = Math.max(0, (u - 0.38) / 0.62);

        rig.pelvis.position.y = 0.90 + follow * 0.05;
        rig.torso.rotation.x = 0.18 - follow * 0.28;
        rig.torso.rotation.y = isBico ? -0.35 + follow * 0.55 : -0.25 + follow * 0.45;
        rig.torso.rotation.z = 0.16;

        rig.leftHip.rotation.set(-0.18, 0, 0.12);
        rig.leftKnee.rotation.x = 0.32;

        if (u < 0.38) {
          rig.rightHip.rotation.x = wind * (isBico ? 0.55 : 0.95);
          rig.rightKnee.rotation.x = wind * (isBico ? 0.85 : 1.35);
        } else {
          rig.rightHip.rotation.x = -follow * 1.15;
          rig.rightKnee.rotation.x = 0.12;
          rig.rightAnkle.rotation.x = isBico ? 0.1 : 0.45;
        }

        rig.leftShoulder.rotation.set(-0.35, 0, 0.85);
        rig.rightShoulder.rotation.set(0.45 - follow * 0.9, 0, -0.45);

        const shot = Math.max(0, (u - 0.42) / 0.58);
        ball.position.set(-0.08 + (isBico ? shot * 0.18 : 0), 0.115 + shot * 0.55, 0.38 + shot * 1.6);
        ball.rotation.x = -shot * Math.PI * 10;
        break;
      }

      case 'finalizacao_voleio': {
        const air = Math.sin(u * Math.PI);
        rig.pelvis.position.set(0, 0.94 + air * 0.38, 0);
        rig.pelvis.rotation.set(0, -0.35, air * 0.85);
        rig.torso.rotation.x = 0.15;
        rig.rightHip.rotation.set(-air * 1.25, 0, -0.2);
        rig.rightKnee.rotation.x = 0.18;
        rig.leftHip.rotation.set(air * 0.35, 0, 0.25);
        rig.leftKnee.rotation.x = air * 0.95;
        rig.leftShoulder.rotation.set(0.2, 0, 0.95);
        rig.rightShoulder.rotation.set(-0.4, 0, -0.85);

        const shot = Math.max(0, (u - 0.48) / 0.52);
        ball.position.set(-0.32, 0.82 * hs + Math.sin(u * Math.PI) * 0.18, 0.45 + shot * 1.4);
        ball.rotation.x = -shot * Math.PI * 9;
        break;
      }

      case 'finalizacao_cavadinha': {
        const flick = Math.sin(u * Math.PI);
        rig.pelvis.position.y = 0.88;
        rig.torso.rotation.x = 0.14 - flick * 0.18;
        rig.leftHip.rotation.set(-0.18, 0, 0.1);
        rig.leftKnee.rotation.x = 0.32;
        rig.rightHip.rotation.x = -flick * 0.65;
        rig.rightKnee.rotation.x = 0.25;
        rig.rightAnkle.rotation.x = -0.35;
        rig.leftShoulder.rotation.set(0.2, 0, 0.45);
        rig.rightShoulder.rotation.set(0.2, 0, -0.45);

        const lob = Math.max(0, (u - 0.35) / 0.65);
        ball.position.set(-0.08, 0.115 + Math.sin(lob * Math.PI) * 1.35, 0.36 + lob * 0.95);
        ball.rotation.x = -lob * Math.PI * 3;
        break;
      }

      case 'finalizacao_bicicleta_calcanhar': {
        const air = Math.sin(u * Math.PI);
        rig.pelvis.position.set(0, 0.94 + air * 0.48, 0);
        rig.pelvis.rotation.set(-air * 2.15, 0, 0);
        rig.torso.rotation.x = -0.15;
        rig.head.rotation.x = 0.35;

        rig.rightHip.rotation.x = -air * 1.35;
        rig.rightKnee.rotation.x = 0.12;
        rig.leftHip.rotation.x = air * 0.45;
        rig.leftKnee.rotation.x = air * 0.9;

        rig.leftShoulder.rotation.set(-0.4, 0, 0.85);
        rig.rightShoulder.rotation.set(-0.4, 0, -0.85);

        const shot = Math.max(0, (u - 0.5) / 0.5);
        ball.position.set(-0.08, 1.35 * hs, -0.25 - shot * 1.35);
        ball.rotation.x = shot * Math.PI * 8;
        break;
      }

      case 'comemoracao_vitoria_1': {
        const jump = Math.abs(s);
        rig.pelvis.position.y = 0.94 + jump * 0.24;
        rig.torso.rotation.x = -0.12;
        rig.head.rotation.x = -0.18;
        rig.leftShoulder.rotation.set(-2.55, 0, 0.35 + jump * 0.2);
        rig.rightShoulder.rotation.set(-2.55, 0, -0.35 - jump * 0.2);
        rig.leftElbow.rotation.x = -0.25;
        rig.rightElbow.rotation.x = -0.25;
        rig.leftHip.rotation.x = jump * 0.35;
        rig.leftKnee.rotation.x = jump * 0.65;
        rig.rightHip.rotation.x = jump * 0.35;
        rig.rightKnee.rotation.x = jump * 0.65;
        break;
      }

      case 'comemoracao_vitoria_2': {
        // Deslize de joelhos na quadra
        rig.pelvis.position.set(0, 0.52, s * 0.12);
        rig.torso.rotation.x = -0.18;
        rig.head.rotation.x = -0.22;
        rig.leftHip.rotation.set(-0.25, 0, 0.12);
        rig.leftKnee.rotation.x = 1.95;
        rig.rightHip.rotation.set(-0.25, 0, -0.12);
        rig.rightKnee.rotation.x = 1.95;
        rig.leftShoulder.rotation.set(-0.6, 0, 1.15);
        rig.leftElbow.rotation.x = -0.5;
        rig.rightShoulder.rotation.set(-0.6, 0, -1.15);
        rig.rightElbow.rotation.x = -0.5;
        break;
      }

      case 'comemoracao_gol': {
        const pump = Math.abs(s);
        rig.pelvis.position.y = 0.94 + pump * 0.08;
        rig.torso.rotation.y = -0.18;
        rig.rightShoulder.rotation.set(-2.2 - pump * 0.35, 0, -0.25);
        rig.rightElbow.rotation.x = -0.35;
        rig.leftShoulder.rotation.set(0.35, 0, 0.45);
        rig.leftElbow.rotation.x = -0.9;
        break;
      }

      // === GOLEIRO ===
      case 'reacao_gol_ajoelhado': {
        // Desaba de joelhos no chão em lamentação após sofrer o gol
        const drop = Math.min(1, u * 1.6);
        rig.pelvis.position.y = 0.92 - drop * 0.44;
        rig.torso.rotation.x = 0.42 * drop;
        rig.head.rotation.x = 0.35 * drop;
        rig.leftHip.rotation.set(-0.35 * drop, 0, 0.14);
        rig.leftKnee.rotation.x = 1.65 * drop;
        rig.rightHip.rotation.set(-0.35 * drop, 0, -0.14);
        rig.rightKnee.rotation.x = 1.65 * drop;
        rig.leftShoulder.rotation.set(-0.65 * drop, 0, 0.25);
        rig.leftElbow.rotation.x = -0.85 * drop;
        rig.rightShoulder.rotation.set(-0.65 * drop, 0, -0.25);
        rig.rightElbow.rotation.x = -0.85 * drop;
        break;
      }

      case 'reacao_gol_maos_cabeca': {
        // Passa as duas mãos na cabeça em frustração após sofrer o gol
        const sway = Math.sin(u * Math.PI * 2) * 0.08;
        rig.pelvis.position.y = 0.91;
        rig.torso.rotation.set(-0.08, sway, sway * 0.6);
        rig.head.rotation.set(-0.18, sway * 1.2, 0);
        rig.leftShoulder.rotation.set(-2.35, 0.25, 0.48);
        rig.leftElbow.rotation.x = -1.35;
        rig.rightShoulder.rotation.set(-2.35, -0.25, -0.48);
        rig.rightElbow.rotation.x = -1.35;
        rig.leftHip.rotation.set(0.05, 0, 0.08);
        rig.rightHip.rotation.set(-0.05, 0, -0.08);
        rig.leftKnee.rotation.x = 0.14;
        rig.rightKnee.rotation.x = 0.14;
        break;
      }

      case 'gk_levantando_chao': {
        // Goleiro continua no chão após saltar e vai levantando devagar
        const rise = u < 0.45 ? 0 : (u - 0.45) / 0.55;
        const down = 1 - rise;
        rig.pelvis.position.y = 0.34 + rise * 0.58;
        rig.pelvis.rotation.z = down * 1.15;
        rig.torso.rotation.x = 0.35 * down;
        rig.leftHip.rotation.set(-0.3 * down, 0, 0.2);
        rig.leftKnee.rotation.x = 0.85 * down;
        rig.rightHip.rotation.set(0.15 * down, 0, -0.2);
        rig.rightKnee.rotation.x = 0.75 * down;
        rig.leftShoulder.rotation.set(-0.9 * down, 0, 0.45);
        rig.rightShoulder.rotation.set(-0.7 * down, 0, -0.45);
        break;
      }

      case 'gk_segurando_bola': {
        // Goleiro segurando a bola junto ao peito com as duas mãos/luvas
        rig.pelvis.position.y = 0.93 + s * 0.015;
        rig.torso.rotation.x = 0.06;
        rig.leftShoulder.rotation.set(-0.78, 0.35, 0.22);
        rig.leftElbow.rotation.x = -0.95;
        rig.rightShoulder.rotation.set(-0.78, -0.35, -0.22);
        rig.rightElbow.rotation.x = -0.95;
        rig.leftHip.rotation.set(-0.06, 0, 0.08);
        rig.rightHip.rotation.set(-0.06, 0, -0.08);
        rig.leftKnee.rotation.x = 0.14;
        rig.rightKnee.rotation.x = 0.14;
        ball.position.set(0, 1.08, 0.34);
        break;
      }

      case 'gk_andando_bola_mao': {
        // Goleiro caminhando pela área enquanto segura a bola firme com as duas mãos junto ao peito
        rig.pelvis.position.y = 0.92 + Math.abs(s) * 0.035;
        rig.torso.rotation.x = 0.08;
        rig.torso.rotation.y = s * 0.06;
        rig.leftShoulder.rotation.set(-0.76 + s * 0.04, 0.34, 0.22);
        rig.leftElbow.rotation.x = -0.96;
        rig.rightShoulder.rotation.set(-0.76 - s * 0.04, -0.34, -0.22);
        rig.rightElbow.rotation.x = -0.96;
        rig.leftHip.rotation.x = s * 0.44;
        rig.rightHip.rotation.x = -s * 0.44;
        rig.leftKnee.rotation.x = Math.max(0.08, -s * 0.55);
        rig.rightKnee.rotation.x = Math.max(0.08, s * 0.55);
        rig.leftAnkle.rotation.x = -rig.leftHip.rotation.x * 0.25;
        rig.rightAnkle.rotation.x = -rig.rightHip.rotation.x * 0.25;
        ball.position.set(0, 1.06 + Math.abs(s) * 0.035, 0.35);
        break;
      }

      case 'gk_chutao_ar': {
        // Goleiro solta a bola no ar e dispara chutão potente para frente
        const wind = u < 0.45 ? u / 0.45 : 1;
        const kick = Math.max(0, (u - 0.45) / 0.55);
        rig.pelvis.position.y = 0.92 + kick * 0.06;
        rig.torso.rotation.x = 0.12 - kick * 0.38;
        rig.leftShoulder.rotation.set(-0.7 + kick * 0.9, 0, 0.55);
        rig.rightShoulder.rotation.set(-0.7 + kick * 0.5, 0, -0.55);
        rig.leftHip.rotation.set(-0.12, 0, 0.08);
        rig.leftKnee.rotation.x = 0.22;
        if (u < 0.45) {
          rig.rightHip.rotation.x = wind * 0.85;
          rig.rightKnee.rotation.x = wind * 1.1;
          ball.position.set(0.12, 1.05 - wind * 0.32, 0.38);
        } else {
          rig.rightHip.rotation.x = -kick * 1.35;
          rig.rightKnee.rotation.x = 0.1;
          ball.position.set(0.12, 0.72 + kick * 1.6, 0.42 + kick * 1.8);
        }
        break;
      }

      case 'gk_dominio_peito': {
        // Amortece a bola no peito inclinando levemente para trás e deixa cair nos pés
        const cushion = Math.sin(u * Math.PI);
        rig.pelvis.position.y = 0.92 - cushion * 0.04;
        rig.torso.rotation.x = -0.34 * cushion;
        rig.head.rotation.x = 0.18 * cushion;
        rig.leftShoulder.rotation.set(0.15, 0, 0.65 * cushion + 0.15);
        rig.rightShoulder.rotation.set(0.15, 0, -0.65 * cushion - 0.15);
        rig.leftKnee.rotation.x = 0.28 * cushion;
        rig.rightKnee.rotation.x = 0.28 * cushion;
        ball.position.set(0, 1.25 - u * 1.1, 0.34 + u * 0.18);
        break;
      }

      case 'arremesso_lateral': {
        // Arremesso lateral com as duas mãos por cima da cabeça (futebol de campo)
        const throwP = u < 0.45 ? u / 0.45 : (u - 0.45) / 0.55;
        if (u < 0.45) {
          rig.torso.rotation.x = -0.28 * throwP;
          rig.leftShoulder.rotation.set(-2.65 * throwP, 0.18, 0.22);
          rig.rightShoulder.rotation.set(-2.65 * throwP, -0.18, -0.22);
          rig.leftElbow.rotation.x = -0.95 * throwP;
          rig.rightElbow.rotation.x = -0.95 * throwP;
          ball.position.set(0, 1.55 + throwP * 0.35, -0.05);
        } else {
          rig.torso.rotation.x = -0.28 + throwP * 0.62;
          rig.leftShoulder.rotation.set(-2.65 + throwP * 1.85, 0.15, 0.18);
          rig.rightShoulder.rotation.set(-2.65 + throwP * 1.85, -0.15, -0.18);
          rig.leftElbow.rotation.x = -0.95 * (1 - throwP);
          rig.rightElbow.rotation.x = -0.95 * (1 - throwP);
          ball.position.set(0, 1.85 - throwP * 0.45, 0.1 + throwP * 1.2);
        }
        break;
      }

      case 'barreira_falta': {
        // Postura clássica de barreira: ereto, braços cruzados protegendo a frente do corpo
        rig.pelvis.position.y = 0.94 + s * 0.008;
        rig.torso.rotation.x = 0.05;
        rig.leftShoulder.rotation.set(-0.55, 0.52, -0.12);
        rig.leftElbow.rotation.x = -1.15;
        rig.rightShoulder.rotation.set(-0.55, -0.52, 0.12);
        rig.rightElbow.rotation.x = -1.15;
        rig.leftHip.rotation.set(0, 0, 0.04);
        rig.rightHip.rotation.set(0, 0, -0.04);
        rig.leftKnee.rotation.x = 0.08;
        rig.rightKnee.rotation.x = 0.08;
        break;
      }

      case 'pegar_bola_chao': {
        // Jogador se abaixa, dobra os joelhos e estende as duas mãos para pegar/reposicionar a bola no chão
        const bend = Math.sin(u * Math.PI);
        rig.pelvis.position.set(0, 0.94 - bend * 0.34, bend * 0.08);
        rig.torso.rotation.x = bend * 0.92;
        rig.head.rotation.x = -bend * 0.25;
        rig.leftHip.rotation.set(-bend * 0.75, 0, 0.12);
        rig.leftKnee.rotation.x = bend * 1.15;
        rig.rightHip.rotation.set(-bend * 0.65, 0, -0.12);
        rig.rightKnee.rotation.x = bend * 1.05;
        rig.leftShoulder.rotation.set(-bend * 0.95 - 0.15, 0.18, 0.14);
        rig.leftElbow.rotation.x = -0.25 - (1 - bend) * 0.55;
        rig.rightShoulder.rotation.set(-bend * 0.95 - 0.15, -0.18, -0.14);
        rig.rightElbow.rotation.x = -0.25 - (1 - bend) * 0.55;
        const lift = u > 0.5 ? (u - 0.5) * 2 : 0;
        ball.position.set(0, 0.14 + lift * 0.95, 0.36);
        break;
      }

      case 'gk_idle': {
        rig.pelvis.position.y = 0.80 + s * 0.025;
        rig.torso.rotation.x = 0.28;
        rig.head.rotation.x = -0.22;
        rig.leftHip.rotation.set(-0.45, 0, 0.22);
        rig.leftKnee.rotation.x = 0.82;
        rig.rightHip.rotation.set(-0.45, 0, -0.22);
        rig.rightKnee.rotation.x = 0.82;

        rig.leftShoulder.rotation.set(-0.75, 0, 0.55);
        rig.leftElbow.rotation.x = -0.95;
        rig.rightShoulder.rotation.set(-0.75, 0, -0.55);
        rig.rightElbow.rotation.x = -0.95;
        break;
      }

      case 'gk_defesa_rasteira': {
        const dive = Math.sin(u * Math.PI);
        rig.pelvis.position.set(dive * 0.55, 0.94 - dive * 0.72, 0);
        rig.pelvis.rotation.z = -dive * 1.42;
        rig.leftShoulder.rotation.set(-2.95 * dive, 0, 0.15);
        rig.rightShoulder.rotation.set(-2.75 * dive, 0, -0.15);
        rig.leftKnee.rotation.x = 0.12;
        rig.rightKnee.rotation.x = 0.35 * dive;

        ball.position.set(1.22 * dive + 0.22, 0.12, 0.15);
        break;
      }

      case 'gk_defesa_aerea': {
        const dive = Math.sin(u * Math.PI);
        rig.pelvis.position.set(dive * 0.52, 0.94 + dive * 0.35, 0);
        rig.pelvis.rotation.z = -dive * 1.18;
        rig.torso.rotation.x = -0.12;
        rig.leftShoulder.rotation.set(-3.05 * dive, 0, 0.18);
        rig.rightShoulder.rotation.set(-2.85 * dive, 0, -0.12);
        rig.leftHip.rotation.x = 0.15;
        rig.rightHip.rotation.x = -0.25 * dive;
        rig.rightKnee.rotation.x = 0.45 * dive;

        ball.position.set(1.18 * dive + 0.25, 1.35 * hs, 0.12);
        break;
      }

      case 'gk_defesa_cruz': {
        // Saída em "X" clássica de goleiro de futsal
        const open = Math.sin(u * Math.PI);
        rig.pelvis.position.set(0, 0.82 - open * 0.28, open * 0.18);
        rig.torso.rotation.x = 0.16;
        rig.leftShoulder.rotation.set(-0.2, 0, 1.35 * open + 0.35);
        rig.rightShoulder.rotation.set(-0.2, 0, -1.35 * open - 0.35);
        rig.leftHip.rotation.set(-0.15, 0, 0.75 * open + 0.18);
        rig.rightHip.rotation.set(-0.15, 0, -0.75 * open - 0.18);
        rig.leftKnee.rotation.x = 0.25;
        rig.rightKnee.rotation.x = 0.25;

        ball.position.set(0, 0.16, 0.65 - open * 0.25);
        break;
      }

      case 'gk_reposicao_mao': {
        const throwP = u < 0.4 ? -u / 0.4 : (u - 0.4) / 0.6;
        rig.pelvis.position.y = 0.90;
        rig.torso.rotation.y = throwP < 0 ? throwP * 0.65 : -throwP * 0.55;
        rig.torso.rotation.x = 0.12;
        rig.rightShoulder.rotation.set(-1.55 - throwP * 1.25, 0, -0.35);
        rig.rightElbow.rotation.x = -0.35;
        rig.leftShoulder.rotation.set(-0.4, 0, 0.55);
        rig.leftHip.rotation.x = -0.3;
        rig.rightHip.rotation.x = 0.28;

        const fly = Math.max(0, (u - 0.45) / 0.55);
        ball.position.set(-0.28, 1.55 * hs + Math.sin(fly * Math.PI) * 0.45, 0.15 + fly * 1.45);
        break;
      }

      case 'gk_comemoracao_defesa': {
        const pump = Math.abs(s);
        rig.pelvis.position.y = 0.92 + pump * 0.1;
        rig.torso.rotation.x = -0.1;
        rig.leftShoulder.rotation.set(-1.6 - pump * 0.4, 0, 0.65);
        rig.leftElbow.rotation.x = -1.25;
        rig.rightShoulder.rotation.set(-1.6 - pump * 0.4, 0, -0.65);
        rig.rightElbow.rotation.x = -1.25;
        break;
      }

      case 'gk_cabeceio_frente': {
        // Salto curto e cabeceio firme para frente (bola alta recuada)
        const jump = Math.sin(u * Math.PI);
        const snap = u < 0.45 ? -u / 0.45 : Math.min(1, (u - 0.45) / 0.35);
        rig.pelvis.position.set(0, 0.94 + jump * 0.34, jump * 0.16);
        rig.torso.rotation.x = snap < 0 ? snap * 0.32 : snap * 0.48;
        rig.head.rotation.x = snap < 0 ? snap * 0.35 : snap * 0.55;
        rig.leftShoulder.rotation.set(-0.35, 0, 0.75 + jump * 0.35);
        rig.rightShoulder.rotation.set(-0.35, 0, -0.75 - jump * 0.35);
        rig.leftHip.rotation.x = -0.25 * jump;
        rig.rightHip.rotation.x = 0.20 * jump;
        rig.leftKnee.rotation.x = 0.45 * jump;
        rig.rightKnee.rotation.x = 0.45 * jump;
        const fly = Math.max(0, (u - 0.48) / 0.52);
        ball.position.set(0, 1.78 * hs + jump * 0.25, 0.22 + fly * 1.45);
        break;
      }
    }
  };
})(window);
