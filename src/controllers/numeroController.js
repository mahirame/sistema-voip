const db = require('../config/db');

// --- COMERCIAL ---

exports.listarNumeros = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM numeros_voip');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

exports.adicionarNumero = async (req, res) => {
    // REMOVIDO: cidade
    const { numero } = req.body; 
    try {
        await db.query('INSERT INTO numeros_voip (numero) VALUES (?)', [numero]);
        res.status(201).json({ mensagem: 'Criado!' });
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

        // Histórico detalhado
        const msgHist = tipo === 'novo' 
            ? `Venda (Número Novo) p/ Cliente ${cliente_id}` 
            : `Portabilidade agendada para ${data_liberacao}. Cliente ${cliente_id}`;

        await db.query('INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)', 
            [id, 'venda', msgHist]);

        res.json({ mensagem: 'Venda registrada!' });
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

// --- TÉCNICO / SUPORTE (Mantido igual, apenas para garantir o arquivo completo) ---
exports.listarFilaSuporte = async (req, res) => {
    try { const [rows] = await db.query('SELECT * FROM numeros_voip WHERE status = "aguardando_config"'); res.json(rows); } catch (error) { res.status(500).json({ erro: error.message }); }
};

exports.buscarGeralSuporte = async (req, res) => {
    const { termo } = req.query;
    try {
        let sql = `SELECT * FROM numeros_voip`;
        let params = [];
        if (termo) {
            sql += ` WHERE numero LIKE ? OR ixc_cliente_id LIKE ?`;
            params = [`%${termo}%`, `%${termo}%`];
        }
        sql += ` ORDER BY CASE WHEN status = 'manutencao' THEN 1 WHEN status = 'aguardando_config' THEN 2 ELSE 3 END, data_liberacao ASC`; // Ordena por data também
        const [rows] = await db.query(sql, params);
        res.json(rows);
    } catch (error) { res.status(500).json({ erro: error.message }); }
};

exports.finalizarConfiguracao = async (req, res) => {
    const { id, protocolo } = req.body;
    try {
        await db.query('UPDATE numeros_voip SET status = "ativo", protocolo_ativacao = ? WHERE id = ?', [protocolo, id]);
        await db.query('INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)', [id, 'ativacao', `Ativado. Protocolo: ${protocolo}`]);
        res.json({ mensagem: 'Ativado!' });
    } catch (error) { res.status(500).json({ erro: error.message }); }
};

exports.alternarManutencao = async (req, res) => {
    const { id, acao, motivo } = req.body;
    try {
        let novoStatus = acao === 'quebrar' ? 'manutencao' : 'ativo';
        await db.query('UPDATE numeros_voip SET status = ? WHERE id = ?', [novoStatus, id]);
        const tipoLog = acao === 'quebrar' ? 'incidente' : 'resolucao';
        await db.query('INSERT INTO historico (numero_id, acao, detalhes) VALUES (?, ?, ?)', [id, tipoLog, motivo]);
        res.json({ mensagem: `Status alterado` });
    } catch (error) { res.status(500).json({ erro: error.message }); }
};

exports.verHistorico = async (req, res) => {
    try { const { id } = req.params; const [rows] = await db.query('SELECT * FROM historico WHERE numero_id = ? ORDER BY data_evento DESC', [id]); res.json(rows); } catch (error) { res.status(500).json({ erro: error.message }); }
};