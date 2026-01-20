const express = require('express');
const cors = require('cors');
const path = require('path');
// AQUI ESTÁ O SEGREDO: Importando as rotas que criamos
const apiRoutes = require('./src/routes/api'); 

const app = express();
const PORT = process.env.PORT || 3000;

// Configurações
app.use(cors());
app.use(express.json()); // Importante para ler o JSON que vem do formulário
app.use(express.static(path.join(__dirname, 'public')));

// Rota de Teste (para garantir que o banco funciona)
// Mantive essa para você não perder o teste verde
const db = require('./src/config/db');
app.get('/api/status', async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ banco: 'Conectado!' });
    } catch (e) {
        res.status(500).json({ erro: e.message });
    }
});

// USANDO AS NOVAS ROTAS
// Tudo que chegar em /api/... vai para o arquivo api.js
app.use('/api', apiRoutes);

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor rodando em: http://localhost:${PORT}`);
});