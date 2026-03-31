const axios = require('axios');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function verify() {
    try {
        // 1. Login
        const loginRes = await axios.post('http://localhost:5000/api/auth/login', {
            username: 'admin',
            password: 'admin123'
        });
        const token = loginRes.data.token;
        console.log('Logged in successfully');

        // 2. Check initial stock
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'canteen_stock_db'
        });
        const [initialStock] = await connection.query('SELECT quantity FROM stock WHERE item_id = 1');
        const qtyBefore = parseFloat(initialStock[0].quantity);
        console.log(`Rice quantity before sale: ${qtyBefore}`);

        // 3. Record a sale for 5 units of Rice
        await axios.post('http://localhost:5000/api/sales', 
            { item_id: 1, quantity_sold: 5 },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        console.log('Recorded sale for 5 units of Rice');

        // 4. Verify stock decreased
        const [afterStock] = await connection.query('SELECT quantity FROM stock WHERE item_id = 1');
        const qtyAfter = parseFloat(afterStock[0].quantity);
        console.log(`Rice quantity after sale: ${qtyAfter}`);

        if (qtyAfter === qtyBefore - 5) {
            console.log('SUCCESS: Stock correctly decreased by 5!');
        } else {
            console.error(`FAILURE: Expected ${qtyBefore - 5}, but got ${qtyAfter}`);
        }

        await connection.end();
    } catch (error) {
        console.error('Verification failed:', error.response ? error.response.data : error.message);
    }
}

verify();
