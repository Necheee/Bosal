const express = require('express');
const router = express.Router();
const { createOrder } = require('../controllers/orderController');
const { protectOptional } = require('../middlewares/authMiddleware');

router.post('/checkout', protectOptional, createOrder);

module.exports = router;
