const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');

router.use(verifyToken);

// GET /api/analytics/dashboard
// Both Admin and Staff can view standard analytics
router.get('/dashboard', async (req, res) => {
    try {
        // 1. Total Shelfs (Total Products in Stock)
        const [[{ total_items }]] = await pool.query('SELECT COUNT(*) as total_items FROM stock');

        // 2. Units Sold & Total Revenue/Profit (Real calculation based on unit price and cost)
        const [[sales_data]] = await pool.query(`
            SELECT 
                COALESCE(SUM(s.quantity_sold), 0) as units_sold,
                COALESCE(SUM(s.quantity_sold * i.price), 0) as total_revenue,
                COALESCE(SUM(s.quantity_sold * (i.price - i.cost_price)), 0) as total_profit
            FROM sales s
            JOIN stock i ON s.item_id = i.item_id
        `);

        // 3. New Orders (Low Stock Actionable Items)
        const [[{ new_orders }]] = await pool.query('SELECT COUNT(*) as new_orders FROM stock WHERE quantity < 10');

        // 4. Inventory Stock Distribution (Out, Low, In)
        const [[{ out_stock }]] = await pool.query('SELECT COUNT(*) as out_stock FROM stock WHERE quantity <= 0');
        const [[{ low_stock }]] = await pool.query('SELECT COUNT(*) as low_stock FROM stock WHERE quantity > 0 AND quantity <= 10');
        const [[{ in_stock }]] = await pool.query('SELECT COUNT(*) as in_stock FROM stock WHERE quantity > 10');

        // 5. Top Selling Products (Finished Products ONLY)
        const [top_items] = await pool.query(`
            SELECT i.item_name, SUM(s.quantity_sold) as total_sold
            FROM sales s
            JOIN stock i ON s.item_id = i.item_id
            WHERE i.category = 'FINISHED_PRODUCT'
            GROUP BY i.item_name
            ORDER BY total_sold DESC
            LIMIT 7
        `);

        // 6. Detailed Low Stock List (Optional, for other views if needed, keeping for compatibility)
        const [low_stock_list] = await pool.query('SELECT * FROM stock WHERE quantity < 10 LIMIT 5');

        // 7. Category Distribution (Exclude Raw Materials from dominance check if needed, but keeping for Pie Chart)
        const [category_distribution] = await pool.query('SELECT category, COUNT(*) as count FROM stock GROUP BY category');
        
        // Final dominant category (Filter out raw materials for practical insight)
        const [dom_cat_result] = await pool.query('SELECT category as dominant_cat FROM stock WHERE category != "RAW_MATERIAL" GROUP BY category ORDER BY COUNT(*) DESC LIMIT 1');
        const dominant_cat = dom_cat_result.length > 0 ? dom_cat_result[0].dominant_cat : 'N/A';

        res.json({
            total_items: total_items || 0,
            units_sold: sales_data.units_sold || 0,
            total_revenue: sales_data.total_revenue || 0,
            total_profit: sales_data.total_profit || 0,
            new_orders: new_orders || 0,
            inventory_status: { out: out_stock || 0, low: low_stock || 0, in: in_stock || 0 },
            top_items: top_items || [],
            low_stock_list: low_stock_list || [],
            category_distribution: category_distribution || [],
            dominant_category: dominant_cat
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /api/analytics/predictions
// AI-Based Smart Demand Prediction (Adaptive Weighted Model)
// GET /api/analytics/daily-stats
router.get('/daily-stats', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT 
                DATE(sl.sale_timestamp) as date,
                COUNT(*) as sales_count,
                SUM(sl.quantity) as units_sold,
                SUM(sl.quantity * i.price) as revenue
            FROM sales_log sl
            JOIN stock i ON sl.item_id = i.item_id
            WHERE sl.sale_timestamp >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)
            GROUP BY DATE(sl.sale_timestamp)
            ORDER BY DATE(sl.sale_timestamp) ASC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Define PredictionEngine globally so other routes can use it
const PredictionEngine = require('../utils/prediction');

router.get(['/predictions', '/get-predictions'], async (req, res) => {
    try {
        // Get all items that are typically sold (Finished products)
        const [items] = await pool.query('SELECT item_id, item_name, category FROM stock WHERE category = "FINISHED_PRODUCT"');
        
        const weights = await PredictionEngine.getWeights();
        
        const predictions = await Promise.all(items.map(async item => {
            const predictedQty = await PredictionEngine.predictDemand(item.item_id);
            const ingredientDemand = await PredictionEngine.predictIngredientDemand(item.item_id);
            
            // Determine demand level and trend for UI
            let demandLevel = 'Low';
            if (predictedQty > 50) demandLevel = 'High';
            else if (predictedQty > 20) demandLevel = 'Medium';

            return {
                item_id: item.item_id,
                item_name: item.item_name,
                predicted_qty: predictedQty,
                predicted_demand: demandLevel,
                ingredients: ingredientDemand
            };
        }));

        res.json({
            predictions,
            weights
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

router.get('/prep-schedule', async (req, res) => {
    try {
        const schedule = await PredictionEngine.getPrepSchedule(pool);
        res.json(schedule);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
