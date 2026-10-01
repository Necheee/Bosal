const express = require('express');
const router = express.Router();
const { getRestaurantStatus, updateRestaurantStatus } = require('../controllers/restaurantController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/status', getRestaurantStatus);

router.put('/status', protect, admin, updateRestaurantStatus);

module.exports = router;

