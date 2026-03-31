-- schema_v2.sql
USE canteen_stock_db;

-- 1. Recipes Table (Detailed Ingredient Mapping)
CREATE TABLE IF NOT EXISTS recipes (
    recipe_id INT AUTO_INCREMENT PRIMARY KEY,
    food_item_id INT NOT NULL,
    ingredient_id INT NOT NULL,
    quantity_required DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (food_item_id) REFERENCES stock(item_id) ON DELETE CASCADE,
    FOREIGN KEY (ingredient_id) REFERENCES stock(item_id) ON DELETE CASCADE
);

-- 2. Extended Sales Log (for Predictive Engine)
CREATE TABLE IF NOT EXISTS sales_log (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    sale_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    weekday TINYINT, -- 0-6 (Sunday-Saturday)
    time_block VARCHAR(20), -- 'Breakfast', 'Lunch', 'Evening', 'Dinner'
    is_voice_triggered BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (item_id) REFERENCES stock(item_id) ON DELETE CASCADE
);

-- 3. Prediction Log (Store predicted vs actual)
CREATE TABLE IF NOT EXISTS prediction_log (
    prediction_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    predicted_qty DECIMAL(10,2) NOT NULL,
    actual_qty DECIMAL(10,2) DEFAULT NULL,
    prediction_date DATE NOT NULL,
    FOREIGN KEY (item_id) REFERENCES stock(item_id) ON DELETE CASCADE
);

-- 4. Weight History (Tracking Adaptive Learning)
CREATE TABLE IF NOT EXISTS weight_history (
    weight_id INT AUTO_INCREMENT PRIMARY KEY,
    w1_recent DECIMAL(4,3) DEFAULT 0.4, -- Weight for last 3 days
    w2_same_day DECIMAL(4,3) DEFAULT 0.4, -- Weight for last 3 same weekdays
    w3_overall DECIMAL(4,3) DEFAULT 0.2, -- Weight for all history
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Voice Log (Audit trail for voice commands)
CREATE TABLE IF NOT EXISTS voice_log (
    voice_id INT AUTO_INCREMENT PRIMARY KEY,
    raw_text TEXT,
    intent_action VARCHAR(50),
    intent_item VARCHAR(100),
    intent_qty DECIMAL(10,2),
    status VARCHAR(20), -- 'Success', 'Feasibility Failed', 'Error'
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Migrate data from raw_material_mapping to recipes
INSERT IGNORE INTO recipes (food_item_id, ingredient_id, quantity_required)
SELECT food_item_id, raw_material_id, quantity_required FROM raw_material_mapping;

-- Initialize weight history with default weights
INSERT INTO weight_history (w1_recent, w2_same_day, w3_overall) VALUES (0.4, 0.4, 0.2);
