const API_KEY = process.env.API_KEY;

const authMiddleware = (req, res, next) => {
    // Skip auth if no API_KEY is configured (development mode)
    if (!API_KEY) {
        return next();
    }

    const authHeader = req.headers['authorization'];
    const providedKey = authHeader && authHeader.replace('Bearer ', '');

    if (!providedKey || providedKey !== API_KEY) {
        return res.status(401).json({ error: 'Unauthorized: Invalid or missing API key' });
    }

    next();
};

module.exports = { authMiddleware };
