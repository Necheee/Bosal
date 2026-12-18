const express = require('express');
const router = express.Router();
const {
    createOrder,
    getPaymentConfig,
    verifyOrderPayment,
    retryOrderPayment,
    trackOrder,
    trackOrdersByPhone,
    getOrders,
    updateOrderStatus,
    getUserOrders,
    getAdminCustomers,
    sendCustomerEmail,
} = require('../controllers/orderController');
const { protectOptional, protect, admin } = require('../middlewares/authMiddleware');

router.get('/payment-config', getPaymentConfig);
router.post('/checkout', protectOptional, createOrder);
router.get('/verify/:reference', verifyOrderPayment);
router.post('/:orderId/retry-payment', retryOrderPayment);
router.get('/track/:orderId', trackOrder);
router.get('/track-phone/:phone', trackOrdersByPhone);
router.get('/my-orders', protect, getUserOrders);

router.get('/customers', protect, admin, getAdminCustomers);
router.post('/customers/email', protect, admin, sendCustomerEmail);

router.get('/', protect, admin, getOrders);
router.put('/:id/status', protect, admin, updateOrderStatus);

module.exports = router;
