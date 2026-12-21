const express = require('express');
const supabase = require('../config/supabase');

const router = express.Router();

// Ambientes distintos vinculados somente a patrimônios não excluídos
router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('patrimonios')
      .select('codigo_ambiente, nome_ambiente')
      .eq('removido', false);
    if (error) throw error;

    const porCodigo = new Map();
    for (const item of data ?? []) {
      const codigo = item.codigo_ambiente?.trim();
      if (!codigo) continue;
      if (!porCodigo.has(codigo)) {
        porCodigo.set(codigo, {
          codigo_ambiente: codigo,
          nome_ambiente: item.nome_ambiente,
        });
      }
    }

    const ambientes = [...porCodigo.values()].sort((a, b) =>
      a.codigo_ambiente.localeCompare(b.codigo_ambiente)
    );
    res.json({ data: ambientes, total: ambientes.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
