const express = require('express');
const router = express.Router();
const numeroController = require('../controllers/numeroController');

// Rota para pegar a lista: GET /api/numeros
router.get('/numeros', numeroController.listarNumeros);

// Rota para cadastrar: POST /api/numeros
router.post('/numeros', numeroController.adicionarNumero);

// Rota para vender: PUT /api/numeros/vender
router.put('/numeros/vender', numeroController.venderNumero);

module.exports = router;