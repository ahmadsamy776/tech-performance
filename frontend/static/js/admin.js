/* ==========================================================================
   SUPER ADMIN DASHBOARD — platform-owner view
   Loaded after dashboard.js. Exposes window.Admin = { show, render }.

   DEMO_MODE = true  → sample stores are generated locally.
   DEMO_MODE = false → GET /api/admin/overview (Authorization: Bearer <token>)
        expected: { total_tenants, estimated_mrr, total_messages?, tenants: [
                    { business_name, category, bundle?, created_at, messages? } ] }
   Only accounts with role "super_admin" may open this page.
   ========================================================================== */
(() => {
  'use strict';

  const API_BASE = (window.location.origin && window.location.origin.startsWith('http')) ? (window.location.port === '5500' ? 'http://localhost:8000' : window.location.origin) : 'http://localhost:8000';
  const DEMO_MODE = false;
  const PLAN_PRICE = { basic: 1000, professional: 1500, enterprise: 2500 };   // demo-only MRR estimate (EGP)
  const COLORS = { pharmacy: '#0f766e', restaurant: '#c2410c', gaming: '#7c3aed', retail: '#0369a1', other: '#3730a3' };
  const ICONS = { pharmacy: '💊', restaurant: '🍔', gaming: '🎮', retail: '🛍️', other: '✨' };

  /* [name, category, bundle, messages, daysAgo] */
  const DEMO_TENANTS = [
    ['Al Salam Pharmacies', 'pharmacy', 'professional', 4820, 190], ['Burger Factory', 'restaurant', 'basic', 2310, 150],
    ['Pixel Zone', 'gaming', 'professional', 6120, 120], ['City Mart', 'retail', 'enterprise', 9050, 95],
    ['Cairo Pharmacy', 'pharmacy', 'basic', 980, 80], ['Koshary House', 'restaurant', 'professional', 3340, 60],
    ['Level Up Games', 'gaming', 'basic', 1450, 45], ['Nile Electronics', 'retail', 'professional', 2210, 38],
    ['El Shifa Pharmacy', 'pharmacy', 'enterprise', 7010, 30], ['Pasta Lab', 'restaurant', 'basic', 560, 18],
    ['Console Corner', 'gaming', 'basic', 340, 9], ['Zahra Boutique', 'retail', 'basic', 120, 4]
  ];

  const COPY = {
    en: {
      toggle: 'عربي', logout: 'Sign out', navOverview: 'Overview', navStores: 'Stores', superAdmin: 'Super admin',
      titleOverview: 'Platform overview', titleStores: 'Registered stores', eyebrow: 'Platform admin',
      type_pharmacy: 'Pharmacy', type_restaurant: 'Restaurant', type_gaming: 'Gaming', type_retail: 'Retail', type_other: 'Other',
      bundle_basic: 'Basic', bundle_professional: 'Professional', bundle_enterprise: 'Enterprise', noBundle: '—',
      statStores: 'Total stores', statMrr: 'Monthly recurring revenue', statMessages: 'Total messages', egp: 'EGP',
      statStoresNote: 'subscribed businesses', statMrrNote: 'estimated MRR', statMessagesNote: 'handled by the bots',
      chartIndustry: 'Stores by industry', chartSignups: 'New stores per month', recentStores: 'Latest stores',
      colStore: 'Store', colIndustry: 'Industry', colBundle: 'Bundle', colMessages: 'Messages', colJoined: 'Joined',
      searchPh: 'Search stores…', allIndustries: 'All industries',
      sortNewest: 'Newest first', sortMessages: 'Most messages', sortName: 'Name A–Z',
      count: 'Showing {n} of {total} stores', empty: 'No stores match your filters.',
      demoNote: 'Demo data — real figures load from /api/admin/overview once the backend is connected.',
      denied: 'This area is for platform administrators only.', loadFailed: 'Could not load the overview. Please try again.'
    },
    ar: {
      toggle: 'English', logout: 'تسجيل الخروج', navOverview: 'نظرة عامة', navStores: 'المتاجر', superAdmin: 'مدير المنصة',
      titleOverview: 'نظرة عامة على المنصة', titleStores: 'المتاجر المسجلة', eyebrow: 'إدارة المنصة',
      type_pharmacy: 'صيدلية', type_restaurant: 'مطعم', type_gaming: 'ألعاب', type_retail: 'تجارة وتجزئة', type_other: 'أخرى',
      bundle_basic: 'الأساسية', bundle_professional: 'الاحترافية', bundle_enterprise: 'المؤسسات', noBundle: '—',
      statStores: 'إجمالي المتاجر', statMrr: 'الدخل الشهري المتكرر', statMessages: 'إجمالي الرسائل', egp: 'جنيه',
      statStoresNote: 'نشاط مشترك', statMrrNote: 'MRR تقديري', statMessagesNote: 'اتعاملت معاها البوتات',
      chartIndustry: 'المتاجر حسب المجال', chartSignups: 'المتاجر الجديدة كل شهر', recentStores: 'آخر المتاجر',
      colStore: 'المتجر', colIndustry: 'المجال', colBundle: 'الباقة', colMessages: 'الرسائل', colJoined: 'تاريخ الاشتراك',
      searchPh: 'ابحث في المتاجر…', allIndustries: 'كل المجالات',
      sortNewest: 'الأحدث أولاً', sortMessages: 'الأكثر رسائل', sortName: 'الاسم أ–ي',
      count: 'عرض {n} من {total} متجر', empty: 'مفيش متاجر مطابقة للفلتر.',
      demoNote: 'بيانات تجريبية — الأرقام الحقيقية هتيجي من /api/admin/overview أول ما الباك إند يتربط.',
      denied: 'المنطقة دي لمديري المنصة فقط.', loadFailed: 'مقدرناش نحمّل النظرة العامة. جرّب تاني.'
    }
  };

  const A = { tenants: [], mrr: 0, messages: 0, email: '', active: 'overview', q: '', industry: 'all', sort: 'newest' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const page = $('#adminPage');
  const t = (k) => COPY[state.lang][k];
  const fmt = (str, v) => str.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const loc = () => (state.lang === 'ar' ? 'ar-EG' : 'en-US');
  const num = (n) => Number(n || 0).toLocaleString(loc());
  const date = (d) => new Date(d).toLocaleDateString(loc(), { year: 'numeric', month: 'short', day: 'numeric' });
  const cat = (c) => (COLORS[c] ? c : 'other');

  /* ------------------------------------------------------------------------ DATA */
  async function loadOverview() {
    if (DEMO_MODE) {
      const day = 86400000, now = Date.now();
      const tenants = DEMO_TENANTS.map(([name, category, bundle, messages, ago]) => ({ name, category, bundle, messages, created: new Date(now - ago * day).toISOString() }));
      return {
        tenants,
        mrr: tenants.reduce((s, x) => s + PLAN_PRICE[x.bundle], 0),
        messages: tenants.reduce((s, x) => s + x.messages, 0)
      };
    }
    const res = await fetch(`${API_BASE}/api/admin/overview`, { headers: { Authorization: `Bearer ${state.token}` } });
    if (res.status === 401 || res.status === 403) throw new Error('denied');
    if (!res.ok) throw new Error('overview ' + res.status);
    const d = await res.json();
    const tenants = (d.tenants || []).map((x) => ({
      name: x.business_name || x.name || '—', category: cat(x.category), bundle: x.bundle || '',
      messages: x.messages ?? x.total_messages ?? 0, created: x.created_at || x.created || ''
    }));
    return { tenants, mrr: d.estimated_mrr ?? 0, messages: d.total_messages ?? tenants.reduce((s, x) => s + x.messages, 0) };
  }

  /* ------------------------------------------------------------------------ RENDER */
  function applyCopy() {
    $$('[data-i18n]', page).forEach((el) => { const v = t(el.dataset.i18n); if (typeof v === 'string') el.textContent = v; });
    $$('[data-i18n-placeholder]', page).forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $('#adminLangLabel').textContent = t('toggle');
    const sel = $('#adminIndustry');
    sel.innerHTML = `<option value="all">${esc(t('allIndustries'))}</option>` +
      Object.keys(COLORS).map((c) => `<option value="${c}">${ICONS[c]} ${esc(t('type_' + c))}</option>`).join('');
    sel.value = A.industry;
  }

  function renderHead() {
    $('#adminTitle').textContent = t(A.active === 'overview' ? 'titleOverview' : 'titleStores');
    $('#adminEyebrow').textContent = `${t('eyebrow')}${A.email ? ' · ' + A.email : ''}`;
    $$('#adminNav button').forEach((b) => b.classList.toggle('active', b.dataset.view === A.active));
    $$('.dash-view', page).forEach((v) => { v.hidden = v.dataset.view !== A.active; });
  }

  function renderStats() {
    const card = (icon, label, value, note) =>
      `<div class="stat admin-stat"><span class="stat-ico" aria-hidden="true">${icon}</span><span>${esc(label)}</span><strong>${value}</strong><small>${esc(note)}</small></div>`;
    $('#adminStats').innerHTML =
      card('🏪', t('statStores'), num(A.tenants.length), t('statStoresNote')) +
      card('💰', t('statMrr'), `${num(A.mrr)} <em>${esc(t('egp'))}</em>`, t('statMrrNote')) +
      card('💬', t('statMessages'), num(A.messages), t('statMessagesNote'));
  }

  function renderCharts() {
    // stores by industry (horizontal bars)
    const counts = Object.keys(COLORS).map((c) => [c, A.tenants.filter((x) => cat(x.category) === c).length]).filter(([, n]) => n);
    const max = Math.max(1, ...counts.map(([, n]) => n));
    $('#adminIndustryChart').innerHTML = counts.map(([c, n]) =>
      `<div class="bar-row"><span class="bar-label">${ICONS[c]} ${esc(t('type_' + c))}</span>
        <span class="bar-track"><i style="width:${(n / max) * 100}%;background:${COLORS[c]}"></i></span><b>${num(n)}</b></div>`).join('');

    // new stores per month (last 6 months, column chart)
    const now = new Date(), months = [];
    for (let i = 5; i >= 0; i--) months.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
    const per = months.map((m) => A.tenants.filter((x) => { const d = new Date(x.created); return d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth(); }).length);
    const top = Math.max(1, ...per);
    $('#adminSignupChart').innerHTML = `<div class="cols">${months.map((m, i) =>
      `<div class="col"><b>${num(per[i])}</b><i style="height:${Math.max(4, (per[i] / top) * 100)}%"></i><span>${m.toLocaleDateString(loc(), { month: 'short' })}</span></div>`).join('')}</div>`;
  }

  function rowsHtml(list) {
    if (!list.length) return `<p class="inv-empty">${esc(t('empty'))}</p>`;
    return `<div class="adm-head" aria-hidden="true"><span>${esc(t('colStore'))}</span><span>${esc(t('colIndustry'))}</span><span>${esc(t('colBundle'))}</span><span>${esc(t('colMessages'))}</span><span>${esc(t('colJoined'))}</span></div>` +
      list.map((x) => {
        const c = cat(x.category);
        return `<div class="adm-row">
          <strong class="adm-name">${esc(x.name)}</strong>
          <span><span class="ind-pill" style="--c:${COLORS[c]}">${ICONS[c]} ${esc(t('type_' + c))}</span></span>
          <span class="adm-muted" data-l="${esc(t('colBundle'))}">${x.bundle ? esc(t('bundle_' + x.bundle) || x.bundle) : esc(t('noBundle'))}</span>
          <span class="adm-muted" data-l="${esc(t('colMessages'))}">${num(x.messages)}</span>
          <span class="adm-muted" data-l="${esc(t('colJoined'))}">${x.created ? esc(date(x.created)) : '—'}</span>
        </div>`;
      }).join('');
  }

  function renderStores() {
    const q = A.q.trim().toLowerCase();
    const list = A.tenants.filter((x) => (A.industry === 'all' || cat(x.category) === A.industry) && (!q || x.name.toLowerCase().includes(q)))
      .sort((a, b) => A.sort === 'messages' ? b.messages - a.messages : A.sort === 'name' ? a.name.localeCompare(b.name) : new Date(b.created) - new Date(a.created));
    $('#adminTable').innerHTML = rowsHtml(list);
    $('#adminCount').textContent = fmt(t('count'), { n: num(list.length), total: num(A.tenants.length) }) + (DEMO_MODE ? ' · ' + t('demoNote') : '');
    $('#adminRecent').innerHTML = rowsHtml([...A.tenants].sort((a, b) => new Date(b.created) - new Date(a.created)).slice(0, 5));
  }

  function render() {
    applyCopy(); renderHead(); renderStats(); renderCharts(); renderStores();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  }

  function feedback(msg) {
    const el = $('#adminFeedback');
    el.className = msg ? 'feedback-banner error visible' : 'feedback-banner';
    el.textContent = msg || '';
  }

  /* ------------------------------------------------------------------------ EVENTS */
  $('#adminNav').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (!b) return;
    A.active = b.dataset.view; renderHead();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    $('#adminTitle').focus({ preventScroll: true });
  });
  $('#adminSearch').addEventListener('input', (e) => { A.q = e.target.value; renderStores(); });
  $('#adminIndustry').addEventListener('change', (e) => { A.industry = e.target.value; renderStores(); });
  $('#adminSort').addEventListener('change', (e) => { A.sort = e.target.value; renderStores(); });
  $('#adminLangToggle').addEventListener('click', () => { state.lang = state.lang === 'en' ? 'ar' : 'en'; feedback(''); render(); });
  $('#adminLogout').addEventListener('click', () => { page.hidden = true; state.role = null; showAuthPage(); });

  /* ------------------------------------------------------------------------ PUBLIC API */
  window.Admin = {
    async show(email) {
      A.email = email || (state.account && state.account.email) || '';
      A.active = 'overview'; A.q = ''; A.industry = 'all'; A.sort = 'newest';
      $('#adminSearch').value = ''; $('#adminSort').value = 'newest';
      feedback('');
      ['authPage', 'onboardingPage', 'dashboardPage'].forEach((id) => { document.getElementById(id).hidden = true; });
      page.hidden = false;
      // role guard (demo sets state.role from the sign-in email; the real backend sends role in the login response)
      if (state.role !== 'super_admin') { A.tenants = []; A.mrr = 0; A.messages = 0; render(); return feedback(t('denied')); }
      try {
        const d = await loadOverview();
        A.tenants = d.tenants; A.mrr = d.mrr; A.messages = d.messages;
      } catch (e) {
        console.error(e); A.tenants = []; A.mrr = 0; A.messages = 0;
        feedback(e.message === 'denied' ? t('denied') : t('loadFailed'));
      }
      render();
      window.scrollTo({ top: 0 });
      $('#adminTitle').focus({ preventScroll: true });
    },
    render
  };
})();
