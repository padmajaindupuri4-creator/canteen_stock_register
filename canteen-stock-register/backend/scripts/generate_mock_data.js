const mysql = require('mysql2/promise');
require('dotenv').config();

async function generateData() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'canteen_stock_db'
    });

    console.log("Generating mock sales data for the last 7 days...");

    const items = [
        { id: 15, name: 'Dosa', baseQty: 30 },
        { id: 16, name: 'Idli', baseQty: 25 },
        { id: 17, name: 'Noodles', baseQty: 20 },
        { id: 20, name: 'Tea', baseQty: 50 }
    ];

    const timeBlocks = ['Breakfast', 'Lunch', 'Evening', 'Dinner'];

    try {
        // Clear old logs to avoid duplicates if re-run
        await connection.query('DELETE FROM sales_log');
        
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateString = date.toISOString().split('T')[0];
            const weekday = date.getDay();

            for (const item of items) {
                // Add some randomness to quantity (±20%)
                const variation = 0.8 + Math.random() * 0.4;
                const quantity = Math.round(item.baseQty * variation);
                
                const timeBlock = timeBlocks[Math.floor(Math.random() * timeBlocks.length)];

                await connection.query(
                    'INSERT INTO sales_log (item_id, quantity, sale_timestamp, weekday, time_block) VALUES (?, ?, ?, ?, ?)',
                    [item.id, quantity, `${dateString} 12:00:00`, weekday, timeBlock]
                );
                
                // Also add to base sales table for general dashboard
                await connection.query(
                    'INSERT INTO sales (item_id, quantity_sold, sale_date) VALUES (?, ?, ?)',
                    [item.id, quantity, `${dateString} 12:00:00`]
                );
            }
        }
        console.log("Mock data generation complete!");
    } catch (error) {
        console.error("Error generating mock data:", error);
    } finally {
        await connection.end();
    }
}

generateData();
