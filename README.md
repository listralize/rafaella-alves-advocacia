# Rafaella Alves Advocacia — Direito da Saúde

Landing page estática (HTML/CSS/JS, sem build) para informações e captação de leads de Direito da Saúde: negativas e abusos de planos de saúde.

Temas do questionário (`/quiz/`):

1. Negativa de cirurgia reparadora
2. Negativa de medicamento (alto custo / uso contínuo)
3. Negativa de tratamento fora do rol da ANS (Lei 14.454/2022 e 5 requisitos do STF — ADI 7.265)
4. Continuidade em descredenciamento
5. Demora / prazo da ANS (RN 566/2022)
6. Reajuste em plano coletivo por adesão

- Questionário curto em `/quiz/` → abre o WhatsApp (62) 98477-3038 com "Olá! Meu nome é …" + resumo por tema.
- A home aponta para o questionário; não há formulário longo na landing.
- Publicidade conforme Provimento 205/2021 (sem preços, sem promessa de resultado, sem chamada agressiva para o WhatsApp na landing).
- Deploy: GitHub Pages (preview) ou Coolify via `Dockerfile` + `nginx.conf`.
- Pixel Meta `1904157297418148` em todas as páginas (`PageView` com `eventID`). Eventos: `ViewContent` (seções-chave), `QuizStart` / `QuizStep`, `Lead` ao concluir o quiz (`content_category` = `lead_<tema>`), `Contact` em cliques de WhatsApp e telefone. Respostas de saúde **não** vão para o Pixel: só `content_name` e `content_category`. O lead completo (nome, telefone, cidade, respostas) vai ao servidor (`site-lead` / tabela `site_leads`).
- O botão flutuante leva ao questionário (`quiz/`), não abre o WhatsApp e não conta como `Contact`/`Lead`.
- UTMs e `fbclid` ficam no servidor; cookies `_fbc` / `_fbp` são preservados.
