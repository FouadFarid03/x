// routes/index.js  — all routes combined
'use strict';
const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const db       = require('../db/database');
const { requireAuth, optionalAuth, requireAdmin, SECRET } = require('../middleware/auth');

const router = express.Router();
const BASE_PRICE = 29900;

// ── helpers ──────────────────────────────────────────────────────────────────
const HAND_PRICES  = {'Baton Silver':0,'Sword Gold':2000,'Skeleton Black':3500,'Lume Blue':2500};
const STRAP_PRICES = {'Black Leather':0,'Brown Leather':1500,'NATO Olive':2000,'Jubilee Steel':8500,'Rubber Black':2500};
const SIZE_PRICES  = {'36mm':-1000,'40mm':0,'38mm':-1000,'42mm':0,'44mm':0};

function calcTotal(dial_id, case_id, hands, strap, size) {
  const d = db.prepare('SELECT price FROM dials WHERE id=?').get(dial_id);
  const c = db.prepare('SELECT price FROM cases WHERE id=?').get(case_id);
  if (!d || !c) return null;
  return BASE_PRICE + d.price + c.price + (HAND_PRICES[hands]||0) + (STRAP_PRICES[strap]||0) + (SIZE_PRICES[size]||0);
}

function owner(req) {
  return { user_id: req.user?.id||null, session_id: req.headers['x-session-id']||req.body?.session_id||null };
}

// ── AUTH ──────────────────────────────────────────────────────────────────────
router.post('/auth/register', (req,res) => {
  const { email, password, name } = req.body;
  if (!email||!password||!name) return res.status(400).json({error:'email, password, name required'});
  if (password.length < 8) return res.status(400).json({error:'Password min 8 chars'});
  if (db.prepare('SELECT id FROM users WHERE email=?').get(email.toLowerCase()))
    return res.status(409).json({error:'Email already registered'});
  const id = uuid(), hash = bcrypt.hashSync(password, 10);
  db.prepare('INSERT INTO users (id,email,password,name) VALUES (?,?,?,?)').run(id,email.toLowerCase(),hash,name);
  const token = jwt.sign({id,email:email.toLowerCase(),role:'customer'},SECRET,{expiresIn:'7d'});
  res.status(201).json({token,user:{id,email:email.toLowerCase(),name,role:'customer'}});
});

router.post('/auth/login', (req,res) => {
  const { email, password } = req.body;
  if (!email||!password) return res.status(400).json({error:'email and password required'});
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email.toLowerCase());
  if (!user||!bcrypt.compareSync(password,user.password))
    return res.status(401).json({error:'Invalid email or password'});
  const token = jwt.sign({id:user.id,email:user.email,role:user.role},SECRET,{expiresIn:'7d'});
  res.json({token,user:{id:user.id,email:user.email,name:user.name,role:user.role}});
});

router.get('/auth/me', requireAuth, (req,res) => {
  const u = db.prepare('SELECT id,email,name,role,created_at FROM users WHERE id=?').get(req.user.id);
  if (!u) return res.status(404).json({error:'Not found'});
  res.json(u);
});

// ── PRODUCTS ──────────────────────────────────────────────────────────────────
router.get('/products/dials', (_req,res) => {
  res.json(db.prepare('SELECT * FROM dials ORDER BY name').all().map(d=>({...d,price:d.price/100,in_stock:!!d.in_stock})));
});
router.get('/products/cases', (_req,res) => {
  res.json(db.prepare('SELECT * FROM cases ORDER BY name').all().map(c=>({...c,price:c.price/100,in_stock:!!c.in_stock})));
});
router.put('/products/dials/:id', requireAdmin, (req,res) => {
  const {name,price,in_stock} = req.body;
  const u=[],v=[];
  if(name!==undefined){u.push('name=?');v.push(name);}
  if(price!==undefined){u.push('price=?');v.push(Math.round(price*100));}
  if(in_stock!==undefined){u.push('in_stock=?');v.push(in_stock?1:0);}
  if(!u.length) return res.status(400).json({error:'Nothing to update'});
  v.push(req.params.id);
  db.prepare(`UPDATE dials SET ${u.join(',')} WHERE id=?`).run(...v);
  res.json({message:'Updated'});
});
router.put('/products/cases/:id', requireAdmin, (req,res) => {
  const {name,price,in_stock} = req.body;
  const u=[],v=[];
  if(name!==undefined){u.push('name=?');v.push(name);}
  if(price!==undefined){u.push('price=?');v.push(Math.round(price*100));}
  if(in_stock!==undefined){u.push('in_stock=?');v.push(in_stock?1:0);}
  if(!u.length) return res.status(400).json({error:'Nothing to update'});
  v.push(req.params.id);
  db.prepare(`UPDATE cases SET ${u.join(',')} WHERE id=?`).run(...v);
  res.json({message:'Updated'});
});

// ── CONFIGURATIONS ────────────────────────────────────────────────────────────
router.post('/configurations', optionalAuth, (req,res) => {
  const {dial_id,case_id,hands,strap,size,name} = req.body;
  if (!dial_id||!case_id||!hands||!strap||!size)
    return res.status(400).json({error:'dial_id, case_id, hands, strap, size required'});
  const dial = db.prepare('SELECT * FROM dials WHERE id=? AND in_stock=1').get(dial_id);
  const cas  = db.prepare('SELECT * FROM cases WHERE id=? AND in_stock=1').get(case_id);
  if (!dial) return res.status(404).json({error:'Dial not found or out of stock'});
  if (!cas)  return res.status(404).json({error:'Case not found or out of stock'});
  const total = calcTotal(dial_id,case_id,hands,strap,size);
  if (!total) return res.status(400).json({error:'Could not calculate price'});
  const id = uuid();
  db.prepare('INSERT INTO configurations (id,user_id,name,dial_id,case_id,hands,strap,size,total_price) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id,req.user?.id||null,name||'My Build',dial_id,case_id,hands,strap,size,total);
  res.status(201).json({id,name:name||'My Build',dial_id,case_id,hands,strap,size,
    total_price:total/100,dial_name:dial.name,case_name:cas.name});
});

router.get('/configurations', requireAuth, (req,res) => {
  const rows = db.prepare(`SELECT c.*,d.name as dial_name,ca.name as case_name
    FROM configurations c JOIN dials d ON c.dial_id=d.id JOIN cases ca ON c.case_id=ca.id
    WHERE c.user_id=? ORDER BY c.created_at DESC`).all(req.user.id);
  res.json(rows.map(r=>({...r,total_price:r.total_price/100})));
});

router.get('/configurations/:id', optionalAuth, (req,res) => {
  const c = db.prepare(`SELECT c.*,d.name as dial_name,ca.name as case_name
    FROM configurations c JOIN dials d ON c.dial_id=d.id JOIN cases ca ON c.case_id=ca.id
    WHERE c.id=?`).get(req.params.id);
  if (!c) return res.status(404).json({error:'Not found'});
  if (c.user_id && c.user_id!==req.user?.id && req.user?.role!=='admin')
    return res.status(403).json({error:'Access denied'});
  res.json({...c,total_price:c.total_price/100});
});

router.delete('/configurations/:id', requireAuth, (req,res) => {
  const c = db.prepare('SELECT * FROM configurations WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({error:'Not found'});
  if (c.user_id!==req.user.id && req.user.role!=='admin') return res.status(403).json({error:'Access denied'});
  db.prepare('DELETE FROM configurations WHERE id=?').run(req.params.id);
  res.json({message:'Deleted'});
});

// ── CART ──────────────────────────────────────────────────────────────────────
router.get('/cart', optionalAuth, (req,res) => {
  const {user_id,session_id} = owner(req);
  if (!user_id && !session_id) return res.json({items:[],total:0,count:0});
  const clause = user_id ? 'ci.user_id=?' : 'ci.session_id=?';
  const param  = user_id || session_id;
  const items  = db.prepare(`SELECT ci.id,ci.quantity,ci.added_at,
    co.id as config_id,co.name as config_name,co.hands,co.strap,co.size,co.total_price,
    d.id as dial_id,d.name as dial_name,ca.id as case_id,ca.name as case_name
    FROM cart_items ci JOIN configurations co ON ci.configuration_id=co.id
    JOIN dials d ON co.dial_id=d.id JOIN cases ca ON co.case_id=ca.id
    WHERE ${clause} ORDER BY ci.added_at DESC`).all(param);
  const total = items.reduce((s,i)=>s+(i.total_price*i.quantity),0);
  res.json({items:items.map(i=>({...i,total_price:i.total_price/100})),total:total/100,count:items.reduce((s,i)=>s+i.quantity,0)});
});

router.post('/cart', optionalAuth, (req,res) => {
  const {configuration_id,quantity=1} = req.body;
  const {user_id,session_id} = owner(req);
  if (!configuration_id) return res.status(400).json({error:'configuration_id required'});
  if (!user_id && !session_id) return res.status(400).json({error:'x-session-id header required for guest cart'});
  const config = db.prepare('SELECT id FROM configurations WHERE id=?').get(configuration_id);
  if (!config) return res.status(404).json({error:'Configuration not found'});
  const existing = user_id
    ? db.prepare('SELECT id,quantity FROM cart_items WHERE user_id=? AND configuration_id=?').get(user_id,configuration_id)
    : db.prepare('SELECT id,quantity FROM cart_items WHERE session_id=? AND configuration_id=?').get(session_id,configuration_id);
  if (existing) {
    db.prepare('UPDATE cart_items SET quantity=? WHERE id=?').run(existing.quantity+quantity,existing.id);
    return res.json({message:'Quantity updated',cart_item_id:existing.id});
  }
  const id = uuid();
  db.prepare('INSERT INTO cart_items (id,user_id,session_id,configuration_id,quantity) VALUES (?,?,?,?,?)')
    .run(id,user_id,session_id,configuration_id,quantity);
  res.status(201).json({message:'Added to cart',cart_item_id:id});
});

router.put('/cart/:id', optionalAuth, (req,res) => {
  const {quantity} = req.body;
  if (!quantity||quantity<1) return res.status(400).json({error:'quantity must be >= 1'});
  const {user_id,session_id} = owner(req);
  const item = db.prepare('SELECT * FROM cart_items WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({error:'Not found'});
  if (user_id&&item.user_id!==user_id) return res.status(403).json({error:'Access denied'});
  if (!user_id&&item.session_id!==session_id) return res.status(403).json({error:'Access denied'});
  db.prepare('UPDATE cart_items SET quantity=? WHERE id=?').run(quantity,req.params.id);
  res.json({message:'Updated'});
});

router.delete('/cart/:id', optionalAuth, (req,res) => {
  const {user_id,session_id} = owner(req);
  const item = db.prepare('SELECT * FROM cart_items WHERE id=?').get(req.params.id);
  if (!item) return res.status(404).json({error:'Not found'});
  if (user_id&&item.user_id!==user_id) return res.status(403).json({error:'Access denied'});
  if (!user_id&&item.session_id!==session_id) return res.status(403).json({error:'Access denied'});
  db.prepare('DELETE FROM cart_items WHERE id=?').run(req.params.id);
  res.json({message:'Removed'});
});

router.post('/cart/merge', requireAuth, (req,res) => {
  const {session_id} = req.body;
  if (!session_id) return res.status(400).json({error:'session_id required'});
  const guestItems = db.prepare('SELECT * FROM cart_items WHERE session_id=?').all(session_id);
  const merge = db.transaction(() => {
    for (const item of guestItems) {
      const existing = db.prepare('SELECT id,quantity FROM cart_items WHERE user_id=? AND configuration_id=?')
        .get(req.user.id,item.configuration_id);
      if (existing) {
        db.prepare('UPDATE cart_items SET quantity=? WHERE id=?').run(existing.quantity+item.quantity,existing.id);
        db.prepare('DELETE FROM cart_items WHERE id=?').run(item.id);
      } else {
        db.prepare('UPDATE cart_items SET user_id=?,session_id=NULL WHERE id=?').run(req.user.id,item.id);
      }
    }
  });
  merge();
  res.json({message:`Merged ${guestItems.length} item(s)`});
});

// ── ORDERS ────────────────────────────────────────────────────────────────────
const VALID_STATUSES = ['pending','confirmed','building','shipped','delivered','cancelled'];

router.post('/orders/checkout', optionalAuth, (req,res) => {
  const {session_id,shipping_name,shipping_email,shipping_address,notes} = req.body;
  const user_id = req.user?.id||null;
  if (!shipping_name||!shipping_email) return res.status(400).json({error:'shipping_name and shipping_email required'});
  const cartItems = user_id
    ? db.prepare(`SELECT ci.*,co.total_price,co.dial_id,co.case_id FROM cart_items ci
        JOIN configurations co ON ci.configuration_id=co.id WHERE ci.user_id=?`).all(user_id)
    : db.prepare(`SELECT ci.*,co.total_price,co.dial_id,co.case_id FROM cart_items ci
        JOIN configurations co ON ci.configuration_id=co.id WHERE ci.session_id=?`).all(session_id);
  if (!cartItems.length) return res.status(400).json({error:'Cart is empty'});
  const totalPrice = cartItems.reduce((s,i)=>s+i.total_price*i.quantity,0);
  const orderId = uuid();
  const createOrder = db.transaction(() => {
    db.prepare('INSERT INTO orders (id,user_id,session_id,total_price,shipping_name,shipping_email,shipping_address,notes) VALUES (?,?,?,?,?,?,?,?)')
      .run(orderId,user_id,session_id||null,totalPrice,shipping_name,shipping_email,JSON.stringify(shipping_address||{}),notes||null);
    const insItem = db.prepare('INSERT INTO order_items (id,order_id,configuration_id,quantity,unit_price) VALUES (?,?,?,?,?)');
    cartItems.forEach(i => insItem.run(uuid(),orderId,i.configuration_id,i.quantity,i.total_price));
    if (user_id) db.prepare('DELETE FROM cart_items WHERE user_id=?').run(user_id);
    else db.prepare('DELETE FROM cart_items WHERE session_id=?').run(session_id);
  });
  createOrder();
  res.status(201).json({message:'Order placed',order_id:orderId,total:totalPrice/100,status:'pending'});
});

router.get('/orders', requireAuth, (req,res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC').all(req.user.id);
  res.json(orders.map(o=>({...o,total_price:o.total_price/100,shipping_address:JSON.parse(o.shipping_address||'{}')})));
});

router.get('/orders/admin/all', requireAdmin, (req,res) => {
  const {status,page=1,limit=50} = req.query;
  const offset = (page-1)*limit;
  const q = status ? db.prepare('SELECT * FROM orders WHERE status=? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(status,limit,offset)
                   : db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ? OFFSET ?').all(limit,offset);
  const total = status ? db.prepare('SELECT COUNT(*) as c FROM orders WHERE status=?').get(status).c
                       : db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  res.json({orders:q.map(o=>({...o,total_price:o.total_price/100,shipping_address:JSON.parse(o.shipping_address||'{}')})),total});
});

router.get('/orders/:id', optionalAuth, (req,res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if (!order) return res.status(404).json({error:'Not found'});
  if (order.user_id&&order.user_id!==req.user?.id&&req.user?.role!=='admin') return res.status(403).json({error:'Access denied'});
  const items = db.prepare(`SELECT oi.*,co.name as config_name,co.hands,co.strap,co.size,d.name as dial_name,ca.name as case_name
    FROM order_items oi JOIN configurations co ON oi.configuration_id=co.id
    JOIN dials d ON co.dial_id=d.id JOIN cases ca ON co.case_id=ca.id WHERE oi.order_id=?`).all(req.params.id);
  res.json({...order,total_price:order.total_price/100,shipping_address:JSON.parse(order.shipping_address||'{}'),
    items:items.map(i=>({...i,unit_price:i.unit_price/100}))});
});

router.put('/orders/:id/status', requireAdmin, (req,res) => {
  const {status} = req.body;
  if (!VALID_STATUSES.includes(status)) return res.status(400).json({error:`status must be one of: ${VALID_STATUSES.join(', ')}`});
  if (!db.prepare('SELECT id FROM orders WHERE id=?').get(req.params.id)) return res.status(404).json({error:'Not found'});
  db.prepare("UPDATE orders SET status=?,updated_at=datetime('now') WHERE id=?").run(status,req.params.id);
  res.json({message:`Status updated to "${status}"`});
});

// ── AR ANALYTICS ──────────────────────────────────────────────────────────────
router.post('/ar/session', optionalAuth, (req,res) => {
  const {dial_id,case_id,duration_s,session_id} = req.body;
  if (!dial_id||!case_id) return res.status(400).json({error:'dial_id and case_id required'});
  db.prepare('INSERT INTO ar_sessions (id,user_id,session_id,dial_id,case_id,duration_s) VALUES (?,?,?,?,?,?)')
    .run(uuid(),req.user?.id||null,session_id||null,dial_id,case_id,duration_s||null);
  res.status(201).json({message:'Logged'});
});

router.get('/ar/analytics', requireAdmin, (req,res) => {
  const popular = db.prepare(`SELECT a.dial_id,d.name as dial_name,a.case_id,ca.name as case_name,
    COUNT(*) as tries,AVG(a.duration_s) as avg_duration_s
    FROM ar_sessions a JOIN dials d ON a.dial_id=d.id JOIN cases ca ON a.case_id=ca.id
    GROUP BY a.dial_id,a.case_id ORDER BY tries DESC LIMIT 20`).all();
  const total = db.prepare('SELECT COUNT(*) as c FROM ar_sessions').get().c;
  res.json({total_sessions:total,popular_combinations:popular});
});

// ── HEALTH ────────────────────────────────────────────────────────────────────
router.get('/health', (_req,res) => res.json({status:'ok',service:'Momente API',time:new Date().toISOString()}));

module.exports = router;
