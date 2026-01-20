const express = require('express');
const router = express.Router();
const numeroController = require('../controllers/numeroController');
const authController = require('../controllers/authController');

// --- AUTENTICAÇÃO ---
router.post('/login', authController.login);

// --- COMERCIAL ---
router.get('/numeros', numeroController.listarNumeros);
router.post('/numeros', numeroController.adicionarNumero);
router.put('/numeros/vender', numeroController.venderNumero);

// --- SUPORTE / TÉCNICO ---
router.get('/suporte/fila', numeroController.listarFilaSuporte); // (Legado)
router.get('/suporte/geral', numeroController.buscarGeralSuporte); // Busca NOC
router.put('/suporte/finalizar', numeroController.finalizarConfiguracao); // Ativar
router.put('/suporte/manutencao', numeroController.alternarManutencao); // Quebrar/Consertar

// --- HISTÓRICO ---
router.get('/numeros/:id/historico', numeroController.verHistorico);

module.exports = router;