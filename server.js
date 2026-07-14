const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

const imagesDir = path.join(__dirname, 'public', 'images');
fs.mkdirSync(imagesDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, imagesDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      const key = req.params.id || 'hero';
      cb(null, `${key}-${Date.now()}${ext}`);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    cb(ok ? null : new Error('Only JPG, PNG or WEBP images are allowed'), ok);
  }
});

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ---- Auth helpers -------------------------------------------------------
// Passwords are hashed with scrypt (built into Node — no extra dependency).
// Sessions live in memory as a token -> {role, email} map, sent to the
// browser as an httpOnly cookie. This is fine for a small/testing site;
// swap for a real session store (e.g. Redis) once you have real traffic,
// since sessions reset whenever the server restarts.

const sessions = new Map();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const check = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

function createSession(res, role, identity) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { role, ...identity });
  res.cookie('sid', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
  return token;
}

function destroySession(req, res) {
  const token = req.cookies && req.cookies.sid;
  if (token) sessions.delete(token);
  res.clearCookie('sid');
}

function getSession(req) {
  const token = req.cookies && req.cookies.sid;
  if (!token) return null;
  return sessions.get(token) || null;
}

function requireUser(req, res, next) {
  const session = getSession(req);
  if (!session || session.role !== 'user') return res.status(401).json({ error: 'Not logged in' });
  req.session = session;
  next();
}

function requireAdmin(req, res, next) {
  const session = getSession(req);
  if (!session || session.role !== 'admin') return res.status(401).json({ error: 'Admin login required' });
  req.session = session;
  next();
}

// Seed a default admin account the first time the server runs, so there's
// always a way in. CHANGE THIS PASSWORD after first login.
(function ensureDefaultAdmin() {
  const store = db.load();
  if (store.admins.length === 0) {
    store.admins.push({
      username: 'admin',
      password: hashPassword('essentia123'),
      createdAt: new Date().toISOString()
    });
    db.save(store);
    console.log('Created default admin login → username: admin  password: essentia123 (change this!)');
  }
})();

const PRODUCTS = [
  {
    id: 'defense', sku: 'ESN-DDS-30', step: '01',
    name: 'Daily Defense Serum',
    tag: 'Protect + Hydrate + Anti-Pollution',
    actives: 'Niacinamide, Antioxidants, Hyaluronic Acid',
    price: 1499, metrics: ['oiliness', 'redness', 'pigmentation'],
    image: '/images/defense-serum.jpg'
  },
  {
    id: 'recovery', sku: 'ESN-NRS-30', step: '02',
    name: 'Night Recovery Serum',
    tag: 'Repair + Renew + Strengthen',
    actives: 'Peptides, Ceramides, Bakuchiol',
    price: 1699, metrics: ['wrinkles', 'acne', 'darkCircles'],
    image: '/images/recovery-serum.jpg'
  },
  {
    id: 'shield', sku: 'ESN-DSS-50', step: '03',
    name: 'Daily Shield Sunscreen',
    tag: 'SPF 50 PA++++ Broad Spectrum',
    actives: 'Invisible Finish, No White Cast',
    price: 999, metrics: ['pigmentation', 'redness'],
    image: '/images/shield-sunscreen.jpg'
  }
];

app.get('/api/products', (req, res) => {
  const store = db.load();
  const products = PRODUCTS.map(p => ({
    ...p,
    image: store.productImages[p.id] || p.image
  }));
  res.json(products);
});

// List products for the admin "Products" panel, including current image
app.get('/api/admin/products', requireAdmin, (req, res) => {
  const store = db.load();
  const products = PRODUCTS.map(p => ({
    ...p,
    image: store.productImages[p.id] || p.image
  }));
  res.json(products);
});

// Upload/replace a product photo
app.post('/api/admin/products/:id/image', requireAdmin, (req, res) => {
  const product = PRODUCTS.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No image file received' });

    const store = db.load();

    // Clean up a previously admin-uploaded file for this product, if any
    const previous = store.productImages[product.id];
    if (previous && previous.startsWith('/images/')) {
      const prevPath = path.join(__dirname, 'public', previous);
      fs.unlink(prevPath, () => {}); // best-effort, ignore errors
    }

    store.productImages[product.id] = `/images/${req.file.filename}`;
    db.save(store);

    res.json({ id: product.id, image: store.productImages[product.id] });
  });
});

// Public: any images the admin has set for site sections (currently just the homepage hero)
app.get('/api/site-images', (req, res) => {
  const store = db.load();
  res.json(store.siteImages);
});

// Upload/replace the homepage hero image
app.post('/api/admin/site-images/hero', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No image file received' });

    const store = db.load();

    const previous = store.siteImages.hero;
    if (previous && previous.startsWith('/images/')) {
      const prevPath = path.join(__dirname, 'public', previous);
      fs.unlink(prevPath, () => {});
    }

    store.siteImages.hero = `/images/${req.file.filename}`;
    db.save(store);

    res.json({ hero: store.siteImages.hero });
  });
});

// ---- Customer auth -------------------------------------------------------

app.post('/api/signup', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const store = db.load();
  if (store.users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  store.users.push({
    name, email,
    password: hashPassword(password),
    createdAt: new Date().toISOString()
  });
  db.save(store);

  createSession(res, 'user', { email, name });
  res.json({ name, email });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  const store = db.load();
  const user = store.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user || !verifyPassword(password, user.password)) {
    return res.status(401).json({ error: 'Incorrect email or password' });
  }

  createSession(res, 'user', { email: user.email, name: user.name });
  res.json({ name: user.name, email: user.email });
});

app.post('/api/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const session = getSession(req);
  if (!session) return res.json({ loggedIn: false });
  res.json({ loggedIn: true, role: session.role, email: session.email, name: session.name });
});

// A logged-in customer's own order history
app.get('/api/account/orders', requireUser, (req, res) => {
  const store = db.load();
  const orders = store.orders.filter(o => o.customerEmail.toLowerCase() === req.session.email.toLowerCase());
  res.json(orders);
});

// ---- Admin auth -----------------------------------------------------------

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

  const store = db.load();
  const admin = store.admins.find(a => a.username.toLowerCase() === username.toLowerCase());
  if (!admin || !verifyPassword(password, admin.password)) {
    return res.status(401).json({ error: 'Incorrect username or password' });
  }

  createSession(res, 'admin', { username: admin.username });
  res.json({ username: admin.username });
});

// The admin dashboard page itself requires a valid session — otherwise
// send the visitor to the admin login page instead of leaking the page.
app.get('/admin.html', (req, res) => {
  const session = getSession(req);
  if (!session || session.role !== 'admin') return res.redirect('/admin-login.html');
  res.sendFile(path.join(__dirname, 'private', 'admin.html'));
});

app.post('/api/checkout', (req, res) => {
  const { name, email, phone, address, city, pincode, payment, items, quiz, metrics } = req.body;

  if (!name || !email || !items || !items.length) {
    return res.status(400).json({ error: 'Missing required order details' });
  }

  const store = db.load();

  let customer = store.customers.find(c => c.email === email);
  if (!customer) {
    customer = {
      id: 'C-' + Math.floor(1000 + Math.random() * 9000),
      name, email, phone,
      skinType: quiz && quiz.skinType ? quiz.skinType : 'Not specified',
      quiz: quiz || {},
      joined: new Date().toISOString().slice(0, 10),
      orderCount: 0
    };
    store.customers.push(customer);
  } else {
    customer.quiz = quiz || customer.quiz;
    if (quiz && quiz.skinType) customer.skinType = quiz.skinType;
  }

  if (metrics) {
    store.skinReports.push({
      id: crypto.randomUUID(),
      customerEmail: email,
      customerName: name,
      date: new Date().toISOString().slice(0, 10),
      ...metrics
    });
  }

  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const shipping = total > 1999 ? 0 : 79;

  items.forEach(item => {
    const stockItem = store.inventory.find(inv => inv.sku === item.sku);
    if (stockItem) stockItem.stock = Math.max(0, stockItem.stock - item.qty);
  });

  const order = {
    id: 'ESN-' + Math.floor(100000 + Math.random() * 900000),
    customerEmail: email,
    customerName: name,
    address, city, pincode, payment,
    date: new Date().toISOString().slice(0, 10),
    items,
    total: total + shipping,
    status: 'Processing'
  };

  store.orders.unshift(order);
  customer.orderCount = (customer.orderCount || 0) + 1;

  db.save(store);
  res.json({ orderId: order.id, total: order.total });
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const store = db.load();
  const revenue = store.orders
    .filter(o => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  res.json({
    revenue,
    orderCount: store.orders.length,
    customerCount: store.customers.length,
    lowStockCount: store.inventory.filter(i => i.stock <= i.reorderAt).length
  });
});

app.get('/api/admin/customers', requireAdmin, (req, res) => {
  res.json(db.load().customers);
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  res.json(db.load().orders);
});

app.get('/api/admin/skin-reports', requireAdmin, (req, res) => {
  res.json(db.load().skinReports);
});

app.get('/api/admin/inventory', requireAdmin, (req, res) => {
  res.json(db.load().inventory);
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const store = db.load();
  const order = store.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  order.status = req.body.status || order.status;
  db.save(store);
  res.json(order);
});

app.patch('/api/admin/inventory/:sku', requireAdmin, (req, res) => {
  const store = db.load();
  const item = store.inventory.find(i => i.sku === req.params.sku);
  if (!item) return res.status(404).json({ error: 'SKU not found' });
  if (typeof req.body.stock === 'number') item.stock = req.body.stock;
  db.save(store);
  res.json(item);
});

app.listen(PORT, () => {
  console.log(`Essentia server running on http://localhost:${PORT}`);
});
