const express = require('express');
const router = express.Router();
const { getRestaurantStatus, updateRestaurantStatus, sendTestEmail } = require('../controllers/restaurantController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/status', getRestaurantStatus);
router.put('/status', protect, admin, updateRestaurantStatus);
router.post('/test-email', protect, admin, sendTestEmail);

module.exports = router;
