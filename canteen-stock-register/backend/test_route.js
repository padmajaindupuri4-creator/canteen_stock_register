const mysql = require('mysql2/promise');
require('dotenv').config();
const PE = require('./utils/prediction');

(async () => {
    const pool = mysql.createPool({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        const [items] = await pool.query('SELECT item_id, item_name, category FROM stock WHERE category = "FINISHED_PRODUCT"');
        const weights = await PE.getWeights();

        const predictions = await Promise.all(items.map(async item => {
            const predictedQty = await PE.predictDemand(item.item_id);
            const ingredientDemand = await PE.predictIngredientDemand(item.item_id);
            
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
        
        console.log(JSON.stringify({ predictions, weights }, null, 2));
    } catch(e) {
        console.error('ERROR OCCURRED:', e.message, e.stack);
    }
    process.exit(0);
})();
