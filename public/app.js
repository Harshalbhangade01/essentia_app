let PRODUCTS = [];
let currentUser = null;

const state = {
  quiz: {},
  photos: { front: null, left: null, right: null },
  metrics: null,
  cart: []
};

async function loadProducts() {
  const res = await fetch('/api/products');
  PRODUCTS = await res.json();
  renderProducts();
}

async function loadHeroImage() {
  const res = await fetch('/api/site-images');
  const data = await res.json();
  if (data.hero) {
    document.getElementById('heroBottle').innerHTML =
      `<img src="${data.hero}" alt="Essentia" style="width:100%;max-width:320px;border-radius:16px;object-fit:cover;">`;
  }
}
loadHeroImage();

async function checkAuth() {
  const res = await fetch('/api/me');
  const data = await res.json();
  const link = document.getElementById('accountLink');
  if (data.loggedIn) {
    currentUser = data;
    link.textContent = `Hi, ${data.name.split(' ')[0]} · Sign out`;
    link.href = '#';
    link.onclick = async (e) => {
      e.preventDefault();
      await fetch('/api/logout', { method: 'POST' });
      window.location.reload();
    };
    // Prefill checkout with the logged-in customer's details
    const emailField = document.querySelector('#checkoutForm [name="email"]');
    if (emailField) emailField.value = data.email;
    const nameParts = data.name.split(' ');
    const firstField = document.querySelector('#checkoutForm [name="firstName"]');
    const lastField = document.querySelector('#checkoutForm [name="lastName"]');
    if (firstField) firstField.value = nameParts[0] || '';
    if (lastField) lastField.value = nameParts.slice(1).join(' ') || '';
  } else {
    currentUser = null;
    link.textContent = 'Sign in';
    link.href = 'login.html';
    link.onclick = null;
  }
}
checkAuth();

function goTo(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.toggle('active', a.dataset.view === viewId));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('[data-nav]').forEach(el => {
  el.addEventListener('click', () => goTo(el.dataset.nav));
});

function bottleIcon(fill) {
  return `<svg viewBox="0 0 100 140" fill="none"><rect x="30" y="24" width="40" height="96" rx="8" fill="${fill}" opacity="0.9"/><rect x="38" y="6" width="24" height="22" rx="4" fill="${fill}"/><ellipse cx="50" cy="6" rx="14" ry="6" fill="${fill}" opacity="0.6"/></svg>`;
}

// Shows the real product photo if one is set; otherwise falls back to the
// placeholder bottle icon. If the image file is missing, it also falls back.
function productMedia(p) {
  if (p.image) {
    return `<img src="${p.image}" alt="${p.name}" onerror="this.replaceWith(document.createRange().createContextualFragment('${bottleIcon('#EFE6D2').replace(/'/g, "\\'")}'))">`;
  }
  return bottleIcon('#EFE6D2');
}

function renderProducts() {
  const grid = document.getElementById('coreGrid');
  grid.innerHTML = PRODUCTS.map(p => `
    <div class="product-card">
      <div class="product-media">${productMedia(p)}</div>
      <div class="product-body">
        <span class="step">STEP ${p.step}</span>
        <h3>${p.name}</h3>
        <span class="tag">${p.tag}</span>
        <span class="tag">${p.actives}</span>
        <span class="price">₹${p.price}</span>
        <div class="product-foot">
          <span style="font-size:12px;color:var(--ink-soft)">30-50 ml</span>
          <button class="btn btn-primary" onclick="addToCart('${p.id}')">Add to cart</button>
        </div>
      </div>
    </div>
  `).join('');
}

const quizQuestions = [
  { key: 'skinType', label: 'Question 1 of 5', title: 'How would you describe your skin?', options: ['Dry', 'Oily', 'Combination', 'Sensitive'] },
  { key: 'concern', label: 'Question 2 of 5', title: 'What is your biggest skin concern right now?', options: ['Acne & breakouts', 'Dark spots & pigmentation', 'Fine lines & wrinkles', 'Dullness & uneven tone'] },
  { key: 'sun', label: 'Question 3 of 5', title: 'How much sun exposure do you get daily?', options: ['Less than 30 minutes', '30 minutes to 2 hours', '2 to 4 hours', 'More than 4 hours'] },
  { key: 'routine', label: 'Question 4 of 5', title: 'How would you describe your current routine?', options: ['No routine yet', 'Cleanser only', 'A few basics', 'Full routine already'] },
  { key: 'age', label: 'Question 5 of 5', title: 'Which age range are you in?', options: ['Under 25', '25 to 34', '35 to 44', '45 and above'] }
];

let quizIndex = 0;

function renderQuiz() {
  const wrap = document.getElementById('quizSteps');
  wrap.innerHTML = quizQuestions.map((q, i) => `
    <div class="quiz-step ${i === 0 ? 'active' : ''}" data-index="${i}">
      <span class="q-label">${q.label}</span>
      <h3>${q.title}</h3>
      <div class="opt-grid">
        ${q.options.map(o => `<div class="opt" data-key="${q.key}" data-value="${o}" onclick="selectOption(this)">${o}</div>`).join('')}
      </div>
    </div>
  `).join('');
  updateQuizProgress();
}

function updateQuizProgress() {
  const bar = document.getElementById('quizProgress');
  bar.innerHTML = quizQuestions.map((_, i) => `<span><i style="width:${i <= quizIndex ? 100 : 0}%"></i></span>`).join('');
  document.getElementById('quizBack').disabled = quizIndex === 0;
  const forward = document.getElementById('quizNext');
  const q = quizQuestions[quizIndex];
  forward.disabled = !state.quiz[q.key];
  forward.textContent = quizIndex === quizQuestions.length - 1 ? 'See my results' : 'Next';
}

function selectOption(el) {
  const key = el.dataset.key;
  const step = el.closest('.quiz-step');
  step.querySelectorAll('.opt').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  state.quiz[key] = el.dataset.value;
  updateQuizProgress();
}

document.getElementById('quizNext').addEventListener('click', () => {
  if (quizIndex < quizQuestions.length - 1) {
    document.querySelector(`.quiz-step[data-index="${quizIndex}"]`).classList.remove('active');
    quizIndex++;
    document.querySelector(`.quiz-step[data-index="${quizIndex}"]`).classList.add('active');
    updateQuizProgress();
  } else {
    goTo('view-upload');
  }
});

document.getElementById('quizBack').addEventListener('click', () => {
  if (quizIndex > 0) {
    document.querySelector(`.quiz-step[data-index="${quizIndex}"]`).classList.remove('active');
    quizIndex--;
    document.querySelector(`.quiz-step[data-index="${quizIndex}"]`).classList.add('active');
    updateQuizProgress();
  }
});

const slots = ['front', 'left', 'right'];

slots.forEach(slot => {
  const input = document.getElementById(`file-${slot}`);
  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      state.photos[slot] = ev.target.result;
      const box = document.getElementById(`slot-${slot}`);
      box.classList.add('filled');
      box.querySelector('.slot-preview').innerHTML = `<img src="${ev.target.result}" alt="${slot} photo">`;
      checkPhotosReady();
    };
    reader.readAsDataURL(file);
  });
});

function checkPhotosReady() {
  const ready = slots.every(s => state.photos[s]);
  document.getElementById('analyzeBtn').disabled = !ready;
}

function sampleImageTone(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 40, 40);
      const data = ctx.getImageData(0, 0, 40, 40).data;
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
      }
      resolve({ r: r / count, g: g / count, b: b / count });
    };
    img.src = src;
  });
}

async function runAnalysis() {
  const btn = document.getElementById('analyzeBtn');
  btn.disabled = true;
  btn.textContent = 'Analyzing your photos...';

  const tones = await Promise.all(slots.map(s => sampleImageTone(state.photos[s])));
  const avg = tones.reduce((acc, t) => ({ r: acc.r + t.r / 3, g: acc.g + t.g / 3, b: acc.b + t.b / 3 }), { r: 0, g: 0, b: 0 });

  const redness = clampScore(((avg.r - avg.g) / 255) * 220 + 20);
  const oiliness = clampScore(((avg.r + avg.g + avg.b) / 3 / 255) * 90 + 10);
  const pigmentation = clampScore(100 - ((avg.g + avg.b) / 2 / 255) * 100 + 8);
  const darkCircles = clampScore(100 - (avg.b / 255) * 100);
  const wrinkles = clampScore(20 + Math.abs(avg.r - avg.b) * 0.4);
  const acne = clampScore(redness * 0.5 + oiliness * 0.3 + rand(5, 20));

  state.metrics = { acne, pigmentation, redness, wrinkles, darkCircles, oiliness };

  setTimeout(() => {
    renderResults();
    goTo('view-results');
  }, 900);
}

function clampScore(v) {
  return Math.max(6, Math.min(94, Math.round(v)));
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

const metricLabels = {
  acne: 'Acne',
  pigmentation: 'Pigmentation',
  redness: 'Redness',
  wrinkles: 'Wrinkles',
  darkCircles: 'Dark circles',
  oiliness: 'Oiliness'
};

function renderResults() {
  const m = state.metrics;
  const list = document.getElementById('metricList');
  list.innerHTML = Object.keys(metricLabels).map(k => `
    <div class="metric-row">
      <span class="m-name">${metricLabels[k]}</span>
      <span class="m-bar"><i style="width:${m[k]}%"></i></span>
      <span class="m-val">${m[k]}</span>
    </div>
  `).join('');

  drawRadar(m);
  renderRecommendations();
}

function drawRadar(m) {
  const keys = Object.keys(metricLabels);
  const cx = 170, cy = 170, r = 130;
  const points = keys.map((k, i) => {
    const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
    const val = m[k] / 100;
    const x = cx + Math.cos(angle) * r * val;
    const y = cy + Math.sin(angle) * r * val;
    return `${x},${y}`;
  }).join(' ');

  const rings = [0.25, 0.5, 0.75, 1].map(f => {
    const ringPts = keys.map((_, i) => {
      const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
      const x = cx + Math.cos(angle) * r * f;
      const y = cy + Math.sin(angle) * r * f;
      return `${x},${y}`;
    }).join(' ');
    return `<polygon points="${ringPts}" fill="none" stroke="#E3DAC4" stroke-width="1"/>`;
  }).join('');

  const labels = keys.map((k, i) => {
    const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
    const x = cx + Math.cos(angle) * (r + 30);
    const y = cy + Math.sin(angle) * (r + 30);
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="12" fill="#77705F" font-family="Jost">${metricLabels[k]}</text>`;
  }).join('');

  document.getElementById('radarChart').innerHTML = `
    <svg viewBox="0 0 340 340" width="100%">
      ${rings}
      <polygon points="${points}" fill="rgba(177,139,76,0.28)" stroke="#B18B4C" stroke-width="2"/>
      ${labels}
    </svg>
  `;
}

function renderRecommendations() {
  const m = state.metrics;
  const scored = PRODUCTS.map(p => {
    const score = p.metrics.reduce((s, k) => s + (m[k] || 0), 0);
    return { ...p, score };
  }).sort((a, b) => b.score - a.score);

  const grid = document.getElementById('recoGrid');
  grid.innerHTML = scored.map(p => `
    <div class="product-card">
      <div class="product-media">${productMedia(p)}</div>
      <div class="product-body">
        <span class="reason-tag">Matched to your ${metricLabels[p.metrics[0]].toLowerCase()} score</span>
        <h3>${p.name}</h3>
        <span class="tag">${p.tag}</span>
        <span class="price">₹${p.price}</span>
        <div class="product-foot">
          <span style="font-size:12px;color:var(--ink-soft)">30-50 ml</span>
          <button class="btn btn-primary" onclick="addToCart('${p.id}')">Add to cart</button>
        </div>
      </div>
    </div>
  `).join('');
}

function addToCart(id) {
  const existing = state.cart.find(c => c.id === id);
  if (existing) {
    existing.qty++;
  } else {
    const product = PRODUCTS.find(p => p.id === id);
    state.cart.push({ ...product, qty: 1 });
  }
  renderCart();
  openCart();
}

function changeQty(id, delta) {
  const item = state.cart.find(c => c.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter(c => c.id !== id);
  renderCart();
}

function removeFromCart(id) {
  state.cart = state.cart.filter(c => c.id !== id);
  renderCart();
}

function cartTotal() {
  return state.cart.reduce((sum, c) => sum + c.price * c.qty, 0);
}

function renderCart() {
  const count = state.cart.reduce((s, c) => s + c.qty, 0);
  document.getElementById('cartCount').textContent = count;
  const container = document.getElementById('drawerItems');

  if (!state.cart.length) {
    container.innerHTML = '<div class="empty-cart">Your cart is empty. Add a product to get started.</div>';
  } else {
    container.innerHTML = state.cart.map(c => `
      <div class="cart-line">
        <div class="thumb"></div>
        <div class="info">
          <h4>${c.name}</h4>
          <div class="p">₹${c.price} × ${c.qty}</div>
          <div class="qty">
            <button onclick="changeQty('${c.id}', -1)">−</button>
            <span>${c.qty}</span>
            <button onclick="changeQty('${c.id}', 1)">+</button>
          </div>
          <span class="remove" onclick="removeFromCart('${c.id}')">Remove</span>
        </div>
      </div>
    `).join('');
  }
  document.getElementById('drawerSubtotal').textContent = `₹${cartTotal()}`;
  document.getElementById('checkoutBtn').disabled = state.cart.length === 0;
}

function openCart() {
  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawerBackdrop').classList.add('open');
}

function closeCart() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawerBackdrop').classList.remove('open');
}

document.getElementById('cartToggle').addEventListener('click', openCart);
document.getElementById('drawerClose').addEventListener('click', closeCart);
document.getElementById('drawerBackdrop').addEventListener('click', closeCart);

document.getElementById('checkoutBtn').addEventListener('click', () => {
  closeCart();
  renderCheckoutSummary();
  goTo('view-checkout');
});

function renderCheckoutSummary() {
  const box = document.getElementById('checkoutLines');
  box.innerHTML = state.cart.map(c => `
    <div class="line"><span>${c.name} × ${c.qty}</span><span>₹${c.price * c.qty}</span></div>
  `).join('');
  const subtotal = cartTotal();
  const shipping = subtotal > 1999 || subtotal === 0 ? 0 : 79;
  const total = subtotal + shipping;
  box.innerHTML += `
    <div class="line"><span>Shipping</span><span>${shipping === 0 ? 'Free' : '₹' + shipping}</span></div>
    <div class="line total"><span>Total</span><span>₹${total}</span></div>
  `;
}

document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const submitBtn = form.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Placing order...';

  const payload = {
    name: `${form.firstName.value} ${form.lastName.value}`.trim(),
    email: form.email.value,
    phone: form.phone.value,
    address: form.address.value,
    city: form.city.value,
    pincode: form.pincode.value,
    payment: form.payment.value,
    items: state.cart.map(c => ({ id: c.id, sku: c.sku, name: c.name, price: c.price, qty: c.qty })),
    quiz: state.quiz,
    metrics: state.metrics
  };

  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('Checkout failed');
    const data = await res.json();
    document.getElementById('orderIdText').textContent = data.orderId;
    state.cart = [];
    renderCart();
    goTo('view-success');
  } catch (err) {
    alert('Something went wrong placing your order. Please try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Place order';
  }
});

renderQuiz();
renderCart();
loadProducts();
