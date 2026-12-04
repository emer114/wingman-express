const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from root folder (HTML, CSS, JS, images)
app.use(express.static(path.join(__dirname, '..')));

// Serve index.html for root route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.get('/kitchen.html', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'kitchen.html'));
});

app.get('/order.html', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'order.html'));
});

app.get('/dispatch.html', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dispatch.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});