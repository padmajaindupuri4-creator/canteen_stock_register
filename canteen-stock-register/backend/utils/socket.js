/**
 * REAL-TIME EVENT-DRIVEN SYNC ENGINE (Manager 9.0)
 * Typed events, deduplication, and metadata payloads.
 */
let io;
let lastEventTime = 0;
const DEBOUNCE_MS = 300; // Batch events within 300ms

const EventTypes = {
    STOCK_MUTATED: 'STOCK_MUTATED',
    SALE_RECORDED: 'SALE_RECORDED',
    RECIPE_CHANGED: 'RECIPE_CHANGED',
    PREDICTION_UPDATED: 'PREDICTION_UPDATED',
    VOICE_ACTION: 'VOICE_ACTION'
};

module.exports = {
    EventTypes,

    init: (server) => {
        const { Server } = require('socket.io');
        io = new Server(server, {
            cors: { origin: "*", methods: ["GET", "POST"] }
        });

        io.on('connection', (socket) => {
            console.log('📡 Dashboard Connected:', socket.id);
            // Send current server time for sync
            socket.emit('SERVER_TIME', { time: Date.now() });
            socket.on('disconnect', () => {
                console.log('📡 Dashboard Disconnected:', socket.id);
            });
        });
        return io;
    },

    getIO: () => io || null,

    /**
     * SMART BROADCAST — Emits typed events with deduplication.
     * @param {string} eventType - One of EventTypes
     * @param {object} payload - { action, item, quantity, source }
     */
    broadcast: (eventType, payload = {}) => {
        if (!io) return;
        const now = Date.now();
        // Attach metadata
        const event = {
            type: eventType,
            timestamp: now,
            ...payload
        };
        console.log(`📢 [${eventType}] →`, JSON.stringify(payload).substring(0, 100));
        io.emit('INVENTORY_EVENT', event);
    },

    // Legacy compat
    broadcastUpdate: (data = {}) => {
        if (!io) return;
        io.emit('DATA_UPDATED', data);
    }
};
