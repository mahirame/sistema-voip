const express = require('express');
const router = express.Router();
const numeroController = require('../controllers/numeroController');
const authController = require('../controllers/authController');
router.post('/login', authController.login);
// ----------------------------------

router.get('/numeros', numeroController.listarNumeros);
router.post('/numeros', numeroController.adicionarNumero);
// Rota para pegar a lista: GET /api/numeros
router.get('/numeros', numeroController.listarNumeros);

// Rota para cadastrar: POST /api/numeros
router.post('/numeros', numeroController.adicionarNumero);

// Rota para vender: PUT /api/numeros/vender
router.put('/numeros/vender', numeroController.venderNumero);

// Rotas do SUPORTE
router.get('/suporte/fila', numeroController.listarFilaSuporte);
router.put('/suporte/finalizar', numeroController.finalizarConfiguracao);

module.exports = router;