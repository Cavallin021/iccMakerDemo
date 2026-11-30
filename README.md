# iccMaker

Aplicação web que monta a apresentação do culto de domingo. A equipe de louvor escolhe os cânticos pelo celular. A administração revisa tudo no Studio e, com um clique, recebe o PowerPoint final e um vídeo com os avisos da semana.

Criei o iccMaker para substituir um processo manual que tomava horas toda semana: copiar slides de cânticos, conferir aniversariantes numa planilha, montar os avisos e exportar o vídeo. Hoje ele roda em produção numa igreja. Este repositório é a versão pública, com dados fictícios e um modo de demonstração que roda sem nenhuma conta externa.

## Como funciona

```mermaid
flowchart LR
  E[Equipe de cânticos] -->|escolhe 7 cânticos| W[Web React]
  A[Administração] -->|revisa no Studio| W
  W -->|REST + token| API[API Express]
  API --> DB[(MongoDB)]
  API --> M[Mídias<br/>Cloudinary ou disco]
  API -.->|opcional| S[Google Sheets<br/>aniversários, bodas, pregação]
  API -.->|opcional| T[Telegram<br/>aviso de nova seleção]
  API -->|PPTX + MP4| R[E-mail via Resend<br/>ou download]
```

1. **Cânticos.** A equipe busca por título ou trecho da letra, escolhe 7 cânticos, confere uma prévia em PDF e envia a seleção. O Studio recebe um aviso pelo Telegram.
2. **Studio.** A administração abre a seleção e completa o culto:
   - organiza os slides de avisos arrastando para mudar a ordem;
   - confere o tema da pregação, preenchido a partir da planilha;
   - confere os aniversariantes e as bodas da semana;
   - pode trocar as 7 imagens fixas do modelo.
3. **Geração.** A API monta o `.pptx` seguindo o molde do culto e gera slides de aniversário e bodas com a fonte embutida. Também produz o vídeo dos avisos com FFmpeg, compactado para caber no limite de 25 MB do e-mail, e envia tudo por e-mail ou deixa disponível para download.

## Destaques técnicos

- **Geração em segundo plano.** A finalização responde `202` com um `jobId`, e o frontend consulta o status a cada poucos segundos. Assim a requisição não estoura o tempo limite no plano gratuito do Render.
- **Memória sob controle.** Cada imagem é normalizada com `sharp`, até 1920×1080 e cerca de 320 KB. O conjunto de mídias da apresentação tem teto de 18 MB. A prévia em PDF não gera o PPTX. O vídeo é codificado um slide por vez, então o consumo de memória não cresce com o número de avisos.
- **Compressão adaptativa do vídeo.** Se o MP4 passa do espaço que sobra no e-mail, a API recalcula o bitrate e a resolução e tenta de novo antes de desistir.
- **Autenticação com dois perfis.** Cânticos e Studio têm senhas separadas.
  - A sessão usa um token Bearer aleatório, e o servidor guarda só o hash SHA-256 dele.
  - A senha é comparada em tempo constante e a sessão expira em 8 horas.
  - O perfil de Cânticos recebe `403` em qualquer rota do Studio.
- **Armazenamento plugável.** As mídias vão para o Cloudinary quando ele está configurado. Sem ele, ficam em disco, em `apps/api/uploads`. As referências locais são validadas para impedir *path traversal*.
- **Integrações opcionais.** Google Sheets, Resend e Telegram podem faltar sem quebrar o fluxo, e cada ausência tem um comportamento definido.
- **Testes de ponta a ponta da API.** Usam `node:test` contra o app Express real em loopback. Banco e integrações são simulados, e os testes cobrem autorização por perfil, expiração de sessão, download e armazenamento local.

## Rodar a demonstração

Só precisa de Docker ou Podman com compose.

```sh
git clone https://github.com/Cavallin021/iccMakerDemo.git
cd iccMakerDemo
docker compose up --build
```

Abra http://localhost:8080. A tela de login mostra a senha de cada área.

| Área | Endereço | Senha |
| --- | --- | --- |
| Cânticos | http://localhost:8080/ | `demo-canticos` |
| Studio | http://localhost:8080/studio | `demo-studio` |

O modo demo (`DEMO_MODE=true`) já começa com:

- 12 cânticos fictícios, com letras escritas para a demonstração e slides gerados por código;
- 3 avisos;
- uma seleção pendente no Studio;
- aniversariantes, bodas e tema da pregação fictícios, sempre na semana atual.

Ao clicar em **Gerar Apresentação**, você baixa o `.pptx` e o vídeo `.mp4` dos avisos.

## Desenvolvimento local

Requisitos: Node.js 22.12 ou mais recente, MongoDB e FFmpeg (usado para gerar o vídeo de avisos).

```sh
cp apps/api/.env.example apps/api/.env   # DEMO_MODE=true já vem ligado
npm ci
npm run dev                               # web em http://localhost:5173, API em http://localhost:3001
```

Com `DEMO_MODE=true`, a API popula o banco na primeira vez que sobe. Para recriar os dados do zero, rode `npm run seed:demo`.

## Variáveis de ambiente

Todas ficam em `apps/api/.env` ([exemplo](apps/api/.env.example)). As integrações são opcionais.

| Variável | Uso | Sem ela |
| --- | --- | --- |
| `MONGO_URI` | Conexão com o MongoDB | Usa `mongodb://127.0.0.1:27017/iccmaker` |
| `STUDIO_PASSWORD`, `CANTICOS_PASSWORD` | Senhas dos dois perfis (precisam ser diferentes) | O login do perfil fica bloqueado |
| `DEMO_MODE` | `true` liga os dados fictícios e mostra as senhas no login | Comportamento de produção |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Armazenamento das mídias | Grava em `apps/api/uploads` |
| `RESEND_API_KEY`, `DESTINATION_EMAIL`, `EMAIL_FROM` | Envio da apresentação por e-mail | Libera os arquivos para download no Studio |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID` | Aniversários, bodas e pregação a partir de uma planilha | Dados fictícios no modo demo; fora dele, a finalização avisa que a planilha não foi consultada |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Aviso de nova seleção | A seleção é salva sem notificação |

No frontend, `VITE_API_URL` aponta para a API com o sufixo `/api` ([exemplo](apps/web/.env.example)).

## Estrutura

```text
apps/
  api/                  Express + TypeScript
    src/
      auth.ts           sessões, perfis e senhas de demonstração
      controllers/      cânticos, seleções, avisos e modelos
      services/         PPTX/PDF, vídeo, mídias, Sheets, e-mail e Telegram
      demo/             dados fictícios e gerador de slides
    public/template/    imagens fixas do molde da apresentação
    test/               testes com node:test
  web/                  React 19 + Vite
    src/pages/          Cânticos, Studio, Avisos e Modelos
docs/deploy.md          implantação em Render, Vercel e MongoDB Atlas
```

## Qualidade

```sh
npm run build   # compila API e web
npm test        # testes da API
npm run lint    # oxlint no frontend
```

## Licença

[MIT](LICENSE).
