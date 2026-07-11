const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/status', (req, res) => {
  res.json({
    message: 'Self-Healing App v1.0',
    timestamp: new Date().toISOString(),
    host: process.env.HOSTNAME || 'unknown'
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy' });
});

app.get('/error', (req, res) => {
  res.status(500).json({ error: 'Intentional error!' });
});

app.listen(PORT, () => {
  console.log(`App running on port ${PORT}`);
});
