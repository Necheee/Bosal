const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    imageUrl: { type: String },
    image: { type: String },
    imageId: { type: String }, // For Cloudflare R2 object key
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false }
}, { timestamps: true });

menuItemSchema.pre('save', function() {
    if (this.imageUrl && !this.image) {
        this.image = this.imageUrl;
    } else if (this.image && !this.imageUrl) {
        this.imageUrl = this.image;
    }
});

module.exports = mongoose.model('MenuItem', menuItemSchema);
