const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function reset() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'canteen_stock_db'
    });

    const hash = await bcrypt.hash('admin123', 10);
    await connection.query('UPDATE users SET password_hash = ? WHERE username = "admin"', [hash]);
    console.log('Admin password reset to admin123');
    await connection.end();
}

reset();
