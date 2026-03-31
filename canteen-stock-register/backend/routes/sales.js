const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');
const logActivity = require('../utils/logger');
const socketUtil = require('../utils/socket');
const { processSalePredictionLoop } = require('../services/predictionService');

router.use(verifyToken);
// Only Admins can record sales
router.use(verifyAdmin);

// POST /api/sales
router.post('/', async (req, res) => {
    const connection = await pool.getConnection(); // Use transaction to ensure data integrity
    try {
        await connection.beginTransaction();
        console.log('--- Starting Sale Transaction ---');

        let { item_id, quantity_sold } = req.body;
        
        // Convert to numbers explicitly
        item_id = parseInt(item_id);
        quantity_sold = parseFloat(quantity_sold);

        console.log(`Processing sale: item_id=${item_id}, quantity_sold=${quantity_sold}`);

        if (!item_id || isNaN(quantity_sold) || quantity_sold <= 0) {
            console.warn('Invalid sale data received:', req.body);
            return res.status(400).json({ message: 'Valid item_id and quantity_sold are required' });
        }

        // 1. Get the item sold
        const [items] = await connection.query('SELECT * FROM stock WHERE item_id = ?', [item_id]);
        if (items.length === 0) {
            console.error(`Item with ID ${item_id} not found in stock`);
            throw new Error('Item not found');
        }
        const item = items[0];
        console.log(`Found item: ${item.item_name}, current qty: ${item.quantity}`);

        // 2. Record the sale in legacy `sales` and new `sales_log`
        await connection.query(
            'INSERT INTO sales (item_id, quantity_sold) VALUES (?, ?)',
            [item_id, quantity_sold]
        );
        
        let timeBlock = 'Other';
        const hour = new Date().getHours();
        if (hour >= 6 && hour < 11) timeBlock = 'Breakfast';
        else if (hour >= 11 && hour < 15) timeBlock = 'Lunch';
        else if (hour >= 15 && hour < 18) timeBlock = 'Evening';
        else if (hour >= 18 && hour < 23) timeBlock = 'Dinner';

        await connection.query(
            'INSERT INTO sales_log (item_id, quantity, weekday, time_block) VALUES (?, ?, ?, ?)',
            [item_id, quantity_sold, new Date().getDay(), timeBlock]
        );
        console.log('Inserted sale record into sales and sales_log');

        // 3. Subtract the main item stock
        const [updateResult] = await connection.query(
            'UPDATE stock SET quantity = quantity - ? WHERE item_id = ?',
            [quantity_sold, item_id]
        );
        console.log(`Updated main stock. Rows affected: ${updateResult.affectedRows}`);

        // 4. Handle Raw Material Subtraction (Using RECIPES table)
        const [recipes] = await connection.query(
            'SELECT ingredient_id, quantity_required FROM recipes WHERE food_item_id = ?',
            [item_id]
        );

        if (recipes.length > 0) {
            console.log(`Found ${recipes.length} raw material dependencies in RECIPES`);
            for (let recipe of recipes) {
                const totalRequired = recipe.quantity_required * quantity_sold;
                const [rmUpdate] = await connection.query(
                    'UPDATE stock SET quantity = quantity - ? WHERE item_id = ?',
                    [totalRequired, recipe.ingredient_id]
                );
                console.log(`Updated raw material ID ${recipe.ingredient_id}. Rows affected: ${rmUpdate.affectedRows}`);
            }
        }

        // 5. Run Continuous Loop (Weight History, Predict Demand, Suggestions)
        await processSalePredictionLoop(item_id, quantity_sold, connection);

        await connection.commit();
        console.log('Transaction committed successfully');

        await logActivity(req.user.id, 'Record Sale', `Sold ${quantity_sold} of ${item.item_name}`);
        socketUtil.broadcast(socketUtil.EventTypes.SALE_RECORDED, { action: 'sale', item: item.item_name, quantity: quantity_sold });

        return res.status(201).json({ message: 'Sale recorded and stock updated successfully' });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Sale transaction error:', error);
        return res.status(500).json({ message: error.message || 'Internal server error' });
    } finally {
        if (connection) connection.release();
    }
});

// GET /api/sales
// Admin can view all sales
router.get('/', async (req, res) => {
    try {
        const query = `
            SELECT s.sale_id, s.quantity_sold, s.sale_date, i.item_name, i.category
            FROM sales s
            JOIN stock i ON s.item_id = i.item_id
            ORDER BY s.sale_date DESC
            LIMIT 100
        `;
        const [rows] = await pool.query(query);
        return res.json(rows);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;
