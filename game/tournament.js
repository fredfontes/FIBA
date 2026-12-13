(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  // Cria novo Campeonato Oficial FIBA:
  // 4 Grupos de 5 clubes (A, B, C, D) -> 4 rodadas -> Top 2 de cada grupo -> Quartas -> Semifinais -> Grande Final
  FIBA.createTournament = function (clubs, userClubId, halfMinutes, mode) {
    const groups = { A: [], B: [], C: [], D: [] };
    clubs.forEach((c) => {
      if (groups[c.group]) {
        groups[c.group].push({
          id: c.id,
          pts: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0
        });
      }
    });

    // Gera tabela round-robin de 5 times (5 rodadas, 1 folga por rodada, cada time joga 4 jogos)
    function makeGroupRounds(teamIds) {
      // Circle method com dummy 'BYE'
      const arr = teamIds.slice();
      arr.push(null);
      const rounds = [];
      for (let r = 0; r < 5; r++) {
        const matches = [];
        for (let i = 0; i < 3; i++) {
          const a = arr[i];
          const b = arr[5 - i];
          if (a && b) {
            matches.push({ home: r % 2 === 0 ? a : b, away: r % 2 === 0 ? b : a, hs: null, as: null, played: false });
          }
        }
        rounds.push(matches);
        // Rotaciona mantendo arr[0] fixo
        const last = arr.pop();
        arr.splice(1, 0, last);
      }
      return rounds;
    }

    const schedule = {};
    ['A', 'B', 'C', 'D'].forEach((g) => {
      schedule[g] = makeGroupRounds(groups[g].map((t) => t.id));
    });

    const userClub = clubs.find((c) => c.id === userClubId) || clubs[0];

    return {
      userClubId: userClub.id,
      userGroup: userClub.group,
      halfMinutes: halfMinutes || 2,
      mode: mode === 'quadra' ? 'quadra' : 'campo', // 'campo' (11x11) | 'quadra' (5x5)
      phase: 'groups', // 'groups' | 'qf' | 'sf' | 'final' | 'finished'
      groupRound: 0,   // 0..4
      groups: groups,
      schedule: schedule,
      knockout: {
        qf: [],
        sf: [],
        final: null
      },
      championId: null,
      userEliminated: false
    };
  };

  FIBA.sortGroupTable = function (rows) {
    return rows.slice().sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      const sgA = a.gp - a.gc;
      const sgB = b.gp - b.gc;
      if (sgB !== sgA) return sgB - sgA;
      if (b.gp !== a.gp) return b.gp - a.gp;
      return a.id.localeCompare(b.id);
    });
  };

  function simScore(clubs, homeId, awayId, allowDraw) {
    const h = clubs.find((c) => c.id === homeId);
    const a = clubs.find((c) => c.id === awayId);
    const hOvr = h ? FIBA.getClubRatings(h).ovr : 78;
    const aOvr = a ? FIBA.getClubRatings(a).ovr : 78;
    const diff = (hOvr - aOvr) * 0.06;
    let hs = Math.max(0, Math.round(2.1 + diff + (Math.random() - 0.45) * 3.4));
    let as = Math.max(0, Math.round(1.9 - diff + (Math.random() - 0.45) * 3.4));
    if (!allowDraw && hs === as) {
      if (Math.random() < 0.5 + diff * 0.1) hs++;
      else as++;
    }
    return { hs, as };
  }

  function applyGroupMatchResult(tourney, groupKey, match) {
    const table = tourney.groups[groupKey];
    const h = table.find((r) => r.id === match.home);
    const a = table.find((r) => r.id === match.away);
    if (!h || !a) return;
    h.j++; a.j++;
    h.gp += match.hs; h.gc += match.as;
    a.gp += match.as; a.gc += match.hs;
    if (match.hs > match.as) {
      h.v++; h.pts += 3; a.d++;
    } else if (match.as > match.hs) {
      a.v++; a.pts += 3; h.d++;
    } else {
      h.e++; a.e++; h.pts += 1; a.pts += 1;
    }
  }

  // Retorna o próximo jogo do usuário (ou null se encerrado / eliminado)
  FIBA.getNextUserMatch = function (tourney, clubs) {
    if (!tourney || tourney.phase === 'finished' || tourney.userEliminated) return null;

    if (tourney.phase === 'groups') {
      // Se o usuário folga nesta rodada, simula a rodada automaticamente até achar o jogo dele ou avançar pro mata-mata
      while (tourney.groupRound < 5) {
        const gMatches = tourney.schedule[tourney.userGroup][tourney.groupRound];
        const userM = gMatches.find((m) => !m.played && (m.home === tourney.userClubId || m.away === tourney.userClubId));
        if (userM) {
          return {
            phase: 'groups',
            label: `Fase de Grupos — Rodada ${tourney.groupRound + 1}/5 (Grupo ${tourney.userGroup})`,
            homeId: userM.home,
            awayId: userM.away,
            arena: 'oficial'
          };
        }
        // Usuário folga nessa rodada: simula todos os jogos da rodada atual
        FIBA.simulateCurrentGroupRound(tourney, clubs, null);
      }
      if (tourney.phase === 'groups') {
        FIBA.buildKnockoutFromGroups(tourney);
      }
    }

    if (tourney.phase === 'qf') {
      const m = tourney.knockout.qf.find((x) => !x.played && (x.home === tourney.userClubId || x.away === tourney.userClubId));
      if (m) return { phase: 'qf', label: 'Quartas de Final — Campeonato FIBA', homeId: m.home, awayId: m.away, arena: 'oficial' };
    }
    if (tourney.phase === 'sf') {
      const m = tourney.knockout.sf.find((x) => !x.played && (x.home === tourney.userClubId || x.away === tourney.userClubId));
      if (m) return { phase: 'sf', label: 'Semifinal — Campeonato FIBA', homeId: m.home, awayId: m.away, arena: 'oficial' };
    }
    if (tourney.phase === 'final') {
      const m = tourney.knockout.final;
      if (m && !m.played && (m.home === tourney.userClubId || m.away === tourney.userClubId)) {
        return { phase: 'final', label: 'GRANDE FINAL — CAMPEONATO FIBA', homeId: m.home, awayId: m.away, arena: 'oficial' };
      }
    }
    return null;
  };

  // Retorna as próximas partidas agendadas do usuário após a partida atual (para exibição na tela do Campeonato)
  FIBA.getUpcomingUserMatches = function (tourney) {
    if (!tourney || tourney.phase !== 'groups' || tourney.userEliminated) return [];
    const list = [];
    const rounds = tourney.schedule[tourney.userGroup] || [];
    let skippedCurrent = false;
    for (let r = tourney.groupRound; r < rounds.length; r++) {
      const m = rounds[r].find((x) => !x.played && (x.home === tourney.userClubId || x.away === tourney.userClubId));
      if (!m) continue;
      if (!skippedCurrent) {
        skippedCurrent = true;
        continue;
      }
      list.push({
        round: r + 1,
        homeId: m.home,
        awayId: m.away,
        userIsHome: m.home === tourney.userClubId
      });
    }
    return list;
  };

  FIBA.simulateCurrentGroupRound = function (tourney, clubs, userResult) {
    const r = tourney.groupRound;
    if (r >= 5) return;
    ['A', 'B', 'C', 'D'].forEach((g) => {
      tourney.schedule[g][r].forEach((m) => {
        if (m.played) return;
        if (userResult && ((m.home === userResult.homeId && m.away === userResult.awayId) || (m.home === userResult.awayId && m.away === userResult.homeId))) {
          m.hs = m.home === userResult.homeId ? userResult.homeScore : userResult.awayScore;
          m.as = m.home === userResult.homeId ? userResult.awayScore : userResult.homeScore;
        } else {
          const s = simScore(clubs, m.home, m.away, true);
          m.hs = s.hs;
          m.as = s.as;
        }
        m.played = true;
        applyGroupMatchResult(tourney, g, m);
      });
    });
    tourney.groupRound++;
    if (tourney.groupRound >= 5) {
      FIBA.buildKnockoutFromGroups(tourney);
    }
  };

  FIBA.buildKnockoutFromGroups = function (tourney) {
    const top = {};
    ['A', 'B', 'C', 'D'].forEach((g) => {
      top[g] = FIBA.sortGroupTable(tourney.groups[g]).slice(0, 2).map((r) => r.id);
    });
    // PRD 4.2: QF1 1ºA vs 2ºB, QF2 1ºC vs 2ºD, QF3 1ºB vs 2ºA, QF4 1ºD vs 2ºC
    tourney.knockout.qf = [
      { id: 'QF1', home: top.A[0], away: top.B[1], hs: null, as: null, played: false, winner: null },
      { id: 'QF2', home: top.C[0], away: top.D[1], hs: null, as: null, played: false, winner: null },
      { id: 'QF3', home: top.B[0], away: top.A[1], hs: null, as: null, played: false, winner: null },
      { id: 'QF4', home: top.D[0], away: top.C[1], hs: null, as: null, played: false, winner: null }
    ];
    const qualified = [].concat(top.A, top.B, top.C, top.D);
    if (!qualified.includes(tourney.userClubId)) {
      tourney.userEliminated = true;
    }
    tourney.phase = 'qf';
  };

  FIBA.recordUserTournamentMatch = function (tourney, clubs, homeId, awayId, homeScore, awayScore) {
    if (tourney.phase === 'groups') {
      FIBA.simulateCurrentGroupRound(tourney, clubs, { homeId, awayId, homeScore, awayScore });
      return;
    }

    const resolveKnockoutList = (list) => {
      list.forEach((m) => {
        if (m.played) return;
        if (m.home === homeId && m.away === awayId) {
          m.hs = homeScore;
          m.as = awayScore;
          if (m.hs === m.as) {
            // Desempate nos pênaltis favorecendo quem empatou (ou moeda)
            if (Math.random() < 0.55) m.hs++; else m.as++;
          }
        } else {
          const s = simScore(clubs, m.home, m.away, false);
          m.hs = s.hs;
          m.as = s.as;
        }
        m.played = true;
        m.winner = m.hs >= m.as ? m.home : m.away;
        if ((m.home === tourney.userClubId || m.away === tourney.userClubId) && m.winner !== tourney.userClubId) {
          tourney.userEliminated = true;
        }
      });
    };

    if (tourney.phase === 'qf') {
      resolveKnockoutList(tourney.knockout.qf);
      const qf = tourney.knockout.qf;
      tourney.knockout.sf = [
        { id: 'SF1', home: qf[0].winner, away: qf[1].winner, hs: null, as: null, played: false, winner: null },
        { id: 'SF2', home: qf[2].winner, away: qf[3].winner, hs: null, as: null, played: false, winner: null }
      ];
      tourney.phase = 'sf';
      return;
    }

    if (tourney.phase === 'sf') {
      resolveKnockoutList(tourney.knockout.sf);
      const sf = tourney.knockout.sf;
      tourney.knockout.final = {
        id: 'FINAL', home: sf[0].winner, away: sf[1].winner, hs: null, as: null, played: false, winner: null
      };
      tourney.phase = 'final';
      return;
    }

    if (tourney.phase === 'final') {
      resolveKnockoutList([tourney.knockout.final]);
      tourney.championId = tourney.knockout.final.winner;
      tourney.phase = 'finished';
    }
  };
})(window);
