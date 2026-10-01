const express = require('express');
const router = express.Router();
const { getRestaurantStatus } = require('../controllers/restaurantController');

router.get('/status', getRestaurantStatus);

module.exports = router;
