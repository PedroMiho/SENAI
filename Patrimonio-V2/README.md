# Controle de Patrimônio

CRUD de patrimônios vinculados a ambientes, com pesquisa parcial dinâmica (feita no PostgreSQL via ILIKE), filtro por ambiente, paginação no servidor e remoção lógica. Um único Web Service Express serve a API e o frontend.

## Tecnologias
HTML5, CSS3 e JavaScript puro (frontend); Node.js, Express, Helmet, express-rate-limit e `@supabase/supabase-js` (backend); Supabase PostgreSQL; GitHub e Render.

## Estrutura
```text
controle-patrimonio/
├── public/ (index.html, css/style.css, js/app.js)
├── src/ (server.js, validators.js, config/supabase.js, routes/patrimonios.routes.js, routes/ambientes.routes.js)
├── database/schema.sql
├── .env.example  .gitignore  package.json  render.yaml  README.md
```

## Supabase
1. Em [supabase.com](https://supabase.com), crie uma conta e um **New project** (defina nome, senha do banco e região).
2. Abra **SQL Editor > New query**, cole todo o conteúdo de `database/schema.sql` e clique em **Run**. Isso cria a tabela, a coluna `removido`, o gatilho de `updated_at`, as políticas de acesso, a função `listar_ambientes()` e 4 registros de exemplo (remova o bloco `insert` se não quiser). Em um banco já existente, execute o esquema atualizado novamente para adicionar a coluna sem apagar os dados.
3. Credenciais: **Project Settings > API Keys**. Copie a **Project URL** (ou veja em *Data API*) e a **Secret key** (`sb_secret_...`). Se o seu projeto ainda usa chaves legadas, a `service_role` também funciona.

## Execução local
```bash
npm install
cp .env.example .env     # preencha SUPABASE_URL e SUPABASE_SECRET_KEY
npm start                # http://localhost:3000
```
Requer Node.js 18 ou superior.

## GitHub
```bash
git init
git add .
git commit -m "Controle de Patrimônio"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/controle-patrimonio.git
git push -u origin main
```
Crie antes o repositório vazio no GitHub. Confirme que o `.env` não foi enviado.

## Render
1. No Render: **New > Web Service** (ou **Blueprint**, que lê o `render.yaml`) e conecte o repositório.
2. Configure: Runtime **Node**, Build `npm install`, Start `npm start`, Health Check Path `/api/health`.
3. Em **Environment**, adicione `SUPABASE_URL`, `SUPABASE_SECRET_KEY` e `NODE_ENV=production`.
4. Clique em **Deploy**. Ao terminar, abra a URL `onrender.com` gerada. No plano gratuito, o primeiro acesso após inatividade pode demorar.

## Como testar
**CRUD:** cadastre um patrimônio; clique em *Editar*, altere e salve (ou cancele); clique em *Remover* para ocultá-lo sem apagar o registro do banco; tente enviar campos vazios ou com mais de 150 caracteres.

**Pesquisa e filtros:** digite `com` (acha Computador e Compacto), `dell`, `0001`, `lab01` ou `hardware`; escolha um ambiente e digite `com` para combinar; use *Limpar filtros*; pesquise algo inexistente para ver a mensagem de nenhum resultado.

**API:**
```bash
curl "http://localhost:3000/api/health"
curl "http://localhost:3000/api/patrimonios?ambiente=LAB01&busca=com&pagina=1&porPagina=25"
curl "http://localhost:3000/api/ambientes"
```

## Segurança
- A aplicação **não tem login**: qualquer pessoa com o endereço pode cadastrar, editar e remover patrimônios da listagem. A remoção é lógica; `anon` e `authenticated` não recebem permissão para exclusão física. O rate limiting reduz abusos, mas não substitui autenticação e autorização. Não use dados sensíveis sem adicionar login.
- A Secret Key ignora o RLS e fica somente no backend (variáveis de ambiente). Nunca a coloque no frontend nem no GitHub; se vazar, gere outra no Supabase.
- O backend valida corpo e IDs, limita o corpo a 10 KB, usa Helmet e não expõe detalhes de erro. A busca escapa `%`, `_` e `\`, e todas as consultas passam pela biblioteca oficial do Supabase.
