const express = require('express');
const router = express.Router();
const { getMenuItems, getCategories, getFeaturedDishes, createCategory, updateCategory, createMenuItem, updateMenuItem, deleteMenuItem } = require('../controllers/menuController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/', getMenuItems);
router.get('/categories', getCategories);
router.get('/featured', getFeaturedDishes);

// Admin routes
router.post('/categories', protect, admin, createCategory);
router.put('/categories/:id', protect, admin, updateCategory);

router.post('/', protect, admin, createMenuItem);
router.put('/:id', protect, admin, updateMenuItem);
router.delete('/:id', protect, admin, deleteMenuItem); // Soft delete

module.exports = router;

