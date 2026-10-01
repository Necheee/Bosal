const express = require('express');
const router = express.Router();
const { getDeliveryZones, createDeliveryZone, updateDeliveryZone } = require('../controllers/deliveryZoneController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/', getDeliveryZones);

router.post('/', protect, admin, createDeliveryZone);
router.put('/:id', protect, admin, updateDeliveryZone);

module.exports = router;

