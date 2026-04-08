const request = require('supertest');
const fs = require('fs');
const path = require('path');
const { app, listener } = require('./index');

const TEST_DATA_FILE = path.join(__dirname, 'test-orders.json');
const DATA_FILE = path.join(__dirname, 'orders.json');

// Temporarily swap data file for testing
beforeAll((done) => {
    // Backup original
    if (fs.existsSync(DATA_FILE)) {
        fs.copyFileSync(DATA_FILE, TEST_DATA_FILE);
    }
    // Start with clean slate
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
    done();
});

afterAll((done) => {
    // Restore original
    if (fs.existsSync(TEST_DATA_FILE)) {
        fs.copyFileSync(TEST_DATA_FILE, DATA_FILE);
        fs.unlinkSync(TEST_DATA_FILE);
    }
    listener.close(done);
});

describe('GET /api/suggestions', () => {
    it('should return an array of book names', async () => {
        const res = await request(app).get('/api/suggestions');
        expect(res.statusCode).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });
});

describe('POST /api/orders', () => {
    it('should create a new order', async () => {
        const newOrder = {
            bookName: 'Reading Explorer 3',
            tag: 'Test Student',
            orderDate: '2026-04-07',
            currentBook: 'Subject Link 4',
        };
        const res = await request(app).post('/api/orders').send(newOrder);
        expect(res.statusCode).toBe(201);
        expect(res.body).toHaveProperty('id');
        expect(res.body.bookName).toBe(newOrder.bookName);
        expect(res.body.isOrdered).toBe(false);
    });

    it('should default bookName to null when empty', async () => {
        const res = await request(app).post('/api/orders').send({});
        expect(res.statusCode).toBe(201);
        expect(res.body.bookName).toBe(null);
    });
});

describe('GET /api/orders', () => {
    let createdId;

    beforeAll(async () => {
        const res = await request(app).post('/api/orders').send({
            bookName: 'Lord of the Flies',
            tag: 'TestClass',
            orderDate: '2026-04-07',
        });
        createdId = res.body.id;
    });

    it('should return orders for a specific date', async () => {
        const res = await request(app).get('/api/orders?date=2026-04-07');
        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty('orders');
        expect(res.body).toHaveProperty('tally');
        expect(res.body.orders.length).toBeGreaterThan(0);
    });

    it('should return empty orders for a date with no orders', async () => {
        const res = await request(app).get('/api/orders?date=2020-01-01');
        expect(res.statusCode).toBe(200);
        expect(res.body.orders).toEqual([]);
        expect(res.body.tally).toEqual([]);
    });

    it('should include tally with ordered/pending counts', async () => {
        const res = await request(app).get('/api/orders?date=2026-04-07');
        const tallyItem = res.body.tally.find(t => t.name === 'Lord of the Flies');
        expect(tallyItem).toBeDefined();
        expect(tallyItem.quantity).toBe(1);
        expect(tallyItem.orderedQuantity).toBe(0);
    });
});

describe('PUT /api/orders/:id', () => {
    let createdId;

    beforeAll(async () => {
        const res = await request(app).post('/api/orders').send({
            bookName: 'To Kill A Mockingbird',
            orderDate: '2026-04-07',
        });
        createdId = res.body.id;
    });

    it('should update book name', async () => {
        const res = await request(app).put(`/api/orders/${createdId}`).send({
            bookName: 'Updated Book Title',
        });
        expect(res.statusCode).toBe(200);
        expect(res.body.bookName).toBe('Updated Book Title');
    });

    it('should update tag', async () => {
        const res = await request(app).put(`/api/orders/${createdId}`).send({
            tag: 'Updated Tag',
        });
        expect(res.statusCode).toBe(200);
        expect(res.body.tag).toBe('Updated Tag');
    });

    it('should return 404 for non-existent order', async () => {
        const res = await request(app).put('/api/orders/nonexistent-id').send({
            bookName: 'Test',
        });
        expect(res.statusCode).toBe(404);
    });
});

describe('PUT /api/orders/:id/toggle', () => {
    let createdId;

    beforeAll(async () => {
        const res = await request(app).post('/api/orders').send({
            bookName: 'To Kill A Mockingbird',
            orderDate: '2026-04-07',
        });
        createdId = res.body.id;
    });

    it('should toggle isOrdered from false to true', async () => {
        const res = await request(app).put(`/api/orders/${createdId}/toggle`);
        expect(res.statusCode).toBe(200);
        expect(res.body.isOrdered).toBe(true);
    });

    it('should toggle isOrdered back to false', async () => {
        const res = await request(app).put(`/api/orders/${createdId}/toggle`);
        expect(res.statusCode).toBe(200);
        expect(res.body.isOrdered).toBe(false);
    });

    it('should return 404 for non-existent order', async () => {
        const res = await request(app).put('/api/orders/nonexistent-id/toggle');
        expect(res.statusCode).toBe(404);
    });
});

describe('DELETE /api/orders/:id', () => {
    let createdId;

    beforeAll(async () => {
        const res = await request(app).post('/api/orders').send({
            bookName: 'Delete Me',
            orderDate: '2026-04-07',
        });
        createdId = res.body.id;
    });

    it('should delete an order', async () => {
        const res = await request(app).delete(`/api/orders/${createdId}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('should no longer return the deleted order', async () => {
        const res = await request(app).get('/api/orders?date=2026-04-07');
        const found = res.body.orders.find(o => o.bookName === 'Delete Me');
        expect(found).toBeUndefined();
    });
});
