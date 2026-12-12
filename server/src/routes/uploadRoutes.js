const express = require('express');
const router = express.Router();
const { upload, isR2Configured, uploadToR2, saveToLocalDisk, getFromR2 } = require('../config/r2');
const { protect, admin } = require('../middlewares/authMiddleware');

router.post('/', protect, admin, (req, res) => {
    upload.single('image')(req, res, async (err) => {
        if (err) {
            console.error('Image Upload Error:', err);
            return res.status(400).json({
                message: err.message || 'Image upload failed',
            });
        }
        if (!req.file) {
            return res.status(400).json({ message: 'No image file uploaded' });
        }

        try {
            const baseUrl = `${req.protocol}://${req.get('host')}`;

            if (isR2Configured) {
                const { key, publicUrl, size } = await uploadToR2(req.file);
                const imageUrl = publicUrl || `${baseUrl}/api/upload/file/${key}`;

                return res.json({
                    message: 'Image compressed and uploaded successfully to Cloudflare R2',
                    imageUrl,
                    imageId: key,
                    size,
                });
            }

            // Local disk fallback (also compressed via sharp)
            const { filename, size } = await saveToLocalDisk(req.file);
            const imageUrl = `${baseUrl}/uploads/${filename}`;
            return res.json({
                message: 'Image compressed and uploaded successfully',
                imageUrl,
                imageId: filename,
                size,
            });
        } catch (uploadErr) {
            console.error('Cloudflare R2 Upload Error:', uploadErr);
            return res.status(500).json({
                message: uploadErr.message || 'Image upload to Cloudflare R2 failed',
            });
        }
    });
});

// Stream image from R2 when no public R2 domain/r2.dev URL is configured
const serveR2Image = async (req, res) => {
    if (!isR2Configured) {
        return res.status(404).json({ message: 'Cloudflare R2 is not configured' });
    }

    const key = req.params.folder
        ? `${req.params.folder}/${req.params.filename}`
        : req.params.filename;

    try {
        const data = await getFromR2(key);
        if (data.ContentType) {
            res.setHeader('Content-Type', data.ContentType);
        }
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        data.Body.pipe(res);
    } catch (error) {
        if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
            return res.status(404).json({ message: 'Image not found' });
        }
        console.error('Cloudflare R2 Fetch Error:', error);
        return res.status(500).json({ message: 'Failed to retrieve image' });
    }
};

router.get('/file/:folder/:filename', serveR2Image);
router.get('/file/:filename', serveR2Image);

module.exports = router;
