require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('./src/models/Category');
const MenuItem = require('./src/models/MenuItem');
const DeliveryZone = require('./src/models/DeliveryZone');
const RestaurantSettings = require('./src/models/RestaurantSettings');
const { createOrder } = require('./src/controllers/orderController');

const seedAndTest = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to DB');

        await Category.deleteMany();
        await MenuItem.deleteMany();
        await DeliveryZone.deleteMany();
        await RestaurantSettings.deleteMany();

        const cat1 = await Category.create({ name: 'Rice Dishes', description: 'Delicious rice meals' });
        const cat2 = await Category.create({ name: 'Soups & Swallow', description: 'Traditional soups' });

        const item1 = await MenuItem.create({ name: 'Smoky Party Jollof', price: 3500, category: cat1._id, isAvailable: true });
        const item2 = await MenuItem.create({ name: 'Egusi Soup & Pounded Yam', price: 4500, category: cat2._id, isAvailable: true });

        const zone = await DeliveryZone.create({ name: 'Lekki Phase 1', fee: 2000, isActive: true });

        await RestaurantSettings.create({ isOpen: true, isAcceptingOrders: true });

        console.log('\n--- DATABASE SUCCESSFULLY SEEDED ---');
        console.log('- ' + item1.name + ': N' + item1.price);
        console.log('- ' + item2.name + ': N' + item2.price);
        console.log('Active Delivery Zone: ' + zone.name + ' (Fee: N' + zone.fee + ')\n');

        console.log('--- SIMULATING CHECKOUT (Guest) ---');
        console.log('Frontend sends: 2x Jollof, 1x Egusi, Delivery to Lekki Phase 1');
        
        const cart = [
            { menuItem: item1._id, quantity: 2 },
            { menuItem: item2._id, quantity: 1 }
        ];
        
        const req = {
            body: {
                items: cart,
                fulfilmentMethod: 'delivery',
                deliveryInfo: { zone: zone._id, address: '123 Fake St' },
                guestInfo: { name: 'Test User', phone: '08012345678' }
            }
        };
        
        const res = {
            status: function(code) { this.statusCode = code; return this; },
            json: function(data) { 
                console.log('\n? ORDER CREATED SUCCESSFULLY!'); 
                console.log('Order ID: ' + data.orderId);
                console.log('Server Subtotal (2x3500 + 1x4500): N' + data.subtotal);
                console.log('Server Delivery Fee: N' + data.deliveryFee);
                console.log('True Total: N' + data.total);
                console.log('Payment Status: ' + data.paymentStatus);
            }
        };
        const next = (err) => console.error('Error:', err);

        await createOrder(req, res, next);
        
        setTimeout(() => process.exit(0), 1000);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};
seedAndTest();
