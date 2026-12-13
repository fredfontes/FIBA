(function (global) {
  'use strict';

  const FIBA = (global.FIBA = global.FIBA || {});

  function isLightHex(hex) {
    const h = (hex || '#000000').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) > 185;
  }

  // Retorna o desenho SVG vetorial do Mascote em estilo liga americana (NFL / NBA / NHL)
  // Usando ESTRITAMENTE 2 cores (colA = preenchimento principal, colB = recorte/detalhe/contorno)
  function getMascotSVG(clubId, c1, c2, c3) {
    let colA, colB;
    if (isLightHex(c1)) {
      colA = '#ffffff';
      colB = isLightHex(c2) ? '#0b1120' : c2;
    } else {
      colA = isLightHex(c2) ? c2 : (isLightHex(c3) ? c3 : '#ffffff');
      colB = '#0b1120';
    }

    switch (clubId) {
      case 'galo': // Galo feroz (perfil atlético com crista e bico)
        return `
          <g stroke="${colB}" stroke-width="2.6" stroke-linejoin="round">
            <path d="M40 34 L46 16 L56 28 L65 14 L73 29 L82 20 L78 39 Z" fill="${colB}"/>
            <path d="M36 42 C36 28, 76 26, 78 44 C80 60, 68 72, 52 72 C38 72, 34 58, 36 42 Z" fill="${colA}"/>
            <path d="M74 44 L96 52 L74 60 Z" fill="${colA}"/>
            <path d="M56 42 L70 46 L58 50 Z" fill="${colB}"/>
            <circle cx="63" cy="46" r="2.2" fill="${colA}" stroke="none"/>
            <path d="M46 66 L54 78 L62 66 Z" fill="${colB}"/>
          </g>`;

      case 'furacao': // Trovão / Raio icônico em 2 cores
        return `
          <g stroke="${colB}" stroke-width="2.8" stroke-linejoin="round">
            <polygon points="68,14 34,54 56,54 46,84 86,42 63,42" fill="${colA}"/>
          </g>`;

      case 'super-homem': // Emblema heróico com capa e diamante
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M22 30 Q60 14 98 30 L88 68 Q60 56 32 68 Z" fill="${colB}"/>
            <polygon points="35,29 85,29 93,46 60,79 27,46" fill="${colA}"/>
            <polygon points="41,35 79,35 85,46 60,71 35,46" fill="${colB}"/>
            <text x="60" y="59" text-anchor="middle" font-family="'Russo One', sans-serif" font-size="26" fill="${colA}" stroke="none">S</text>
          </g>`;

      case 'cachorro-biriba': // Cachorro Biriba feroz estilo Bulldog NFL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M30 34 C20 44, 22 64, 34 68 L42 52 Z" fill="${colB}"/>
            <path d="M90 34 C100 44, 98 64, 86 68 L78 52 Z" fill="${colB}"/>
            <path d="M36 32 C46 22, 74 22, 84 32 L88 58 C88 70, 76 76, 60 76 C44 76, 32 70, 32 58 Z" fill="${colA}"/>
            <path d="M44 44 L55 48 L45 51 Z" fill="${colB}"/>
            <path d="M76 44 L65 48 L75 51 Z" fill="${colB}"/>
            <ellipse cx="60" cy="58" rx="10" ry="6.5" fill="${colB}"/>
            <path d="M48 68 L53 62 L58 68 M62 68 L67 62 L72 68" fill="${colA}" stroke="${colB}" stroke-width="2"/>
          </g>`;

      case 'touro': // Touro estilo Chicago Bulls / NFL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M40 34 C20 30, 14 18, 22 12 C26 22, 34 25, 48 26 L72 26 C86 25, 94 22, 98 12 C106 18, 100 30, 80 34 L76 66 L60 78 L44 66 Z" fill="${colA}"/>
            <path d="M45 37 L75 37 L71 62 L60 72 L49 62 Z" fill="${colB}"/>
            <path d="M47 44 L57 49 L48 52 Z" fill="${colA}"/>
            <path d="M73 44 L63 49 L72 52 Z" fill="${colA}"/>
            <circle cx="55" cy="63" r="3" fill="${colA}" stroke="none"/>
            <circle cx="65" cy="63" r="3" fill="${colA}" stroke="none"/>
            <circle cx="60" cy="72" r="5" fill="none" stroke="${colA}" stroke-width="2.6"/>
          </g>`;

      case 'vozao': // Vozão icônico (boné esportivo + bigode poderoso)
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M32 38 C34 20, 86 20, 88 38 Z" fill="${colB}"/>
            <path d="M26 38 L94 38 L88 44 L32 44 Z" fill="${colA}"/>
            <circle cx="60" cy="54" r="22" fill="${colA}"/>
            <path d="M46 48 L56 50 L47 53 Z" fill="${colB}"/>
            <path d="M74 48 L64 50 L73 53 Z" fill="${colB}"/>
            <path d="M36 62 C44 54, 54 56, 60 61 C66 56, 76 54, 84 62 C76 72, 64 70, 60 66 C56 70, 44 72, 36 62 Z" fill="${colB}"/>
          </g>`;

      case 'vovo-coxa': // Vovô Coxa (boné, sobrancelhas grossas e barba)
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M32 36 C36 18, 84 18, 88 36 Z" fill="${colB}"/>
            <path d="M26 36 L94 36 L88 42 L32 42 Z" fill="${colA}"/>
            <circle cx="60" cy="53" r="21" fill="${colA}"/>
            <path d="M40 58 C42 74, 52 80, 60 80 C68 80, 78 74, 80 58 C72 64, 65 62, 60 65 C55 62, 48 64, 40 58 Z" fill="${colB}"/>
            <rect x="44" y="45" width="12" height="4" rx="2" fill="${colB}" stroke="none"/>
            <rect x="64" y="45" width="12" height="4" rx="2" fill="${colB}" stroke="none"/>
            <circle cx="50" cy="53" r="2.6" fill="${colB}" stroke="none"/>
            <circle cx="70" cy="53" r="2.6" fill="${colB}" stroke="none"/>
          </g>`;

      case 'gaviao': // Gavião feroz estilo Seahawks / Falcons NFL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M22 36 L44 22 L38 30 L64 22 L56 32 L82 32 C88 40, 86 58, 70 68 L34 68 L42 54 L26 52 L38 42 Z" fill="${colA}"/>
            <path d="M74 42 L98 48 L80 62 L72 52 Z" fill="${colB}"/>
            <path d="M52 40 L72 44 L56 49 Z" fill="${colB}"/>
            <circle cx="64" cy="44" r="2.3" fill="${colA}" stroke="none"/>
          </g>`;

      case 'raposa': // Raposa atlética angular estilo NBA/NHL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <polygon points="30,18 52,32 68,32 90,18 86,52 60,78 34,52" fill="${colA}"/>
            <polygon points="36,24 49,33 39,40" fill="${colB}"/>
            <polygon points="84,24 71,33 81,40" fill="${colB}"/>
            <path d="M44 44 L56 48 L46 51 Z" fill="${colB}"/>
            <path d="M76 44 L64 48 L74 51 Z" fill="${colB}"/>
            <polygon points="54,67 66,67 60,76" fill="${colB}"/>
          </g>`;

      case 'urubu': // Urubu feroz em perfil esportivo (cores invertidas: cabeça + bico adunco + gola de penas)
        return `
          <g stroke="${colA}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M28 66 L36 52 L28 48 L40 36 C46 24, 68 22, 76 34 C82 40, 82 52, 74 58 L78 68 L64 62 L56 74 L48 64 L36 74 Z" fill="${colB}"/>
            <path d="M72 38 C86 38, 96 46, 94 58 C88 50, 80 50, 72 52 Z" fill="${colA}"/>
            <path d="M52 38 L70 42 L56 47 Z" fill="${colA}"/>
            <circle cx="62" cy="42" r="2.2" fill="${colB}" stroke="none"/>
            <path d="M38 56 L48 52 L54 58 L64 54 L70 60" fill="none" stroke="${colA}" stroke-width="2.4" stroke-linecap="round"/>
          </g>`;

      case 'guerreiro': // Elmo de Guerreiro Espartano
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M46 24 C50 12, 70 12, 74 24 L82 32 L38 32 Z" fill="${colB}"/>
            <path d="M38 32 C38 22, 82 22, 82 32 L80 68 L68 78 L64 56 L56 56 L52 78 L40 68 Z" fill="${colA}"/>
            <path d="M46 44 L74 44 L70 52 L63 52 L60 64 L57 52 L50 52 Z" fill="${colB}"/>
          </g>`;

      case 'leao-do-pici':
      case 'leao-da-ilha':
      case 'leao-da-barra': // Leão feroz estilo Detroit Lions / Sacramento Kings
        return `
          <g stroke="${colB}" stroke-width="2.4" stroke-linejoin="round">
            <polygon points="60,14 70,24 84,18 84,34 96,42 86,54 90,68 74,70 60,82 46,70 30,68 34,54 24,42 36,34 36,18 50,24" fill="${colB}"/>
            <path d="M42 36 C48 28, 72 28, 78 36 L76 58 L60 72 L44 58 Z" fill="${colA}"/>
            <path d="M46 44 L56 48 L47 51 Z" fill="${colB}"/>
            <path d="M74 44 L64 48 L73 51 Z" fill="${colB}"/>
            <polygon points="55,55 65,55 60,61" fill="${colB}"/>
            <path d="M50 64 L55 59 L60 64 L65 59 L70 64" fill="${colB}"/>
          </g>`;

      case 'mosqueteiro': // Chapéu de Mosqueteiro emplumado + espadas cruzadas
        return `
          <g stroke="${colB}" stroke-width="2.4" stroke-linejoin="round">
            <line x1="26" y1="26" x2="94" y2="74" stroke="${colA}" stroke-width="5" stroke-linecap="round"/>
            <line x1="94" y1="26" x2="26" y2="74" stroke="${colA}" stroke-width="5" stroke-linecap="round"/>
            <path d="M68 20 C84 12, 96 20, 92 34 C84 28, 76 30, 68 34 Z" fill="${colA}"/>
            <path d="M40 44 L48 24 L72 24 L80 44 Z" fill="${colB}"/>
            <ellipse cx="60" cy="46" rx="34" ry="8" fill="${colA}"/>
            <rect x="44" y="38" width="32" height="5" fill="${colA}" stroke="none"/>
          </g>`;

      case 'saci': // Saci estilizado com gorro icônico e sorriso maroto
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M36 46 C36 22, 60 12, 88 22 C74 30, 74 38, 82 46 Z" fill="${colA}"/>
            <circle cx="58" cy="56" r="19" fill="${colB}"/>
            <path d="M46 50 L55 52 L47 55 Z" fill="${colA}" stroke="none"/>
            <path d="M70 50 L61 52 L69 55 Z" fill="${colA}" stroke="none"/>
            <path d="M48 63 Q58 72 68 62 Z" fill="${colA}"/>
          </g>`;

      case 'porco': // Javali / Porco feroz estilo Arkansas Razorbacks / NFL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <polygon points="32,24 48,32 36,42" fill="${colB}"/>
            <polygon points="88,24 72,32 84,42" fill="${colB}"/>
            <path d="M34 42 C36 26, 84 26, 86 42 L84 64 C78 74, 42 74, 36 64 Z" fill="${colA}"/>
            <ellipse cx="60" cy="56" rx="16" ry="11" fill="${colB}"/>
            <circle cx="54" cy="56" r="3" fill="${colA}" stroke="none"/>
            <circle cx="66" cy="56" r="3" fill="${colA}" stroke="none"/>
            <path d="M42 62 L32 48 L46 56 Z" fill="${colA}"/>
            <path d="M78 62 L88 48 L74 56 Z" fill="${colA}"/>
            <path d="M44 40 L56 44 L45 46 Z" fill="${colB}"/>
            <path d="M76 40 L64 44 L75 46 Z" fill="${colB}"/>
          </g>`;

      case 'baleia': // Orca / Baleia saltando estilo Vancouver Canucks NHL
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M22 66 Q60 48 98 66 Q60 76 22 66 Z" fill="${colA}"/>
            <path d="M26 56 C30 30, 58 20, 78 36 C86 42, 88 54, 96 42 L94 60 L78 54 C68 62, 42 66, 26 56 Z" fill="${colB}"/>
            <path d="M36 52 C46 44, 62 46, 70 54 C58 58, 44 58, 36 52 Z" fill="${colA}" stroke="none"/>
            <ellipse cx="44" cy="40" rx="6" ry="3.5" transform="rotate(-18 44 40)" fill="${colA}" stroke="none"/>
          </g>`;

      case 'santo-paulo': // Santo Paulo com auréola e barba guardiã
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <ellipse cx="60" cy="22" rx="22" ry="6" fill="none" stroke="${colA}" stroke-width="4.2"/>
            <circle cx="60" cy="46" r="18" fill="${colA}"/>
            <path d="M42 50 C42 70, 52 78, 60 78 C68 78, 78 70, 78 50 C70 58, 64 56, 60 60 C56 56, 50 58, 42 50 Z" fill="${colB}"/>
            <circle cx="53" cy="44" r="2.6" fill="${colB}" stroke="none"/>
            <circle cx="67" cy="44" r="2.6" fill="${colB}" stroke="none"/>
          </g>`;

      case 'almirante': // Almirante Naval: quepe + âncora
        return `
          <g stroke="${colB}" stroke-width="2.5" stroke-linejoin="round">
            <path d="M60 22 L60 74" stroke="${colA}" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M40 38 L80 38" stroke="${colA}" stroke-width="5" stroke-linecap="round"/>
            <path d="M34 56 C38 74, 82 74, 86 56" fill="none" stroke="${colA}" stroke-width="5.5" stroke-linecap="round"/>
            <circle cx="60" cy="22" r="6" fill="none" stroke="${colA}" stroke-width="3.5"/>
            <path d="M36 28 L60 18 L84 28 L78 36 L42 36 Z" fill="${colA}"/>
            <rect x="42" y="34" width="36" height="5" fill="${colB}" stroke="none"/>
          </g>`;

      default:
        return `
          <polygon points="60,20 71,44 96,47 77,64 82,88 60,76 38,88 43,64 24,47 49,44" fill="${colA}" stroke="${colB}" stroke-width="2.5"/>`;
    }
  }

  // Retorna apenas a ilustração vetorial do Mascote (sem escudo, sem nome e sem sigla) para uso no círculo central da quadra
  FIBA.renderMascotOnlySVG = function (club, size) {
    const s = size || 256;
    const kit = club.homeKit || {};
    const c1 = kit.shirtPrimary || '#1d4ed8';
    const c2 = kit.shirtSecondary || '#ffffff';
    const c3 = kit.accent || kit.numberColor || '#facc15';
    const mascotMarkup = getMascotSVG(club.id, c1, c2, c3);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 10 96 76" width="${s}" height="${s}">${mascotMarkup}</svg>`;
  };

  // Gera escudo esportivo estilo Liga Americana (NFL / NBA / NHL) com fundo multicolorido do clube
  // e o Mascote em destaque estritamente em 2 cores!
  FIBA.renderClubShieldSVG = function (club, size) {
    const s = size || 84;
    const kit = club.homeKit || {};
    const c1 = kit.shirtPrimary || '#1d4ed8';
    const c2 = kit.shirtSecondary || '#ffffff';
    const c3 = kit.accent || kit.numberColor || '#facc15';
    const pat = kit.pattern || 'solid';
    const uid = `sh_${club.id}_${Math.floor(Math.random() * 1e6)}`;
    const mascotMarkup = getMascotSVG(club.id, c1, c2, c3);

    // Fundo rico do escudo respeitando as cores e o padrão do clube (listras, faixa, tricolor, etc.)
    let bgPattern = `<rect x="0" y="0" width="120" height="132" fill="${c1}"/>`;
    if (pat === 'vstripes') {
      bgPattern += `
        <rect x="18" y="0" width="16" height="132" fill="${c2}"/>
        <rect x="52" y="0" width="16" height="132" fill="${c2}"/>
        <rect x="86" y="0" width="16" height="132" fill="${c2}"/>`;
    } else if (pat === 'hstripes') {
      bgPattern += `
        <rect x="0" y="18" width="120" height="18" fill="${c2}"/>
        <rect x="0" y="52" width="120" height="18" fill="${c2}"/>
        <rect x="0" y="86" width="120" height="18" fill="${c2}"/>`;
    } else if (pat === 'sash') {
      bgPattern += `<polygon points="-10,104 102,-10 130,18 18,132" fill="${c2}"/>`;
    } else if (pat === 'tricolor') {
      bgPattern += `
        <rect x="0" y="0" width="40" height="132" fill="${c1}"/>
        <rect x="40" y="0" width="40" height="132" fill="${c2}"/>
        <rect x="80" y="0" width="40" height="132" fill="${c3}"/>`;
    } else if (pat === 'chestband') {
      bgPattern += `
        <rect x="0" y="34" width="120" height="24" fill="${c2}"/>
        <rect x="0" y="58" width="120" height="10" fill="${c3}"/>`;
    } else if (pat === 'sleeves') {
      bgPattern += `
        <polygon points="0,0 44,0 24,132 0,132" fill="${c2}" opacity="0.88"/>
        <polygon points="76,0 120,0 120,132 96,132" fill="${c2}" opacity="0.88"/>`;
    } else {
      bgPattern += `
        <polygon points="0,0 38,0 18,132 0,132" fill="${c2}" opacity="0.22"/>
        <polygon points="82,0 120,0 120,132 102,132" fill="${c2}" opacity="0.22"/>`;
    }

    return `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 132" width="${s}" height="${s}" aria-label="${club.name}">
        <defs>
          <clipPath id="${uid}">
            <path d="M60 6 L110 22 L103 80 C98 104 80 119 60 127 C40 119 22 104 17 80 L10 22 Z"/>
          </clipPath>
          <linearGradient id="${uid}_shine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="rgba(255,255,255,0.28)"/>
            <stop offset="45%" stop-color="rgba(255,255,255,0)"/>
            <stop offset="100%" stop-color="rgba(0,0,0,0.34)"/>
          </linearGradient>
        </defs>

        <!-- Fundo multicolorido do escudo com padrão do clube -->
        <g clip-path="url(#${uid})">
          ${bgPattern}
          <circle cx="60" cy="52" r="36" fill="rgba(7,13,28,0.44)"/>
          <rect x="0" y="0" width="120" height="132" fill="url(#${uid}_shine)"/>
        </g>

        <!-- Borda tripla esportiva estilo NFL/NBA com cores do clube -->
        <path d="M60 6 L110 22 L103 80 C98 104 80 119 60 127 C40 119 22 104 17 80 L10 22 Z"
              fill="none" stroke="#070d1c" stroke-width="8" stroke-linejoin="round"/>
        <path d="M60 8 L108 23 L101 80 C96 102 79 117 60 124 C41 117 24 102 19 80 L12 23 Z"
              fill="none" stroke="#f8fafc" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M60 12 L103 26 L97 79 C92 99 77 112 60 119 C43 112 28 99 23 79 L17 26 Z"
              fill="none" stroke="${c3}" stroke-width="2.2" stroke-linejoin="round"/>

        <!-- Mascote em destaque central (estritamente 2 cores) -->
        <g transform="translate(0, 4)">
          ${mascotMarkup}
        </g>

        <!-- Faixa esportiva inferior com sigla oficial -->
        <path d="M16 88 L104 88 L98 111 L22 111 Z" fill="#070d1c" stroke="${c3}" stroke-width="2.6" stroke-linejoin="round"/>
        <text x="60" y="106" text-anchor="middle" font-family="'Russo One', Impact, sans-serif"
              font-size="19" letter-spacing="1.6" fill="#ffffff">${club.abbr}</text>
      </svg>
    `;
  };

  // Calcula ratings resumidos do clube para o card de seleção (Ataque, Defesa, Velocidade, Físico, Passe, Drible, OVR)
  FIBA.getClubRatings = function (club) {
    const players = club.players || [];
    if (!players.length) return { ovr: 78, ata: 78, def: 78, vel: 78, fis: 78, pas: 78, dri: 78 };
    let ata = 0, def = 0, vel = 0, fis = 0, pas = 0, dri = 0, ovr = 0;
    players.forEach((p) => {
      ata += (p.shotPower + p.shotAccuracy) * 0.5;
      def += p.defending;
      vel += (p.sprintSpeed + p.acceleration) * 0.5;
      const weightScore = Math.max(50, Math.min(96, 52 + ((p.weight || 74) - 58) * 1.15));
      fis += weightScore * 0.45 + p.defending * 0.30 + p.shotPower * 0.25;
      pas += p.passAccuracy;
      dri += p.dribbling;
      ovr += FIBA.calcOverall(p);
    });
    const n = players.length;
    return {
      ovr: Math.round(ovr / n),
      ata: Math.round(ata / n),
      def: Math.round(def / n),
      vel: Math.round(vel / n),
      fis: Math.round(fis / n),
      pas: Math.round(pas / n),
      dri: Math.round(dri / n)
    };
  };

  // Esquema de estrelas (2.0 a 5.0, com meia estrela) baseado no Overall médio dos jogadores do clube
  FIBA.getClubStars = function (ovr) {
    const raw = 2 + ((ovr - 65) / 22) * 3;
    const clamped = Math.max(2, Math.min(5, raw));
    return Math.round(clamped * 2) / 2;
  };

  FIBA.renderStarsSVG = function (ovr) {
    const stars = FIBA.getClubStars(ovr);
    const uid = 'st_' + Math.floor(Math.random() * 1e6);
    let html = '';
    for (let i = 1; i <= 5; i++) {
      const full = stars >= i;
      const half = !full && stars >= i - 0.5;
      if (full) {
        html += `<svg class="star-icon" viewBox="0 0 24 24"><path fill="#facc15" stroke="#ca8a04" stroke-width="1" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>`;
      } else if (half) {
        html += `<svg class="star-icon" viewBox="0 0 24 24"><defs><linearGradient id="${uid}_${i}" x1="0" y1="0" x2="1" y2="0"><stop offset="50%" stop-color="#facc15"/><stop offset="50%" stop-color="rgba(148,163,184,0.28)"/></linearGradient></defs><path fill="url(#${uid}_${i})" stroke="#ca8a04" stroke-width="1" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>`;
      } else {
        html += `<svg class="star-icon" viewBox="0 0 24 24"><path fill="rgba(148,163,184,0.25)" stroke="rgba(148,163,184,0.45)" stroke-width="1" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>`;
      }
    }
    return html;
  };
})(window);
