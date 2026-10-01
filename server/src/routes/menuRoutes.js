const express = require('express');
const router = express.Router();
const { getMenuItems, getCategories, getFeaturedDishes } = require('../controllers/menuController');

router.get('/', getMenuItems);
router.get('/categories', getCategories);
router.get('/featured', getFeaturedDishes);

module.exports = router;
