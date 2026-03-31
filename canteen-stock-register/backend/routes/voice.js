const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken } = require('../middlewares/auth');
const PredictionEngine = require('../utils/prediction');
const socketUtil = require('../utils/socket');

// ... [existing imports]
const logActivity = require('../utils/logger');
const NLPProcessor = require('../utils/nlp');

/**
 * RECURSIVE DEDUCTION ENGINE (Manager 7.0)
 * Propagates consumption through hierarchical recipes (Finished -> Semi -> Raw).
 */
async function deductStockRecursive(connection, itemId, quantity) {
    const [ingredients] = await connection.query(
        `SELECT r.ingredient_id, r.quantity_required, s.item_name, s.category, s.consumption_error_factor 
         FROM recipes r JOIN stock s ON r.ingredient_id = s.item_id 
         WHERE r.food_item_id = ?`, [itemId]
    );

    for (const ing of ingredients) {
        const factor = parseFloat(ing.consumption_error_factor || 1.0);
        const amountToDeduct = ing.quantity_required * quantity * factor;
        
        await connection.query('UPDATE stock SET quantity = quantity - ? WHERE item_id = ?', [amountToDeduct, ing.ingredient_id]);
        
        // Propagate if it's an intermediate product
        if (ing.category === 'SEMI_PREPARED' || ing.category === 'FINISHED_PRODUCT') {
            await deductStockRecursive(connection, ing.ingredient_id, amountToDeduct);
        }
    }
}

router.use(verifyToken);

/**
 * Smart Response Engine 3.0 — The Canteen Manager
 * Templates based on user's specific persona request.
 */
const generateSmartResponse = (intent, data = {}) => {
    const { action, item, quantity, is_approximate } = intent;
    const prefix = is_approximate ? "Okay, I think we mean " : "";

    switch (action) {
        case 'record':
            return `${prefix}Recorded ${quantity} ${item}. Ingredients deducted. Stock enough for ${data.remaining_servings || 'many'} more ${item}.`;
        
        case 'add':
            return `${prefix}Added ${quantity} ${intent.unit} of ${item}. Total stock is now ${data.total} ${intent.unit}.`;
        
        case 'low_stock':
            const qtyStr = `${data.available}${data.unit || ' units'}`;
            return `${item} is low. Only ${qtyStr} remaining. Recommend adding at least ${data.recommendation}.`;
        
        case 'simulation':
            if (data.feasible) {
                return `Yes, we can make ${quantity} ${item}. It will use ${data.usages.join(', ')}. You'll still have enough for ${data.max_possible - quantity} more portions.`;
            } else {
                const sMsg = data.shortages.length ? ` You'll need to buy ${data.shortages.map(s => `${s.qty}${s.unit} ${s.item}`).join(', ')}.` : "";
                return `We can only make ${data.max_possible} ${item} because ${data.blocker} is low.${sMsg}`;
            }
        
        case 'reorder':
            if (data.procurement && data.procurement.length > 0) {
                return `To meet projected demand, I recommend buying: ${data.procurement.map(i => `${i.to_buy}${i.unit} ${i.item}`).join(', ')}.`;
            }
            return "Stock levels are healthy. No immediate purchases recommended.";

        case 'reconcile':
            return data.calibration || "I've updated the stock levels. My consumption model is now more accurate.";
        case 'report':
            return `Today's sales look ${data.sales > 0 ? 'good' : 'quiet'}. We've recorded ${data.sales} transactions so far. Profit is around ₹${data.profit || 0}.`;

        case 'repeat':
            return `Repeating last action for ${data.last_item}. Done.`;
        
        case 'undo':
            return `No problem. Reverted that last ${data.last_item} entry. Everything's back to normal.`;

        default:
            return data.message || "I've updated the stock register for you.";
    }
};

/**
 * POST /api/voice
 * INTELLIGENT CONVERSATIONAL VOICE ASSISTANT 3.0 (MANAGER PERSONA)
 */
router.post('/', async (req, res) => {
    const { raw_text } = req.body;
    const userId = req.user.id;

    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();

        const [allItems] = await connection.query('SELECT item_name FROM stock');
        const nlp = new NLPProcessor(allItems.map(i => i.item_name));
        const commands = nlp.parse(raw_text);

        let finalResponses = [];

        for (const intent of commands) {
            let data = {};
            let voiceResponse = "";

            switch (intent.action) {
                case 'record':
                    if (!intent.item) throw new Error("I couldn't identify the dish. Which one was it?");
                    const [iRows] = await connection.query('SELECT item_id, item_name, quantity FROM stock WHERE item_name = ?', [intent.item]);
                    if (iRows.length === 0) throw new Error(`I couldn't find ${intent.item} in our database.`);
                    const product = iRows[0];

                    // 1. Log sale
                    await connection.query('INSERT INTO sales_log (item_id, quantity, is_voice_triggered) VALUES (?, ?, TRUE)', [product.item_id, intent.quantity]);
                    
                    // 2. Ingredients Impact (with Patent-Grade Dynamic Variance)
                    const [recipes] = await connection.query(
                        `SELECT r.ingredient_id, r.quantity_required, s.consumption_error_factor 
                         FROM recipes r JOIN stock s ON r.ingredient_id = s.item_id 
                         WHERE r.food_item_id = ?`, [product.item_id]
                    );
                    
                    // 2. Recursive Hierarchical Deduction (Propagates through all levels)
                    await deductStockRecursive(connection, product.item_id, intent.quantity);

                    // 3. Update main item
                    await connection.query('UPDATE stock SET quantity = quantity - ? WHERE item_id = ?', [intent.quantity, product.item_id]);
                    
                    // 4. AUTONOMOUS FEEDBACK LEARNING
                    await PredictionEngine.adaptWeights(product.item_id, intent.quantity);

                    data.remaining_servings = minIngRemaining === Infinity ? 'many' : minIngRemaining;
                    voiceResponse = generateSmartResponse(intent, data);

                    // 5. PROACTIVE AUDIT (CLOSED-LOOP)
                    const proactiveAlert = await PredictionEngine.auditShortages(connection);
                    if (proactiveAlert) {
                        voiceResponse += ` ${proactiveAlert}`;
                    }
                    break;

                case 'add':
                    if (!intent.item) throw new Error("Please specify what to add.");
                    await connection.query('UPDATE stock SET quantity = quantity + ? WHERE item_name = ?', [intent.quantity, intent.item]);
                    const [[resAdd]] = await connection.query('SELECT quantity FROM stock WHERE item_name = ?', [intent.item]);
                    data.total = resAdd.quantity;
                    voiceResponse = generateSmartResponse(intent, data);
                    break;

                case 'low_stock':
                    if (!intent.item) {
                        const [lows] = await connection.query('SELECT item_name FROM stock WHERE quantity < 10');
                        voiceResponse = lows.length ? `Heads up! ${lows.map(l => l.item_name).join(', ')} are running low.` : "No items are currently below safety levels.";
                    } else {
                        const [[stockLow]] = await connection.query('SELECT quantity, unit FROM stock WHERE item_name = ?', [intent.item]);
                        data.available = stockLow.quantity;
                        data.unit = stockLow.unit;
                        data.recommendation = `${(Math.max(20 - stockLow.quantity, 10)).toFixed(0)} ${stockLow.unit || 'units'}`;
                        voiceResponse = generateSmartResponse(intent, data);
                    }
                    break;

                case 'reorder': // Predictive Procurement Planning
                    data.procurement = await PredictionEngine.getProcurementPlanning(connection);
                    voiceResponse = generateSmartResponse(intent, data);
                    break;

                case 'report':
                    const [[salesCount]] = await connection.query('SELECT COUNT(*) as count FROM sales_log WHERE DATE(sale_timestamp) = CURRENT_DATE');
                    const [[pData]] = await connection.query('SELECT SUM(s.quantity_sold * (i.price - i.cost_price)) as profit FROM sales s JOIN stock i ON s.item_id = i.item_id');
                    data.sales = salesCount.count;
                    data.profit = Math.round(pData.profit || 0).toLocaleString();
                    voiceResponse = generateSmartResponse(intent, data);
                    break;

                case 'reconcile':
                    if (!intent.item) throw new Error("Which item am I reconciling?");
                    const [recItemRows] = await connection.query('SELECT item_id FROM stock WHERE item_name = ?', [intent.item]);
                    if (recItemRows.length === 0) throw new Error(`${intent.item} not found for reconciliation.`);
                    
                    data.calibration = await PredictionEngine.reconcile(connection, recItemRows[0].item_id, intent.quantity);
                    voiceResponse = generateSmartResponse(intent, data);
                    break;

                case 'simulation':
                    const [simRows] = await connection.query('SELECT item_id, item_name FROM stock WHERE item_name = ?', [intent.item]);
                    if (simRows.length === 0) throw new Error(`${intent.item} not found.`);
                    const simItem = simRows[0];
                    
                    // Recursive Helper for Simulation Usage
                    async function getRecursiveUsage(id, qty, result = []) {
                        const [rec] = await connection.query(
                            `SELECT r.ingredient_id, r.quantity_required, s.item_name, s.quantity, s.unit, s.category 
                             FROM recipes r JOIN stock s ON r.ingredient_id = s.item_id 
                             WHERE r.food_item_id = ?`, [id]
                        );
                        for (let r of rec) {
                            const totalNeeded = r.quantity_required * qty;
                            result.push({ item: r.item_name, needed: totalNeeded, stock: r.quantity, unit: r.unit });
                            if (r.category === 'SEMI_PREPARED' || r.category === 'FINISHED_PRODUCT') {
                                await getRecursiveUsage(r.ingredient_id, totalNeeded, result);
                            }
                        }
                        return result;
                    }

                    const allUsages = await getRecursiveUsage(simItem.item_id, intent.quantity);
                    let shortages = [];
                    let usages = [];
                    let simMax = Infinity;
                    let simBlock = "";

                    for (let u of allUsages) {
                        usages.push(`${u.needed.toFixed(1)}${u.unit} ${u.item}`);
                        if (u.needed > u.stock) {
                            shortages.push({ item: u.item, qty: (u.needed - u.stock).toFixed(1), unit: u.unit });
                        }
                        const p = Math.floor(u.stock / (u.needed / intent.quantity));
                        if (p < simMax) { simMax = p; simBlock = u.item; }
                    }

                    data.feasible = (simMax >= intent.quantity);
                    data.max_possible = isFinite(simMax) ? simMax : intent.quantity;
                    data.blocker = simBlock;
                    data.usages = usages;
                    data.shortages = shortages;
                    data.prediction = await PredictionEngine.predictDemand(simItem.item_id);
                    
                    voiceResponse = generateSmartResponse(intent, data);
                    break;
                
                case 'undo':
                case 'cancel':
                    const [uLogs] = await connection.query('SELECT * FROM voice_log WHERE intent_action IN ("record", "add", "waste") ORDER BY log_id DESC LIMIT 1');
                    if (uLogs.length > 0) {
                        const last = uLogs[0];
                        const mult = (last.intent_action === 'record' || last.intent_action === 'waste') ? 1 : -1;
                        await connection.query('UPDATE stock SET quantity = quantity + ? WHERE item_name = ?', [last.intent_qty * mult, last.intent_item]);
                        data.last_item = last.intent_item;
                        voiceResponse = generateSmartResponse(intent, data);
                    } else {
                        voiceResponse = "Nothing to revert.";
                    }
                    break;

                case 'repeat':
                    const [rLogs] = await connection.query('SELECT * FROM voice_log WHERE intent_action IN ("record", "add", "waste") ORDER BY log_id DESC LIMIT 1');
                    if (rLogs.length > 0) {
                        const last = rLogs[0];
                        const mult = (last.intent_action === 'record' || last.intent_action === 'waste') ? -1 : 1;
                        await connection.query('UPDATE stock SET quantity = quantity + ? WHERE item_name = ?', [last.intent_qty * mult, last.intent_item]);
                        data.last_item = last.intent_item;
                        voiceResponse = generateSmartResponse(intent, data);
                    } else {
                        voiceResponse = "Nothing to repeat.";
                    }
                    break;

                case 'navigate':
                    voiceResponse = `Navigating to ${intent.item || 'destination'}...`;
                    break;

                default:
                    voiceResponse = "I'm listening, but I didn't catch a specific inventory action.";
            }

            finalResponses.push(voiceResponse);
            await connection.query('INSERT INTO voice_log (raw_text, intent_action, intent_item, intent_qty, status) VALUES (?, ?, ?, ?, "Success")', [intent.raw, intent.action, intent.item, intent.quantity]);
        }

        // 5. Intelligent Prep Suggestions (Manager 7.0)
        const prepSuggestions = await PredictionEngine.getPrepSuggestions(connection);
        if (prepSuggestions.length > 0) {
            voiceResponse += ` Proactive Advice: ${prepSuggestions.join(" ")}`;
        }

        // 6. Broadcast Real-Time Update (Typed Event)
        socketUtil.broadcast(socketUtil.EventTypes.VOICE_ACTION, { action: 'voice_command', source: 'voice_assistant' });

        res.json({ voice_response: finalResponses.join(" "), intents: commands, status: "Success" });

    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Voice processing error:", error);
        res.status(500).json({ message: error.message, voice_response: "I'm sorry, I hit a snag. Could you repeat that?" });
    } finally {
        if (connection) connection.release();
    }
});

module.exports = router;
