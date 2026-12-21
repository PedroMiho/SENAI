require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const patrimoniosRoutes = require('./routes/patrimonios.routes');
const ambientesRoutes = require('./routes/ambientes.routes');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1); // Render fica atrás de um proxy
app.disable('x-powered-by');

const csp = { ...helmet.contentSecurityPolicy.getDefaultDirectives() };
csp['style-src'] = [...(csp['style-src'] || ["'self'"]), 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'];
csp['script-src'] = [...(csp['script-src'] || ["'self'"]), 'https://cdn.jsdelivr.net'];
csp['font-src'] = [...(csp['font-src'] || ["'self'"]), 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com'];
if (!isProd) csp['upgrade-insecure-requests'] = null; // evita problemas em http://localhost
app.use(helmet({ contentSecurityPolicy: { directives: csp } }));
app.use(express.json({ limit: '10kb' }));

// Health check (sem rate limit, sem acesso ao banco)
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

const limiteGeral = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false,
  message: { erro: 'Muitas requisições. Tente novamente em alguns minutos.' },
});
const limiteEscrita = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false,
  skip: (req) => req.method === 'GET',
  message: { erro: 'Muitas alterações em pouco tempo. Tente novamente em alguns minutos.' },
});
app.use('/api', limiteGeral, limiteEscrita);

app.use('/api/patrimonios', patrimoniosRoutes);
app.use('/api/ambientes', ambientesRoutes);
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.use(express.static(path.join(__dirname, '..', 'public')));

// Tratamento central de erros: detalhes só no log do servidor
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erro: 'Requisição muito grande.' });
  console.error('[erro]', err);
  res.status(500).json({ erro: 'Erro interno. Tente novamente mais tarde.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`Servidor ativo na porta ${PORT}`));
