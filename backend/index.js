const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const chokidar = require('chokidar');
const { authMiddleware } = require('./auth');

const app = express();
const PORT = 3001;
const BOOKS_DIR = path.join(__dirname, '../../');
const DATA_FILE = path.join(__dirname, 'orders.json');

app.use(cors());
app.use(express.json());

// Apply authentication middleware to all API routes
app.use('/api', authMiddleware);

// Initialize orders.json if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// Cache suggestions and update via file watcher
let suggestionsCache = [];

const getSuggestions = () => {
    try {
        const files = fs.readdirSync(BOOKS_DIR);
        suggestionsCache = files
            .filter(file => file.toLowerCase().endsWith('.pdf'))
            .map(file => file.replace(/\.pdf$/i, ''));
        return suggestionsCache;
    } catch (err) {
        console.error('Error reading suggestions:', err);
        return [];
    }
};

// Initialize cache
getSuggestions();

// Watch for PDF file changes using chokidar
const watcher = chokidar.watch(BOOKS_DIR, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
    ignoreInitial: true,
});

watcher
    .on('add', (filePath) => {
        if (filePath.toLowerCase().endsWith('.pdf')) {
            const fileName = path.basename(filePath).replace(/\.pdf$/i, '');
            if (!suggestionsCache.includes(fileName)) {
                suggestionsCache.push(fileName);
                console.log(`[Watcher] New PDF detected: ${fileName}`);
            }
        }
    })
    .on('unlink', (filePath) => {
        if (filePath.toLowerCase().endsWith('.pdf')) {
            const fileName = path.basename(filePath).replace(/\.pdf$/i, '');
            suggestionsCache = suggestionsCache.filter(name => name !== fileName);
            console.log(`[Watcher] PDF removed: ${fileName}`);
        }
    })
    .on('error', (error) => {
        console.error('[Watcher] Error:', error);
    });

app.get('/api/suggestions', (req, res) => {
    res.json(suggestionsCache);
});

app.get('/api/orders', (req, res) => {
    const { date } = req.query;
    const allOrders = JSON.parse(fs.readFileSync(DATA_FILE));

    // Filter by date if provided (YYYY-MM-DD)
    const orders = date
        ? allOrders.filter(o => o.orderDate === date)
        : allOrders;

    // Calculate tally for the filtered set
    const tally = orders.reduce((acc, order) => {
        const name = order.bookName ? order.bookName.trim() : (order.currentBook ? order.currentBook.trim() : 'Pending');
        if (!acc[name]) {
            acc[name] = { count: 0, orderedCount: 0 };
        }
        acc[name].count++;
        if (order.isOrdered) {
            acc[name].orderedCount++;
        }
        return acc;
    }, {});

    const tallyArray = Object.keys(tally).map(name => ({
        name,
        quantity: tally[name].count,
        orderedQuantity: tally[name].orderedCount
    }));

    res.json({ orders, tally: tallyArray });
});

app.post('/api/orders', (req, res) => {
    const { bookName, tag, orderDate, currentBook } = req.body;

    const orders = JSON.parse(fs.readFileSync(DATA_FILE));
    const newOrder = {
        id: uuidv4(),
        bookName: bookName ? bookName.trim() : null,
        tag: tag ? tag.trim() : '',
        orderDate: orderDate || new Date().toISOString().split('T')[0],
        currentBook: currentBook ? currentBook.trim() : '',
        isOrdered: false,
        timestamp: new Date()
    };
    orders.push(newOrder);
    fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2));
    res.status(201).json(newOrder);
});

// Update order fields (for finalizing book name)
app.put('/api/orders/:id', (req, res) => {
    const { id } = req.params;
    const { bookName, tag, currentBook } = req.body;
    let orders = JSON.parse(fs.readFileSync(DATA_FILE));
    const orderIndex = orders.findIndex(o => o.id === id);

    if (orderIndex !== -1) {
        if (bookName !== undefined) orders[orderIndex].bookName = bookName.trim() || null;
        if (tag !== undefined) orders[orderIndex].tag = tag.trim();
        if (currentBook !== undefined) orders[orderIndex].currentBook = currentBook.trim();
        fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2));
        res.json(orders[orderIndex]);
    } else {
        res.status(404).json({ error: 'Order not found' });
    }
});

// Toggle ordered status
app.put('/api/orders/:id/toggle', (req, res) => {
    const { id } = req.params;
    let orders = JSON.parse(fs.readFileSync(DATA_FILE));
    const orderIndex = orders.findIndex(o => o.id === id);

    if (orderIndex !== -1) {
        orders[orderIndex].isOrdered = !orders[orderIndex].isOrdered;
        fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2));
        res.json(orders[orderIndex]);
    } else {
        res.status(404).json({ error: 'Order not found' });
    }
});



app.delete('/api/orders/:id', (req, res) => {
    const { id } = req.params;
    let orders = JSON.parse(fs.readFileSync(DATA_FILE));
    orders = orders.filter(o => o.id !== id);
    fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2));
    res.json({ success: true });
});

const listener = app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
});

module.exports = { app, listener };
