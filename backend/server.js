'use strict';

// Auto-create .env from .env.example if missing
const fs   = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '.env');
if (!fs.existsSync(envPath) && fs.existsSync(path.join(__dirname, '.env.example'))) {
  fs.copyFileSync(path.join(__dirname, '.env.example'), envPath);
  console.log('  Created .env automatically');
}
require('dotenv').config();

const express = require('express');
const cors    = require('cors');

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: ['http://localhost:3000','http://localhost:8080','http://127.0.0.1:8080',
           'http://localhost:5500','http://127.0.0.1:5500','http://localhost:3001'],
  credentials: true,
}));
app.use(express.json({ limit: '2mb' }));

app.use((req,res,next) => {
  const t = Date.now();
  res.on('finish', () => {
    const c = res.statusCode >= 400 ? '\x1b[31m' : '\x1b[32m';
    console.log(`  ${c}${req.method}\x1b[0m ${req.path} ${res.statusCode} (${Date.now()-t}ms)`);
  });
  next();
});

app.use('/api', require('./routes/index'));

// Serve frontend from ../public
const pub = path.join(__dirname, '..', 'public');
app.use(express.static(pub));
app.get('*', (req,res,next) => {
  if (req.path.startsWith('/api')) return next();
  const idx = path.join(pub, 'index.html');
  if (fs.existsSync(idx)) return res.sendFile(idx);
  next();
});

app.use((err,req,res,_next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`\n  \x1b[36mMomente\x1b[0m`);
  console.log(`  App      →  \x1b[4mhttp://localhost:${PORT}\x1b[0m`);
  console.log(`  Admin    →  \x1b[4mhttp://localhost:${PORT}/admin.html\x1b[0m`);
  console.log(`  API      →  \x1b[4mhttp://localhost:${PORT}/api/health\x1b[0m\n`);
});

module.exports = app;
