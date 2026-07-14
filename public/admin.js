const views = ['dashboard', 'customers', 'orders', 'reports', 'inventory', 'products'];

function showPanel(name) {
  views.forEach(v => {
    document.getElementById(`panel-${v}`).classList.toggle('active', v === name);
    document.getElementById(`nav-${v}`).classList.toggle('active', v === name);
  });
}

function statusClass(status) {
  const map = { Delivered: 'ok', Shipped: 'info', Processing: 'info', Cancelled: 'bad', 'In stock': 'ok', 'Low stock': 'bad' };
  return map[status] || 'info';
}

async function getJSON(url) {
  const res = await fetch(url);
  if (res.status === 401) {
    window.location.href = 'admin-login.html';
    return new Promise(() => {}); // stop further rendering, we're navigating away
  }
  return res.json();
}

async function renderDashboard() {
  const [stats, orders] = await Promise.all([
    getJSON('/api/admin/stats'),
    getJSON('/api/admin/orders')
  ]);

  document.getElementById('statRevenue').textContent = `₹${stats.revenue.toLocaleString('en-IN')}`;
  document.getElementById('statOrders').textContent = stats.orderCount;
  document.getElementById('statCustomers').textContent = stats.customerCount;
  document.getElementById('statLowStock').textContent = stats.lowStockCount;

  document.getElementById('recentOrders').innerHTML = orders.slice(0, 5).map(o => `
    <tr>
      <td>${o.id}</td>
      <td>${o.customerName}</td>
      <td>${o.date}</td>
      <td>₹${o.total}</td>
      <td><span class="badge ${statusClass(o.status)}">${o.status}</span></td>
    </tr>
  `).join('') || '<tr><td colspan="5" style="color:var(--ink-soft)">No orders yet.</td></tr>';
}

async function renderCustomers() {
  const customers = await getJSON('/api/admin/customers');
  document.getElementById('customerRows').innerHTML = customers.map(c => `
    <tr>
      <td>${c.id}</td>
      <td>${c.name}</td>
      <td>${c.email}</td>
      <td>${c.skinType}</td>
      <td>${c.orderCount || 0}</td>
      <td>${c.joined}</td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="color:var(--ink-soft)">No customers yet.</td></tr>';
}

async function renderOrders() {
  const orders = await getJSON('/api/admin/orders');
  document.getElementById('orderRows').innerHTML = orders.map(o => `
    <tr>
      <td>${o.id}</td>
      <td>${o.customerName}</td>
      <td>${o.date}</td>
      <td>${o.items.map(i => i.name).join(', ')}</td>
      <td>₹${o.total}</td>
      <td><span class="badge ${statusClass(o.status)}">${o.status}</span></td>
    </tr>
  `).join('') || '<tr><td colspan="6" style="color:var(--ink-soft)">No orders yet.</td></tr>';
}

async function renderReports() {
  const reports = await getJSON('/api/admin/skin-reports');
  document.getElementById('reportRows').innerHTML = reports.map(r => `
    <tr>
      <td>${r.customerName}</td>
      <td>${r.date}</td>
      <td>${r.acne}</td>
      <td>${r.pigmentation}</td>
      <td>${r.redness}</td>
      <td>${r.wrinkles}</td>
      <td>${r.darkCircles}</td>
      <td>${r.oiliness}</td>
    </tr>
  `).join('') || '<tr><td colspan="8" style="color:var(--ink-soft)">No skin reports yet.</td></tr>';
}

async function renderInventory() {
  const inventory = await getJSON('/api/admin/inventory');
  document.getElementById('inventoryRows').innerHTML = inventory.map(i => `
    <tr>
      <td>${i.sku}</td>
      <td>${i.product}</td>
      <td>${i.stock}</td>
      <td>${i.reorderAt}</td>
      <td><span class="badge ${statusClass(i.stock <= i.reorderAt ? 'Low stock' : 'In stock')}">${i.stock <= i.reorderAt ? 'Low stock' : 'In stock'}</span></td>
    </tr>
  `).join('');
}

async function renderHeroImage() {
  const res = await fetch('/api/site-images');
  if (res.status === 401) { window.location.href = 'admin-login.html'; return; }
  const data = await res.json();
  const img = document.getElementById('preview-hero');
  const empty = document.getElementById('preview-hero-empty');
  if (data.hero) {
    img.src = data.hero;
    img.style.display = 'block';
    empty.style.display = 'none';
  } else {
    img.style.display = 'none';
    empty.style.display = 'block';
  }
}

async function uploadHeroImage() {
  const input = document.getElementById('file-hero');
  const statusEl = document.getElementById('status-hero');
  const file = input.files[0];
  if (!file) return;

  statusEl.textContent = 'Uploading…';
  statusEl.style.color = 'var(--ink-soft)';

  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch('/api/admin/site-images/hero', { method: 'POST', body: formData });
  if (res.status === 401) { window.location.href = 'admin-login.html'; return; }
  const data = await res.json();

  if (!res.ok) {
    statusEl.textContent = data.error || 'Upload failed';
    statusEl.style.color = '#A33';
    return;
  }

  const img = document.getElementById('preview-hero');
  img.src = `${data.hero}?t=${Date.now()}`;
  img.style.display = 'block';
  document.getElementById('preview-hero-empty').style.display = 'none';
  statusEl.textContent = 'Saved ✓';
  statusEl.style.color = '#2E7D4F';
  input.value = '';
}

async function renderProducts() {
  const products = await getJSON('/api/admin/products');
  const grid = document.getElementById('productImageGrid');
  grid.innerHTML = products.map(p => `
    <div class="panel-card" style="padding:16px;">
      <div style="aspect-ratio:1/1;background:var(--navy);border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;margin-bottom:12px;">
        <img id="preview-${p.id}" src="${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;">
      </div>
      <div style="font-size:14px;font-weight:500;margin-bottom:2px;">${p.name}</div>
      <div style="font-size:12px;color:var(--ink-soft);margin-bottom:10px;">${p.sku}</div>
      <input type="file" accept="image/jpeg,image/png,image/webp" id="file-${p.id}" style="display:none;" onchange="uploadProductImage('${p.id}')">
      <button class="btn btn-primary" style="width:100%;padding:10px;font-size:12px;" onclick="document.getElementById('file-${p.id}').click()">Change photo</button>
      <div id="status-${p.id}" style="font-size:12px;margin-top:8px;"></div>
    </div>
  `).join('');
}

async function uploadProductImage(id) {
  const input = document.getElementById(`file-${id}`);
  const statusEl = document.getElementById(`status-${id}`);
  const file = input.files[0];
  if (!file) return;

  statusEl.textContent = 'Uploading…';
  statusEl.style.color = 'var(--ink-soft)';

  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`/api/admin/products/${id}/image`, { method: 'POST', body: formData });
  if (res.status === 401) { window.location.href = 'admin-login.html'; return; }
  const data = await res.json();

  if (!res.ok) {
    statusEl.textContent = data.error || 'Upload failed';
    statusEl.style.color = '#A33';
    return;
  }

  document.getElementById(`preview-${id}`).src = `${data.image}?t=${Date.now()}`;
  statusEl.textContent = 'Saved ✓';
  statusEl.style.color = '#2E7D4F';
  input.value = '';
}

views.forEach(v => document.getElementById(`nav-${v}`).addEventListener('click', () => showPanel(v)));

document.getElementById('nav-logout').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = 'admin-login.html';
});

renderDashboard();
renderCustomers();
renderOrders();
renderReports();
renderInventory();
renderProducts();
renderHeroImage();
