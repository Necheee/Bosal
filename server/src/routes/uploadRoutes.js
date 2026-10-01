const express = require('express');
const router = express.Router();
const { upload } = require('../config/cloudinary');
const { protect, admin } = require('../middlewares/authMiddleware');

router.post('/', protect, admin, upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No image uploaded');
    }
    res.json({
        message: 'Image uploaded successfully',
        imageUrl: req.file.path,
        imageId: req.file.filename
    });
});

module.exports = router;
