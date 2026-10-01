const express = require('express');
const router = express.Router();
const { createOrder, getOrders, updateOrderStatus, getUserOrders } = require('../controllers/orderController');
const { protectOptional, protect, admin } = require('../middlewares/authMiddleware');

router.post('/checkout', protectOptional, createOrder);
router.get('/my-orders', protect, getUserOrders);

router.get('/', protect, admin, getOrders);
router.put('/:id/status', protect, admin, updateOrderStatus);

module.exports = router;


