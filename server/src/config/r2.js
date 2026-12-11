const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const multer = require('multer');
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

const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

const fileFilter = (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only JPG, PNG, WEBP, and GIF image files are allowed'), false);
    }
};

let upload;

if (isR2Configured) {
    upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
        fileFilter,
    });
} else {
    // Fallback: Local disk storage when Cloudflare R2 env vars are not set
    const uploadsDir = path.join(__dirname, '../../public/uploads');
    if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, uploadsDir);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
            const ext = path.extname(file.originalname) || '.jpg';
            cb(null, 'dish-' + uniqueSuffix + ext);
        },
    });
    upload = multer({
        storage,
        limits: { fileSize: 5 * 1024 * 1024 },
        fileFilter,
    });
}

const uploadToR2 = async (file) => {
    if (!r2Client) {
        throw new Error('Cloudflare R2 is not configured');
    }

    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '.jpg';
    const key = `bosal_menu/dish-${uniqueSuffix}${ext}`;

    await r2Client.send(
        new PutObjectCommand({
            Bucket: bucketName,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
        })
    );

    return {
        key,
        publicUrl: publicUrl ? `${publicUrl}/${key}` : null,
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
    uploadToR2,
    getFromR2,
    deleteFromR2,
};
