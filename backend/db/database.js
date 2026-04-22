// db/database.js
'use strict';
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'momente.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    email      TEXT UNIQUE NOT NULL,
    password   TEXT NOT NULL,
    name       TEXT NOT NULL,
    role       TEXT DEFAULT 'customer',
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS dials (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    price    INTEGER NOT NULL,
    in_stock INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS cases (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    price    INTEGER NOT NULL,
    in_stock INTEGER DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS configurations (
    id          TEXT PRIMARY KEY,
    user_id     TEXT,
    name        TEXT DEFAULT 'My Build',
    dial_id     TEXT NOT NULL,
    case_id     TEXT NOT NULL,
    hands       TEXT NOT NULL,
    strap       TEXT NOT NULL,
    size        TEXT NOT NULL,
    total_price INTEGER NOT NULL,
    created_at  TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE TABLE IF NOT EXISTS cart_items (
    id               TEXT PRIMARY KEY,
    user_id          TEXT,
    session_id       TEXT,
    configuration_id TEXT NOT NULL,
    quantity         INTEGER DEFAULT 1,
    added_at         TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (configuration_id) REFERENCES configurations(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS orders (
    id               TEXT PRIMARY KEY,
    user_id          TEXT,
    session_id       TEXT,
    status           TEXT DEFAULT 'pending',
    total_price      INTEGER NOT NULL,
    shipping_name    TEXT,
    shipping_email   TEXT,
    shipping_address TEXT,
    notes            TEXT,
    created_at       TEXT DEFAULT (datetime('now')),
    updated_at       TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id               TEXT PRIMARY KEY,
    order_id         TEXT NOT NULL,
    configuration_id TEXT NOT NULL,
    quantity         INTEGER DEFAULT 1,
    unit_price       INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS ar_sessions (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    session_id TEXT,
    dial_id    TEXT,
    case_id    TEXT,
    duration_s INTEGER,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Seed dials
if (db.prepare('SELECT COUNT(*) as c FROM dials').get().c === 0) {
  const ins = db.prepare('INSERT INTO dials (id,name,price) VALUES (?,?,?)');
  const seedDials = db.transaction(() => [
    ['Purple_Diver','Purple Diver',3000],['Teal_Wave','Teal Wave',2500],
    ['Mint_Skeleton','Mint Skeleton',5500],['Spiral_Roman','Spiral Roman',4500],
    ['Mint_Honeycomb','Mint Honeycomb',3500],['Green_Skeleton','Green Skeleton',5500],
    ['Arabic_Pink','Arabic Pink',3500],['Arabic_Grey','Arabic Grey',3000],
    ['Teal_Honeycomb','Teal Honeycomb',4000],['Casino_Roulette','Casino Roulette',6000],
    ['Arabic_Olive','Arabic Olive',3000],['Black_Floral','Black Floral',5000],
    ['Arabic_Silver','Arabic Silver',3000],['Green_Honeycomb','Green Honeycomb',4000],
    ['Arabic_Blue','Arabic Blue',3500],
  ].forEach(d => ins.run(...d)));
  seedDials();
}

// Seed cases
if (db.prepare('SELECT COUNT(*) as c FROM cases').get().c === 0) {
  const ins = db.prepare('INSERT INTO cases (id,name,price) VALUES (?,?,?)');
  const seedCases = db.transaction(() => [
    ['GMT_Batman','GMT Batman',6500],['Full_Black_PVD','Full Black PVD',8000],
    ['Silver_Fluted','Silver Fluted',5500],['Gold_Fluted','Gold Fluted',7500],
    ['Rose_Gold_Fluted','Rose Gold Fluted',7000],['Sub_Black_Bezel','Sub Black Bezel',6000],
    ['Green_Sub','Green Sub',6500],['GMT_Pepsi','GMT Pepsi',6500],
  ].forEach(c => ins.run(...c)));
  seedCases();
}

module.exports = db;
