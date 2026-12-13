# Product Requirements Document (PRD)
## FIBA — Futebol Independente Brasileiro Amador

**Versão:** 1.0  
**Gênero:** Futebol Arcade (MVP: Futsal 5×5) & Circuito Clandestino Sem Regras  
**Plataforma Alvo:** Web (HTML5 / WebGL / Three.js)  
**Resolução de Referência:** Full HD `1920×1080` (Low-Poly em Alta Resolução, sem *jitter*)

---

## 1. Visão Geral do Produto

**FIBA (Futebol Independente Brasileiro Amador)** é um jogo de futebol arcade brasileiro focado, em seu **MVP**, na modalidade **Futsal (5 jogadores por equipe: 4 de linha e 1 goleiro)**. O jogo reúne **20 clubes inspirados na cultura do futebol brasileiro**, representados exclusivamente por seus **mascotes icônicos** — **o nome real dos clubes nunca aparece na interface**, nos placares, nos menus ou no estúdio. Cada equipe conta com escudo esportivo estilizado, identidade visual própria e elenco editável.

O jogo apresenta uma **estrutura dual de progressão**, somada a um **Studio de Edição** completo:
1. **Campeonato Oficial FIBA (Futsal 5×5):** Disputado em ginásios poliesportivos com regras oficiais de futsal adaptadas ao ritmo arcade (faltas acumulativas, tiro livre de 10m, pênalti, lateral com os pés e limite de 4 segundos).
2. **Circuito Clandestino (Futsal de Rua Sem Regras / Cyberpunk):** Um modo secreto desbloqueado ao conquistar o título da FIBA, onde a estética muda para quadras urbanas distópicas e **agressões físicas (ombradas, empurrões e carrinhos duros) são liberadas sem marcação de falta** — mantendo apenas os limites da quadra e a validação do gol.
3. **Studio de Edição:** Ferramenta integrada para customização completa de clubes (nome, uniforme principal, uniforme reserva e uniforme de goleiro) e atletas (nome, biometria e 7 atributos técnicos/físicos).

---

## 2. Direção de Arte & Padrão Técnico

* **Estilo Visual:** Low-Poly em **Alta Resolução (`1920×1080`)**, com geometria limpa, estável (sem *vertex jitter* de PS1), *antialiasing* ativo e iluminação direcional/hemisférica contrastada.
* **Anatomia & Modelagem dos Atletas:**
  * Crânio esculpido com planos faciais angulados, cortes de cabelo variados e folha de sprites faciais dinâmicos (*focado, esforço, intenso, comemoração*).
  * Sombreamento muscular facetado pintado nos vértices (*vertex colors*) destacando deltoides, peitoral, bíceps, quadríceps, joelhos e panturrilhas, com proporções escaláveis conforme **altura** e **peso** configurados no Studio.
  * **Uniforme de Jogador de Linha:** Camisa esportiva de manga curta (gola V ou careca, padrões listrados, com faixas ou lisos), short esportivo com barra contrastante, meião até o joelho e **chuteira de futsal** (solado liso de borracha).
  * **Uniforme de Goleiro:** Camisa diferenciada (manga longa ou curta) de alto contraste em relação aos jogadores de linha, short esportivo, meião, chuteira de futsal e **luvas de goleiro** modeladas sobre mãos articuladas.
* **Ambientes 3D (3 Arenas):**
  * **Ginásio Oficial FIBA:** Quadra de futsal em piso de madeira envernizada ou sintético fosco em `1920×1080`, demarcações oficiais (círculo central, áreas penais em semicírculo de 6m, marca de pênalti e tiro livre direto de 10m), traves oficiais com rede reativa à física da bola, placar eletrônico, arquibancadas iluminadas e torcida animada nas cores do clube mandante.
  * **Quadra de Bairro:** Quadra pública de concreto/cimento desgastado ao ar livre com juntas de dilatação, marcas brancas gastas, alambrado metálico, muros grafitados, casinhas e postes de iluminação ao redor, trazendo a essência do futsal de rua brasileiro.
  * **Arena Clandestina Cyberpunk (Futsal de Rua):** Asfalto/concreto rachado, grades de alambrado metálico, traves de ferro com iluminação LED, refletores noturnos contrastados e arranha-céus com faixas neon ao fundo.

---

## 3. Clubes FIBA (20 Mascotes Brasileiros)

> **Regra Estrita de Interface (UI/UX):** Em nenhuma tela do jogo (seleção de times, placar, tabela, narração, créditos ou Studio de Edição) o nome real do clube pode ser exibido. Apenas o **Nome do Mascote**, sua **Sigla**, o **Escudo do Mascote** e suas **Cores** são apresentados ao jogador. A coluna *Referência Interna* abaixo existe apenas para orientação de arte e paleta da equipe de desenvolvimento.

| Grupo | Sigla UI | Nome Oficial na Interface (Mascote) | Cores Base (Uniforme Principal) | Referência Interna *(Oculta na UI)* |
| :--- | :--- | :--- | :--- | :--- |
| **Grupo A** | **CAM** | **Galo** | Preto & Branco | Atlético-MG |
| **Grupo A** | **CAP** | **Furacão** | Vermelho & Preto | Athletico-PR |
| **Grupo A** | **BAH** | **Super-Homem** | Azul, Vermelho & Branco | Bahia |
| **Grupo A** | **BOT** | **Cachorro** | Preto & Branco | Botafogo |
| **Grupo A** | **RBB** | **Touro** | Branco & Vermelho | Bragantino |
| **Grupo B** | **CEA** | **Vozão** | Preto & Branco | Ceará |
| **Grupo B** | **CFC** | **Vovô Coxa** | Verde & Branco | Coritiba |
| **Grupo B** | **COR** | **Gavião** | Branco & Preto | Corinthians |
| **Grupo B** | **CRU** | **Raposa** | Azul Royal & Branco | Cruzeiro |
| **Grupo B** | **FLA** | **Urubu** | Vermelho & Preto | Flamengo |
| **Grupo C** | **FLU** | **Guerreiro** | Grená, Verde & Branco | Fluminense |
| **Grupo C** | **FOR** | **Leão do Pici** | Azul, Vermelho & Branco | Fortaleza |
| **Grupo C** | **GRE** | **Mosqueteiro** | Azul Celeste, Preto & Branco | Grêmio |
| **Grupo C** | **INT** | **Saci** | Vermelho & Branco | Internacional |
| **Grupo C** | **PAL** | **Porco** | Verde Esmeralda & Branco | Palmeiras |
| **Grupo D** | **SAN** | **Peixe** | Branco & Preto | Santos |
| **Grupo D** | **SAO** | **Santo** | Branco, Vermelho & Preto | São Paulo |
| **Grupo D** | **SPT** | **Leão da Ilha** | Vermelho & Preto | Sport |
| **Grupo D** | **VAS** | **Almirante** | Branco & Preto | Vasco da Gama |
| **Grupo D** | **VIT** | **Leão da Barra** | Vermelho & Preto | Vitória |

---

## 4. Formato do Campeonato & Regras de Futsal (MVP 5×5)

### 4.1. Formação em Quadra (Futsal 5×5)
Cada equipe atua com **5 jogadores simultâneos**:
* **1 Goleiro (`GOL`):** Único autorizado a usar as mãos dentro da própria área penal (semicírculo de 6m).
* **4 Jogadores de Linha:** distribuídos taticamente em **1 Fixo (`FIX`)**, **2 Alas (`ALA-E`, `ALA-D`)** e **1 Pivô (`PIV`)**, com rotação dinâmica de ataque e defesa.

### 4.2. Campeonato Oficial FIBA (Modo Principal)
1. **Fase de Grupos:** Os 20 clubes são divididos em **4 grupos de 5 equipes** (Grupos A, B, C e D). Cada clube disputa **4 rodadas** dentro do seu grupo (vitória = 3 pts, empate = 1 pt, derrota = 0 pt; critérios de desempate: saldo de gols, gols pró, confronto direto).
2. **Classificação:** Os **2 melhores** de cada grupo (total de 8 clubes) avançam para o mata-mata.
3. **Quartas de Final (Cruzamento):**
   * QF1: `1º Grupo A` vs `2º Grupo B`
   * QF2: `1º Grupo C` vs `2º Grupo D`
   * QF3: `1º Grupo B` vs `2º Grupo A`
   * QF4: `1º Grupo D` vs `2º Grupo C`
4. **Semifinais:** Vencedor QF1 vs Vencedor QF2; Vencedor QF3 vs Vencedor QF4.
5. **Grande Final FIBA:** Os vencedores das semifinais disputam o troféu **Campeão FIBA**. Em caso de empate no mata-mata, há prorrogação curta seguida de disputa de pênaltis (3 cobranças alternadas + alternadas súbitas).
6. **Recompensa de Título:** Vencer a Grande Final desbloqueia permanentemente o **Circuito Clandestino (Futsal de Rua Sem Regras)**.
7. **Modo Amistoso Rápido:** Disponível desde o início para partidas avulsas entre quaisquer 2 dos 20 clubes (com seleção de uniforme principal ou reserva).

### 4.3. Regras por Modo de Jogo
* **Regras Universais (Ambos os Modos):**
  * **Limites da Quadra:** É proibido sair com a bola pelas linhas laterais ou de fundo. Caso a bola ultrapasse a linha lateral, é cobrado **tiro lateral com os pés**; na linha de fundo, **escanteio** (se toque da defesa) ou **tiro de meta com as mãos pelo goleiro** (se toque do ataque).
  * **Regra dos 4 Segundos:** O atleta tem até 4 segundos para repor a bola em laterais, escanteios e tiros de meta (evitando cera no ritmo arcade).
  * **Duração:** 2 tempos de 3 minutos (configurável), com troca de lado no intervalo.
* **Modo FIBA Oficial:**
  * **Faltas Acumulativas:** Carrinhos sem atingir a bola, empurrões ou ombradas excessivas marcam falta. A partir da **5ª falta coletiva** no mesmo tempo, toda falta subsequente gera **Tiro Livre Direto sem barreira** (marca de 10m).
  * **Pênalti:** Falta cometida dentro da área penal gera cobrança de pênalti na marca de 6m.
  * **Recuo ao Goleiro:** O goleiro não pode segurar com as mãos um passe intencional feito com os pés por um companheiro.
* **Modo Circuito Clandestino (Sem Regras):**
  * **Faltas Desativadas:** Não há faltas acumulativas, cartões nem pênaltis. O jogador pode usar **ombradas, empurrões e carrinhos agressivos** livremente para derrubar o adversário e tomar a bola.
  * **Regra Inviolável:** Mantêm-se apenas os limites da quadra (saída de bola) e a validação do gol.

---

## 5. Sistema de Controles Táticos & Mecânicas

### 5.1. Mapeamento Oficial de Teclas (`Setas + ASDQWE`)
* **Setas Direcionais (`↑`, `↓`, `←`, `→`):** Movimentação livre do jogador selecionado pela quadra e direcionamento de passes, dribles e chutes.
* **`W` (Com ou Sem a Bola):** Corrida / Sprint consumindo a barra de energia (*stamina*).
* **`D`:**
  * *Com a bola:* **Chute a gol** (toque curto = chute rasteiro colocado; segurar = carrega barra de força para chute potente).
  * *Sem a bola (Linha):* **Carrinho / Bote defensivo** para interceptar ou desarmar.
  * *Sem a bola (Goleiro selecionado):* **Salto / Defesa manual** na direção das setas.
* **`S`:**
  * *Com a bola:* **Passe curto rasteiro** (batida de chapa para o companheiro próximo na direção apontada).
  * *Sem a bola:* **Troca o jogador ativo** selecionado em quadra (priorizando o atleta mais próximo da bola).
* **`A`:**
  * *Com a bola:* **Lançamento / Passe alto** (cavadinha longa ou inversão de quadra para o companheiro distante).
  * *Sem a bola:* **Ombrada / Empurrão físico** (rouba a bola sem falta no Modo Clandestino; pode marcar falta no Modo FIBA Oficial).
* **`Q`:**
  * *Com a bola:* **Finta / Drible** (elástico, pedalada ou corte seco de sola).
  * *Sem a bola:* **Marcação fechada (Cercar)** — postura baixa fechando a linha de passe e chute.
* **`E` (Modificador de Chute, Passe e Jogadas Especiais):**
  * **`E + S` (Tabelinha Curta — *One-Two*) / `E + A` (Tabelinha Longa):** O jogador que aciona o passe/lançamento com `E` transfere imediatamente o controle (*target*) para o parceiro que recebeu a bola e dispara em projeção ofensiva desmarcado. Se dentro de **3 segundos** o receptor acionar o passe/lançamento, a prioridade de retorno vai automaticamente para o jogador que infiltrou.
  * **`E + D` (Fora da área):** **Finta de Chute (*Fake Shot*)** — ameaça a batida, engana o marcador/goleiro e corta com a sola para o lado ou rola para o companheiro livre.
  * **`E + D + Seta` (Dentro ou na entrada da área — 4 Finalizações Especiais):**
    1. **`E + D + ↑`:** **Bico / Trivela potente** — disparo seco e fulminante característico do futsal, com mínima armação de perna.
    2. **`E + D + →`:** **Voleio acrobático** — salto lateral acertando a bola no ar em sem-pulo.
    3. **`E + D + ↓`:** **Cavadinha por cobertura** — toque sutil por baixo da bola encobrindo o goleiro na saída.
    4. **`E + D + ←`:** **Bicicleta / Toque de Calcanhar 180°** — finalização acrobática girando de costas para o gol ou toque de letra/calcanhar.

---

## 6. Catálogo de Movimentos do Sprite & Estrutura de Ativos

### 6.1. Lista Oficial de Animações Contidas no Sprite

#### Jogadores de Linha (20 Movimentos)
1. `idle`: Postura base em alerta sem a bola.
2. `andando`: Caminhada tática sem a bola.
3. `correndo`: Corrida em velocidade sem a bola.
4. `idle_bola`: Parado com a sola do pé apoiada sobre a bola (pisada clássica do futsal).
5. `conduzindo_andando`: Caminhando e conduzindo a bola com toques curtos de sola/chapa **a cada 3 passos**.
6. `conduzindo_correndo`: Correndo em velocidade conduzindo a bola à frente **a cada 3 passos**.
7. `marcando_defesa`: Base agachada, joelhos flexionados e braços abertos cercando o adversário.
8. `carrinho_bote`: Deslize estendendo a perna para desarme ou interceptação.
9. `ombrada_carga`: Carga corporal com o ombro para disputa física pela posse.
10. `passe_curto_chapa`: Passe rasteiro preciso com a parte interna do pé.
11. `lancamento_alto`: Movimento amplo da perna levantando a bola para lançamento longo ou inversão.
12. `drible_finta`: Corte rápido de sola / elástico deslocando o marcador.
13. `chute_padrao`: Armação de perna e batida firme com o peito do pé.
14. `chute_bico_trivela`: Finalização rápida de bico ou trivela com alto poder de explosão.
15. `finalizacao_voleio`: Salto lateral golpeando a bola no ar em voleio.
16. `finalizacao_cavadinha`: Toque curto e delicado por baixo da bola para cobertura.
17. `finalizacao_bicicleta_calcanhar`: Giro acrobático de 180° (bicicleta) ou toque de calcanhar de costas.
18. `comemoracao_vitoria_1`: Comemorando vitória do jogo (corrida explosiva com braços abertos).
19. `comemoracao_vitoria_2`: Comemorando vitória do jogo (deslize de joelhos na quadra).
20. `comemoracao_gol`: Comemorando gol (punho cerrado / salto contido).

#### Animações Exclusivas de Goleiro (+6 Movimentos)
21. `gk_idle`: Postura de prontidão do goleiro com joelhos flexionados e luvas à frente.
22. `gk_defesa_rasteira`: Queda lateral rente ao piso para espalmar ou encaixar chutes baixos.
23. `gk_defesa_aerea`: Ponte aérea estendendo os braços para defender chutes no ângulo.
24. `gk_defesa_cruz`: Saída em "X" (técnica de futsal abrindo braços e pernas para fechar o ângulo no mano a mano).
25. `gk_reposicao_mao`: Arremesso longo com uma mão para ligar o contra-ataque.
26. `gk_comemoracao_defesa`: Comemoração após grande defesa.

### 6.2. Estrutura de Diretórios e Arquivos por Clube e Jogador
Cada clube e cada atleta segue uma árvore modular padronizada para carregamento dinâmico e integração direta com o **Studio de Edição**:

```text
clubes/
└── <id-do-mascote>/
    ├── clube.json
    ├── escudo.svg
    └── jogadores/
        └── jogador-001/
            ├── spritesheet.png
            ├── animacoes.json
            └── dados.json
```

* **`clube.json`:** Nome do clube (mascote), sigla de 3 letras, configurações de cores e padrões do **Uniforme Principal** (camisa e short), **Uniforme Reserva** (camisa e short) e **Uniforme do Goleiro**.
* **`escudo.svg`:** Escudo vetorial estilizado do mascote.
* **`spritesheet.png`:** Folha de sprites em alta definição contendo os quadros organizados em grade regular.
* **`animacoes.json`:** Mapeamento de linha, coluna inicial, quantidade de quadros, FPS, *loop* e *hit-frames* (como o frame de toque na bola a cada 3 passos, o momento de impacto do chute ou o pico da ponte do goleiro).
* **`dados.json`:** Ficha técnica completa do atleta (todos os campos editáveis no Studio, número da camisa e função tática: `GOL`, `FIX`, `ALA-E`, `ALA-D`, `PIV`).

---

## 7. Studio de Edição (Clubes & Jogadores)

O **Studio de Edição** é acessível pelo menu principal e permite personalizar qualquer um dos 20 clubes e seus respectivos elencos com visualização 3D em tempo real (`360°`) e persistência automática das alterações.

### 7.1. Edição de Clube
O usuário pode selecionar qualquer clube e modificar:
* **Nome do Clube:** Campo de texto livre (exibição na interface, mantendo a regra de sem marcas/nomes reais por padrão) + **Sigla (3 caracteres)** para o placar.
* **Uniforme Principal (Titular):**
  * **Camisa:** Cor primária, cor secundária, padrão estético (*lisa, listras verticais, listras horizontais, faixa diagonal, tricolor, mangas contrastantes*) e cor da numeração.
  * **Short:** Cor primária, cor do friso/barra lateral e cor da numeração.
* **Uniforme Reserva (Visitante):**
  * **Camisa:** Cor primária, cor secundária, padrão estético e cor da numeração (usado automaticamente quando houver conflito de cores com o adversário ou por escolha manual).
  * **Short:** Cor primária, cor do friso/barra lateral e cor da numeração.
* **Uniforme do Goleiro:**
  * **Camisa, Short e Luvas:** Paleta dedicada de alto contraste em relação aos uniformes de linha, com opção de manga longa ou manga curta.

### 7.2. Edição de Jogadores
Para cada atleta do elenco (4 titulares de linha + 1 goleiro + reservas opcionais), o Studio permite editar:

#### Identidade e Biometria
| Campo | Faixa / Formato | Impacto no Gameplay e Visual |
| :--- | :--- | :--- |
| **Nome do Jogador** | Texto (até 18 caracteres) | Exibido no HUD de posse de bola, escalação e costas da camisa. |
| **Altura** | `1,60 m` – `2,05 m` | Escala vertical do modelo 3D, alcance de interceptação/goleiro e centro de gravidade. |
| **Peso** | `55 kg` – `110 kg` | Proporção corporal 3D, resistência a empurrões/ombradas e inércia nas mudanças de direção. |

#### Atributos Técnicos e Físicos (Escala `1` a `99`)
| Atributo | Sigla | Impacto Direto na Simulação |
| :--- | :--- | :--- |
| **Velocidade de Corrida** | `VEL` | Velocidade máxima atingida em sprint com e sem a bola. |
| **Aceleração** | `ACE` | Rapidez para atingir a velocidade máxima e explosão em arrancadas curtas de futsal. |
| **Força de Chute** | `FOR` | Velocidade linear do projétil da bola em chutes a gol e lançamentos longos. |
| **Precisão de Chute** | `PCH` | Redução do cone de dispersão ao mirar nos cantos/ângulos do gol. |
| **Precisão de Passe** | `PAS` | Exatidão em passes curtos, tabelinhas (`E + S`) e lançamentos altos (`A`) sob marcação. |
| **Capacidade de Drible** | `DRI` | Agilidade na condução da bola, velocidade de execução das fintas (`Q`) e proteção contra desarmes. |
| **Capacidade de Defesa** | `DEF` | Eficiência da marcação fechada (`Q`), tempo de reação em carrinhos/botes (`D`) e reflexo/posicionamento defensivo do goleiro. |

### 7.3. Persistência e Gerenciamento
* **Salvamento Local:** Todas as edições de clubes e atletas são salvas automaticamente no navegador (`localStorage` / `IndexedDB`) e refletidas imediatamente no Campeonato FIBA, Amistoso e Circuito Clandestino.
* **Exportar / Importar JSON:** Permite compartilhar elencos e uniformes customizados no formato padrão `clube.json` + `dados.json`.
* **Restaurar Padrão:** Botão para reverter um jogador individual ou um clube inteiro às configurações originais de fábrica.

---

## 8. Critérios de Aceitação (MVP)

* [ ] Seleção funcional dos **20 clubes** exibindo **exclusivamente o nome do mascote**, sigla e escudo vetorial SVG (zero ocorrências de nomes reais dos clubes na UI).
* [ ] Partidas jogáveis de **Futsal 5×5** (4 jogadores de linha + 1 goleiro por equipe) com IA tática de rotação (fixo, alas, pivô e goleiro).
* [ ] Fluxo completo do torneio: Fase de Grupos (4 grupos de 5 times) $\rightarrow$ Quartas de Final $\rightarrow$ Semifinais $\rightarrow$ Grande Final $\rightarrow$ Desbloqueio do Circuito Clandestino Sem Regras.
* [ ] Transição visual e mecânica completa entre o **Ginásio Oficial FIBA** (regras de futsal, faltas acumulativas, 4 segundos) e a **Arena Cyberpunk Sem Regras** (ombradas e carrinhos liberados, mantendo limites da quadra).
* [ ] Modelo 3D humano low-poly em alta resolução (**1920×1080**), sem *jitter*, com uniformes de linha e goleiro (com luvas), expressões faciais dinâmicas e estrutura modular `spritesheet.png` + `animacoes.json` + `dados.json`.
* [ ] Controles contextuais (`Setas + ASDQWE`) com tabelinha (`E + S` / `E + A`) em janela de 3 segundos, condução de bola a cada 3 passos, finta de chute (`E + D`) e as 4 finalizações especiais (`E + D + Seta`).
* [ ] **Studio de Edição** funcional permitindo editar o clube (nome, uniforme principal — camisa e short, uniforme reserva — camisa e short, uniforme do goleiro) e seus jogadores (nome, altura, peso, velocidade de corrida, aceleração, força de chute, precisão de chute, precisão de passe, capacidade de drible e capacidade de defesa), com preview 3D em tempo real e persistência nas partidas.
