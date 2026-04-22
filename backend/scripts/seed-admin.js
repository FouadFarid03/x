// scripts/seed-admin.js
// Usage: node scripts/seed-admin.js admin@example.com yourpassword
'use strict';
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const db = require('../db/database');

const [,, email, password] = process.argv;
if (!email || !password) {
  console.error('Usage: node scripts/seed-admin.js <email> <password>');
  process.exit(1);
}
if (password.length < 8) {
  console.error('Password must be at least 8 characters');
  process.exit(1);
}

const existing = db.prepare('SELECT id,role FROM users WHERE email=?').get(email.toLowerCase());
if (existing) {
  db.prepare("UPDATE users SET role='admin' WHERE email=?").run(email.toLowerCase());
  console.log(`✓ Updated existing user ${email} to admin`);
} else {
  const id = uuid(), hash = bcrypt.hashSync(password, 10);
  db.prepare("INSERT INTO users (id,email,password,name,role) VALUES (?,?,?,'Admin','admin')")
    .run(id, email.toLowerCase(), hash);
  console.log(`✓ Created admin account: ${email}`);
}
process.exit(0);
