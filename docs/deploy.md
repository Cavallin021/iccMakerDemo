# Implantação

Configuração usada em produção: API no Render, frontend na Vercel, banco no MongoDB Atlas e mídias no Cloudinary. O disco do plano gratuito do Render é apagado a cada deploy. Por isso, em produção, configure o Cloudinary: sem ele, as mídias ficam em `apps/api/uploads` e se perdem.

## Antes do deploy

1. Num clone limpo, com Node.js 22.12 ou mais recente, rode `npm ci`, `npm run build`, `npm test` e `npm run lint`.
2. Se possível, use um ambiente de homologação com banco, senhas, mídias e destinatários de teste.

## MongoDB Atlas

1. Crie um usuário de banco com acesso apenas ao banco da aplicação e monte o `MONGO_URI`.
2. Em **Network Access**, libere somente as origens de saída do backend. Evite a regra `0.0.0.0/0`.

## API no Render

1. Crie um *Web Service* a partir do `Dockerfile.api`. A imagem já traz FFmpeg e roda como usuário sem privilégios.
2. Em **Environment**, defina:
   - `MONGO_URI`;
   - `STUDIO_PASSWORD` e `CANTICOS_PASSWORD`, com senhas longas e diferentes entre si;
   - `DEMO_MODE=false`;
   - as variáveis das integrações que você usar (veja o [README](../README.md#variáveis-de-ambiente)).
3. Depois do deploy, confira se `GET /api/health` responde `{"status":"ok","demo":false}`.

## Frontend na Vercel

1. Use `apps/web` como diretório raiz do projeto.
2. Defina `VITE_API_URL` com a URL HTTPS da API mais o sufixo `/api`. Essa variável vai para o bundle do navegador, então não coloque segredos nela.
3. Publique o frontend e a API na mesma versão do código.

## Verificação

1. Entre com cada perfil.
2. Confirme que uma sessão de Cânticos recebe `403` nas rotas do Studio e que chamadas sem token recebem `401`.
3. Teste a prévia em PDF, o envio de uma seleção e a geração da apresentação com um registro de teste.

As sessões ficam na memória da API. Reiniciar ou fazer um novo deploy encerra todas as sessões, e a equipe precisa entrar de novo.
