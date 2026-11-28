const express = require('express');
const path = require('path');
const download = require('./api/download');
const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.post('/api/download', download);
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Ejaak Downloader jalan di http://localhost:${port}`));
