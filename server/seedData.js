const mongoose = require('mongoose');
const dotenv = require('dotenv');
const MenuItem = require('./src/models/MenuItem');
const Category = require('./src/models/Category');

dotenv.config();

const menuCategories = ['Rice Dishes', 'Swallow', 'Soups', 'Meat & Poultry', 'Drinks'];

const menuItems = [
  { 
    name: 'Classic Jollof Rice', 
    description: 'Smoky party jollof rice served with fried plantain and your choice of protein.', 
    price: 3500, 
    imageUrl: 'https://images.unsplash.com/photo-1664992837370-137b5145cdb2?q=80&w=800&auto=format&fit=crop', 
    categoryName: 'Rice Dishes', 
    isFeatured: true 
  },
  { 
    name: 'Pounded Yam & Egusi', 
    description: 'Smooth pounded yam served with rich egusi soup and assorted meat.', 
    price: 4500, 
    imageUrl: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?q=80&w=800&auto=format&fit=crop', 
    categoryName: 'Swallow', 
    isFeatured: true 
  },
  { 
    name: 'Spicy Asun', 
    description: 'Grilled goat meat tossed in spicy habanero pepper sauce.', 
    price: 5000, 
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=800&auto=format&fit=crop', 
    categoryName: 'Meat & Poultry', 
    isFeatured: true 
  }
];

mongoose.connect(process.env.MONGODB_URI).then(async () => {
    console.log('Connected to DB. Seeding...');
    await MenuItem.deleteMany();
    await Category.deleteMany();
    
    for (const catName of menuCategories) {
        await Category.create({ name: catName });
    }
    const cats = await Category.find();
    
    for (const item of menuItems) {
        const cat = cats.find(c => c.name === item.categoryName);
        await MenuItem.create({
            name: item.name,
            description: item.description,
            price: item.price,
            imageUrl: item.imageUrl,
            image: item.imageUrl,
            category: cat._id,
            isFeatured: item.isFeatured,
            isAvailable: true
        });
    }
    
    console.log('Database seeded with real items and pictures!');
    process.exit();
}).catch(err => {
    console.error('Seeding error:', err);
    process.exit(1);
});
