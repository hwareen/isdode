import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 5173);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
};

const demo = {
  tenant: {
    shopIdentifier: 'repair-plus',
    displayNameEn: 'Repair Plus',
    displayNameAr: 'ريبير بلس',
    logoText: 'RP',
    phone: '+972 50 111 2233',
    brandPrimary: '#0f766e',
    brandAccent: '#f59e0b',
    subscriptionBlocked: false,
    nextRenewalAt: '2026-06-12'
  },
  user: {
    fullName: 'Maya Haddad',
    role: 'manager',
    permissions: ['*']
  },
  jobs: [
    {
      id: 'job-1007',
      ticketNumber: 'RP-1007',
      status: 'intake_received',
      customer: 'Omar Saleh',
      phone: '+972 50 222 3344',
      device: 'iPhone 14 Pro',
      technician: 'Leen',
      age: '14m',
      estimate: 120
    },
    {
      id: 'job-1006',
      ticketNumber: 'RP-1006',
      status: 'under_inspection',
      customer: 'Nour Ali',
      phone: '+972 54 222 9988',
      device: 'Samsung S23',
      technician: 'Yousef',
      age: '1h 20m',
      estimate: 95
    },
    {
      id: 'job-1005',
      ticketNumber: 'RP-1005',
      status: 'awaiting_parts',
      customer: 'Dana Karam',
      phone: '+972 52 444 1122',
      device: 'iPad Air',
      technician: 'Leen',
      age: '2d',
      estimate: 210
    },
    {
      id: 'job-1004',
      ticketNumber: 'RP-1004',
      status: 'in_progress',
      customer: 'Samir Nassar',
      phone: '+972 55 333 7788',
      device: 'Pixel 8',
      technician: 'Adam',
      age: '3h',
      estimate: 160
    },
    {
      id: 'job-1003',
      ticketNumber: 'RP-1003',
      status: 'ready_for_pickup',
      customer: 'Rana Issa',
      phone: '+972 58 888 1000',
      device: 'Apple Watch S8',
      technician: 'Yousef',
      age: '30m',
      estimate: 70
    }
  ],
  inventory: [
    { sku: 'SCR-IP14P-OLED', nameEn: 'iPhone 14 Pro OLED Screen', nameAr: 'شاشة آيفون 14 برو', warehouse: 'Main Stockroom', available: 3, safety: 2, cost: 72, price: 119 },
    { sku: 'BAT-S23', nameEn: 'Samsung S23 Battery', nameAr: 'بطارية سامسونج S23', warehouse: 'Repair Bench', available: 1, safety: 3, cost: 18, price: 49 },
    { sku: 'CHG-USBC-30W', nameEn: 'USB-C 30W Charger', nameAr: 'شاحن USB-C 30W', warehouse: 'Front Counter', available: 18, safety: 5, cost: 9, price: 25 },
    { sku: 'CAM-IP13', nameEn: 'iPhone 13 Rear Camera', nameAr: 'كاميرا خلفية آيفون 13', warehouse: 'Repair Bench', available: 2, safety: 2, cost: 41, price: 84 },
    { sku: 'GLS-S23U', nameEn: 'S23 Ultra Back Glass', nameAr: 'زجاج خلفي S23 ألترا', warehouse: 'Main Stockroom', available: 6, safety: 3, cost: 15, price: 45 }
  ],
  customers: [
    { id: 'CUS-101', name: 'Omar Saleh', phone: '+972 50 222 3344', email: 'omar@example.com', loyalty: 140, lifetimeValue: 840, openJobs: 1, lastVisit: '2026-05-12' },
    { id: 'CUS-102', name: 'Nour Ali', phone: '+972 54 222 9988', email: 'nour@example.com', loyalty: 80, lifetimeValue: 430, openJobs: 1, lastVisit: '2026-05-12' },
    { id: 'CUS-103', name: 'Dana Karam', phone: '+972 52 444 1122', email: 'dana@example.com', loyalty: 210, lifetimeValue: 1260, openJobs: 1, lastVisit: '2026-05-10' },
    { id: 'CUS-104', name: 'Rana Issa', phone: '+972 58 888 1000', email: 'rana@example.com', loyalty: 64, lifetimeValue: 390, openJobs: 0, lastVisit: '2026-05-11' }
  ],
  suppliers: [
    { id: 'SUP-11', name: 'MobiParts Wholesale', phone: '+972 3 444 1122', balance: 1280, lastOrder: 'PO-7008', status: 'active' },
    { id: 'SUP-12', name: 'North Screen Depot', phone: '+972 4 777 9022', balance: 420, lastOrder: 'PO-7007', status: 'active' },
    { id: 'SUP-13', name: 'FastCell Accessories', phone: '+972 2 661 1000', balance: 0, lastOrder: 'PO-7003', status: 'on_hold' }
  ],
  purchaseOrders: [
    { id: 'PO-7008', supplier: 'MobiParts Wholesale', status: 'ordered', lines: 8, total: 2140, eta: '2026-05-14' },
    { id: 'PO-7007', supplier: 'North Screen Depot', status: 'partially_received', lines: 4, total: 960, eta: '2026-05-13' },
    { id: 'PO-7006', supplier: 'FastCell Accessories', status: 'draft', lines: 11, total: 730, eta: 'Not set' }
  ],
  expenses: [
    { id: 'EXP-510', account: 'Rent', date: '2026-05-01', method: 'bank_transfer', amount: 1450 },
    { id: 'EXP-511', account: 'Technician salaries', date: '2026-05-05', method: 'bank_transfer', amount: 3280 },
    { id: 'EXP-512', account: 'Utilities', date: '2026-05-09', method: 'digital_wallet', amount: 240 }
  ],
  transactions: [
    { id: 'TX-4401', customer: 'Rana Issa', type: 'repair_settlement', total: 70, paid: 70, method: 'cash' },
    { id: 'TX-4400', customer: 'Walk-in', type: 'retail_sale', total: 50, paid: 50, method: 'credit_card' },
    { id: 'TX-4399', customer: 'Dana Karam', type: 'repair_deposit', total: 80, paid: 80, method: 'digital_wallet' }
  ],
  chartOfAccounts: [
    { code: '1000', name: 'Cash on hand', type: 'asset', balance: 685 },
    { code: '1200', name: 'Inventory asset', type: 'asset', balance: 8420 },
    { code: '2000', name: 'Supplier payables', type: 'liability', balance: 1700 },
    { code: '4000', name: 'Repair revenue', type: 'revenue', balance: 18420 },
    { code: '5000', name: 'Cost of goods sold', type: 'expense', balance: 6920 }
  ],
  reports: {
    revenueToday: 1180,
    openJobs: 24,
    readyPickup: 6,
    lowStock: 2,
    grossMargin: 42,
    cashDrawer: 685,
    receivables: 930,
    supplierBalance: 1700,
    inventoryValue: 8420
  }
};

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

async function serveFile(res, filePath) {
  try {
    const data = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'content-type': mimeTypes[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (url.pathname === '/api/brand-context') {
    const shopIdentifier = String(url.searchParams.get('shopIdentifier') || '').trim().toLowerCase();
    if (shopIdentifier !== demo.tenant.shopIdentifier) {
      json(res, 404, { data: null, errors: [{ code: 'TENANT_NOT_FOUND' }] });
      return;
    }
    json(res, 200, { data: demo.tenant, meta: { locale: 'en', direction: 'ltr' }, errors: [] });
    return;
  }

  if (url.pathname === '/api/login' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const validShop = String(body.shopIdentifier || '').toLowerCase() === demo.tenant.shopIdentifier;
      const validUser = ['manager', 'manager@example.com'].includes(String(body.usernameOrEmail || '').toLowerCase());
      const validPassword = body.password === 'demo12345';

      if (!validShop || !validUser || !validPassword) {
        json(res, 401, { data: null, errors: [{ code: 'INVALID_CREDENTIALS' }] });
        return;
      }

      json(res, 200, {
        data: {
          token: 'demo-token',
          tenant: demo.tenant,
          user: demo.user
        },
        meta: { locale: body.locale || 'en', direction: body.locale === 'ar' ? 'rtl' : 'ltr' },
        errors: []
      });
    } catch {
      json(res, 400, { data: null, errors: [{ code: 'BAD_REQUEST' }] });
    }
    return;
  }

  if (url.pathname === '/api/dashboard') {
    json(res, 200, { data: demo, meta: { requestId: `req_${Date.now()}` }, errors: [] });
    return;
  }

  if (url.pathname === '/api/jobs/transition' && req.method === 'POST') {
    const body = await readBody(req);
    const job = demo.jobs.find(item => item.id === body.jobId);
    if (!job) {
      json(res, 404, { data: null, errors: [{ code: 'JOB_NOT_FOUND' }] });
      return;
    }
    job.status = body.status || job.status;
    json(res, 200, { data: job, errors: [] });
    return;
  }

  if (url.pathname === '/invoice-a4') {
    await serveFile(res, path.join(__dirname, '04-Frontend-Components', 'invoice-a4.html'));
    return;
  }

  if (url.pathname === '/thermal-receipt') {
    await serveFile(res, path.join(__dirname, '04-Frontend-Components', 'thermal-receipt.html'));
    return;
  }

  const publicPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const safePath = path.normalize(publicPath).replace(/^(\.\.[/\\])+/, '');
  await serveFile(res, path.join(__dirname, 'public', safePath));
});

server.listen(port, () => {
  console.log(`REPAIROO running at http://localhost:${port}`);
  console.log('Demo login: repair-plus / manager / demo12345');
});
