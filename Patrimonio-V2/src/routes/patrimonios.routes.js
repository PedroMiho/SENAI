const express = require('express');
const supabase = require('../config/supabase');
const { MAX, validarCorpo, validarId, padraoBusca } = require('../validators');

const router = express.Router();
const TABELA = 'patrimonios';
const COLUNAS = 'id, patrimonio, nome, codigo_ambiente, nome_ambiente, removido, created_at, updated_at';
const BUSCAVEIS = ['patrimonio', 'nome', 'codigo_ambiente', 'nome_ambiente'];
const POR_PAGINA_PADRAO = 10;
const POR_PAGINA_MAX = 100;

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const texto = (v) => (typeof v === 'string' ? v.trim().slice(0, MAX) : '');
const inteiroPositivo = (v, padrao) => {
  const numero = Number(v);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : padrao;
};

// Listar e pesquisar (busca parcial + filtro por ambiente combinados com AND)
router.get('/', wrap(async (req, res) => {
  const busca = texto(req.query.busca);
  const ambiente = texto(req.query.ambiente);
  let pagina = inteiroPositivo(req.query.pagina, 1);
  const porPagina = Math.min(inteiroPositivo(req.query.porPagina, POR_PAGINA_PADRAO), POR_PAGINA_MAX);

  const consultarPagina = (numero) => {
    let consulta = supabase.from(TABELA).select(COLUNAS, { count: 'exact' }).eq('removido', false);
    if (ambiente) consulta = consulta.eq('codigo_ambiente', ambiente);
    if (busca) {
      const padrao = padraoBusca(busca);
      consulta = consulta.or(BUSCAVEIS.map((c) => `${c}.ilike.${padrao}`).join(','));
    }
    const inicio = (numero - 1) * porPagina;
    return consulta.order('patrimonio', { ascending: true }).order('id', { ascending: true })
      .range(inicio, inicio + porPagina - 1);
  };

  let [lista, geral] = await Promise.all([
    consultarPagina(pagina),
    supabase.from(TABELA).select('id', { count: 'exact', head: true }).eq('removido', false),
  ]);
  if (lista.error) throw lista.error;
  if (geral.error) throw geral.error;

  const resultados = lista.count ?? lista.data.length;
  const paginas = Math.max(1, Math.ceil(resultados / porPagina));
  if (pagina > paginas) {
    pagina = paginas;
    lista = await consultarPagina(pagina);
    if (lista.error) throw lista.error;
  }

  res.json({
    data: lista.data,
    resultados,
    total: geral.count ?? 0,
    pagina,
    porPagina,
    paginas,
  });
}));

router.get('/:id', wrap(async (req, res) => {
  const id = validarId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Identificador inválido.' });
  const { data, error } = await supabase.from(TABELA).select(COLUNAS)
    .eq('id', id).eq('removido', false).maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ erro: 'Patrimônio não encontrado.' });
  res.json({ data });
}));

router.post('/', wrap(async (req, res) => {
  const { dados, erro } = validarCorpo(req.body);
  if (erro) return res.status(400).json({ erro });
  const { data, error } = await supabase.from(TABELA).insert(dados).select(COLUNAS).single();
  if (error) throw error;
  res.status(201).json({ data });
}));

router.put('/:id', wrap(async (req, res) => {
  const id = validarId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Identificador inválido.' });
  const { dados, erro } = validarCorpo(req.body);
  if (erro) return res.status(400).json({ erro });
  const { data, error } = await supabase.from(TABELA).update(dados)
    .eq('id', id).eq('removido', false).select(COLUNAS).maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ erro: 'Patrimônio não encontrado.' });
  res.json({ data });
}));

router.delete('/:id', wrap(async (req, res) => {
  const id = validarId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Identificador inválido.' });
  const { data: existente, error: erroBusca } = await supabase.from(TABELA).select('id')
    .eq('id', id).eq('removido', false).maybeSingle();
  if (erroBusca) throw erroBusca;
  if (!existente) return res.status(404).json({ erro: 'Patrimônio não encontrado.' });

  const { error } = await supabase.from(TABELA).update({ removido: true })
    .eq('id', id).eq('removido', false);
  if (error) throw error;
  res.json({ mensagem: 'Patrimônio removido da listagem.', removido: true });
}));

module.exports = router;
