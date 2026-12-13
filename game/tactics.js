(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  // 7 Formações Táticas oficiais de Futebol de Campo (10 linha + 1 GOL)
  // Coordenadas normalizadas:
  //   x: -1.0 (próprio gol) .. 0.0 (meio-campo) .. +1.0 (gol adversário)
  //   z: -1.0 (lateral esquerda) .. 0.0 (centro) .. +1.0 (lateral direita)
  // Flags de comportamento da IA:
  //   roleType: 'GK' | 'CB' | 'FB' | 'DM' | 'CM' | 'AM' | 'WM' | 'W' | 'ST'
  //   overlapFullbacks: laterais sobem no ataque (linhas de 4 defensores)
  //   holdBack3: 3 defensores sobem muito menos no ataque (3-4-3, 3-3-4, 3-5-2)
  //   aggressiveWingers: extremos de ataque vão até quase a linha de fundo e cortam em diagonal ou cruzam (4-2-4, 3-3-4)
  FIBA.FORMATIONS = {
    '4-3-3': {
      id: '4-3-3',
      label: '4-3-3',
      desc: '4 defensores (laterais apoiam ataque), 3 meias, 3 atacantes',
      overlapFullbacks: true,
      holdBack3: false,
      aggressiveWingers: false,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'LAT-E', roleType: 'FB', x: -0.60, z: -0.78 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z: -0.26 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z:  0.26 },
        { pos: 'LAT-D', roleType: 'FB', x: -0.60, z:  0.78 },
        { pos: 'VOL',   roleType: 'DM', x: -0.24, z:  0.00 },
        { pos: 'MEI',   roleType: 'CM', x: -0.06, z: -0.42 },
        { pos: 'MEI-A', roleType: 'CM', x: -0.06, z:  0.42 },
        { pos: 'PON-E', roleType: 'W',  x:  0.44, z: -0.70 },
        { pos: 'ATA',   roleType: 'ST', x:  0.56, z:  0.00 },
        { pos: 'PON-D', roleType: 'W',  x:  0.44, z:  0.70 }
      ]
    },

    '4-4-2': {
      id: '4-4-2',
      label: '4-4-2',
      desc: '4 defensores (laterais sobem), 4 meias, 2 atacantes',
      overlapFullbacks: true,
      holdBack3: false,
      aggressiveWingers: false,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'LAT-E', roleType: 'FB', x: -0.60, z: -0.78 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z: -0.26 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z:  0.26 },
        { pos: 'LAT-D', roleType: 'FB', x: -0.60, z:  0.78 },
        { pos: 'MEI-E', roleType: 'WM', x: -0.08, z: -0.72 },
        { pos: 'VOL',   roleType: 'DM', x: -0.18, z: -0.24 },
        { pos: 'MEI',   roleType: 'CM', x: -0.14, z:  0.24 },
        { pos: 'MEI-D', roleType: 'WM', x: -0.08, z:  0.72 },
        { pos: 'ATA',   roleType: 'ST', x:  0.52, z: -0.26 },
        { pos: 'ATA',   roleType: 'ST', x:  0.52, z:  0.26 }
      ]
    },

    '4-2-4': {
      id: '4-2-4',
      label: '4-2-4',
      desc: '4 defensores (laterais sobem), 2 meias, 4 atacantes (pontas agressivos em diagonal/cruzamento)',
      overlapFullbacks: true,
      holdBack3: false,
      aggressiveWingers: true,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'LAT-E', roleType: 'FB', x: -0.62, z: -0.78 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.70, z: -0.26 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.70, z:  0.26 },
        { pos: 'LAT-D', roleType: 'FB', x: -0.62, z:  0.78 },
        { pos: 'VOL',   roleType: 'DM', x: -0.16, z: -0.26 },
        { pos: 'MEI',   roleType: 'CM', x: -0.16, z:  0.26 },
        { pos: 'PON-E', roleType: 'W',  x:  0.48, z: -0.82 },
        { pos: 'ATA',   roleType: 'ST', x:  0.56, z: -0.22 },
        { pos: 'ATA',   roleType: 'ST', x:  0.56, z:  0.22 },
        { pos: 'PON-D', roleType: 'W',  x:  0.48, z:  0.82 }
      ]
    },

    '4-5-1': {
      id: '4-5-1',
      label: '4-5-1',
      desc: '4 defensores (laterais sobem), 5 meias (1 armador entre meio e ataque), 1 centroavante',
      overlapFullbacks: true,
      holdBack3: false,
      aggressiveWingers: false,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'LAT-E', roleType: 'FB', x: -0.60, z: -0.78 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z: -0.26 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z:  0.26 },
        { pos: 'LAT-D', roleType: 'FB', x: -0.60, z:  0.78 },
        { pos: 'MEI-E', roleType: 'WM', x: -0.06, z: -0.76 },
        { pos: 'VOL',   roleType: 'DM', x: -0.24, z: -0.24 },
        { pos: 'MEI',   roleType: 'CM', x: -0.24, z:  0.24 },
        { pos: 'MEI-D', roleType: 'WM', x: -0.06, z:  0.76 },
        { pos: 'MEI-A', roleType: 'AM', x:  0.24, z:  0.00 }, // Centralizado entre meio-campo e ataque
        { pos: 'ATA',   roleType: 'ST', x:  0.58, z:  0.00 }
      ]
    },

    '3-4-3': {
      id: '3-4-3',
      label: '3-4-3',
      desc: '3 zagueiros fixos (sobem menos), 4 no meio, 3 no ataque',
      overlapFullbacks: false,
      holdBack3: true,
      aggressiveWingers: false,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z: -0.52 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.72, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z:  0.52 },
        { pos: 'ALA-E', roleType: 'WM', x: -0.08, z: -0.78 },
        { pos: 'VOL',   roleType: 'DM', x: -0.20, z: -0.24 },
        { pos: 'MEI',   roleType: 'CM', x: -0.14, z:  0.24 },
        { pos: 'ALA-D', roleType: 'WM', x: -0.08, z:  0.78 },
        { pos: 'PON-E', roleType: 'W',  x:  0.46, z: -0.68 },
        { pos: 'ATA',   roleType: 'ST', x:  0.58, z:  0.00 },
        { pos: 'PON-D', roleType: 'W',  x:  0.46, z:  0.68 }
      ]
    },

    '3-3-4': {
      id: '3-3-4',
      label: '3-3-4',
      desc: '3 zagueiros fixos, 3 no meio, 4 no ataque (extremos agressivos em diagonal/cruzamento)',
      overlapFullbacks: false,
      holdBack3: true,
      aggressiveWingers: true,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.70, z: -0.52 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.74, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.70, z:  0.52 },
        { pos: 'VOL',   roleType: 'DM', x: -0.18, z: -0.44 },
        { pos: 'MEI',   roleType: 'CM', x: -0.14, z:  0.00 },
        { pos: 'MEI-A', roleType: 'CM', x: -0.18, z:  0.44 },
        { pos: 'PON-E', roleType: 'W',  x:  0.48, z: -0.82 },
        { pos: 'ATA',   roleType: 'ST', x:  0.58, z: -0.22 },
        { pos: 'ATA',   roleType: 'ST', x:  0.58, z:  0.22 },
        { pos: 'PON-D', roleType: 'W',  x:  0.48, z:  0.82 }
      ]
    },

    '3-5-2': {
      id: '3-5-2',
      label: '3-5-2',
      desc: '3 zagueiros fixos, 5 no meio (1 armador entre meio e ataque), 2 atacantes',
      overlapFullbacks: false,
      holdBack3: true,
      aggressiveWingers: false,
      slots: [
        { pos: 'GOL',   roleType: 'GK', x: -0.95, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z: -0.52 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.72, z:  0.00 },
        { pos: 'ZAG',   roleType: 'CB', x: -0.68, z:  0.52 },
        { pos: 'ALA-E', roleType: 'WM', x: -0.06, z: -0.80 },
        { pos: 'VOL',   roleType: 'DM', x: -0.24, z: -0.24 },
        { pos: 'MEI',   roleType: 'CM', x: -0.24, z:  0.24 },
        { pos: 'ALA-D', roleType: 'WM', x: -0.06, z:  0.80 },
        { pos: 'MEI-A', roleType: 'AM', x:  0.24, z:  0.00 }, // Centralizado entre meio-campo e ataque
        { pos: 'ATA',   roleType: 'ST', x:  0.56, z: -0.26 },
        { pos: 'ATA',   roleType: 'ST', x:  0.56, z:  0.26 }
      ]
    }
  };

  FIBA.FORMATION_LIST = ['4-3-3', '4-4-2', '4-2-4', '4-5-1', '3-4-3', '3-3-4', '3-5-2'];

  // Calcula a posição tática dinâmica de um jogador em 11x11 conforme posse, posição da bola, formação e estilo (ofensivo/equilibrado/defensivo)
  FIBA.getTacticalTarget = function (formationId, slotIdx, side, teamHasBall, ballPos, bounds, playStyle) {
    const form = FIBA.FORMATIONS[formationId] || FIBA.FORMATIONS['4-3-3'];
    const slot = form.slots[slotIdx] || form.slots[form.slots.length - 1];
    const attackDir = side === 'home' ? 1 : -1;
    const hl = bounds.halfLength;
    const hw = bounds.halfWidth;
    const styleBias = playStyle === 'ofensivo' ? hl * 0.09 : playStyle === 'defensivo' ? -hl * 0.09 : 0;

    if (slot.roleType === 'GK') {
      return {
        x: -attackDir * (hl - 1.8),
        z: Math.max(-bounds.goalHalfWidth, Math.min(bounds.goalHalfWidth, ballPos.z * 0.45))
      };
    }

    // Coordenada base convertida para o lado do time
    let baseX = slot.x * attackDir * (hl * 0.86);
    let baseZ = slot.z * (hw * 0.90);

    // Deslocamento coletivo acompanhando a bola
    const ballProgress = (ballPos.x * attackDir) / hl; // -1 (próprio gol) .. +1 (gol adversário)
    let shiftX = 0;
    let shiftZ = ballPos.z * 0.22;

    if (teamHasBall) {
      if (slot.roleType === 'CB') {
        // Zagueiros: em linha de 3 sobem MUITO MENOS (holdBack3); em linha de 4 sobem moderadamente
        shiftX = attackDir * (form.holdBack3 ? hl * 0.08 : hl * 0.16);
      } else if (slot.roleType === 'FB') {
        // Laterais em linha de 4: avançam forte no ataque!
        shiftX = attackDir * (form.overlapFullbacks ? hl * 0.36 : hl * 0.18);
      } else if (slot.roleType === 'DM') {
        shiftX = attackDir * hl * 0.22;
      } else if (slot.roleType === 'CM' || slot.roleType === 'WM') {
        shiftX = attackDir * hl * 0.28;
      } else if (slot.roleType === 'AM') {
        // 4-5-1 e 3-5-2: centralizado entre a linha do meio-campo e o ataque
        shiftX = attackDir * hl * 0.26;
        shiftZ = ballPos.z * 0.14;
      } else if (slot.roleType === 'W') {
        if (form.aggressiveWingers) {
          // 4-2-4 e 3-3-4: extremos avançam até quase o fim do campo e cortam em diagonal para a área!
          shiftX = attackDir * hl * 0.42;
          if (ballProgress > 0.25) {
            // Infiltração diagonal agressiva em direção à área
            baseZ *= 0.62;
          }
        } else {
          shiftX = attackDir * hl * 0.28;
        }
      } else if (slot.roleType === 'ST') {
        shiftX = attackDir * hl * 0.26;
      }
    } else {
      // Sem a bola: recomposição compacta
      if (slot.roleType === 'CB') {
        shiftX = -attackDir * hl * 0.12;
      } else if (slot.roleType === 'FB') {
        shiftX = -attackDir * hl * 0.16;
      } else if (slot.roleType === 'ST') {
        shiftX = -attackDir * hl * 0.14;
      } else {
        shiftX = -attackDir * hl * 0.20;
      }
    }

    const tx = Math.max(-hl + 3.0, Math.min(hl - 2.6, baseX + shiftX + attackDir * styleBias + ballPos.x * 0.24));
    const tz = Math.max(-hw + 1.8, Math.min(hw - 1.8, baseZ + shiftZ));
    return { x: tx, z: tz };
  };
})(window);
