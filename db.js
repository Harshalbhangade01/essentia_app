const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'data', 'store.json');

const seed = {
  customers: [],
  orders: [],
  skinReports: [],
  users: [],
  admins: [],
  productImages: {},
  siteImages: { hero: null },
  inventory: [
    { sku: 'ESN-DDS-30', product: 'Daily Defense Serum', stock: 142, reorderAt: 50 },
    { sku: 'ESN-NRS-30', product: 'Night Recovery Serum', stock: 38, reorderAt: 50 },
    { sku: 'ESN-DSS-50', product: 'Daily Shield Sunscreen', stock: 210, reorderAt: 60 }
  ]
};

function load() {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(seed, null, 2));
  }
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  // Backfill for stores created before login feature existed
  if (!data.users) data.users = [];
  if (!data.admins) data.admins = [];
  if (!data.productImages) data.productImages = {};
  if (!data.siteImages) data.siteImages = { hero: null };
  return data;
}

function save(data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

module.exports = { load, save };
