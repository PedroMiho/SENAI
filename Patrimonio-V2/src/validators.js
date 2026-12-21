const CAMPOS = ['patrimonio', 'nome', 'codigo_ambiente', 'nome_ambiente'];
const ROTULOS = { patrimonio: 'Patrimônio', nome: 'Nome', codigo_ambiente: 'Código Ambiente', nome_ambiente: 'Nome Ambiente' };
const MAX = 150;

// Retorna { dados } ou { erro }. Apenas os 4 campos permitidos são aceitos.
function validarCorpo(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { erro: 'Corpo da requisição inválido.' };
  const dados = {};
  for (const campo of CAMPOS) {
    const valor = body[campo];
    if (typeof valor !== 'string' || valor.trim() === '') return { erro: `O campo ${ROTULOS[campo]} é obrigatório.` };
    if (valor.trim().length > MAX) return { erro: `O campo ${ROTULOS[campo]} deve ter no máximo ${MAX} caracteres.` };
    dados[campo] = valor.trim();
  }
  return { dados };
}

function validarId(valor) {
  if (!/^[1-9]\d{0,14}$/.test(String(valor))) return null;
  return Number(valor);
}

// Monta o padrão ILIKE '%termo%' escapando curingas (%, _, \) e protegendo
// o valor entre aspas para o parser de filtros do PostgREST.
function padraoBusca(termo) {
  const like = termo.replace(/[\\%_]/g, (c) => '\\' + c);
  const quoted = like.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"%${quoted}%"`;
}

module.exports = { MAX, validarCorpo, validarId, padraoBusca };
