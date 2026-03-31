const pool = require('../config/db');

/**
 * Prediction Engine 5.0 — THE EXPERT SYSTEM (Patent-Grade)
 * Autonomous Shortage Auditing, Feedback Learning, & Self-Healing Reconciliation.
 */
class PredictionEngine {
    /**
     * Get the current prediction weights from the database
     */
    static async getWeights() {
        try {
            const [weights] = await pool.query('SELECT * FROM prediction_weights ORDER BY item_id DESC LIMIT 1');
            return weights[0] || { w1_recent: 0.5, w2_same_day: 0.3, w3_overall: 0.2 };
        } catch (error) {
            console.error("Error getting weights:", error);
            return { w1_recent: 0.5, w2_same_day: 0.3, w3_overall: 0.2 };
        }
    }

    /**
     * Predict raw material demand based on the predicted finished product demand
     */
    static async predictIngredientDemand(itemId) {
        try {
            const predictedFoodQty = await this.predictDemand(itemId);
            const [ingredients] = await pool.query(
                `SELECT s.item_name, r.quantity_required, s.unit 
                 FROM recipes r 
                 JOIN stock s ON r.ingredient_id = s.item_id 
                 WHERE r.food_item_id = ?`, 
                [itemId]
            );

            return ingredients.map(ing => ({
                name: ing.item_name,
                qty: parseFloat((ing.quantity_required * predictedFoodQty).toFixed(2)),
                unit: ing.unit || 'units'
            }));
        } catch (error) {
            console.error("Error predicting ingredient demand:", error);
            return [];
        }
    }

    /**
     * Predict demand based on weighted historical averages
     */
    static async predictDemand(itemId) {
        try {
            const [weights] = await pool.query('SELECT * FROM prediction_weights WHERE item_id = ? OR item_id IS NULL ORDER BY item_id DESC LIMIT 1', [itemId]);
            const w = weights[0] || { w1_recent: 0.5, w2_same_day: 0.3, w3_overall: 0.2 };

            const [[recent]] = await pool.query('SELECT AVG(quantity_sold) as avg FROM sales WHERE item_id = ? AND sale_date > NOW() - INTERVAL 3 DAY', [itemId]);
            const [[sameDay]] = await pool.query('SELECT AVG(quantity_sold) as avg FROM sales WHERE item_id = ? AND DAYOFWEEK(sale_date) = DAYOFWEEK(NOW())', [itemId]);
            const [[overall]] = await pool.query('SELECT AVG(quantity_sold) as avg FROM sales WHERE item_id = ?', [itemId]);

            const prediction = (
                (recent.avg || 0) * w.w1_recent +
                (sameDay.avg || 0) * w.w2_same_day +
                (overall.avg || 0) * w.w3_overall
            );

            return Math.ceil(prediction) || 5;
        } catch (error) {
            console.error("Prediction error:", error);
            return 10;
        }
    }

    /**
     * ADAPTIVE LEARNING: Adjust weights based on actual sales performance
     */
    static async adaptWeights(itemId, actualSold) {
        try {
            const predicted = await this.predictDemand(itemId);
            const error = Math.abs(predicted - actualSold);
            let adjustment = error > 5 ? 0.05 : 0.01;
            
            if (actualSold > predicted) {
                await pool.query('UPDATE prediction_weights SET w1_recent = w1_recent + ? WHERE item_id = ? OR item_id IS NULL', [adjustment, itemId]);
            } else {
                await pool.query('UPDATE prediction_weights SET w3_overall = w3_overall + ? WHERE item_id = ? OR item_id IS NULL', [adjustment, itemId]);
            }

            await pool.query(`
                UPDATE prediction_weights 
                SET w1_recent = w1_recent/(w1_recent+w2_same_day+w3_overall),
                    w2_same_day = w2_same_day/(w1_recent+w2_same_day+w3_overall),
                    w3_overall = w3_overall/(w1_recent+w2_same_day+w3_overall)
                WHERE item_id = ? OR item_id IS NULL`, [itemId]);
        } catch (e) { console.error(e); }
    }

    /**
     * SELF-LEARNING RECONCILIATION (Manager 7.0)
     * Calibrate the consumption model AND update core recipe weights based on manual audit.
     */
    static async reconcile(connection, itemId, manualStock) {
        try {
            const [[current]] = await connection.query('SELECT quantity, consumption_error_factor FROM stock WHERE item_id = ?', [itemId]);
            if (!current) return null;

            const predictedStock = current.quantity;
            const delta = manualStock - predictedStock;
            
            // 1. DYNAMIC CALIBRATION (Short term factor)
            const adjustmentRate = 0.05;
            let newFactor = parseFloat(current.consumption_error_factor || 1.0);
            
            if (delta > 0.1) newFactor = Math.max(0.5, newFactor - adjustmentRate);
            else if (delta < -0.1) newFactor = Math.min(2.0, newFactor + adjustmentRate);

            // 2. AUTONOMOUS WEIGHT LEARNING (Manager 7.0)
            // If delta is huge (>10%), we permanently adjust the recipe weight instead of just the factor.
            const errorPercent = Math.abs(delta / (manualStock || 1));
            let learningMsg = "";

            if (errorPercent > 0.10) { 
                // Find recipes where this item is an ingredient
                const [usageInRecipes] = await connection.query('SELECT food_item_id, quantity_required FROM recipes WHERE ingredient_id = ?', [itemId]);
                
                for (let r of usageInRecipes) {
                    // Slight permanent shift in recipe weight (3% learning rate)
                    const shift = delta > 0 ? -0.03 : 0.03; 
                    const newWeight = r.quantity_required * (1 + shift);
                    await connection.query('UPDATE recipes SET quantity_required = ? WHERE food_item_id = ? AND ingredient_id = ?', [newWeight, r.food_item_id, itemId]);
                    learningMsg = ` | Self-Learning: Adjusted ${itemId} recipe weight for ${r.food_item_id} by ${(shift * 100).toFixed(1)}%.`;
                }
            }

            await connection.query(
                'UPDATE stock SET quantity = ?, consumption_error_factor = ?, last_reconciliation_at = NOW() WHERE item_id = ?',
                [manualStock, newFactor, itemId]
            );

            return (newFactor !== current.consumption_error_factor 
                ? `System Calibrated: Factor adjusted to ${newFactor.toFixed(2)}.` 
                : "Inventory reconciled.") + learningMsg;
        } catch (e) { console.error("Reconciliation failed:", e); return null; }
    }

    /**
     * PREDICTIVE PROCUREMENT PLANNING (Manager 6.0)
     * Translates finished product demand into raw material purchase lists.
     */
    static async getProcurementPlanning(connection) {
        try {
            // 1. Get all Finished Products
            const [products] = await connection.query('SELECT item_id, item_name FROM stock WHERE category = "FINISHED_PRODUCT"');
            const requirements = {}; // Map of rawMaterialId -> totalNeeded

            for (let p of products) {
                const forecast = await this.predictDemand(p.item_id);
                const [recipe] = await connection.query('SELECT ingredient_id, quantity_required FROM recipes WHERE food_item_id = ?', [p.item_id]);
                
                for (let r of recipe) {
                    if (!requirements[r.ingredient_id]) {
                         requirements[r.ingredient_id] = { needed: 0, items: [] };
                    }
                    requirements[r.ingredient_id].needed += (r.quantity_required * forecast);
                    requirements[r.ingredient_id].items.push({ name: p.item_name, qty: forecast });
                }
            }

            // 2. Compare with Raw Material Stock
            const purchaseList = [];
            for (let rmId in requirements) {
                const [[stock]] = await connection.query('SELECT item_name, quantity, unit FROM stock WHERE item_id = ? AND category = "RAW_MATERIAL"', [rmId]);
                if (stock) {
                    const gap = requirements[rmId].needed - stock.quantity;
                    if (gap > 0) {
                        purchaseList.push({
                            item: stock.item_name,
                            to_buy: Math.ceil(gap),
                            unit: stock.unit,
                            reason: `Projected demand for ${requirements[rmId].items.map(i => i.name).join(', ')}`
                        });
                    }
                }
            }

            return purchaseList;
        } catch (e) { console.error("Procurement planning failed:", e); return []; }
    }

    /**
     * INTELLIGENT PREP SUGGESTIONS (Manager 7.0)
     * Recommends preparing semi-prepared items based on parent demand.
     */
    static async getPrepSuggestions(connection) {
        try {
            const [semi] = await connection.query('SELECT item_id, item_name, quantity, unit FROM stock WHERE category = "SEMI_PREPARED"');
            const suggestions = [];

            for (let s of semi) {
                // Find finished products that use this semi-prepared item
                const [parents] = await connection.query('SELECT food_item_id, quantity_required FROM recipes WHERE ingredient_id = ?', [s.item_id]);
                let totalPrepNeeded = 0;

                for (let p of parents) {
                    const forecast = await this.predictDemand(p.food_item_id);
                    totalPrepNeeded += (forecast * p.quantity_required);
                }

                if (totalPrepNeeded > s.quantity) {
                    suggestions.push(`Prepare ${Math.ceil(totalPrepNeeded - s.quantity)}${s.unit} of ${s.item_name} for upcoming demand.`);
                }
            }
            return suggestions;
        } catch (e) { return []; }
    }

    /**
     * TIME BLOCK CLASSIFICATION (Manager 8.0)
     */
    static getTimeBlock(hour) {
        if (hour >= 6 && hour < 11) return 'MORNING';
        if (hour >= 11 && hour < 16) return 'AFTERNOON';
        if (hour >= 16 && hour < 21) return 'EVENING';
        return 'NIGHT';
    }

    static getNextBlock(currentHour) {
        if (currentHour < 6) return { block: 'MORNING', start: 6 };
        if (currentHour < 11) return { block: 'AFTERNOON', start: 11 };
        if (currentHour < 16) return { block: 'EVENING', start: 16 };
        return { block: 'NIGHT', start: 21 };
    }

    /**
     * PREDICT DEMAND BY TIME BLOCK
     */
    static async predictDemandByBlock(connection, itemId, block) {
        const [rows] = await connection.query(
            `SELECT AVG(qty) as avg_demand FROM (
                SELECT DATE(sale_date), SUM(quantity_sold) as qty 
                FROM sales 
                WHERE item_id = ? AND 
                CASE 
                    WHEN HOUR(sale_date) >= 6 AND HOUR(sale_date) < 11 THEN 'MORNING'
                    WHEN HOUR(sale_date) >= 11 AND HOUR(sale_date) < 16 THEN 'AFTERNOON'
                    WHEN HOUR(sale_date) >= 16 AND HOUR(sale_date) < 21 THEN 'EVENING'
                    ELSE 'NIGHT'
                END = ?
                GROUP BY DATE(sale_date)
            ) as t`, [itemId, block]
        );
        return parseFloat(rows[0]?.avg_demand || 0);
    }

    /**
     * GENERATE PREP SCHEDULE (Manager 8.0)
     */
    static async getPrepSchedule(connection) {
        try {
            const currentHour = new Date().getHours();
            const next = this.getNextBlock(currentHour);
            const [items] = await connection.query('SELECT item_id, item_name, prep_time_minutes, unit FROM stock WHERE category IN ("FINISHED_PRODUCT", "SEMI_PREPARED")');
            
            const schedule = [];
            for (let item of items) {
                const demand = await this.predictDemandByBlock(connection, item.item_id, next.block);
                if (demand > 0) {
                    const prepTotalMinutes = (next.start * 60) - item.prep_time_minutes;
                    const h = Math.floor(prepTotalMinutes / 60);
                    const m = prepTotalMinutes % 60;
                    const prepTimeStr = `${h}:${m.toString().padStart(2, '0')}`;
                   
                    schedule.push({
                        item: item.item_name,
                        demand: Math.ceil(demand),
                        prep_at: prepTimeStr,
                        unit: item.unit
                    });
                }
            }
            return { next_block: next.block, schedule: schedule.sort((a,b) => a.prep_at.localeCompare(b.prep_at)) };
        } catch (e) { console.error(e); return { schedule: [] }; }
    }

    /**
     * PROACTIVE AUDIT: Check for upcoming shortages
     */
    static async auditShortages(connection) {
        try {
            const [lowStock] = await connection.query('SELECT item_name, quantity, unit FROM stock WHERE quantity < 10 LIMIT 3');
            if (lowStock.length === 0) return null;
            const alerts = lowStock.map(i => `${i.item_name} (${i.quantity} ${i.unit || 'units'})`);
            return `Proactive Alert: ${alerts.join(', ')} levels are critically low. Recommend restock immediately.`;
        } catch (e) { return null; }
    }
}

module.exports = PredictionEngine;
