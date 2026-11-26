/* ==========================================================================
   ONBOARDING WIZARD — 3 steps
   1) Business info  →  2) Data setup  →  3) Review & launch

   Loaded after app.js. Reads the global `state` (lang, account) and the
   global `showAuthPage()` from app.js, and exposes `window.Onboarding`
   ({ show, render }) which app.js calls.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     CONFIG
     DEMO_MODE = true  → nothing is sent, the launch is simulated.
     DEMO_MODE = false → calls the real backend (see submitOnboarding()).
     ------------------------------------------------------------------------ */
  const API_BASE = (window.location.origin && window.location.origin.startsWith('http')) ? (window.location.port === '5500' ? 'http://localhost:8000' : window.location.origin) : 'http://localhost:8000';
  const DEMO_MODE = false;
  const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_EXT = ['xlsx', 'xls', 'csv'];

  /* Per business type: icon, the "extra" column used by the manual builder /
     recommended spreadsheet columns, and the predefined POS providers. */
  const BUSINESS_TYPES = {
    pharmacy:   { icon: '💊', extra: 'substitute', pos: ['pharmacy_pos', 'odoo', 'other_pos'] },
    restaurant: { icon: '🍔', extra: 'category',   pos: ['foodics', 'odoo', 'square', 'other_pos'] },
    gaming:     { icon: '🎮', extra: 'platform',   pos: ['shopify', 'woocommerce', 'odoo', 'other_pos'] },
    retail:     { icon: '🛍️', extra: 'sku',        pos: ['odoo', 'shopify', 'woocommerce', 'square', 'other_pos'] },
    other:      { icon: '✨', extra: 'notes',      pos: ['odoo', 'shopify', 'woocommerce', 'other_pos'] }
  };
  const METHODS = [
    { id: 'upload', icon: '📄' },
    { id: 'pos',    icon: '🔌' },
    { id: 'api',    icon: '🔗' },
    { id: 'manual', icon: '✍️' }
  ];

  /* ------------------------------------------------------------------------
     COPY (EN / AR)
     ------------------------------------------------------------------------ */
  const COPY = {
    en: {
      toggle: 'عربي',
      stepName1: 'Business', stepName2: 'Data setup', stepName3: 'Bundle & launch',
      stepOf: 'STEP {n} OF 3',
      s1Title: 'Tell us about your business',
      s1Lead: 'This lets us tailor your AI assistant to your industry.',
      bizNameLabel: 'Business name', bizNamePh: 'e.g. Al Salam Pharmacies',
      bizTypeLabel: 'Business type',
      type_pharmacy: 'Pharmacy', type_restaurant: 'Restaurant', type_gaming: 'Gaming', type_retail: 'Retail', type_other: 'Other',
      nameRequired: 'Please enter your business name.',
      typeRequired: 'Please choose your business type.',

      s2Title: 'Connect your business data',
      s2Lead: {
        pharmacy: 'Your assistant will answer using your medicines, prices, shortages and substitutes.',
        restaurant: 'Your assistant will answer using your menu, prices and item availability.',
        gaming: 'Your assistant will answer using your games, recharge cards, prices and payment options.',
        retail: 'Your assistant will answer using your products, prices and stock.',
        other: 'Your assistant will answer using your products or services and their prices.'
      },
      bannerFor: 'Setting up for',
      methodLabel: 'How do you want to provide your data?',
      method_upload: ['Excel / CSV upload', 'Upload a spreadsheet of your items.'],
      method_pos: ['POS integration', 'Connect a supported POS or store platform.'],
      method_api: ['Custom API', 'Pull data from your own system.'],
      method_manual: ['Manual builder', 'Type your items in directly.'],
      methodRequired: 'Please choose how you want to provide your data.',

      dropTitle: 'Drag & drop your file here', dropOr: 'or click to browse',
      dropHint: '.xlsx, .xls or .csv — up to 5 MB',
      recCols: 'Recommended columns',
      removeFile: 'Remove file', rowsDetected: '~{n} rows detected',
      fileBadType: 'Unsupported file. Please upload .xlsx, .xls or .csv.',
      fileTooBig: 'This file is larger than 5 MB.',
      fileRequired: 'Please upload a file to continue.',

      posLabel: 'Choose your system',
      pos_pharmacy_pos: 'Pharmacy POS', pos_foodics: 'Foodics', pos_odoo: 'Odoo POS', pos_square: 'Square',
      pos_shopify: 'Shopify', pos_woocommerce: 'WooCommerce', pos_other_pos: 'Other system',
      posNote: 'You’ll authorize the connection securely from your dashboard after launch.',
      posOtherNote: 'Not listed? Choose “Custom API” to connect any system.',
      posRequired: 'Please choose your POS system.',

      apiUrlLabel: 'API endpoint URL', apiUrlPh: 'https://your-system.com/api/products',
      apiAuthLabel: 'Authentication',
      auth_none: 'None', auth_bearer: 'Bearer token', auth_api_key: 'API key',
      apiTokenLabel: 'Token / API key', apiTokenPh: 'Paste your secret key',
      apiHint: 'We expect JSON that lists each item with its name, price and stock status.',
      apiUrlInvalid: 'Enter a valid URL starting with http:// or https://.',
      apiTokenRequired: 'Please enter the token / API key.',

      manualHint: 'Add the items your assistant should know about. You can edit them later.',
      col_item: 'Item name', col_price: 'Price (EGP)', pricePh: 'EGP', col_stock: 'Availability',
      col_substitute: 'Substitute', col_category: 'Category', col_platform: 'Platform', col_sku: 'SKU', col_notes: 'Notes',
      in_stock: 'In stock', out_of_stock: 'Out of stock',
      addRow: '+ Add item', removeRow: 'Remove item',
      manualRequired: 'Add at least one item with a name.',
      priceInvalid: 'Prices must be valid numbers (0 or more).',

      s3Title: 'Choose your bundle',
      s3Lead: 'Pick the bundle that fits your business, check your details, then launch your chatbot.',
      bundleLabel: 'Bundle', bundleHint: 'You can change this later.', popular: 'POPULAR',
      bundle_basic: ['Basic', 'Essential AI support for getting started.'],
      bundle_professional: ['Professional', 'More tools for growing businesses.'],
      bundle_enterprise: ['Enterprise', 'Flexible setup for larger teams.'],
      rv_bundle: 'Bundle',
      rv_business: 'Business', rv_type: 'Business type', rv_source: 'Data source', rv_details: 'Details',
      edit: 'Edit',
      detailsUpload: '{name} ({size})', detailsManual: '{n} item(s)',
      launchNote: 'Your chatbot is created instantly. You can change any of this later from your dashboard.',
      next: 'Continue', launch: 'Launch chatbot', launching: 'Launching…', back: '← Back',
      launchFailed: 'Something went wrong while launching. Please try again.',
      successTitle: 'Your chatbot is ready!',
      successLead: '{name} now has its own AI support assistant.',
      goDashboard: 'Go to dashboard',
      successNote: 'Next up: your merchant dashboard — live chat, inventory and your website widget code.',
      footer: 'You can update these settings later from your dashboard.'
    },
    ar: {
      toggle: 'English',
      stepName1: 'النشاط', stepName2: 'إعداد البيانات', stepName3: 'الباقة والإطلاق',
      stepOf: 'الخطوة {n} من ٣',
      s1Title: 'عرّفنا بنشاطك التجاري',
      s1Lead: 'علشان نجهّز المساعد الذكي على مقاس مجال شغلك.',
      bizNameLabel: 'اسم النشاط', bizNamePh: 'مثال: صيدليات السلام',
      bizTypeLabel: 'نوع النشاط',
      type_pharmacy: 'صيدلية', type_restaurant: 'مطعم', type_gaming: 'ألعاب', type_retail: 'تجارة وتجزئة', type_other: 'أخرى',
      nameRequired: 'من فضلك اكتب اسم النشاط.',
      typeRequired: 'من فضلك اختار نوع النشاط.',

      s2Title: 'اربط بيانات نشاطك',
      s2Lead: {
        pharmacy: 'المساعد هيرد باستخدام الأدوية والأسعار والنواقص والبدائل عندك.',
        restaurant: 'المساعد هيرد باستخدام المنيو والأسعار وتوافر الأصناف عندك.',
        gaming: 'المساعد هيرد باستخدام الألعاب وكروت الشحن والأسعار وطرق الدفع عندك.',
        retail: 'المساعد هيرد باستخدام المنتجات والأسعار والمخزون عندك.',
        other: 'المساعد هيرد باستخدام المنتجات أو الخدمات وأسعارها عندك.'
      },
      bannerFor: 'الإعداد لنشاط',
      methodLabel: 'تحب تقدّم بياناتك إزاي؟',
      method_upload: ['رفع ملف Excel / CSV', 'ارفع شيت فيه أصناف نشاطك.'],
      method_pos: ['ربط سيستم POS', 'اربط سيستم كاشير أو منصة متجر جاهزة.'],
      method_api: ['API مخصص', 'اسحب البيانات من السيستم بتاعك.'],
      method_manual: ['إدخال يدوي', 'اكتب الأصناف بنفسك مباشرة.'],
      methodRequired: 'من فضلك اختار طريقة تقديم بياناتك.',

      dropTitle: 'اسحب الملف وسيبه هنا', dropOr: 'أو اضغط للاختيار',
      dropHint: '‏.xlsx أو .xls أو .csv — لحد ٥ ميجا',
      recCols: 'الأعمدة المقترحة',
      removeFile: 'إزالة الملف', rowsDetected: 'حوالي {n} صف',
      fileBadType: 'نوع الملف غير مدعوم. ارفع ملف .xlsx أو .xls أو .csv.',
      fileTooBig: 'حجم الملف أكبر من ٥ ميجا.',
      fileRequired: 'من فضلك ارفع ملف علشان تكمّل.',

      posLabel: 'اختار السيستم بتاعك',
      pos_pharmacy_pos: 'سيستم صيدليات', pos_foodics: 'Foodics', pos_odoo: 'Odoo POS', pos_square: 'Square',
      pos_shopify: 'Shopify', pos_woocommerce: 'WooCommerce', pos_other_pos: 'سيستم آخر',
      posNote: 'هتأكد الربط بشكل آمن من لوحة التحكم بعد الإطلاق.',
      posOtherNote: 'مش لاقي سيستمك؟ اختار «API مخصص» علشان تربط أي سيستم.',
      posRequired: 'من فضلك اختار سيستم الـ POS.',

      apiUrlLabel: 'رابط الـ API', apiUrlPh: 'https://your-system.com/api/products',
      apiAuthLabel: 'طريقة التوثيق',
      auth_none: 'بدون', auth_bearer: 'Bearer token', auth_api_key: 'API key',
      apiTokenLabel: 'التوكن / مفتاح الـ API', apiTokenPh: 'الصق المفتاح السري',
      apiHint: 'بنتوقع JSON فيه كل صنف باسمه وسعره وحالة توفره.',
      apiUrlInvalid: 'اكتب رابط صحيح يبدأ بـ http:// أو https://.',
      apiTokenRequired: 'من فضلك اكتب التوكن / مفتاح الـ API.',

      manualHint: 'ضيف الأصناف اللي المساعد لازم يعرفها. تقدر تعدّلها بعدين.',
      col_item: 'اسم الصنف', col_price: 'السعر (جنيه)', pricePh: 'جنيه', col_stock: 'التوفر',
      col_substitute: 'البديل', col_category: 'التصنيف', col_platform: 'المنصة', col_sku: 'كود الصنف', col_notes: 'ملاحظات',
      in_stock: 'متوفر', out_of_stock: 'ناقص',
      addRow: '+ إضافة صنف', removeRow: 'حذف الصنف',
      manualRequired: 'ضيف صنف واحد على الأقل باسمه.',
      priceInvalid: 'الأسعار لازم تكون أرقام صحيحة (صفر أو أكتر).',

      s3Title: 'اختار الباقة',
      s3Lead: 'اختار الباقة المناسبة لنشاطك، وراجع بياناتك، وبعدين أطلق الشات بوت.',
      bundleLabel: 'الباقة', bundleHint: 'تقدر تغيّر اختيارك بعدين.', popular: 'الأكثر اختياراً',
      bundle_basic: ['الأساسية', 'الأساسيات للبدء باستخدام دعم العملاء الذكي.'],
      bundle_professional: ['الاحترافية', 'أدوات أكثر لنمو نشاطك التجاري.'],
      bundle_enterprise: ['المؤسسات', 'إعداد مرن للشركات والفرق الكبيرة.'],
      rv_bundle: 'الباقة',
      rv_business: 'النشاط', rv_type: 'نوع النشاط', rv_source: 'مصدر البيانات', rv_details: 'التفاصيل',
      edit: 'تعديل',
      detailsUpload: '{name} ({size})', detailsManual: '{n} صنف',
      launchNote: 'الشات بوت بيتجهّز فوراً. تقدر تغيّر أي حاجة من دي بعدين من لوحة التحكم.',
      next: 'متابعة', launch: 'إطلاق الشات بوت', launching: 'جاري الإطلاق…', back: '→ رجوع',
      launchFailed: 'حصلت مشكلة أثناء الإطلاق. جرّب تاني.',
      successTitle: 'الشات بوت جاهز!',
      successLead: '{name} بقى عنده مساعد دعم ذكي خاص بيه.',
      goDashboard: 'افتح لوحة التحكم',
      successNote: 'الخطوة الجاية: لوحة التاجر — الشات المباشر والمخزون وكود الويدجت لموقعك.',
      footer: 'تقدر تعدّل الإعدادات دي بعدين من لوحة التحكم.'
    }
  };

  /* ------------------------------------------------------------------------
     WIZARD STATE
     ------------------------------------------------------------------------ */
  const wizard = {
    step: 1,
    name: '',
    type: '',
    method: '',
    bundle: 'basic',     // 'basic' | 'professional' | 'enterprise'
    file: null,          // File object (upload)
    fileRows: null,      // approx row count for CSV
    posProvider: '',
    api: { url: '', auth: 'none', token: '' },
    rows: [],            // manual builder rows
    launching: false,
    launched: false
  };

  /* ------------------------------------------------------------------------
     DOM + HELPERS
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const page = $('#onboardingPage');
  const feedback = $('#onboardingFeedback');
  const backBtn = $('#wizardBackBtn');
  const nextBtn = $('#wizardNextBtn');
  const nextText = $('#wizardNextText');
  const nameInput = $('#businessNameInput');
  const sourcePanel = $('#sourcePanel');

  const t = (key) => COPY[state.lang][key];
  const fmt = (str, vars) => str.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const extOf = (name) => (name.split('.').pop() || '').toLowerCase();
  const sizeLabel = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
  const BUNDLES = ['basic', 'professional', 'enterprise'];
  const newRow = () => ({ name: '', price: '', stock: 'in_stock', extra: '' });

  function showFeedback(message, kind = 'error') {
    feedback.className = `feedback-banner ${kind} visible`;
    feedback.textContent = message;
  }
  function clearFeedback() {
    feedback.className = 'feedback-banner';
    feedback.textContent = '';
  }
  function markInvalid(el, invalid) {
    if (el) el.setAttribute('aria-invalid', invalid ? 'true' : 'false');
  }

  /* ------------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------------ */
  function applyStaticCopy() {
    $$('[data-i18n]', page).forEach((el) => {
      const v = t(el.dataset.i18n);
      if (typeof v === 'string') el.textContent = v;
    });
    $$('[data-i18n-placeholder]', page).forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $('#onboardingLangLabel').textContent = t('toggle');
    backBtn.textContent = t('back');
  }

  function renderStepChrome() {
    const n = wizard.launched ? 3 : wizard.step;
    const label = fmt(t('stepOf'), { n: state.lang === 'ar' ? '٠١٢٣'[n] : n });
    $$('[data-step-eyebrow]', page).forEach((el) => { el.textContent = label; });

    $$('#stepper li').forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle('done', wizard.launched || n < wizard.step);
      li.classList.toggle('current', !wizard.launched && n === wizard.step);
      if (!wizard.launched && n === wizard.step) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    $$('.wizard-step', page).forEach((el) => {
      if (el.id === 'launchSuccess') el.hidden = !wizard.launched;
      else el.hidden = wizard.launched || Number(el.dataset.step) !== wizard.step;
    });
    $('#wizardActions').hidden = wizard.launched;

    nextText.textContent = wizard.launching ? t('launching') : (wizard.step === 3 ? t('launch') : t('next'));
    nextBtn.disabled = wizard.launching;
    backBtn.disabled = wizard.launching;
  }

  function renderStep2() {
    if (!wizard.type) return;
    const cfg = BUSINESS_TYPES[wizard.type];
    $('#s2Lead').textContent = t('s2Lead')[wizard.type];
    $('#typeBanner').innerHTML =
      `<span class="choice-icon" aria-hidden="true">${cfg.icon}</span>` +
      `<span>${esc(t('bannerFor'))} <strong>${esc(t('type_' + wizard.type))}</strong>` +
      (wizard.name ? ` — ${esc(wizard.name)}` : '') + `</span>`;

    $('#methodGrid').innerHTML = METHODS.map((m) => {
      const [title, desc] = t('method_' + m.id);
      return `<label class="choice-card method-card">
        <input type="radio" name="dataMethod" value="${m.id}" ${wizard.method === m.id ? 'checked' : ''} />
        <span class="choice-card-body"><span class="choice-icon" aria-hidden="true">${m.icon}</span>
          <span class="method-text"><strong>${esc(title)}</strong><small>${esc(desc)}</small></span></span>
      </label>`;
    }).join('');

    renderSourcePanel();
  }

  function renderSourcePanel() {
    const cfg = BUSINESS_TYPES[wizard.type];
    let html = '';
    if (wizard.method === 'upload') {
      const cols = ['item', 'price', 'stock', cfg.extra].map((c) => `<code>${esc(t('col_' + c))}</code>`).join(' ');
      const f = wizard.file;
      html = `
        <label class="upload-dropzone ${f ? 'has-file' : ''}" id="dropzone" for="dataFileInput">
          <span class="upload-icon" aria-hidden="true">${f ? '✓' : '↑'}</span>
          ${f
            ? `<strong>${esc(f.name)}</strong>
               <small>${esc(sizeLabel(f.size))}${wizard.fileRows ? ' · ' + esc(fmt(t('rowsDetected'), { n: wizard.fileRows })) : ''}</small>`
            : `<strong>${esc(t('dropTitle'))}</strong><small>${esc(t('dropOr'))}</small><small>${esc(t('dropHint'))}</small>`}
        </label>
        <input type="file" id="dataFileInput" accept=".xlsx,.xls,.csv" hidden />
        ${f ? `<button type="button" class="text-btn" data-action="remove-file">${esc(t('removeFile'))}</button>` : ''}
        <p class="field-hint">${esc(t('recCols'))}: ${cols}</p>`;
    } else if (wizard.method === 'pos') {
      html = `
        <p class="panel-label">${esc(t('posLabel'))}</p>
        <div class="chip-grid">
          ${cfg.pos.map((id) => `<label class="choice-card compact">
            <input type="radio" name="posProvider" value="${id}" ${wizard.posProvider === id ? 'checked' : ''} />
            <span class="choice-card-body"><strong>${esc(t('pos_' + id))}</strong></span></label>`).join('')}
        </div>
        <p class="field-hint">${esc(wizard.posProvider === 'other_pos' ? t('posOtherNote') : t('posNote'))}</p>`;
    } else if (wizard.method === 'api') {
      const a = wizard.api;
      html = `
        <div class="form-grid">
          <div class="onboarding-field">
            <label for="apiUrl">${esc(t('apiUrlLabel'))}</label>
            <input type="url" id="apiUrl" class="onboarding-input ltr-input" value="${esc(a.url)}" placeholder="${esc(t('apiUrlPh'))}" autocomplete="off" />
          </div>
          <div class="onboarding-field">
            <label for="apiAuth">${esc(t('apiAuthLabel'))}</label>
            <select id="apiAuth" class="onboarding-input">
              ${['none', 'bearer', 'api_key'].map((v) => `<option value="${v}" ${a.auth === v ? 'selected' : ''}>${esc(t('auth_' + v))}</option>`).join('')}
            </select>
          </div>
          ${a.auth !== 'none' ? `<div class="onboarding-field">
            <label for="apiToken">${esc(t('apiTokenLabel'))}</label>
            <input type="password" id="apiToken" class="onboarding-input ltr-input" value="${esc(a.token)}" placeholder="${esc(t('apiTokenPh'))}" autocomplete="off" />
          </div>` : ''}
        </div>
        <p class="field-hint">${esc(t('apiHint'))}</p>`;
    } else if (wizard.method === 'manual') {
      if (!wizard.rows.length) wizard.rows.push(newRow());
      const extraLabel = t('col_' + cfg.extra);
      html = `
        <p class="field-hint no-top">${esc(t('manualHint'))}</p>
        <div class="manual-table" role="group">
          <div class="manual-head" aria-hidden="true">
            <span>${esc(t('col_item'))}</span><span>${esc(t('col_price'))}</span><span>${esc(t('col_stock'))}</span><span>${esc(extraLabel)}</span><span></span>
          </div>
          ${wizard.rows.map((r, i) => `
            <div class="manual-row" data-row="${i}">
              <input class="onboarding-input" data-field="name" value="${esc(r.name)}" placeholder="${esc(t('col_item'))}" aria-label="${esc(t('col_item'))}" maxlength="80" />
              <input class="onboarding-input" data-field="price" value="${esc(r.price)}" placeholder="${esc(t('pricePh'))}" aria-label="${esc(t('col_price'))}" inputmode="decimal" />
              <select class="onboarding-input" data-field="stock" aria-label="${esc(t('col_stock'))}">
                <option value="in_stock" ${r.stock === 'in_stock' ? 'selected' : ''}>${esc(t('in_stock'))}</option>
                <option value="out_of_stock" ${r.stock === 'out_of_stock' ? 'selected' : ''}>${esc(t('out_of_stock'))}</option>
              </select>
              <input class="onboarding-input" data-field="extra" value="${esc(r.extra)}" placeholder="${esc(extraLabel)}" aria-label="${esc(extraLabel)}" maxlength="80" />
              <button type="button" class="row-remove" data-action="remove-row" aria-label="${esc(t('removeRow'))}" ${wizard.rows.length === 1 ? 'disabled' : ''}>×</button>
            </div>`).join('')}
        </div>
        <button type="button" class="text-btn" data-action="add-row">${esc(t('addRow'))}</button>`;
    }
    sourcePanel.hidden = !html;
    sourcePanel.innerHTML = html;
  }

  function sourceSummary() {
    if (wizard.method === 'upload') return { title: t('method_upload')[0], details: fmt(t('detailsUpload'), { name: wizard.file.name, size: sizeLabel(wizard.file.size) }) };
    if (wizard.method === 'pos') return { title: t('method_pos')[0], details: t('pos_' + wizard.posProvider) };
    if (wizard.method === 'api') return { title: t('method_api')[0], details: wizard.api.url };
    const n = wizard.rows.filter((r) => r.name.trim()).length;
    return { title: t('method_manual')[0], details: fmt(t('detailsManual'), { n }) };
  }

  function renderBundles() {
    $('#bundleGrid').innerHTML = BUNDLES.map((id) => {
      const [title, desc] = t('bundle_' + id);
      return `<label class="choice-card bundle-card ${id === 'professional' ? 'featured' : ''}">
        <input type="radio" name="bundle" value="${id}" ${wizard.bundle === id ? 'checked' : ''} />
        <span class="choice-card-body">
          ${id === 'professional' ? `<span class="bundle-popular">${esc(t('popular'))}</span>` : ''}
          <strong>${esc(title)}</strong><small>${esc(desc)}</small>
        </span></label>`;
    }).join('');
  }

  function renderReview() {
    renderBundles();
    const s = sourceSummary();
    const row = (label, value, goto) => `<div class="review-row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd>` +
      (goto ? `<button type="button" class="text-btn" data-goto="${goto}">${esc(t('edit'))}</button>` : '<span></span>') + `</div>`;
    $('#reviewList').innerHTML =
      row(t('rv_business'), wizard.name, 1) +
      row(t('rv_type'), `${BUSINESS_TYPES[wizard.type].icon} ${t('type_' + wizard.type)}`, 1) +
      row(t('rv_source'), s.title, 2) +
      row(t('rv_details'), s.details, 2) +
      row(t('rv_bundle'), t('bundle_' + wizard.bundle)[0], 0);
  }

  function render() {
    applyStaticCopy();
    renderStepChrome();
    if (wizard.step === 2) renderStep2();
    if (wizard.step === 3 && !wizard.launched) renderReview();
    if (wizard.launched) {
      $('#successTitle').textContent = t('successTitle');
      $('#successLead').textContent = fmt(t('successLead'), { name: wizard.name });
    }
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  }

  /* ------------------------------------------------------------------------
     NAVIGATION + VALIDATION
     ------------------------------------------------------------------------ */
  function goTo(step) {
    wizard.step = step;
    clearFeedback();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const heading = $(`.wizard-step[data-step="${step}"] h1`, page);
    if (heading) heading.focus({ preventScroll: true });
  }

  function fail(message, focusEl) {
    showFeedback(message);
    if (focusEl) { markInvalid(focusEl, true); focusEl.focus(); }
    return false;
  }

  function validateStep1() {
    markInvalid(nameInput, false);
    if (!wizard.name.trim()) return fail(t('nameRequired'), nameInput);
    if (!wizard.type) return fail(t('typeRequired'), $('input[name="businessType"]'));
    return true;
  }

  function validateStep2() {
    if (!wizard.method) return fail(t('methodRequired'), $('input[name="dataMethod"]'));
    if (wizard.method === 'upload') {
      if (!wizard.file) return fail(t('fileRequired'), $('#dataFileInput'));
    } else if (wizard.method === 'pos') {
      if (!wizard.posProvider) return fail(t('posRequired'), $('input[name="posProvider"]'));
    } else if (wizard.method === 'api') {
      let ok = false;
      try { ok = /^https?:$/.test(new URL(wizard.api.url.trim()).protocol); } catch (_) { /* invalid */ }
      if (!ok) return fail(t('apiUrlInvalid'), $('#apiUrl'));
      if (wizard.api.auth !== 'none' && !wizard.api.token.trim()) return fail(t('apiTokenRequired'), $('#apiToken'));
    } else if (wizard.method === 'manual') {
      const filled = wizard.rows.filter((r) => r.name.trim());
      if (!filled.length) return fail(t('manualRequired'), $('.manual-row [data-field="name"]'));
      const badIdx = wizard.rows.findIndex((r) => r.name.trim() && r.price !== '' && !(Number(r.price) >= 0 && isFinite(Number(r.price))));
      if (badIdx >= 0) return fail(t('priceInvalid'), $(`.manual-row[data-row="${badIdx}"] [data-field="price"]`));
    }
    return true;
  }

  function onNext() {
    if (wizard.launching) return;
    if (wizard.step === 1 && validateStep1()) return goTo(2);
    if (wizard.step === 2 && validateStep2()) return goTo(3);
    if (wizard.step === 3) launch();
  }

  function onBack() {
    if (wizard.launching) return;
    if (wizard.step === 1) return showAuthPage();
    goTo(wizard.step - 1);
  }

  /* ------------------------------------------------------------------------
     FILE HANDLING
     ------------------------------------------------------------------------ */
  async function setFile(file) {
    if (!file) return;
    if (!ALLOWED_EXT.includes(extOf(file.name))) return showFeedback(t('fileBadType'));
    if (file.size > MAX_FILE_BYTES) return showFeedback(t('fileTooBig'));
    clearFeedback();
    wizard.file = file;
    wizard.fileRows = null;
    if (extOf(file.name) === 'csv') {
      try {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        wizard.fileRows = Math.max(0, lines.length - 1); // minus header
      } catch (_) { /* row count is optional */ }
    }
    renderSourcePanel();
  }

  /* ------------------------------------------------------------------------
     LAUNCH  (maps to POST /api/onboarding/setup — see FRONTEND_GUIDE.md)
     ------------------------------------------------------------------------ */
  function systemType() {
    if (wizard.method === 'upload') return 'excel_upload';
    if (wizard.method === 'pos') return 'pos_' + wizard.posProvider;
    if (wizard.method === 'api') return 'custom_api';
    return 'manual_builder';
  }

  function buildPayload() {
    // `bundle` is not in the documented contract yet — it is only logged in demo mode.
    const payload = { business_name: wizard.name.trim(), category: wizard.type, system_type: systemType(), bundle: wizard.bundle };
    // Extra detail about the chosen source. The documented contract only has
    // business_name / category / system_type, so this block needs a backend decision.
    if (wizard.method === 'upload') payload.data_source = { file_name: wizard.file.name };
    if (wizard.method === 'pos') payload.data_source = { provider: wizard.posProvider };
    if (wizard.method === 'api') payload.data_source = { url: wizard.api.url.trim(), auth: wizard.api.auth, token: wizard.api.token };
    if (wizard.method === 'manual') {
      payload.data_source = {
        items: wizard.rows.filter((r) => r.name.trim()).map((r) => ({
          name: r.name.trim(),
          price: r.price === '' ? null : Number(r.price),
          stock_status: r.stock,
          [BUSINESS_TYPES[wizard.type].extra === 'substitute' ? 'substitute' : 'extra']: r.extra.trim()
        }))
      };
    }
    return payload;
  }

  async function submitOnboarding(payload) {
    if (DEMO_MODE) {
      await sleep(800);
      const safe = JSON.parse(JSON.stringify(payload));
      if (safe.data_source && safe.data_source.token) safe.data_source.token = '••••••';
      console.log('[demo] POST /api/onboarding/setup', safe);
      return { status: 'success', tenant_id: 'demo-tenant' };
    }

    const headers = state.token ? { Authorization: `Bearer ${state.token}` } : {};
    const res = await fetch(`${API_BASE}/api/onboarding/setup`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`setup failed: ${res.status}`);
    const data = await res.json();
    wizard.tenantId = data.tenant_id;

    if (wizard.method === 'upload' && wizard.file) {
      const form = new FormData();
      form.append('file', wizard.file);
      const up = await fetch(`${API_BASE}/api/inventory/upload`, { method: 'POST', headers, body: form });
      if (!up.ok) throw new Error(`upload failed: ${up.status}`);
    }
    return data;
  }

  async function launch() {
    wizard.launching = true;
    clearFeedback();
    renderStepChrome();
    try {
      await submitOnboarding(buildPayload());
      wizard.launched = true;
      wizard.launching = false;
      render();
      const h = $('#successTitle');
      if (h) h.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      wizard.launching = false;
      renderStepChrome();
      showFeedback(t('launchFailed'));
    }
  }

  /* ------------------------------------------------------------------------
     EVENTS
     ------------------------------------------------------------------------ */
  nextBtn.addEventListener('click', onNext);
  backBtn.addEventListener('click', onBack);

  $('#onboardingLangToggle').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'ar' : 'en';
    clearFeedback();
    render();
  });

  nameInput.addEventListener('input', () => {
    wizard.name = nameInput.value;
    markInvalid(nameInput, false);
  });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onNext(); } });

  $('#typeGrid').addEventListener('change', (e) => {
    if (e.target.name !== 'businessType') return;
    if (wizard.type && wizard.type !== e.target.value) wizard.rows.forEach((r) => { r.extra = ''; }); // extra column changes meaning per type
    wizard.type = e.target.value;
    // The type decides which POS providers / extra column exist in step 2.
    if (!BUSINESS_TYPES[wizard.type].pos.includes(wizard.posProvider)) wizard.posProvider = '';
    clearFeedback();
  });

  $('#methodGrid').addEventListener('change', (e) => {
    if (e.target.name !== 'dataMethod') return;
    wizard.method = e.target.value;
    clearFeedback();
    renderSourcePanel();
  });

  sourcePanel.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'dataFileInput') { setFile(el.files[0]); el.value = ''; }
    else if (el.name === 'posProvider') { wizard.posProvider = el.value; clearFeedback(); renderSourcePanel(); }
    else if (el.id === 'apiAuth') { wizard.api.auth = el.value; renderSourcePanel(); }
    else if (el.dataset.field === 'stock') wizard.rows[Number(el.closest('.manual-row').dataset.row)].stock = el.value;
  });

  sourcePanel.addEventListener('input', (e) => {
    const el = e.target;
    markInvalid(el, false);
    if (el.id === 'apiUrl') wizard.api.url = el.value;
    else if (el.id === 'apiToken') wizard.api.token = el.value;
    else if (el.dataset.field && el.dataset.field !== 'stock') {
      wizard.rows[Number(el.closest('.manual-row').dataset.row)][el.dataset.field] = el.value;
    }
  });

  sourcePanel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'remove-file') { wizard.file = null; wizard.fileRows = null; renderSourcePanel(); }
    if (btn.dataset.action === 'add-row') {
      wizard.rows.push(newRow());
      renderSourcePanel();
      const rows = $$('.manual-row', sourcePanel);
      rows[rows.length - 1].querySelector('[data-field="name"]').focus();
    }
    if (btn.dataset.action === 'remove-row' && wizard.rows.length > 1) {
      wizard.rows.splice(Number(btn.closest('.manual-row').dataset.row), 1);
      renderSourcePanel();
    }
  });

  // Drag & drop onto the upload zone (delegated: the panel is re-rendered).
  ['dragenter', 'dragover'].forEach((ev) => sourcePanel.addEventListener(ev, (e) => {
    const zone = e.target.closest('#dropzone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach((ev) => sourcePanel.addEventListener(ev, (e) => {
    const zone = e.target.closest('#dropzone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove('dragover');
    if (ev === 'drop') setFile(e.dataTransfer.files[0]);
  }));

  $('#bundleGrid').addEventListener('change', (e) => {
    if (e.target.name !== 'bundle') return;
    wizard.bundle = e.target.value;
    renderReview();
  });

  $('#goDashboardBtn').addEventListener('click', () => Dashboard.show(window.Onboarding.getSetup()));

  $('#reviewList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-goto]');
    if (btn) goTo(Number(btn.dataset.goto));
  });

  /* ------------------------------------------------------------------------
     PUBLIC API
     ------------------------------------------------------------------------ */
  window.Onboarding = {
    show() {
      document.getElementById('authPage').hidden = true;
      page.hidden = false;
      wizard.step = 1;
      wizard.launched = false;
      wizard.launching = false;
      clearFeedback();
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    render,
    /** What the dashboard needs from the finished wizard. */
    getSetup() {
      return {
        name: wizard.name.trim(), type: wizard.type, bundle: wizard.bundle,
        tenantId: wizard.tenantId || (state.account && state.account.tenant_id) || 'demo-tenant',
        rows: wizard.method === 'manual' ? wizard.rows : []
      };
    }
  };
})();
