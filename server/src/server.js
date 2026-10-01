require('dotenv').config();
const http = require('http');
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);

// Connect to MongoDB, then start server
connectDB().then(() => {
    server.listen(PORT, () => {
        console.log('Server is running on port ' + PORT);
    });
}).catch((error) => {
    console.error('Failed to connect to database:', error);
    process.exit(1);
});
