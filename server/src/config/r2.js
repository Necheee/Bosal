const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const accountId = process.env.CLOUDFARE_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID;
const accessKeyId = process.env.CLOUDFARE_ACCESS_KEY_ID || process.env.CLOUDFLARE_ACCESS_KEY_ID;
const secretAccessKey = process.env.CLOUDFARE_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_SECRET_ACCESS_KEY;
const bucketName = process.env.CLOUDFARE_BUCKET_NAME || process.env.CLOUDFLARE_BUCKET_NAME;
const publicUrl = (process.env.CLOUDFARE_PUBLIC_URL || process.env.CLOUDFLARE_PUBLIC_URL || '').replace(/\/+$/, '');

const isR2Configured = Boolean(accountId && accessKeyId && secretAccessKey && bucketName);

const r2Client = isR2Configured
    ? new S3Client({
          region: 'auto',
          endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
          credentials: {
              accessKeyId,
              secretAccessKey,
          },
          requestChecksumCalculation: 'WHEN_REQUIRED',
          responseChecksumValidation: 'WHEN_REQUIRED',
      })
    : null;

const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const fileFilter = (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only image files (JPG, PNG, WEBP, GIF, AVIF) are allowed'), false);
    }
};

// Always use memoryStorage with a generous 30MB incoming limit so large photos
// can be automatically compressed down below 5MB before saving to R2 or disk.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 30 * 1024 * 1024 }, // 30MB raw input limit
    fileFilter,
});

const TARGET_MAX_BYTES = 4.5 * 1024 * 1024; // Keep final compressed output well under 5MB

const compressImage = async (buffer) => {
    let quality = 82;
    let maxDimension = 1600;
    let compressed = await sharp(buffer)
        .rotate() // Respect EXIF orientation from phone cameras
        .resize({ width: maxDimension, height: maxDimension, fit: 'inside', withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();

    // If still above target size, progressively reduce quality and dimensions
    while (compressed.length > TARGET_MAX_BYTES && quality > 30) {
        quality -= 15;
        maxDimension = Math.max(800, maxDimension - 250);
        compressed = await sharp(buffer)
            .rotate()
            .resize({ width: maxDimension, height: maxDimension, fit: 'inside', withoutEnlargement: true })
            .webp({ quality })
            .toBuffer();
    }

    return {
        buffer: compressed,
        mimetype: 'image/webp',
        ext: '.webp',
    };
};

const uploadToR2 = async (file) => {
    if (!r2Client) {
        throw new Error('Cloudflare R2 is not configured');
    }

    const { buffer, mimetype, ext } = await compressImage(file.buffer);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const key = `bosal_menu/dish-${uniqueSuffix}${ext}`;

    await r2Client.send(
        new PutObjectCommand({
            Bucket: bucketName,
            Key: key,
            Body: buffer,
            ContentType: mimetype,
        })
    );

    return {
        key,
        size: buffer.length,
        publicUrl: publicUrl ? `${publicUrl}/${key}` : null,
    };
};

const saveToLocalDisk = async (file) => {
    const uploadsDir = path.join(__dirname, '../../public/uploads');
    if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const { buffer, ext } = await compressImage(file.buffer);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const filename = `dish-${uniqueSuffix}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);

    return {
        filename,
        size: buffer.length,
    };
};

const getFromR2 = async (key) => {
    if (!r2Client) {
        throw new Error('Cloudflare R2 is not configured');
    }

    return r2Client.send(
        new GetObjectCommand({
            Bucket: bucketName,
            Key: key,
        })
    );
};

const deleteFromR2 = async (key) => {
    if (!r2Client) {
        throw new Error('Cloudflare R2 is not configured');
    }

    return r2Client.send(
        new DeleteObjectCommand({
            Bucket: bucketName,
            Key: key,
        })
    );
};

module.exports = {
    r2Client,
    upload,
    isR2Configured,
    compressImage,
    uploadToR2,
    saveToLocalDisk,
    getFromR2,
    deleteFromR2,
};
