/**
 * Local Dev Server
 * Serves frontend on /
 * Serves backend on /api/weather
 * 
 * Usage: node server.js
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { main } = require('./backend/action');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.static(path.join(__dirname, 'frontend')));

// Mock Backend Endpoint
app.get('/api/weather', async (req, res) => {
    try {
        // Pass request query params to the IBM Function action
        // Mocking an empty/missing Cloudant key to trigger "local mode"
        const result = await main(req.query);

        // Map the IBM Function response structure (statusCode, body, headers) to Express
        if (result.headers) res.set(result.headers);
        res.status(result.statusCode || 200).json(result.body);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Local Server Error" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Frontend: http://localhost:${PORT}`);
    console.log(`Backend:  http://localhost:${PORT}/api/weather`);
});
