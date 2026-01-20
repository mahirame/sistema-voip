const db = require('../config/db');

/**
 * Regras (Telefonia Fixa):
 * - Aceitar entrada com ou sem máscara
 * - Salvar no banco SOMENTE dígitos
 * - Validar fixo: 10 dígitos (DDD + 8)
 * - (Opcional) Retornar numero_formatado para UI
 */

function onlyDigits(value = '') {
  return String(value).replace(/\D/g, '');
}

function validarTelefoneFixoBR(digits) {
  return digits.length === 10;
}

// Obs: o front já formata com utils.js sem espaço.
// Mantive aqui um format simples (com espaço) só como campo auxiliar.
function mascararTelefoneFixoBR(digits) {
  if (digits.length !== 10) return digits;
  return `(${digits.slice(0, 2)})${digits.slice(2, 6)}-${digits.slice(6)}`; // sem espaço
}

function aplicarNumeroFormatado(rows) {
  return rows.map((r) => {
    const digits = onlyDigits(r.numero ?? '');
    return {
      ...r,
      numero: digits, // garante dígitos
      numero_formatado: mascararTelefoneFixoBR(digits),
    };
  });
}

// --- COMERCIAL ---

exports.listarNumeros = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM numeros_voip ORDER BY id DESC');
    res.json(aplicarNumeroFormatado(rows));
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

exports.adicionarNumero = async (req, res) => {
  const { numero } = req.body;

  if (!numero) {
    return res.status(400).json({ erro: 'O número é obrigatório!' });
  }

  const digits = onlyDigits(numero);

  if (!validarTelefoneFixoBR(digits)) {
    return res.status(400).json({
      erro: 'Telefone fixo inválido. Informe DDD + número (10 dígitos). Ex.: (31)3333-4444',
    });
  }

  try {
    await db.query('INSERT INTO numeros_voip (numero) VALUES (?)', [digits]);

    res.status(201).json({
      mensagem: 'Criado!',
      numero: digits,
      numero_formatado: mascararTelefoneFixoBR(digits),
    });
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

// ATUALIZADO: Lógica de Portabilidade
exports.venderNumero = async (req, res) => {
  const { id, cliente_id, contrato_id, tipo, data_liberacao } = req.body;

  try {
    const [check] = await db.query('SELECT status FROM numeros_voip WHERE id = ?', [id]);
    if (check.length === 0 || check[0].status !== 'disponivel') {
      return res.status(400).json({ erro: 'Indisponível.' });
    }

    // Se for novo, libera HOJE. Se for portabilidade, usa a data escolhida.
    const dataFinal = tipo === 'novo' ? new Date() : data_liberacao;

    await db.query(
      'UPDATE numeros_voip SET status = "aguardando_config", ixc_cliente_id = ?, ixc_contrato_id = ?, tipo_venda = ?, data_liberacao = ? WHERE id = ?',
      [cliente_id, contrato_id, tipo, dataFinal, id]
    );

    const msgHist = tipo === 'novo'
      ? `Venda (Número Novo) p/ Cliente ${cliente_id}`
      : `Portabilidade agendada para ${data_liberacao}. Cliente ${cliente_id}`;

    await db.query(
      'INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)',
      [id, 'venda', msgHist]
    );

    res.json({ mensagem: 'Venda registrada!' });
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

// --- TÉCNICO / SUPORTE ---

exports.listarFilaSuporte = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM numeros_voip WHERE status = "aguardando_config" ORDER BY data_liberacao ASC');
    res.json(aplicarNumeroFormatado(rows));
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

exports.buscarGeralSuporte = async (req, res) => {
  const { termo } = req.query;

  try {
    let sql = 'SELECT * FROM numeros_voip';
    let params = [];

    if (termo) {
      const termoDigits = onlyDigits(termo);

      // Se o termo tiver dígitos (máscara ou número puro), busca por número e também por cliente
      if (termoDigits) {
        sql += ' WHERE numero LIKE ? OR ixc_cliente_id LIKE ?';
        params = [`%${termoDigits}%`, `%${termoDigits}%`];
      } else {
        // se for texto (ex: cidade), tenta bater em cidade também (se existir coluna)
        sql += ' WHERE cidade LIKE ? OR ixc_cliente_id LIKE ?';
        params = [`%${termo}%`, `%${termo}%`];
      }
    }

    sql += ` ORDER BY 
      CASE 
        WHEN status = 'manutencao' THEN 1 
        WHEN status = 'aguardando_config' THEN 2 
        ELSE 3 
      END,
      data_liberacao ASC`;

    const [rows] = await db.query(sql, params);
    res.json(aplicarNumeroFormatado(rows));
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

exports.finalizarConfiguracao = async (req, res) => {
    // Recebendo os novos campos sip_usuario e sip_senha
    const { id, protocolo, sip_usuario, sip_senha } = req.body;
    
    try {
        await db.query(
            'UPDATE numeros_voip SET status = "ativo", protocolo_ativacao = ?, sip_usuario = ?, sip_senha = ? WHERE id = ?',
            [protocolo, sip_usuario, sip_senha, id]
        );

        // O histórico agora fica mais completo
        const log = `Ativado. Protocolo: ${protocolo} | SIP: ${sip_usuario}`;
        
        await db.query('INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)', 
            [id, 'ativacao', log]);
        
        res.json({ mensagem: 'Ativado com sucesso!' });
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

exports.alternarManutencao = async (req, res) => {
  const { id, acao, motivo } = req.body;

  try {
    const novoStatus = acao === 'quebrar' ? 'manutencao' : 'ativo';

    await db.query('UPDATE numeros_voip SET status = ? WHERE id = ?', [novoStatus, id]);

    const tipoLog = acao === 'quebrar' ? 'incidente' : 'resolucao';
    await db.query(
      'INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)',
      [id, tipoLog, motivo]
    );

    res.json({ mensagem: 'Status alterado' });
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};

exports.verHistorico = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      'SELECT * FROM historico WHERE numero_id = ? ORDER BY data_evento DESC',
      [id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ erro: error.message });
  }
};
