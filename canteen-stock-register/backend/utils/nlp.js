/**
 * NLP Processor 4.0 — Deep Conversational Intelligence
 * Fuzzy matching, simulation detection, broad Telugu-English coverage.
 */
class NLPProcessor {
    constructor(stockItems = []) {
        this.stockItems = stockItems;
        this.normalizationMap = {
            // Recording / Selling
            'sold': 'record', 'ayyayi': 'record', 'ammam': 'record', 'reduce': 'record',
            'sell': 'record', 'prepared': 'record', 'made': 'record', 'gave': 'record',
            'served': 'record', 'finished': 'record', 'done': 'record', 'consumed': 'record',
            'used': 'record', 'went': 'record', 'gone': 'record', 'out': 'record',
            'chesam': 'record', 'chesamu': 'record', 'ichamu': 'record', 'ayyindi': 'record',

            // Adding Stock
            'add': 'add', 'petti': 'add', 'pettu': 'add', 'plus': 'add',
            'bought': 'add', 'received': 'add', 'got': 'add', 'brought': 'add',
            'loaded': 'add', 'refill': 'add', 'restock': 'add', 'teppinchamu': 'add',

            // Waste
            'waste': 'waste', 'pades': 'waste', 'teesay': 'waste', 'teesey': 'waste',
            'spoiled': 'waste', 'expired': 'waste', 'thrown': 'waste', 'damage': 'waste',

            // Low Stock Detection
            'low': 'low_stock', 'ayipoyindi': 'low_stock', 'thakkuva': 'low_stock',
            'less': 'low_stock', 'short': 'low_stock', 'running out': 'low_stock',
            'almost over': 'low_stock', 'not enough': 'low_stock', 'ledu': 'low_stock',

            // Simulation (What-if)
            'if i sell': 'simulation', 'if we sell': 'simulation', 'if i make': 'simulation',
            'if we make': 'simulation', 'if we prepare': 'simulation', 'can we make': 'simulation',
            'can we prepare': 'simulation', 'possible': 'simulation', 'what if': 'simulation',
            'suppose': 'simulation', 'hypothetical': 'simulation', 'simulate': 'simulation',
            'chesthe': 'simulation', 'cheste': 'simulation', 'ante': 'simulation',

            // Prediction / Forecast
            'tomorrow': 'prediction', 'repu': 'prediction', 'forecast': 'prediction',
            'enough': 'prediction', 'predict': 'prediction', 'future': 'prediction',
            'demand': 'prediction', 'trend': 'prediction',

            // Report
            'report': 'report', 'today': 'report', 'ela': 'report', 'summary': 'report',
            'how was': 'report', 'status': 'report',

            // Reorder / Purchase
            'buy': 'reorder', 'purchase': 'reorder', 'order': 'reorder',
            'need more': 'reorder', 'kavali': 'reorder', 'konali': 'reorder',
            'procurement': 'reorder', 'what should i buy': 'reorder',

            // Reconcile / Audit
            'have': 'reconcile', 'remaining': 'reconcile', 'manual': 'reconcile',
            'audit': 'reconcile', 'actually': 'reconcile', 'correct': 'reconcile',
            'nijam ga': 'reconcile',

            // Query
            'how much': 'query', 'migili': 'query', 'entha': 'query', 'check': 'query',
            'unda': 'query', 'available': 'query', 'stock level': 'query',

            // Undo / Cancel
            'undo': 'undo', 'wrong': 'undo', 'cancel': 'undo', 'revert': 'undo',
            'mistake': 'undo', 'tappai': 'undo',

            // Repeat
            'same': 'repeat', 'again': 'repeat', 'malli': 'repeat', 'repeat': 'repeat',

            // Profit
            'profit': 'profit', 'labham': 'profit', 'earnings': 'profit', 'revenue': 'profit',

            // Top selling
            'top': 'top_selling', 'best': 'top_selling', 'popular': 'top_selling',

            // Navigation
            'navigate': 'navigate', 'show': 'navigate', 'go to': 'navigate', 'open': 'navigate'
        };

        this.units = ['kg', 'kilo', 'kilos', 'liter', 'litre', 'liters', 'litres',
                       'packet', 'packets', 'gram', 'grams', 'units', 'pieces',
                       'boxes', 'cups', 'plates', 'servings', 'ml'];

        this.confidenceWords = ['maybe', 'around', 'almost', 'approx', 'approximately',
                                 'konchem', 'chala', 'i think', 'looks like', 'probably',
                                 'roughly', 'about', 'more or less'];

        // Common spelling/speech variations for stock items
        this.itemAliases = {
            'dose': 'Dosa', 'dosa': 'Dosa', 'dosai': 'Dosa', 'dosas': 'Dosa',
            'idly': 'Idli', 'idli': 'Idli', 'idlis': 'Idli', 'idle': 'Idli',
            'chai': 'Tea', 'tea': 'Tea', 'teas': 'Tea',
            'coffee': 'Coffee', 'kaapi': 'Coffee', 'kapi': 'Coffee',
            'samosa': 'Samosa', 'samosas': 'Samosa', 'samoosa': 'Samosa',
            'fried rice': 'Fried rice', 'friedrice': 'Fried rice', 'rice fry': 'Fried rice',
            'noodles': 'Noodles', 'noodle': 'Noodles', 'maggi': 'Noodles',
            'rice': 'Rice', 'biyyam': 'Rice',
            'oil': 'Oil', 'nune': 'Oil', 'nuvvulu': 'Oil',
            'dal': 'Urad dal', 'urad': 'Urad dal', 'urad dal': 'Urad dal', 'minappappu': 'Urad dal',
            'sugar': 'Sugar', 'panchadata': 'Sugar', 'chekkera': 'Sugar',
            'tea powder': 'Tea powder', 'teapowder': 'Tea powder',
            'milk': 'Milk', 'paalu': 'Milk', 'palu': 'Milk',
            'potatoes': 'Potatoes', 'potato': 'Potatoes', 'bangaladumpa': 'Potatoes', 'aloo': 'Potatoes',
            'wheat flour': 'Wheat flour', 'wheat': 'Wheat flour', 'maida': 'Wheat flour', 'godhuma': 'Wheat flour',
            'onions': 'Onions', 'onion': 'Onions', 'ullipaya': 'Onions', 'ulli': 'Onions',
            'batter': 'Batter', 'pindi': 'Batter'
        };
    }

    parse(text) {
        if (!text) return [];
        const raw = text.toLowerCase().trim();
        const commands = raw.split(/ and | & |, /);
        return commands.map(cmd => this.processSingleCommand(cmd.trim()));
    }

    processSingleCommand(cmd) {
        const words = cmd.split(/\s+/);
        let intent = {
            action: 'query',
            item: null,
            quantity: 1,
            unit: 'units',
            raw: cmd,
            is_approximate: false
        };

        // 1. Confidence/Approx Detection
        if (this.confidenceWords.some(cw => cmd.includes(cw))) {
            intent.is_approximate = true;
        }

        // 2. Intent Detection — check LONGEST phrases first
        const sortedKeys = Object.keys(this.normalizationMap).sort((a, b) => b.length - a.length);
        for (let key of sortedKeys) {
            if (cmd.includes(key)) {
                intent.action = this.normalizationMap[key];
                break;
            }
        }

        // 3. Override: need + more = reorder
        if (cmd.includes('need') && cmd.includes('more')) intent.action = 'reorder';

        // 4. Override: low/almost over = low_stock
        if (cmd.match(/low|ayipoyindi|thakkuva|finished|almost over|running out/)) {
            intent.action = 'low_stock';
        }

        // 5. Quantity Extraction — find numbers in the text
        const qtyMatch = cmd.match(/(\d+(\.\d+)?)/);
        if (qtyMatch) {
            intent.quantity = parseFloat(qtyMatch[1]);
        } else if (cmd.includes('konchem')) {
            intent.quantity = 2;
            intent.is_approximate = true;
        } else if (cmd.includes('chala')) {
            intent.quantity = 10;
            intent.is_approximate = true;
        }

        // 6. Unit Extraction
        const foundUnit = this.units.find(u => cmd.includes(u));
        if (foundUnit) intent.unit = foundUnit;

        // 7. Item Matching — Aliases first, then fuzzy stock match
        // Skip item matching for global intents that don't need a specific item
        const noItemIntents = ['reorder', 'report', 'profit', 'navigate', 'top_selling'];
        if (!noItemIntents.includes(intent.action)) {
            intent.item = this.findBestItem(cmd);
        }

        return intent;
    }

    findBestItem(text) {
        // Try aliases first (covers Telugu, plurals, common misspellings)
        const aliasKeys = Object.keys(this.itemAliases).sort((a, b) => b.length - a.length);
        for (let alias of aliasKeys) {
            if (text.includes(alias)) {
                return this.itemAliases[alias];
            }
        }

        // Fallback: try exact substring match against stock DB names
        if (!this.stockItems.length) return null;
        const sorted = [...this.stockItems].sort((a, b) => b.length - a.length);
        for (let item of sorted) {
            if (text.includes(item.toLowerCase())) return item;
        }

        // Fuzzy fallback: find closest match by word overlap
        let bestMatch = null;
        let bestScore = 0;
        const textWords = text.split(/\s+/);
        for (let item of this.stockItems) {
            const itemWords = item.toLowerCase().split(/\s+/);
            let score = 0;
            for (let iw of itemWords) {
                if (textWords.some(tw => tw.includes(iw) || iw.includes(tw))) {
                    score++;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestMatch = item;
            }
        }
        return bestScore > 0 ? bestMatch : null;
    }
}

module.exports = NLPProcessor;
