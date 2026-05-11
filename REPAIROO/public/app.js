const i18n = {
  en: {
    app: 'REPAIROO',
    loginTitle: 'Multi-tenant workshop ERP',
    shop: 'Shop identifier',
    user: 'Username or email',
    pass: 'Password',
    signIn: 'Sign in',
    demo: 'Demo: repair-plus / manager / demo12345',
    invalid: 'Invalid shop, user, or password.',
    dashboard: 'Command Center',
    crm: 'CRM',
    repairs: 'Repairs',
    inventory: 'Inventory',
    procurement: 'Procurement',
    pos: 'POS',
    accounting: 'Accounting',
    reports: 'Reports',
    landlord: 'Landlord',
    settings: 'Settings',
    todayRevenue: 'Today revenue',
    openJobs: 'Open jobs',
    readyPickup: 'Ready pickup',
    lowStock: 'Low stock',
    receivables: 'Receivables',
    supplierBalance: 'Supplier balance',
    inventoryValue: 'Inventory value',
    repairPipeline: 'Repair operations',
    inventoryMatrix: 'Warehouse stock matrix',
    checkout: 'Counter checkout',
    profitability: 'Profitability matrix',
    print: 'Print center',
    a4: 'A4 invoice',
    thermal: 'Thermal receipt',
    search: 'Global search',
    total: 'Total',
    complete: 'Complete sale',
    logout: 'Logout',
    allSystems: 'Subscription active',
    nextRenewal: 'Next renewal',
    paid: 'Paid',
    cashDrawer: 'Cash drawer',
    grossMargin: 'Gross margin',
    tenantLedger: 'Tenant control ledger',
    subscription: 'Subscription',
    active: 'Active',
    customerDirectory: 'Customer directory',
    supplierLedger: 'Supplier ledger',
    purchaseOrders: 'Purchase orders',
    expenses: 'Operating expenses',
    chartAccounts: 'Chart of accounts',
    quickActions: 'Quick actions',
    intake: 'New intake',
    stockAdjust: 'Stock adjustment',
    supplierPayment: 'Supplier payment',
    export: 'Export'
  },
  ar: {
    app: 'ريبيرو',
    loginTitle: 'نظام ERP للورش',
    shop: 'معرف المتجر',
    user: 'اسم المستخدم أو البريد',
    pass: 'كلمة المرور',
    signIn: 'تسجيل الدخول',
    demo: 'تجربة: repair-plus / manager / demo12345',
    invalid: 'بيانات الدخول غير صحيحة.',
    dashboard: 'مركز التحكم',
    crm: 'العملاء',
    repairs: 'الصيانة',
    inventory: 'المخزون',
    procurement: 'المشتريات',
    pos: 'نقطة البيع',
    accounting: 'المحاسبة',
    reports: 'التقارير',
    landlord: 'المدير العام',
    settings: 'الإعدادات',
    todayRevenue: 'إيراد اليوم',
    openJobs: 'طلبات مفتوحة',
    readyPickup: 'جاهز للاستلام',
    lowStock: 'نقص مخزون',
    receivables: 'ذمم العملاء',
    supplierBalance: 'رصيد الموردين',
    inventoryValue: 'قيمة المخزون',
    repairPipeline: 'عمليات الصيانة',
    inventoryMatrix: 'مصفوفة المستودعات',
    checkout: 'الدفع السريع',
    profitability: 'مصفوفة الربحية',
    print: 'مركز الطباعة',
    a4: 'فاتورة A4',
    thermal: 'إيصال حراري',
    search: 'بحث شامل',
    total: 'الإجمالي',
    complete: 'إتمام البيع',
    logout: 'خروج',
    allSystems: 'الاشتراك فعال',
    nextRenewal: 'التجديد القادم',
    paid: 'مدفوع',
    cashDrawer: 'درج النقد',
    grossMargin: 'هامش الربح',
    tenantLedger: 'سجل تحكم الورش',
    subscription: 'الاشتراك',
    active: 'فعال',
    customerDirectory: 'دليل العملاء',
    supplierLedger: 'سجل الموردين',
    purchaseOrders: 'أوامر الشراء',
    expenses: 'المصاريف التشغيلية',
    chartAccounts: 'دليل الحسابات',
    quickActions: 'إجراءات سريعة',
    intake: 'استلام جديد',
    stockAdjust: 'تسوية مخزون',
    supplierPayment: 'دفعة مورد',
    export: 'تصدير'
  }
};

const statusLabels = {
  en: {
    intake_received: 'Intake',
    under_inspection: 'Inspection',
    awaiting_parts: 'Awaiting parts',
    in_progress: 'In progress',
    ready_for_pickup: 'Ready',
    closed: 'Closed',
    ordered: 'Ordered',
    partially_received: 'Partial',
    draft: 'Draft',
    on_hold: 'On hold'
  },
  ar: {
    intake_received: 'استلام',
    under_inspection: 'فحص',
    awaiting_parts: 'بانتظار قطع',
    in_progress: 'قيد العمل',
    ready_for_pickup: 'جاهز',
    closed: 'مغلق',
    ordered: 'مطلوب',
    partially_received: 'جزئي',
    draft: 'مسودة',
    on_hold: 'معلق'
  }
};

const state = {
  locale: localStorage.getItem('repairroo.locale') || 'en',
  view: localStorage.getItem('repairroo.view') || 'dashboard',
  session: JSON.parse(localStorage.getItem('repairroo.session') || 'null'),
  data: null,
  sidebarOpen: false
};

const app = document.querySelector('#app');

function t(key) {
  return i18n[state.locale][key] || i18n.en[key] || key;
}

function money(value) {
  return new Intl.NumberFormat(state.locale === 'ar' ? 'ar' : 'en', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
  }).format(value);
}

function setLocale(locale) {
  state.locale = locale;
  localStorage.setItem('repairroo.locale', locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
}

async function api(path, options) {
  const res = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...options
  });
  const body = await res.json();
  if (!res.ok) throw body;
  return body.data;
}

function brandStyle() {
  const tenant = state.session?.tenant;
  if (!tenant) return '';
  return `--primary:${tenant.brandPrimary};--accent:${tenant.brandAccent};`;
}

function renderLogin(error = '') {
  setLocale(state.locale);
  app.innerHTML = `
    <main class="login-page" style="${brandStyle()}">
      <section class="login-panel erp-login">
        <div class="login-brand">
          <div class="cluster">
            <div class="brand-mark">RO</div>
            <div>
              <strong>${t('app')}</strong>
              <div class="hint">${t('loginTitle')}</div>
            </div>
          </div>
          <button class="ghost-btn" data-locale>${state.locale === 'en' ? 'AR' : 'EN'}</button>
        </div>
        <div class="login-metrics">
          <span>CRM</span><span>ERP</span><span>POS</span><span>BI</span>
        </div>
        <form class="field-stack" id="loginForm">
          <label class="label">${t('shop')}<input name="shopIdentifier" value="repair-plus" autocomplete="organization" /></label>
          <label class="label">${t('user')}<input name="usernameOrEmail" value="manager" autocomplete="username" /></label>
          <label class="label">${t('pass')}<input name="password" type="password" value="demo12345" autocomplete="current-password" /></label>
          <button class="primary-btn">${t('signIn')}</button>
          <div class="danger-text">${error}</div>
          <div class="hint">${t('demo')}</div>
        </form>
      </section>
    </main>
  `;

  app.querySelector('[data-locale]').addEventListener('click', () => {
    setLocale(state.locale === 'en' ? 'ar' : 'en');
    renderLogin();
  });

  app.querySelector('#loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const data = await api('/api/login', {
        method: 'POST',
        body: JSON.stringify({
          shopIdentifier: form.get('shopIdentifier'),
          usernameOrEmail: form.get('usernameOrEmail'),
          password: form.get('password'),
          locale: state.locale
        })
      });
      state.session = data;
      localStorage.setItem('repairroo.session', JSON.stringify(data));
      await loadDashboard();
    } catch {
      renderLogin(t('invalid'));
    }
  });
}

async function loadDashboard() {
  state.data = await api('/api/dashboard');
  renderApp();
}

function navGroups() {
  return [
    {
      label: 'Operations',
      items: [
        ['dashboard', t('dashboard'), '⌂'],
        ['crm', t('crm'), '☷'],
        ['repairs', t('repairs'), '◇'],
        ['inventory', t('inventory'), '▧'],
        ['procurement', t('procurement'), '⇄']
      ]
    },
    {
      label: 'Finance',
      items: [
        ['pos', t('pos'), '+'],
        ['accounting', t('accounting'), '≡'],
        ['reports', t('reports'), '▤']
      ]
    },
    {
      label: 'Platform',
      items: [
        ['landlord', t('landlord'), '◎'],
        ['settings', t('settings'), '⚙']
      ]
    }
  ];
}

function flatNavItems() {
  return navGroups().flatMap(group => group.items);
}

function renderNav() {
  return navGroups().map(group => `
    <div class="nav-group">
      <div class="nav-group-title">${group.label}</div>
      <nav class="nav">
        ${group.items.map(([key, label, icon]) => `
          <button class="${state.view === key ? 'active' : ''}" data-view="${key}">
            <span class="nav-icon">${icon}</span><span>${label}</span>
          </button>
        `).join('')}
      </nav>
    </div>
  `).join('');
}

function renderApp() {
  setLocale(state.locale);
  const tenant = state.session.tenant;
  app.innerHTML = `
    <div class="app-shell erp-shell" style="${brandStyle()}">
      <aside class="sidebar ${state.sidebarOpen ? 'open' : ''}">
        <div class="nav-brand">
          <div class="brand-mark">${tenant.logoText}</div>
          <div>
            <strong>${tenant.displayNameEn}</strong>
            <div class="hint" dir="rtl">${tenant.displayNameAr}</div>
          </div>
        </div>
        <div class="tenant-chip">
          <span class="status-dot"></span>
          <span>${t('allSystems')}</span>
          <strong class="mono">${tenant.nextRenewalAt}</strong>
        </div>
        ${renderNav()}
      </aside>
      <main class="main">
        <header class="topbar erp-topbar">
          <div class="cluster">
            <button class="mobile-menu" data-menu>☰</button>
            <div class="page-title">
              <h1>${pageTitle()}</h1>
              <p>${t('search')} · ticket, customer, IMEI, invoice, supplier</p>
            </div>
          </div>
          <div class="top-search"><input value="RP-1007 / Omar / SCR-IP14P" /></div>
          <div class="cluster">
            <button class="ghost-btn" data-locale>${state.locale === 'en' ? 'AR' : 'EN'}</button>
            <button class="ghost-btn" data-logout>${t('logout')}</button>
          </div>
        </header>
        ${renderView()}
      </main>
      <nav class="bottom-nav">
        ${flatNavItems().slice(0, 5).map(([key, label, icon]) => `
          <button class="${state.view === key ? 'active' : ''}" data-view="${key}">
            <div>${icon}</div><div>${label}</div>
          </button>
        `).join('')}
      </nav>
    </div>
  `;
  bindAppEvents();
}

function pageTitle() {
  const item = flatNavItems().find(([key]) => key === state.view);
  return item ? item[1] : t('dashboard');
}

function bindAppEvents() {
  app.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => {
      state.view = button.dataset.view;
      localStorage.setItem('repairroo.view', state.view);
      state.sidebarOpen = false;
      renderApp();
    });
  });
  app.querySelector('[data-locale]').addEventListener('click', () => {
    setLocale(state.locale === 'en' ? 'ar' : 'en');
    renderApp();
  });
  app.querySelector('[data-logout]').addEventListener('click', () => {
    localStorage.removeItem('repairroo.session');
    state.session = null;
    renderLogin();
  });
  const menu = app.querySelector('[data-menu]');
  if (menu) {
    menu.addEventListener('click', () => {
      state.sidebarOpen = !state.sidebarOpen;
      renderApp();
    });
  }
  app.querySelectorAll('[data-transition]').forEach(button => {
    button.addEventListener('click', async () => {
      await api('/api/jobs/transition', {
        method: 'POST',
        body: JSON.stringify({ jobId: button.dataset.job, status: button.dataset.transition })
      });
      await loadDashboard();
    });
  });
}

function renderView() {
  const views = {
    dashboard: renderDashboard,
    crm: renderCrm,
    repairs: renderRepairs,
    inventory: renderInventory,
    procurement: renderProcurement,
    pos: renderPos,
    accounting: renderAccounting,
    reports: renderReports,
    landlord: renderLandlord,
    settings: renderSettings
  };
  return (views[state.view] || renderDashboard)();
}

function renderDashboard() {
  const r = state.data.reports;
  return `
    <section class="kpi-grid six">
      ${kpi(t('todayRevenue'), money(r.revenueToday), '+12%')}
      ${kpi(t('openJobs'), r.openJobs, '5 urgent')}
      ${kpi(t('readyPickup'), r.readyPickup, 'notify')}
      ${kpi(t('lowStock'), r.lowStock, 'PO needed')}
      ${kpi(t('receivables'), money(r.receivables), 'customer')}
      ${kpi(t('inventoryValue'), money(r.inventoryValue), 'stock')}
    </section>
    <section class="erp-grid" style="margin-block-start:12px">
      <div class="panel xl">${renderPipeline()}</div>
      <aside class="panel">
        <div class="panel-head"><h2>${t('quickActions')}</h2></div>
        <div class="action-grid">
          <button>${t('intake')}</button>
          <button>${t('checkout')}</button>
          <button>${t('stockAdjust')}</button>
          <button>${t('supplierPayment')}</button>
        </div>
        <div class="panel-head"><h2>${t('print')}</h2></div>
        <div class="print-links">
          <a href="/invoice-a4" target="_blank">${t('a4')}</a>
          <a href="/thermal-receipt" target="_blank">${t('thermal')}</a>
        </div>
      </aside>
    </section>
    <section class="erp-grid three" style="margin-block-start:12px">
      ${miniTable(t('customerDirectory'), ['Customer', 'Phone', 'LTV'], state.data.customers.slice(0, 4).map(c => [c.name, c.phone, money(c.lifetimeValue)]))}
      ${miniTable(t('purchaseOrders'), ['PO', 'Supplier', 'Status'], state.data.purchaseOrders.map(po => [po.id, po.supplier, badge(po.status)]))}
      ${miniTable(t('chartAccounts'), ['Code', 'Account', 'Balance'], state.data.chartOfAccounts.slice(0, 4).map(a => [a.code, a.name, money(a.balance)]))}
    </section>
  `;
}

function kpi(label, value, hint) {
  return `<div class="panel kpi"><span>${label}</span><strong>${value}</strong><em>${hint}</em></div>`;
}

function renderCrm() {
  return `
    <section class="workspace">
      <div class="panel xl">
        <div class="panel-head">
          <h2>${t('customerDirectory')}</h2>
          <button class="ghost-btn">+ Customer</button>
        </div>
        ${dataTable(['ID', 'Customer', 'Phone', 'Loyalty', 'Open jobs', 'Last visit', 'Lifetime value'], state.data.customers.map(c => [
          `<span class="mono">${c.id}</span>`,
          `<strong>${c.name}</strong><div class="meta">${c.email}</div>`,
          `<span class="mono">${c.phone}</span>`,
          c.loyalty,
          c.openJobs,
          `<span class="mono">${c.lastVisit}</span>`,
          `<span class="amount">${money(c.lifetimeValue)}</span>`
        ]))}
      </div>
      <aside class="panel detail-panel">
        <h2>Customer 360</h2>
        <div class="profile-block">
          <strong>Omar Saleh</strong>
          <span class="mono">+972 50 222 3344</span>
          <span>iPhone 14 Pro · RP-1007</span>
        </div>
        <ol class="timeline">
          <li>Intake receipt sent by WhatsApp</li>
          <li>Inspection scheduled with Leen</li>
          <li>Screen part reserved from Main Stockroom</li>
        </ol>
      </aside>
    </section>
  `;
}

function renderRepairs() {
  return `
    <section class="workspace vertical">
      <div class="panel">
        <div class="panel-head">
          <h2>${t('repairPipeline')}</h2>
          <div class="segmented"><button class="active">Board</button><button>List</button><button>Technician</button></div>
        </div>
        ${renderPipeline()}
      </div>
      <div class="panel">
        ${dataTable(['Ticket', 'Customer', 'Device', 'Technician', 'Status', 'Estimate', 'Action'], state.data.jobs.map(job => [
          `<span class="mono">${job.ticketNumber}</span>`,
          job.customer,
          job.device,
          job.technician,
          badge(job.status),
          `<span class="amount">${money(job.estimate)}</span>`,
          nextStatus(job.status) ? `<button class="mini-btn" data-job="${job.id}" data-transition="${nextStatus(job.status)}">${statusLabels[state.locale][nextStatus(job.status)]}</button>` : ''
        ]))}
      </div>
    </section>
  `;
}

function renderPipeline() {
  const statuses = ['intake_received', 'under_inspection', 'awaiting_parts', 'in_progress', 'ready_for_pickup'];
  return `
    <div class="pipeline erp-pipeline">
      ${statuses.map(status => {
        const jobs = state.data.jobs.filter(job => job.status === status);
        return `
          <section class="lane">
            <div class="lane-title">
              <span>${statusLabels[state.locale][status]}</span>
              <span class="badge ${status}">${jobs.length}</span>
            </div>
            ${jobs.map(renderJobCard).join('') || `<div class="empty-row">No jobs</div>`}
          </section>
        `;
      }).join('')}
    </div>
  `;
}

function renderJobCard(job) {
  const next = nextStatus(job.status);
  return `
    <article class="job-card">
      <div class="row spread">
        <strong class="mono">${job.ticketNumber}</strong>
        <span class="amount">${money(job.estimate)}</span>
      </div>
      <div>${job.customer}</div>
      <div class="meta">${job.device} · ${job.technician} · ${job.age}</div>
      <div class="row spread" style="margin-block-start:8px">
        ${badge(job.status)}
        ${next ? `<button class="mini-btn" data-job="${job.id}" data-transition="${next}">${statusLabels[state.locale][next]}</button>` : ''}
      </div>
    </article>
  `;
}

function nextStatus(status) {
  return {
    intake_received: 'under_inspection',
    under_inspection: 'in_progress',
    awaiting_parts: 'in_progress',
    in_progress: 'ready_for_pickup',
    ready_for_pickup: 'closed'
  }[status];
}

function renderInventory() {
  return `
    <section class="workspace">
      <div class="panel xl">
        <div class="panel-head">
          <h2>${t('inventoryMatrix')}</h2>
          <div class="segmented"><button class="active">All</button><button>Main</button><button>Bench</button><button>Counter</button></div>
        </div>
        ${dataTable(['SKU', 'Item', 'Warehouse', 'Available', 'Safety', 'Avg cost', 'Sale price', 'Alert'], state.data.inventory.map(item => [
          `<span class="mono">${item.sku}</span>`,
          `<strong>${item.nameEn}</strong><div class="meta" dir="rtl">${item.nameAr}</div>`,
          item.warehouse,
          item.available,
          item.safety,
          `<span class="amount">${money(item.cost)}</span>`,
          `<span class="amount">${money(item.price)}</span>`,
          item.available <= item.safety ? `<span class="badge low">Low</span>` : `<span class="badge active">OK</span>`
        ]))}
      </div>
      <aside class="panel detail-panel">
        <h2>Serialized lookup</h2>
        <label class="label">IMEI / Serial<input value="356789012345678" /></label>
        <div class="profile-block">
          <strong>Matched device</strong>
          <span>iPhone 14 Pro · customer Omar Saleh</span>
          <span class="mono">RP-1007</span>
        </div>
      </aside>
    </section>
  `;
}

function renderProcurement() {
  return `
    <section class="workspace vertical">
      <div class="erp-grid two">
        ${miniTable(t('supplierLedger'), ['Supplier', 'Phone', 'Balance', 'Status'], state.data.suppliers.map(s => [s.name, s.phone, money(s.balance), badge(s.status)]))}
        ${miniTable(t('purchaseOrders'), ['PO', 'Supplier', 'Lines', 'Total', 'ETA'], state.data.purchaseOrders.map(po => [po.id, po.supplier, po.lines, money(po.total), po.eta]))}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Receiving workbench</h2><button class="ghost-btn">Receive PO</button></div>
        ${dataTable(['PO', 'SKU', 'Expected qty', 'Received qty', 'New avg cost', 'Warehouse'], [
          ['PO-7008', 'SCR-IP14P-OLED', 10, 0, money(74), 'Main Stockroom'],
          ['PO-7008', 'CAM-IP13', 6, 0, money(39), 'Repair Bench'],
          ['PO-7007', 'CHG-USBC-30W', 30, 18, money(8), 'Front Counter']
        ])}
      </div>
    </section>
  `;
}

function renderPos() {
  const cart = state.data.inventory.slice(1, 4).map(item => ({ ...item, qty: 1 }));
  const total = cart.reduce((sum, item) => sum + item.price, 0);
  return `
    <section class="pos-layout">
      <div class="panel xl">
        <div class="panel-head"><h2>${t('checkout')}</h2><span class="badge active">Drawer open</span></div>
        <label class="label">${t('search')}<input value="charger, battery, RP-1003" /></label>
        <div class="product-grid">
          ${state.data.inventory.map(item => `
            <button class="product-tile">
              <strong>${item.nameEn}</strong>
              <span class="mono">${item.sku}</span>
              <b>${money(item.price)}</b>
            </button>
          `).join('')}
        </div>
      </div>
      <aside class="panel receipt-panel">
        <h2>Cart</h2>
        ${cart.map(item => `
          <div class="cart-line">
            <div><strong>${item.nameEn}</strong><span class="meta mono">${item.sku}</span></div>
            <span class="amount">${money(item.price)}</span>
          </div>
        `).join('')}
        <div class="cart-total">
          <div class="row spread"><span>${t('total')}</span><strong class="amount">${money(total)}</strong></div>
          <div class="payment-grid"><button>Cash</button><button>Card</button><button>Wallet</button></div>
          <button class="primary-btn">${t('complete')}</button>
          <div class="print-links">
            <a href="/invoice-a4" target="_blank">${t('a4')}</a>
            <a href="/thermal-receipt" target="_blank">${t('thermal')}</a>
          </div>
        </div>
      </aside>
    </section>
  `;
}

function renderAccounting() {
  return `
    <section class="workspace vertical">
      <div class="erp-grid two">
        ${miniTable(t('chartAccounts'), ['Code', 'Account', 'Type', 'Balance'], state.data.chartOfAccounts.map(a => [a.code, a.name, a.type, money(a.balance)]))}
        ${miniTable(t('expenses'), ['Expense', 'Date', 'Method', 'Amount'], state.data.expenses.map(e => [e.account, e.date, e.method, money(e.amount)]))}
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Journal preview</h2><button class="ghost-btn">${t('export')}</button></div>
        ${dataTable(['Entry', 'Debit', 'Credit', 'Source', 'Posted'], [
          ['Cash on hand', money(70), '', 'TX-4401', '2026-05-12'],
          ['Repair revenue', '', money(70), 'TX-4401', '2026-05-12'],
          ['Inventory asset', money(960), '', 'PO-7007', '2026-05-11'],
          ['Supplier payables', '', money(960), 'PO-7007', '2026-05-11']
        ])}
      </div>
    </section>
  `;
}

function renderReports() {
  const r = state.data.reports;
  return `
    <section class="kpi-grid six">
      ${kpi(t('todayRevenue'), money(r.revenueToday), '+12%')}
      ${kpi(t('grossMargin'), `${r.grossMargin}%`, 'target 45%')}
      ${kpi(t('cashDrawer'), money(r.cashDrawer), 'balanced')}
      ${kpi(t('supplierBalance'), money(r.supplierBalance), 'open')}
      ${kpi(t('receivables'), money(r.receivables), 'pending')}
      ${kpi(t('inventoryValue'), money(r.inventoryValue), 'book')}
    </section>
    <section class="erp-grid two" style="margin-block-start:12px">
      ${miniTable(t('profitability'), ['Technician', 'Closed', 'Revenue', 'Margin'], [
        ['Leen', 8, money(620), '46%'],
        ['Yousef', 6, money(430), '39%'],
        ['Adam', 5, money(360), '41%']
      ])}
      <div class="panel">
        <div class="panel-head"><h2>Revenue vs expenses</h2></div>
        <div class="bars">
          ${bar('Repair', 82)}
          ${bar('Retail', 48)}
          ${bar('COGS', 38)}
          ${bar('Expenses', 55)}
        </div>
      </div>
    </section>
  `;
}

function renderLandlord() {
  const tenant = state.session.tenant;
  return `
    <section class="workspace vertical">
      <div class="panel">
        <div class="panel-head"><h2>${t('tenantLedger')}</h2><button class="ghost-btn">+ Tenant</button></div>
        ${dataTable(['Shop', 'Slug', 'Manager', 'Cycle', 'Balance', t('nextRenewal'), 'Status'], [
          [`<strong>${tenant.displayNameEn}</strong><div class="meta" dir="rtl">${tenant.displayNameAr}</div>`, tenant.shopIdentifier, 'manager@example.com', 'Monthly', money(0), tenant.nextRenewalAt, badge('active')],
          ['FixLab Center', 'fixlab-center', 'admin@fixlab.test', 'Annual', money(240), '2026-05-20', badge('ordered')],
          ['PhoneCare', 'phonecare', 'owner@phonecare.test', 'Monthly', money(99), '2026-05-10', badge('low')]
        ])}
      </div>
      <div class="erp-grid three">
        ${kpi(t('active'), 18, 'tenants')}
        ${kpi('Past due', 2, 'blocked soon')}
        ${kpi('MRR', money(1782), 'monthly')}
      </div>
    </section>
  `;
}

function renderSettings() {
  const tenant = state.session.tenant;
  return `
    <section class="workspace">
      <div class="panel xl">
        <div class="panel-head"><h2>${t('settings')}</h2></div>
        <div class="form-grid">
          <label class="label">English name<input value="${tenant.displayNameEn}" /></label>
          <label class="label">Arabic name<input value="${tenant.displayNameAr}" dir="rtl" /></label>
          <label class="label">Shop slug<input value="${tenant.shopIdentifier}" /></label>
          <label class="label">Phone<input value="${tenant.phone}" /></label>
          <label class="label">Brand primary<input value="${tenant.brandPrimary}" /></label>
          <label class="label">Brand accent<input value="${tenant.brandAccent}" /></label>
        </div>
      </div>
      <aside class="panel detail-panel">
        <h2>RBAC</h2>
        ${dataTable(['Role', 'Access'], [
          ['Manager', 'Full tenant operations'],
          ['Technician', 'Assigned repairs and parts'],
          ['Cashier', 'POS and cash drawer']
        ])}
      </aside>
    </section>
  `;
}

function miniTable(title, headers, rows) {
  return `<div class="panel">${panelHead(title)}${dataTable(headers, rows)}</div>`;
}

function panelHead(title) {
  return `<div class="panel-head"><h2>${title}</h2><button class="mini-btn">${t('export')}</button></div>`;
}

function dataTable(headers, rows) {
  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function badge(status) {
  const label = statusLabels[state.locale][status] || status;
  return `<span class="badge ${status}">${label}</span>`;
}

function bar(label, pct) {
  return `<div class="bar-row"><span>${label}</span><div class="bar"><i style="inline-size:${pct}%"></i></div><b>${pct}%</b></div>`;
}

setLocale(state.locale);
if (state.session) {
  loadDashboard().catch(() => renderLogin());
} else {
  renderLogin();
}
