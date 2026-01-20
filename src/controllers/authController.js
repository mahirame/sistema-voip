const db = require('../config/db');
const jwt = require('jsonwebtoken');

const SEGREDO = 'inet_segredo_super_secreto_2026';

exports.login = async (req, res) => {
    const { email, senha } = req.body;

    if (!email || !senha) {
        return res.status(400).json({ erro: 'Preencha e-mail e senha!' });
    }

    try {
        // Busca usuário
        const [usuarios] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        const usuario = usuarios[0];

        // Verifica senha
        if (!usuario || usuario.senha !== senha) {
            return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
        }

        // Gera o Token
        const token = jwt.sign(
            { id: usuario.id, nome: usuario.nome, setor: usuario.setor },
            SEGREDO,
            { expiresIn: '8h' }
        );

        // Define o destino
        let destino = '/';
        if (usuario.setor === 'suporte') destino = '/suporte.html';
        if (usuario.setor === 'comercial') destino = '/index.html';
        if (usuario.setor === 'admin') destino = '/index.html';

        res.json({ 
            mensagem: 'Login realizado!', 
            token, 
            destino,
            usuario: { nome: usuario.nome, setor: usuario.setor }
        });

    } catch (error) {
        res.status(500).json({ erro: error.message });
    }
};