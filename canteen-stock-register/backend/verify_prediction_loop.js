const pool = require('./config/db');

async function testLoop() {
    try {
        console.log("=== Testing Closed-Loop Predictive Inventory ===");
        
        // Login as admin to get token
        console.log("1. Authenticating...");
        const loginRes = await fetch('http://localhost:5000/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin', password: 'admin123' })
        });
        const loginData = await loginRes.json();
        
        if (!loginData.token) {
            console.error("Login failed:", loginData);
            return;
        }
        
        const token = loginData.token;
        console.log("Token received.");

        // Fetch Dosa ID (Assuming 15 based on schema)
        let itemId = 15; // Dosa

        console.log("2. Simulating Sale of 50 Dosas...");
        const saleRes = await fetch('http://localhost:5000/api/sales', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ item_id: itemId, quantity_sold: 50 })
        });
        const saleData = await saleRes.json();
        console.log("Sale API Response:", saleData);

        // Verify Data in Database
        console.log("3. Verifying Results in Database...");
        
        const [salesLog] = await pool.query('SELECT * FROM sales_log ORDER BY sale_timestamp DESC LIMIT 1');
        console.log("Recent Sales Log:", salesLog[0] ? `Recorded Items: ${salesLog[0].quantity} (ItemID: ${salesLog[0].item_id})` : 'NONE');

        const [predLog] = await pool.query('SELECT * FROM prediction_log ORDER BY prediction_id DESC LIMIT 1');
        console.log("Recent Prediction Log:", predLog[0] ? `Predicted Qty: ${predLog[0].predicted_qty} for Date: ${predLog[0].prediction_date}` : 'NONE');

        const [weightLog] = await pool.query('SELECT * FROM weight_history ORDER BY timestamp DESC LIMIT 1');
        console.log("Weights Updated:", weightLog[0] ? `W1: ${weightLog[0].w1_recent}, W2: ${weightLog[0].w2_same_day}` : 'NONE');

        // Check if raw materials deducted
        const [rawStock] = await pool.query('SELECT * FROM stock WHERE item_id IN (1, 3, 11)'); // Rice, Oil, Urad Dal
        console.log("Current Raw Stock:");
        rawStock.forEach(s => console.log(`- ${s.item_name}: ${s.quantity}`));

        console.log("=== Test Complete ===");

    } catch (e) {
        console.error("Test Failed!", e.message);
    } finally {
        process.exit(0);
    }
}

testLoop();
