const express = require('express');
const router = express.Router();
const { getDeliveryZones } = require('../controllers/deliveryZoneController');

router.get('/', getDeliveryZones);

module.exports = router;
