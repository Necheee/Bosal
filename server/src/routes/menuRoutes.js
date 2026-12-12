const express = require('express');
const router = express.Router();
const {
    getMenuItems,
    getAllAdminMenuItems,
    getCategories,
    getFeaturedDishes,
    createCategory,
    updateCategory,
    createMenuItem,
    updateMenuItem,
    toggleArchiveMenuItem,
    deleteMenuItem,
} = require('../controllers/menuController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/', getMenuItems);
router.get('/categories', getCategories);
router.get('/featured', getFeaturedDishes);

// Admin routes
router.get('/admin', protect, admin, getAllAdminMenuItems);
router.post('/categories', protect, admin, createCategory);
router.put('/categories/:id', protect, admin, updateCategory);

router.post('/', protect, admin, createMenuItem);
router.put('/:id', protect, admin, updateMenuItem);
router.patch('/:id/archive', protect, admin, toggleArchiveMenuItem);
router.delete('/:id', protect, admin, deleteMenuItem);

module.exports = router;
