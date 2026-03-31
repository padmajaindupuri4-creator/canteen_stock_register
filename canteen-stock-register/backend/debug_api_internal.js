const mysql = require('mysql2/promise');
require('dotenv').config({ path: './backend/.env' });
const jwt = require('jsonwebtoken');

(async () => {
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        console.log("--- DB CHECK ---");
        const [rows] = await pool.query('SELECT COUNT(*) as count FROM stock');
        console.log("Stock count:", rows[0].count);

        const [sales] = await pool.query('SELECT COUNT(*) as count FROM sales');
        console.log("Sales count:", sales[0].count);

        console.log("\n--- TOKEN CHECK ---");
        const token = jwt.sign(
            { id: 1, username: 'admin', role: 'Admin' },
            process.env.JWT_SECRET || 'supersecretjwtkey_change_me_in_production',
            { expiresIn: '1h' }
        );
        console.log("Generated token for admin:", token.substring(0, 15) + "...");

        console.log("\n--- COMPONENT CHECK ---");
        const fs = require('fs');
        const analyticsPath = './backend/routes/analytics.js';
        if (fs.existsSync(analyticsPath)) {
            const content = fs.readFileSync(analyticsPath, 'utf8');
            console.log("Analytics file size:", content.length);
            console.log("Contains /daily-stats:", content.includes('/daily-stats'));
        } else {
            console.log("Analytics file NOT FOUND at", analyticsPath);
        }

    } catch (err) {
        console.error("ERROR:", err.message);
    } finally {
        process.exit(0);
    }
})();
