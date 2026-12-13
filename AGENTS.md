---
description: Diretrizes operacionais do projeto FIBA (Futebol Independente Brasileiro Amador)
---

# Regras do Projeto FIBA

- **Git & Commits Econômicos:** Para qualquer commit ou publicação no GitHub (`https://github.com/fredfontes/FIBA.git`), siga obrigatoriamente a skill `fiba-git-release` — delegando para um subagente com `Model: "flash_lite"` e criando uma branch de backup sequencial `0.0x` a cada push na `main`.
- **Nomenclatura dos Clubes:** Nunca exibir nomes reais de clubes brasileiros na interface (apenas mascotes + siglas oficiais de 3 letras).
- **Testes Visuais:** Não automatize nem tome o controle do navegador do usuário sem pedido explícito; o usuário testa ao vivo dando **F5** em `http://127.0.0.1:5500/index.html` e `http://127.0.0.1:5500/studio.html`.
- **Ambiente Windows + Google Drive (`H:\`):** Use sintaxe do PowerShell 5.1 (evite `&&` e `||`). Comandos no sandbox sobre `H:\` falham com `InitializeDefaultDrives`; para operações Git com rede use `BypassSandbox: true`.
- **Idioma:** Responda sempre de forma concisa em português, com links clicáveis `file:///` para arquivos citados.
