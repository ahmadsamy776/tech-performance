/* ==========================================================================
   MERCHANT DASHBOARD — Live chat · Inventory · Widget code
   Loaded after onboarding.js. Exposes window.Dashboard = { show, render }.

   DEMO_MODE = true  → everything runs on in-memory sample data.
   DEMO_MODE = false → uses the real endpoints from FRONTEND_GUIDE.md:
     GET  /api/inventory            POST /api/inventory/toggle {item_id}
     POST /api/inventory/upload     POST /api/chat {tenant_id, message}
   ========================================================================== */
(() => {
  'use strict';

  const API_BASE = (window.location.origin && window.location.origin.startsWith('http')) ? (window.location.port === '5500' ? 'http://localhost:8000' : window.location.origin) : 'http://localhost:8000';
  const DEMO_MODE = false;
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_EXT = ['xlsx', 'xls', 'csv'];
  const XLSX_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

  /* Sample catalogue used in demo mode when the merchant didn't type items in manually.
     [name, price, stock_status, substitute] */
  const SAMPLES = {
    pharmacy: [
      ['Panadol Extra', 45, 'out_of_stock', 'Adol 500 mg'], ['Adol 500 mg', 25, 'in_stock', ''],
      ['Augmentin 1g', 120, 'in_stock', ''], ['Cataflam 50 mg', 38, 'in_stock', ''],
      ['Brufen 400', 28, 'out_of_stock', 'Ibuprofen 400 mg'], ['Ibuprofen 400 mg', 22, 'in_stock', '']
    ],
    restaurant: [
      ['Classic Burger', 95, 'in_stock', ''], ['Cheese Fries', 45, 'in_stock', ''],
      ['Chicken Wings', 110, 'out_of_stock', 'Crispy Strips'], ['Crispy Strips', 105, 'in_stock', ''], ['Pepsi', 20, 'in_stock', '']
    ],
    gaming: [
      ['PSN $20 Card', 1100, 'in_stock', ''], ['Xbox Game Pass 1 Month', 350, 'out_of_stock', 'Xbox Gift Card $10'],
      ['Xbox Gift Card $10', 520, 'in_stock', ''], ['EA FC PS5', 1800, 'in_stock', '']
    ],
    retail: [
      ['Wireless Mouse', 250, 'in_stock', ''], ['USB-C Cable', 80, 'out_of_stock', 'Lightning Cable'], ['Lightning Cable', 90, 'in_stock', '']
    ],
    other: [['Standard Service', 200, 'in_stock', ''], ['Premium Service', 450, 'out_of_stock', 'Standard Service']]
  };

  /* ------------------------------------------------------------------------
     COPY (EN / AR)
     ------------------------------------------------------------------------ */
  const COPY = {
    en: {
      toggle: 'عربي', navChat: 'Live chat', navInventory: 'Inventory', navWidget: 'Widget code', logout: 'Sign out',
      titleChat: 'Test your chatbot', titleInventory: 'Inventory & shortages', titleWidget: 'Website widget',
      type_pharmacy: 'Pharmacy', type_restaurant: 'Restaurant', type_gaming: 'Gaming', type_retail: 'Retail', type_other: 'Other',
      bundle_basic: 'Basic', bundle_professional: 'Professional', bundle_enterprise: 'Enterprise', bundleWord: 'bundle',
      chatLead: 'Ask your bot the way a customer would. Answers come from your inventory.',
      chatPh: 'Type a customer question…', send: 'Send',
      welcome: 'Hi! I’m the assistant for {name}. Ask me about items, prices or availability.',
      suggestAsk: 'Do you have {name}?',
      botSub: '{name} is currently out of stock, but {sub} is available{price}. Want me to reserve it? ✅',
      botOut: '{name} is currently out of stock. I’ll let you know when it’s back.',
      botIn: '{name} is available{price}. Would you like to order it? ✅',
      botNone: 'I couldn’t find that item. Could you share its exact name?',
      botHi: 'Hello! How can I help you today?',
      forPrice: ' for {p} EGP', chatFailed: 'The assistant is unavailable right now. Please try again.',
      statTotal: 'Items', statIn: 'Available', statOut: 'Out of stock',
      uploadTitle: 'Upload an Excel / CSV sheet', uploadHint: 'Drag & drop or click · .xlsx or .csv up to 5 MB · columns: name, price, stock, substitute',
      searchPh: 'Search items…', filterAll: 'All items', filterIn: 'Available', filterOut: 'Out of stock',
      colItem: 'Item', colPrice: 'Price', colStatus: 'Status', colSub: 'Substitute', colAction: 'Action',
      badgeIn: 'Available', badgeOut: 'Out of stock', toOut: 'Mark out of stock ❌', toIn: 'Mark available ✅',
      egp: 'EGP', empty: 'No items yet. Upload a sheet to get started.', noMatch: 'No items match your search.',
      imported: '{n} item(s) imported.', importFailed: 'Could not read this file. Check the columns and try again.',
      badType: 'Unsupported file. Please upload .xlsx, .xls or .csv.', tooBig: 'This file is larger than 5 MB.',
      toggleFailed: 'Could not update this item. Please try again.',
      online: 'Online', botName: 'Assistant', stripPay: 'Payments',
      stripN: '{n} item(s) out of stock', stripZero: 'Everything is in stock',
      demoNote: 'Showing sample data. Your real inventory loads here once the backend is connected.',
      widgetLead: 'Paste this snippet just before the closing </body> tag of your website.',
      copy: 'Copy code', copied: 'Copied ✓',
      wstep1: 'Copy the code above.', wstep2: 'Paste it before </body> on every page where you want the chat bubble.',
      wstep3: 'Your visitors will see the chat bubble and can talk to your assistant.',
      tenantLabel: 'Tenant ID', previewWidget: 'Preview on this page',
      widgetNote: 'Optional: add data-lang="ar" for Arabic, or data-position="left" to move the bubble to the left.'
    },
    ar: {
      toggle: 'English', navChat: 'الشات المباشر', navInventory: 'المخزون', navWidget: 'كود الويدجت', logout: 'تسجيل الخروج',
      titleChat: 'جرّب الشات بوت', titleInventory: 'المخزون والنواقص', titleWidget: 'ويدجت الموقع',
      type_pharmacy: 'صيدلية', type_restaurant: 'مطعم', type_gaming: 'ألعاب', type_retail: 'تجارة وتجزئة', type_other: 'أخرى',
      bundle_basic: 'الأساسية', bundle_professional: 'الاحترافية', bundle_enterprise: 'المؤسسات', bundleWord: 'الباقة',
      chatLead: 'اسأل البوت زي ما العميل هيسأل. الردود بتيجي من مخزونك.',
      chatPh: 'اكتب سؤال عميل…', send: 'إرسال',
      welcome: 'أهلاً! أنا مساعد {name}. اسألني عن الأصناف والأسعار والتوفر.',
      suggestAsk: 'عندكم {name}؟',
      botSub: '{name} ناقص دلوقتي، بس {sub} متوفر{price}. تحب أحجزه لحضرتك؟ ✅',
      botOut: '{name} ناقص دلوقتي. هبلغك أول ما يرجع.',
      botIn: '{name} متوفر{price}. تحب تطلبه؟ ✅',
      botNone: 'مش لاقي الصنف ده. ممكن تكتبلي اسمه بالظبط؟',
      botHi: 'أهلاً بحضرتك! أقدر أساعدك إزاي؟',
      forPrice: ' بسعر {p} جنيه', chatFailed: 'المساعد مش متاح دلوقتي. جرّب تاني.',
      statTotal: 'الأصناف', statIn: 'متوفر', statOut: 'ناقص',
      uploadTitle: 'ارفع شيت Excel / CSV', uploadHint: 'اسحب الملف أو اضغط · ‏.xlsx أو .csv لحد ٥ ميجا · الأعمدة: الاسم، السعر، التوفر، البديل',
      searchPh: 'ابحث في الأصناف…', filterAll: 'كل الأصناف', filterIn: 'متوفر', filterOut: 'ناقص',
      colItem: 'الصنف', colPrice: 'السعر', colStatus: 'الحالة', colSub: 'البديل', colAction: 'إجراء',
      badgeIn: 'متوفر', badgeOut: 'ناقص', toOut: 'تحويل لـ ناقص ❌', toIn: 'تحويل لـ متوفر ✅',
      egp: 'جنيه', empty: 'مفيش أصناف لسه. ارفع شيت علشان تبدأ.', noMatch: 'مفيش أصناف مطابقة للبحث.',
      imported: 'تم استيراد {n} صنف.', importFailed: 'مقدرناش نقرأ الملف ده. راجع الأعمدة وجرّب تاني.',
      badType: 'نوع الملف غير مدعوم. ارفع ملف .xlsx أو .xls أو .csv.', tooBig: 'حجم الملف أكبر من ٥ ميجا.',
      toggleFailed: 'مقدرناش نحدّث الصنف ده. جرّب تاني.',
      online: 'متصل', botName: 'المساعد', stripPay: 'طرق الدفع',
      stripN: '{n} صنف ناقص', stripZero: 'كل حاجة متوفرة',
      demoNote: 'بنعرض بيانات تجريبية. مخزونك الحقيقي هيظهر هنا أول ما الباك إند يتربط.',
      widgetLead: 'الصق الكود ده قبل وسم </body> في موقعك.',
      copy: 'نسخ الكود', copied: 'تم النسخ ✓',
      wstep1: 'انسخ الكود اللي فوق.', wstep2: 'الصقه قبل </body> في كل صفحة عايز تظهر فيها أيقونة الشات.',
      wstep3: 'زوار موقعك هيشوفوا أيقونة الشات ويتكلموا مع المساعد.',
      tenantLabel: 'معرّف المتجر', previewWidget: 'جرّب الويدجت هنا',
      widgetNote: 'اختياري: أضف data-lang="ar" للعربي، أو data-position="left" علشان تنقل الأيقونة لليسار.'
    }
  };


  /* ------------------------------------------------------------------------
     INDUSTRY VOCABULARY — each business type speaks its own language.
     Anything not listed here falls back to COPY above.
     ------------------------------------------------------------------------ */
  const INDUSTRY = {   // glyph = header badge, avatar = chat persona
    pharmacy:   { glyph: '💊', avatar: '👩‍⚕️' },
    restaurant: { glyph: '🍔', avatar: '🧑‍🍳' },
    gaming:     { glyph: '🎮', avatar: '🕹️' },
    retail:     { glyph: '🛍️', avatar: '🛒' },
    other:      { glyph: '✨', avatar: '🤖' }
  };
  const PAYMENTS = ['InstaPay', 'Vodafone Cash'];   // from FRONTEND_GUIDE.md (gaming stores)
  const VOCAB = {
    en: {
      pharmacy: {
        navInventory: 'Medicines', titleInventory: 'Medicines & shortages', colItem: 'Medicine',
        badgeIn: 'Available', badgeOut: 'Shortage', toOut: 'Report shortage ❌', toIn: 'Back in stock ✅',
        statTotal: 'Medicines', statOut: 'Shortages', uploadTitle: 'Upload your medicines & shortages sheet',
        searchPh: 'Search medicines…', empty: 'No medicines yet. Upload your sheet to get started.',
        chatLead: 'Ask the way a patient would. The assistant checks stock and suggests substitutes.',
        welcome: 'Hi! I’m the pharmacy assistant for {name}. Ask me about medicines, prices, shortages or substitutes.',
        botName: 'Pharmacy Assistant',
        botSub: '{name} is currently short, but {sub} is available{price}. Want me to reserve it? ✅',
        botOut: '{name} is currently short. I’ll let you know when it’s back.',
        stripN: '{n} shortage(s) need restocking', stripZero: 'No shortages — everything is in stock'
      },
      restaurant: {
        navInventory: 'Menu', titleInventory: 'Menu & availability', colItem: 'Dish', colSub: 'Alternative',
        badgeIn: 'On the menu', badgeOut: 'Sold out', toOut: 'Mark sold out ❌', toIn: 'Back on the menu ✅',
        statTotal: 'Dishes', statIn: 'On the menu', statOut: 'Sold out', uploadTitle: 'Upload your menu sheet',
        searchPh: 'Search the menu…', empty: 'Your menu is empty. Upload a sheet to get started.',
        chatLead: 'Chat like a hungry customer. The assistant knows your menu and what’s sold out.',
        welcome: 'Hi! I’m the order assistant for {name}. What are you craving today? 🍔', botName: 'Chef Bot',
        botSub: '{name} is sold out right now, but {sub} is on the menu{price}. Want that instead? ✅',
        botOut: '{name} is sold out right now. Can I get you something else?',
        botIn: '{name} is on the menu{price}. Shall I add it to your order? ✅',
        suggestAsk: 'Can I order {name}?',
        stripN: '{n} dish(es) sold out today', stripZero: 'The full menu is available today'
      },
      gaming: {
        navInventory: 'Catalog', titleInventory: 'Games & cards catalog', colItem: 'Game / card', colSub: 'Alternative',
        badgeIn: 'In stock', badgeOut: 'Out of stock', toOut: 'Mark out of stock ❌', toIn: 'Mark in stock ✅',
        statTotal: 'Products', uploadTitle: 'Upload your games & cards sheet',
        searchPh: 'Search games & cards…', empty: 'The catalog is empty. Upload a sheet to level up.',
        chatLead: 'Chat like a gamer. The assistant knows your games, recharge cards and payment options.',
        welcome: 'Hey player! I’m the game assistant for {name}. Ask about games, recharge cards or how to pay. 🎮', botName: 'Game Master',
        botIn: '{name} is in stock{price}. You can pay with InstaPay or Vodafone Cash. Want it? ✅',
        botSub: '{name} is out of stock, but {sub} is available{price}. Want to grab that instead? ✅',
        stripPay: 'Payments', stripN: '{n} product(s) out of stock', stripZero: 'All products in stock'
      },
      retail: {
        navInventory: 'Products', titleInventory: 'Products & stock', colItem: 'Product', colSub: 'Alternative',
        statTotal: 'Products', uploadTitle: 'Upload your products sheet', searchPh: 'Search products…',
        empty: 'No products yet. Upload a sheet to get started.',
        chatLead: 'Ask the way a shopper would. The assistant knows your products, prices and stock.',
        welcome: 'Welcome to {name}! Ask me about products, prices and stock. 🛍️', botName: 'Shop Assistant',
        stripN: '{n} product(s) out of stock', stripZero: 'Everything is in stock'
      },
      other: {}
    },
    ar: {
      pharmacy: {
        navInventory: 'الأدوية', titleInventory: 'الأدوية والنواقص', colItem: 'الدواء',
        badgeIn: 'متوفر', badgeOut: 'ناقص', toOut: 'تسجيل نقص ❌', toIn: 'رجع متوفر ✅',
        statTotal: 'الأدوية', statOut: 'النواقص', uploadTitle: 'ارفع شيت الأدوية والنواقص',
        searchPh: 'ابحث في الأدوية…', empty: 'مفيش أدوية لسه. ارفع الشيت علشان تبدأ.',
        chatLead: 'اسأل زي ما المريض هيسأل. المساعد بيشوف المخزون ويقترح البدائل.',
        welcome: 'أهلاً! أنا مساعد صيدلية {name}. اسألني عن الأدوية والأسعار والنواقص والبدائل.',
        botName: 'مساعد الصيدلية',
        botSub: '{name} ناقص دلوقتي، بس {sub} متوفر{price}. تحب أحجزه لحضرتك؟ ✅',
        botOut: '{name} ناقص دلوقتي. هبلغك أول ما يرجع.',
        stripN: '{n} دواء ناقص محتاج توريد', stripZero: 'مفيش نواقص — كل حاجة متوفرة'
      },
      restaurant: {
        navInventory: 'المنيو', titleInventory: 'المنيو والتوفر', colItem: 'الطبق', colSub: 'البديل',
        badgeIn: 'على المنيو', badgeOut: 'خلص', toOut: 'تحويل لـ خلص ❌', toIn: 'رجّعه للمنيو ✅',
        statTotal: 'الأطباق', statIn: 'على المنيو', statOut: 'خلص', uploadTitle: 'ارفع شيت المنيو',
        searchPh: 'ابحث في المنيو…', empty: 'المنيو فاضي. ارفع شيت علشان تبدأ.',
        chatLead: 'اتكلم زي زبون جعان. المساعد عارف المنيو والأصناف الخالصة.',
        welcome: 'أهلاً! أنا مساعد طلبات {name}. نفسك في إيه النهاردة؟ 🍔', botName: 'شيف بوت',
        botSub: '{name} خلص دلوقتي، بس {sub} على المنيو{price}. تحب تاخده بداله؟ ✅',
        botOut: '{name} خلص دلوقتي. تحب أجيبلك حاجة تانية؟',
        botIn: '{name} على المنيو{price}. أضيفه لطلبك؟ ✅',
        suggestAsk: 'ينفع أطلب {name}؟',
        stripN: '{n} طبق خلص النهاردة', stripZero: 'المنيو كامل النهاردة'
      },
      gaming: {
        navInventory: 'الكتالوج', titleInventory: 'كتالوج الألعاب والكروت', colItem: 'لعبة / كارت', colSub: 'البديل',
        badgeIn: 'متاح', badgeOut: 'نفذ', toOut: 'تحويل لـ نفذ ❌', toIn: 'تحويل لـ متاح ✅',
        statTotal: 'المنتجات', statIn: 'متاح', statOut: 'نفذ', uploadTitle: 'ارفع شيت الألعاب والكروت',
        searchPh: 'ابحث في الألعاب والكروت…', empty: 'الكتالوج فاضي. ارفع شيت علشان تبدأ.',
        chatLead: 'اتكلم زي لاعب. المساعد عارف الألعاب وكروت الشحن وطرق الدفع.',
        welcome: 'أهلاً يا بطل! أنا مساعد {name}. اسألني عن الألعاب وكروت الشحن وطرق الدفع. 🎮', botName: 'جيم ماستر',
        botIn: '{name} متاح{price}. تقدر تدفع بإنستاباي أو فودافون كاش. تحب تطلبه؟ ✅',
        botSub: '{name} نفذ، بس {sub} متاح{price}. تحب تاخده بداله؟ ✅',
        botOut: '{name} نفذ دلوقتي. هبلغك أول ما يرجع.',
        stripPay: 'طرق الدفع', stripN: '{n} منتج نفذ', stripZero: 'كل المنتجات متاحة'
      },
      retail: {
        navInventory: 'المنتجات', titleInventory: 'المنتجات والمخزون', colItem: 'المنتج', colSub: 'البديل',
        badgeOut: 'نفذ', toOut: 'تحويل لـ نفذ ❌', statTotal: 'المنتجات', statOut: 'نفذ', uploadTitle: 'ارفع شيت المنتجات',
        searchPh: 'ابحث في المنتجات…', empty: 'مفيش منتجات لسه. ارفع شيت علشان تبدأ.',
        chatLead: 'اسأل زي ما العميل هيسأل. المساعد عارف المنتجات والأسعار والمخزون.',
        welcome: 'أهلاً بيك في {name}! اسألني عن المنتجات والأسعار والمخزون. 🛍️', botName: 'مساعد المتجر',
        botOut: '{name} نفذ دلوقتي. هبلغك أول ما يرجع.',
        stripN: '{n} منتج نفذ', stripZero: 'كل المنتجات متوفرة'
      },
      other: {}
    }
  };

  /* ------------------------------------------------------------------------
     STATE + HELPERS
     ------------------------------------------------------------------------ */
  const S = {
    name: '', type: 'restaurant', bundle: 'basic', tenantId: 'demo-tenant',
    items: [], sample: false, filter: 'all', q: '', active: 'chat',
    chat: [], shown: 0, busy: false, pending: new Set(), copied: false
  };
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const page = $('#dashboardPage');
  // industry vocabulary first, then the generic copy
  const t = (k) => {
    const v = (VOCAB[state.lang][S.type] || {})[k];
    return v !== undefined ? v : COPY[state.lang][k];
  };
  const fmt = (str, v) => str.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const extOf = (n) => (n.split('.').pop() || '').toLowerCase();
  const hasPrice = (p) => p !== '' && p !== null && p !== undefined && isFinite(Number(p));
  const priceText = (p) => (hasPrice(p) ? `${Number(p).toLocaleString(state.lang === 'ar' ? 'ar-EG' : 'en-US')} ${t('egp')}` : '—');

  /* ------------------------------------------------------------------------
     DATA LAYER (demo ↔ real)
     ------------------------------------------------------------------------ */
  const authHeaders = () => ({ Authorization: `Bearer ${state.token}` });

  async function apiLoadInventory() {
    if (DEMO_MODE) return S.items;
    const res = await fetch(`${API_BASE}/api/inventory`, { headers: authHeaders() });
    if (!res.ok) throw new Error('inventory ' + res.status);
    return (await res.json()).items;
  }

  async function apiToggle(id) {
    if (DEMO_MODE) {
      await sleep(250);
      const it = S.items.find((i) => i.id === id);
      return { status: 'success', new_status: it.stock_status === 'in_stock' ? 'out_of_stock' : 'in_stock' };
    }
    const res = await fetch(`${API_BASE}/api/inventory/toggle`, {
      method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ item_id: id })
    });
    if (!res.ok) throw new Error('toggle ' + res.status);
    return res.json();
  }

  async function apiUpload(file, parsed) {
    if (DEMO_MODE) {
      await sleep(400);
      let n = 0;
      parsed.forEach((p) => {
        const hit = S.items.find((i) => i.name.toLowerCase() === p.name.toLowerCase());
        if (hit) Object.assign(hit, p);
        else S.items.push({ id: Math.max(0, ...S.items.map((i) => i.id)) + 1, ...p });
        n++;
      });
      S.sample = false;
      return { status: 'success', count: n };
    }
    const form = new FormData();
    form.append('file', file);
    const res = await fetch(`${API_BASE}/api/inventory/upload`, { method: 'POST', headers: authHeaders(), body: form });
    if (!res.ok) throw new Error('upload ' + res.status);
    S.items = await apiLoadInventory();
    return { status: 'success', count: parsed.length };
  }

  async function apiChat(message) {
    if (DEMO_MODE) { await sleep(650); return mockReply(message); }
    const res = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tenant_id: S.tenantId, message })
    });
    if (!res.ok) throw new Error('chat ' + res.status);
    return (await res.json()).reply;
  }

  /* Demo "AI": looks the message up in the current inventory. */
  function mockReply(message) {
    const m = message.toLowerCase();
    let best = null, bestScore = 0;
    S.items.forEach((it) => {
      const n = it.name.toLowerCase();
      let score = 0;
      if (m.includes(n)) score = 100 + n.length;
      else score = n.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3 && m.includes(w)).length * 10;   // punctuation-safe word match
      if (score > bestScore) { best = it; bestScore = score; }
    });
    if (!best) return /\b(hi|hello|hey)\b|مرحبا|اهلا|أهلا|السلام/.test(m) ? t('botHi') : t('botNone');
    const price = (p) => (hasPrice(p) ? fmt(t('forPrice'), { p: Number(p).toLocaleString(state.lang === 'ar' ? 'ar-EG' : 'en-US') }) : '');
    if (best.stock_status === 'in_stock') return fmt(t('botIn'), { name: best.name, price: price(best.price) });
    const sub = best.substitute && S.items.find((i) => i.name.toLowerCase() === best.substitute.toLowerCase() && i.stock_status === 'in_stock');
    if (best.substitute) return fmt(t('botSub'), { name: best.name, sub: best.substitute, price: sub ? price(sub.price) : '' });
    return fmt(t('botOut'), { name: best.name });
  }

  /* ------------------------------------------------------------------------
     FILE PARSING (CSV built in, Excel via SheetJS loaded on demand)
     ------------------------------------------------------------------------ */
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some((x) => x.trim())) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some((x) => x.trim())) rows.push(row);
    return rows;
  }

  function rowsToItems(rows) {
    if (rows.length < 2) return [];
    const head = rows[0].map((h) => String(h).trim().toLowerCase());
    const find = (aliases, fallback) => {
      const i = head.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));
      return i >= 0 ? i : fallback;
    };
    const iName = find(['name', 'item', 'product', 'اسم', 'الصنف', 'المنتج'], 0);
    const iPrice = find(['price', 'سعر'], 1);
    const iStock = find(['stock', 'availability', 'status', 'متوفر', 'التوفر', 'الحالة'], 2);
    const iSub = find(['substitute', 'alternative', 'بديل'], 3);
    const isOut = (v) => /out|^no$|^0$|false|ناقص|غير متوفر|نفذ/i.test(String(v).trim());
    return rows.slice(1).map((r) => ({
      name: String(r[iName] ?? '').trim(),
      price: hasPrice(r[iPrice]) ? Number(r[iPrice]) : '',
      stock_status: isOut(r[iStock] ?? '') ? 'out_of_stock' : 'in_stock',
      substitute: String(r[iSub] ?? '').trim()
    })).filter((x) => x.name);
  }

  function loadXlsxLib() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = XLSX_CDN; s.onload = () => resolve(window.XLSX); s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function fileToItems(file) {
    if (extOf(file.name) === 'csv') return rowsToItems(parseCSV(await file.text()));
    const XLSX = await loadXlsxLib();
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    return rowsToItems(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }));
  }

  /* ------------------------------------------------------------------------
     RENDER
     ------------------------------------------------------------------------ */
  function applyCopy() {
    $$('[data-i18n]', page).forEach((el) => {
      const key = { filterIn: 'badgeIn', filterOut: 'badgeOut' }[el.dataset.i18n] || el.dataset.i18n;   // filter uses the industry's status words
      const v = t(key); if (typeof v === 'string') el.textContent = v;
    });
    $$('[data-i18n-placeholder]', page).forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $('#dashLangLabel').textContent = t('toggle');
  }

  function renderHead() {
    const titles = { chat: 'titleChat', inventory: 'titleInventory', widget: 'titleWidget' };
    $('#dashTitle').textContent = t(titles[S.active]);
    page.dataset.industry = S.type;
    $('#dashGlyph').textContent = INDUSTRY[S.type].glyph;
    $('#chatAvatar').textContent = INDUSTRY[S.type].avatar;
    $('#chatBotName').textContent = t('botName');
    $('#dashBizLine').textContent = `${S.name} · ${t('type_' + S.type)}`;
    $('#dashBundle').textContent = state.lang === 'ar' ? `${t('bundleWord')} ${t('bundle_' + S.bundle)}` : `${t('bundle_' + S.bundle)} ${t('bundleWord')}`;
    $$('#dashNav button').forEach((b) => b.classList.toggle('active', b.dataset.view === S.active));
    $$('.dash-view', page).forEach((v) => { v.hidden = v.dataset.view !== S.active; });
  }

  function renderChat() {
    const log = $('#chatLog');
    // only messages that weren't on screen yet get the entrance animation (no flicker on re-render)
    log.innerHTML = S.chat.map((m, i) =>
      `<div class="msg ${m.from}${i >= S.shown ? ' new' : ''}">${esc(m.key ? fmt(t(m.key), { name: S.name }) : m.text)}</div>`
    ).join('') + (S.busy ? '<div class="msg bot typing" aria-label="…"><i></i><i></i><i></i></div>' : '');
    S.shown = S.chat.length;
    log.scrollTop = log.scrollHeight;

    const out = S.items.find((i) => i.stock_status === 'out_of_stock');
    const inn = S.items.find((i) => i.stock_status === 'in_stock');
    $('#chatSuggest').innerHTML = [out, inn].filter(Boolean)
      .map((i) => `<button type="button" class="chip" data-ask="${esc(fmt(t('suggestAsk'), { name: i.name }))}">${esc(fmt(t('suggestAsk'), { name: i.name }))}</button>`).join('');
    $('#chatSend').disabled = S.busy;
  }

  function renderInventory() {
    const total = S.items.length;
    const inCount = S.items.filter((i) => i.stock_status === 'in_stock').length;
    $('#invStats').innerHTML =
      `<div class="stat"><span>${esc(t('statTotal'))}</span><strong>${total}</strong></div>` +
      `<div class="stat ok"><span>${esc(t('statIn'))}</span><strong>${inCount}</strong></div>` +
      `<div class="stat bad"><span>${esc(t('statOut'))}</span><strong>${total - inCount}</strong></div>`;

    const outN = total - inCount;
    let strip = `<span class="strip-text ${outN ? 'warn' : 'good'}">${esc(outN ? fmt(t('stripN'), { n: outN }) : t('stripZero'))}</span>`;
    if (S.type === 'gaming') strip += `<span class="strip-pay"><em>${esc(t('stripPay'))}</em>${PAYMENTS.map((p) => `<b>${p}</b>`).join('')}</span>`;
    $('#invStrip').innerHTML = strip;

    const q = S.q.trim().toLowerCase();
    const list = S.items.filter((i) => (S.filter === 'all' || i.stock_status === S.filter) && (!q || i.name.toLowerCase().includes(q)));
    let html = '';
    if (!list.length) {
      html = `<p class="inv-empty">${esc(total ? t('noMatch') : t('empty'))}</p>`;
    } else {
      html = `<div class="inv-head" aria-hidden="true"><span>${esc(t('colItem'))}</span><span>${esc(t('colPrice'))}</span><span>${esc(t('colStatus'))}</span><span>${esc(t('colSub'))}</span><span>${esc(t('colAction'))}</span></div>` +
        list.map((i) => {
          const isIn = i.stock_status === 'in_stock';
          return `<div class="inv-row" data-id="${i.id}">
            <strong class="inv-name">${esc(i.name)}</strong>
            <span class="inv-price">${esc(priceText(i.price))}</span>
            <span><span class="badge ${isIn ? 'in' : 'out'}">${esc(isIn ? t('badgeIn') : t('badgeOut'))}</span></span>
            <span class="inv-sub">${i.substitute ? esc(i.substitute) : '—'}</span>
            <button type="button" class="toggle-btn ${isIn ? 'to-out' : 'to-in'}" data-toggle="${i.id}" ${S.pending.has(i.id) ? 'disabled' : ''}>${esc(isIn ? t('toOut') : t('toIn'))}</button>
          </div>`;
        }).join('');
    }
    $('#invTable').innerHTML = html;
    $('#invDemoNote').textContent = DEMO_MODE && S.sample ? t('demoNote') : '';
  }

  /* Live preview: injects the real widget.js into this page (demo replies in demo mode). */
  function previewWidget() {
    if (window.TPWidget) window.TPWidget.destroy();
    const sc = document.createElement('script');
    sc.src = DEMO_MODE ? '../static/js/widget.js' : `${API_BASE}/static/js/widget.js`;
    sc.dataset.tenant = S.tenantId; sc.dataset.theme = S.type; sc.dataset.name = S.name; sc.dataset.lang = state.lang;
    if (DEMO_MODE) sc.setAttribute('data-demo', '');
    sc.onload = () => { sc.remove(); if (window.TPWidget) window.TPWidget.open(); };
    document.head.appendChild(sc);
  }
  const removeWidget = () => { if (window.TPWidget) window.TPWidget.destroy(); };

  function renderWidget() {
    const attr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    $('#widgetCode').textContent =
      `<script src="${API_BASE}/static/js/widget.js"\n        data-tenant="${attr(S.tenantId)}"\n        data-theme="${S.type}"\n        data-name="${attr(S.name)}"\n        defer></script>`;
    $('#tenantIdLabel').textContent = S.tenantId;
    $('#copyCodeText').textContent = S.copied ? t('copied') : t('copy');
  }

  function render() {
    applyCopy();
    renderHead();
    renderChat();
    renderInventory();
    renderWidget();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  }

  /* ------------------------------------------------------------------------
     ACTIONS
     ------------------------------------------------------------------------ */
  function setView(v) {
    S.active = v;
    renderHead();
    if (v === 'chat') renderChat();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    $('#dashTitle').focus({ preventScroll: true });
  }

  async function sendChat(text) {
    text = text.trim();
    if (!text || S.busy) return;
    S.chat.push({ from: 'user', text });
    S.busy = true;
    renderChat();
    try {
      S.chat.push({ from: 'bot', text: await apiChat(text) });
    } catch (e) {
      console.error(e);
      S.chat.push({ from: 'bot', key: 'chatFailed' });
    }
    S.busy = false;
    renderChat();
    $('#chatInput').focus();
  }

  function invFeedback(msg, kind) {
    const el = $('#invFeedback');
    el.className = msg ? `feedback-banner ${kind} visible` : 'feedback-banner';
    el.textContent = msg || '';
  }

  async function toggleItem(id) {
    if (S.pending.has(id)) return;
    S.pending.add(id); invFeedback(''); renderInventory();
    try {
      const res = await apiToggle(id);
      S.items.find((i) => i.id === id).stock_status = res.new_status;
    } catch (e) {
      console.error(e); invFeedback(t('toggleFailed'), 'error');
    }
    S.pending.delete(id);
    renderInventory(); renderChat();
  }

  async function importFile(file) {
    if (!file) return;
    if (!ALLOWED_EXT.includes(extOf(file.name))) return invFeedback(t('badType'), 'error');
    if (file.size > MAX_FILE_BYTES) return invFeedback(t('tooBig'), 'error');
    try {
      const parsed = await fileToItems(file);
      if (!parsed.length) throw new Error('no rows');
      const res = await apiUpload(file, parsed);
      invFeedback(fmt(t('imported'), { n: res.count }), 'success');
      renderInventory(); renderChat();
    } catch (e) {
      console.error(e); invFeedback(t('importFailed'), 'error');
    }
  }

  async function copyCode() {
    const text = $('#widgetCode').textContent;
    try { await navigator.clipboard.writeText(text); }
    catch (_) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (__) { /* ignore */ }
      ta.remove();
    }
    S.copied = true; renderWidget();
    setTimeout(() => { S.copied = false; renderWidget(); }, 2000);
  }

  /* ------------------------------------------------------------------------
     EVENTS
     ------------------------------------------------------------------------ */
  $('#dashNav').addEventListener('click', (e) => { const b = e.target.closest('button[data-view]'); if (b) setView(b.dataset.view); });
  $('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#chatInput'); const v = i.value; i.value = ''; sendChat(v); });
  $('#chatSuggest').addEventListener('click', (e) => { const b = e.target.closest('[data-ask]'); if (b) sendChat(b.dataset.ask); });
  $('#invTable').addEventListener('click', (e) => { const b = e.target.closest('[data-toggle]'); if (b) toggleItem(Number(b.dataset.toggle)); });
  $('#invSearch').addEventListener('input', (e) => { S.q = e.target.value; renderInventory(); });
  $('#invFilter').addEventListener('change', (e) => { S.filter = e.target.value; renderInventory(); });
  $('#invFile').addEventListener('change', (e) => { importFile(e.target.files[0]); e.target.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => $('#invDrop').addEventListener(ev, (e) => { e.preventDefault(); e.currentTarget.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((ev) => $('#invDrop').addEventListener(ev, (e) => {
    e.preventDefault(); e.currentTarget.classList.remove('dragover');
    if (ev === 'drop') importFile(e.dataTransfer.files[0]);
  }));
  $('#copyCodeBtn').addEventListener('click', copyCode);
  $('#previewWidgetBtn').addEventListener('click', previewWidget);
  $('#dashLangToggle').addEventListener('click', () => { state.lang = state.lang === 'en' ? 'ar' : 'en'; invFeedback(''); render(); });
  $('#dashLogout').addEventListener('click', () => { removeWidget(); page.hidden = true; showAuthPage(); });

  /* ------------------------------------------------------------------------
     PUBLIC API
     ------------------------------------------------------------------------ */
  window.Dashboard = {
    /** setup = { name, type, bundle, rows:[{name,price,stock,extra}] } (from Onboarding.getSetup()) */
    async show(setup) {
      setup = setup || {};
      S.name = (setup.name || '').trim() || 'Demo Store';
      S.type = SAMPLES[setup.type] ? setup.type : 'restaurant';
      S.bundle = setup.bundle || 'basic';
      S.tenantId = setup.tenantId || (state.account && state.account.tenant_id) || 'demo-tenant';
      removeWidget();
      S.filter = 'all'; S.q = ''; S.active = 'chat'; S.busy = false; S.pending.clear();
      $('#invSearch').value = ''; $('#invFilter').value = 'all'; invFeedback('');

      const rows = (setup.rows || []).filter((r) => r.name && r.name.trim());
      if (rows.length) {
        S.items = rows.map((r, i) => ({
          id: i + 1, name: r.name.trim(), price: hasPrice(r.price) && r.price !== '' ? Number(r.price) : '',
          stock_status: r.stock === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
          substitute: S.type === 'pharmacy' ? (r.extra || '').trim() : ''
        }));
        S.sample = false;
      } else {
        S.items = SAMPLES[S.type].map(([name, price, stock_status, substitute], i) => ({ id: i + 1, name, price, stock_status, substitute }));
        S.sample = true;
      }
      try { S.items = await apiLoadInventory(); } catch (e) { console.error(e); }

      S.chat = [{ from: 'bot', key: 'welcome' }]; S.shown = 0;
      $('#authPage').hidden = true;
      $('#onboardingPage').hidden = true;
      page.hidden = false;
      render();
      window.scrollTo({ top: 0 });
      $('#dashTitle').focus({ preventScroll: true });
    },
    render
  };
})();
