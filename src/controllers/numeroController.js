const db = require('../config/db');

// 1. Listar todos os números (Para o dashboard)
exports.listarNumeros = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM numeros_voip ORDER BY id DESC');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

// 2. Adicionar novos números (Função do Comercial)
exports.adicionarNumero = async (req, res) => {
    const { numero } = req.body;
    
    // Validação simples
    if (!numero) {
        return res.status(400).json({ erro: 'O número é obrigatório!' });
    }

    try {
        // O status padrão já é 'disponivel' no banco
        const sql = 'INSERT INTO numeros_voip (numero) VALUES (?)';
        await db.query(sql, [numero]);
        
        res.status(201).json({ mensagem: 'Número cadastrado com sucesso!' });
    } catch (error) {
        // Código 1062 é erro de duplicidade no MySQL
        if (error.errno === 1062) {
            return res.status(400).json({ erro: 'Este número já existe no sistema.' });
        }
        res.status(500).json({ erro: error.message });
    }
};

// 3. Realizar Venda (Muda status para 'aguardando_config')
exports.venderNumero = async (req, res) => {
    const { id, ixc_cliente, ixc_contrato } = req.body;

    if (!id || !ixc_cliente || !ixc_contrato) {
        return res.status(400).json({ erro: 'Informe o ID do Cliente e Contrato!' });
    }

    try {
        const sql = `
            UPDATE numeros_voip 
            SET status = 'aguardando_config', 
                ixc_cliente_id = ?, 
                ixc_contrato_id = ?, 
                data_venda = NOW()
            WHERE id = ? AND status = 'disponivel'
        `;
        
        const [result] = await db.query(sql, [ixc_cliente, ixc_contrato, id]);

        if (result.affectedRows === 0) {
            return res.status(400).json({ erro: 'Número não disponível ou não encontrado.' });
        }

        res.json({ mensagem: 'Venda registrada! Enviado para o suporte.' });
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

// 4. SUPORTE: Listar apenas o que precisa ser configurado
exports.listarFilaSuporte = async (req, res) => {
    try {
        const sql = `
            SELECT * FROM numeros_voip 
            WHERE status = 'aguardando_config' 
            ORDER BY data_venda ASC
        `;
        const [rows] = await db.query(sql);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};

// 5. SUPORTE: Finalizar Configuração
exports.finalizarConfiguracao = async (req, res) => {
    const { id, protocolo, tecnico_id } = req.body; // Vamos pedir o protocolo de teste

    if (!id || !protocolo) {
        return res.status(400).json({ erro: 'Informe o ID e o Protocolo de Teste!' });
    }

    try {
        const sql = `
            UPDATE numeros_voip 
            SET status = 'configurado', 
                protocolo_teste = ?, 
                tecnico_id = ?,
                data_ativacao = NOW()
            WHERE id = ?
        `;
        
        // tecnico_id padrão 1 (Admin) se não vier nada, só pra testar
        await db.query(sql, [protocolo, tecnico_id || 1, id]);
        
        res.json({ mensagem: 'Linha ativada com sucesso!' });
    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};