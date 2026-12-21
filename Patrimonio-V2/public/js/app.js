(() => {
  'use strict';

  const CAMPOS = ['patrimonio', 'nome', 'codigo_ambiente', 'nome_ambiente'];
  const ROTULOS = { patrimonio: 'Patrimônio', nome: 'Nome', codigo_ambiente: 'Código Ambiente', nome_ambiente: 'Nome Ambiente' };
  const MAX = 150;
  const $ = (id) => document.getElementById(id);

  const el = {
    form: $('form'), modal: $('modal-patrimonio'), novo: $('btn-novo'),
    salvar: $('btn-salvar'), salvarTexto: $('btn-salvar-texto'), cancelar: $('btn-cancelar'), tituloForm: $('titulo-form'),
    busca: $('busca'), ambiente: $('filtro-ambiente'), limpar: $('btn-limpar'),
    tbody: $('tbody'), contadores: $('contadores'), mensagem: $('mensagem'), mensagemModal: $('mensagem-modal'),
    porPagina: $('por-pagina'), paginaAnterior: $('pagina-anterior'), paginaProxima: $('pagina-proxima'),
    paginaAtual: $('pagina-atual'), paginacaoResumo: $('paginacao-resumo'),
    indicadorFaltantes: $('indicador-faltantes'), indicadorAmbientes: $('indicador-ambientes'),
  };
  const inputs = Object.fromEntries(CAMPOS.map((c) => [c, $(c)]));
  const modal = bootstrap.Modal.getOrCreateInstance(el.modal);

  let editandoId = null;
  let pagina = 1;
  let porPagina = 10;
  let timerBusca = null;
  let timerMensagem = null;
  let controlador = null;

  async function api(url, opcoes = {}) {
    const resp = await fetch(url, {
      ...opcoes,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    });
    let corpo = {};
    try { corpo = await resp.json(); } catch { /* resposta sem JSON */ }
    if (!resp.ok) throw new Error(corpo.erro || 'Não foi possível concluir a operação.');
    return corpo;
  }

  function mostrarMensagem(texto, tipo = 'sucesso') {
    clearTimeout(timerMensagem);
    const destino = tipo === 'erro' && el.modal.classList.contains('show') ? el.mensagemModal : el.mensagem;
    destino.textContent = texto;
    destino.className = `mensagem alert ${tipo === 'sucesso' ? 'alert-success' : 'alert-danger'}`;
    destino.hidden = false;
    if (tipo === 'sucesso') timerMensagem = setTimeout(() => { destino.hidden = true; }, 4000);
  }

  function linhaMensagem(texto) {
    el.tbody.replaceChildren();
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5; td.className = 'vazio'; td.textContent = texto;
    tr.append(td);
    el.tbody.append(tr);
  }

  function renderizar(lista) {
    if (!lista.length) {
      const filtrando = el.busca.value.trim() || el.ambiente.value;
      return linhaMensagem(filtrando ? 'Nenhum resultado encontrado para os filtros aplicados.' : 'Nenhum patrimônio cadastrado.');
    }
    el.tbody.replaceChildren(...lista.map((item) => {
      const tr = document.createElement('tr');
      if (item.id === editandoId) tr.className = 'em-edicao';
      CAMPOS.forEach((c) => { const td = document.createElement('td'); td.textContent = item[c]; tr.append(td); });
      const acoes = document.createElement('td');
      acoes.className = 'acoes';
      const editar = document.createElement('button');
      editar.type = 'button'; editar.className = 'btn btn-sm action-button action-edit';
      editar.setAttribute('aria-label', `Editar patrimônio ${item.patrimonio}`);
      const iconeEditar = document.createElement('i');
      iconeEditar.className = 'bi bi-pencil-square'; iconeEditar.setAttribute('aria-hidden', 'true');
      editar.append(iconeEditar, document.createTextNode('Editar'));
      editar.addEventListener('click', () => iniciarEdicao(item));
      const remover = document.createElement('button');
      remover.type = 'button'; remover.className = 'btn btn-sm action-button action-delete';
      remover.setAttribute('aria-label', `Remover patrimônio ${item.patrimonio}`);
      const iconeRemover = document.createElement('i');
      iconeRemover.className = 'bi bi-archive'; iconeRemover.setAttribute('aria-hidden', 'true');
      remover.append(iconeRemover, document.createTextNode('Remover'));
      remover.addEventListener('click', () => removerItem(item));
      acoes.append(editar, remover);
      tr.append(acoes);
      return tr;
    }));
  }

  async function carregarPatrimonios() {
    if (controlador) controlador.abort(); // descarta resposta antiga da pesquisa
    controlador = new AbortController();
    const params = new URLSearchParams();
    if (el.busca.value.trim()) params.set('busca', el.busca.value.trim());
    if (el.ambiente.value) params.set('ambiente', el.ambiente.value);
    params.set('pagina', String(pagina));
    params.set('porPagina', String(porPagina));
    const qs = params.toString();
    linhaMensagem('Carregando...');
    try {
      const r = await api(`/api/patrimonios${qs ? `?${qs}` : ''}`, { signal: controlador.signal });
      renderizar(r.data);
      pagina = r.pagina;
      el.indicadorFaltantes.textContent = String(r.total ?? 0);
      const filtrando = Boolean(el.busca.value.trim() || el.ambiente.value);
      el.contadores.textContent = filtrando
        ? `${r.resultados} resultado(s) encontrado(s) | ${r.total} patrimônio(s) no inventário`
        : `${r.total} patrimônio(s) cadastrado(s)`;
      const primeiroItem = r.resultados ? (pagina - 1) * porPagina + 1 : 0;
      const ultimoItem = Math.min(pagina * porPagina, r.resultados);
      el.paginacaoResumo.textContent = r.resultados
        ? `Exibindo ${primeiroItem}-${ultimoItem} de ${r.resultados} resultado(s)`
        : 'Nenhum resultado para exibir';
      el.paginaAtual.textContent = `Página ${pagina} de ${r.paginas}`;
      el.paginaAnterior.disabled = pagina <= 1;
      el.paginaProxima.disabled = pagina >= r.paginas;
    } catch (err) {
      if (err.name === 'AbortError') return;
      linhaMensagem('Não foi possível carregar os patrimônios.');
      mostrarMensagem(err.message, 'erro');
    }
  }

  async function carregarAmbientes() {
    try {
      const r = await api('/api/ambientes');
      const atual = el.ambiente.value;
      const opcoes = r.data.map((a) => {
        const o = document.createElement('option');
        o.value = a.codigo_ambiente;
        o.textContent = `${a.codigo_ambiente} - ${a.nome_ambiente}`;
        return o;
      });
      const todos = document.createElement('option');
      todos.value = ''; todos.textContent = 'Todos os ambientes';
      el.ambiente.replaceChildren(todos, ...opcoes);
      el.ambiente.value = r.data.some((a) => a.codigo_ambiente === atual) ? atual : '';
      const ambientesAtivos = new Set(r.data.map((ambiente) => ambiente.codigo_ambiente));
      el.indicadorAmbientes.textContent = String(r.total ?? ambientesAtivos.size);
    } catch (err) {
      mostrarMensagem(err.message, 'erro');
    }
  }

  function validar() {
    let primeiroErro = null;
    for (const c of CAMPOS) {
      const v = inputs[c].value.trim();
      let erro = '';
      if (!v) erro = `O campo ${ROTULOS[c]} é obrigatório.`;
      else if (v.length > MAX) erro = `O campo ${ROTULOS[c]} deve ter no máximo ${MAX} caracteres.`;
      inputs[c].classList.toggle('is-invalid', Boolean(erro));
      if (erro && !primeiroErro) primeiroErro = { campo: c, erro };
    }
    if (primeiroErro) { mostrarMensagem(primeiroErro.erro, 'erro'); inputs[primeiroErro.campo].focus(); }
    return !primeiroErro;
  }

  function limparFormulario() {
    editandoId = null;
    el.form.reset();
    CAMPOS.forEach((c) => inputs[c].classList.remove('is-invalid'));
    el.salvarTexto.textContent = 'Cadastrar';
    el.cancelar.hidden = true;
    el.tituloForm.textContent = 'Cadastrar patrimônio';
    el.mensagemModal.hidden = true;
    el.modal.querySelector('.modal-content').classList.remove('editando');
  }

  function iniciarEdicao(item) {
    editandoId = item.id;
    CAMPOS.forEach((c) => { inputs[c].value = item[c]; inputs[c].classList.remove('is-invalid'); });
    el.salvarTexto.textContent = 'Salvar alterações';
    el.cancelar.hidden = false;
    el.tituloForm.textContent = `Editando patrimônio ${item.patrimonio}`;
    el.modal.querySelector('.modal-content').classList.add('editando');
    modal.show();
    carregarPatrimonios();
  }

  async function enviar(e) {
    e.preventDefault();
    if (!validar()) return;
    const corpo = Object.fromEntries(CAMPOS.map((c) => [c, inputs[c].value.trim()]));
    const editando = editandoId !== null;
    el.salvar.disabled = true;
    try {
      await api(editando ? `/api/patrimonios/${editandoId}` : '/api/patrimonios', {
        method: editando ? 'PUT' : 'POST', body: JSON.stringify(corpo),
      });
      limparFormulario();
      modal.hide();
      mostrarMensagem(editando ? 'Patrimônio atualizado com sucesso.' : 'Patrimônio cadastrado com sucesso.');
      pagina = 1;
      await Promise.all([carregarAmbientes(), carregarPatrimonios()]);
    } catch (err) {
      mostrarMensagem(err.message, 'erro');
    } finally {
      el.salvar.disabled = false;
    }
  }

  async function removerItem(item) {
    if (!window.confirm(`Remover o patrimônio ${item.patrimonio} - ${item.nome} da listagem? O registro continuará armazenado.`)) return;
    try {
      await api(`/api/patrimonios/${item.id}`, { method: 'DELETE' });
      if (editandoId === item.id) limparFormulario();
      mostrarMensagem('Patrimônio removido da listagem.');
      await Promise.all([carregarAmbientes(), carregarPatrimonios()]);
    } catch (err) {
      mostrarMensagem(err.message, 'erro');
    }
  }

  el.novo.addEventListener('click', () => { limparFormulario(); modal.show(); });
  el.form.addEventListener('submit', enviar);
  el.cancelar.addEventListener('click', () => { limparFormulario(); carregarPatrimonios(); });
  el.modal.addEventListener('hidden.bs.modal', limparFormulario);
  el.modal.addEventListener('shown.bs.modal', () => inputs.patrimonio.focus());
  el.busca.addEventListener('input', () => {
    pagina = 1;
    clearTimeout(timerBusca);
    timerBusca = setTimeout(carregarPatrimonios, 300);
  });
  el.ambiente.addEventListener('change', () => { pagina = 1; carregarPatrimonios(); });
  el.limpar.addEventListener('click', () => { el.busca.value = ''; el.ambiente.value = ''; pagina = 1; carregarPatrimonios(); });
  el.porPagina.addEventListener('change', () => { porPagina = Number(el.porPagina.value); pagina = 1; carregarPatrimonios(); });
  el.paginaAnterior.addEventListener('click', () => { if (pagina > 1) { pagina -= 1; carregarPatrimonios(); } });
  el.paginaProxima.addEventListener('click', () => { pagina += 1; carregarPatrimonios(); });

  carregarAmbientes();
  carregarPatrimonios();
})();
