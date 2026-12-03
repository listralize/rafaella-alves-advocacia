# Rafaella Alves Advocacia — Cirurgia reparadora negada pelo plano

Landing page estática (HTML/CSS/JS, sem build) para captação de leads de Direito à Saúde (cirurgia reparadora pós-bariátrica / grande perda de peso).

- Formulário em etapas → abre o WhatsApp (62) 98477-3038 com "Olá! Meu nome é …" + resumo (gatilho do agente DealPass).
- Parâmetros `utm_source`/`utm_campaign` são incluídos no resumo.
- Publicidade conforme Provimento 205/2021 (sem preços, sem promessa de resultado, sem "consulta gratuita").
- Deploy: GitHub Pages (preview) ou Coolify via `Dockerfile` + `nginx.conf`.
- Quiz dedicado (sem seções do site): [/quiz/](https://listralize.github.io/rafaella-alves-advocacia/quiz/).
- Pixel Meta `1904157297418148` em todas as páginas (`PageView` com `eventID`). Eventos: `ViewContent` (seções-chave), `QuizStart` / `QuizStep`, `Lead` ao concluir o formulário ou o quiz (respostas sem PII), `Contact` em cliques de WhatsApp e telefone; `WhatsAppFloatClick` (custom, com `eventID`) no botão flutuante verde, que apenas rola até `#avaliar` — não abre o WhatsApp e não conta como `Contact`/`Lead`. UTMs e `fbclid` entram na mensagem do WhatsApp; cookies `_fbc` / `_fbp` são preservados.
- Conversions API (servidor) ainda não entra neste site estático; é o próximo passo, reutilizando os mesmos `eventID`.
