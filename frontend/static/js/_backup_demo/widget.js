/* ==========================================================================
   tech.performance — embeddable chat widget
   A floating chat bubble for a merchant's own website.

   <script src="https://YOUR-HOST/static/js/widget.js"
           data-tenant="TENANT_ID" defer></script>

   Optional attributes
     data-theme     pharmacy | restaurant | gaming | retail | other   (colors + bot persona)
     data-lang      en | ar          (default: the page's <html lang>)
     data-name      business name shown in the greeting
     data-position  right | left    (default: right)
     data-api       API origin       (default: the origin the script was loaded from)
     data-demo      present → canned replies, no network (for previews)

   Talks to:  POST {api}/api/chat   { tenant_id, message }  →  { reply }
   Runs inside a Shadow DOM, so the host site's CSS can't break it (and vice versa).
   JS API: window.TPWidget.open() / .close() / .destroy()
   ========================================================================== */
(() => {
  'use strict';
  if (window.TPWidget) return;                                   // never load twice

  const script = document.currentScript || document.querySelector('script[data-tenant][src*="widget"]');
  if (!script) return;

  /* ---------------------------------------------------------------- config */
  const THEMES = {
    pharmacy:   { c1: '#0f766e', c2: '#115e59', avatar: '👩‍⚕️', title: { en: 'Pharmacy Assistant', ar: 'مساعد الصيدلية' } },
    restaurant: { c1: '#ea580c', c2: '#c2410c', avatar: '🧑‍🍳', title: { en: 'Chef Bot', ar: 'شيف بوت' } },
    gaming:     { c1: '#7c3aed', c2: '#0891b2', avatar: '🕹️', title: { en: 'Game Master', ar: 'جيم ماستر' } },
    retail:     { c1: '#0284c7', c2: '#0369a1', avatar: '🛒', title: { en: 'Shop Assistant', ar: 'مساعد المتجر' } },
    other:      { c1: '#3730a3', c2: '#25216b', avatar: '🤖', title: { en: 'Assistant', ar: 'المساعد' } }
  };
  const TEXT = {
    en: {
      online: 'Online', open: 'Open chat', close: 'Close chat', placeholder: 'Type your message…', send: 'Send',
      greet: 'Hi! 👋 How can I help you today?', greetNamed: 'Hi! 👋 Welcome to {name}. How can I help you today?',
      teaser: 'Hi! Need any help? 👋', error: 'Sorry, I can’t reply right now. Please try again in a moment.',
      demo: 'Demo mode: your assistant’s real answer appears here, based on your inventory.', powered: 'Powered by tech.performance'
    },
    ar: {
      online: 'متصل', open: 'افتح الشات', close: 'اقفل الشات', placeholder: 'اكتب رسالتك…', send: 'إرسال',
      greet: 'أهلاً! 👋 أقدر أساعدك إزاي النهاردة؟', greetNamed: 'أهلاً بيك في {name}! 👋 أقدر أساعدك إزاي النهاردة؟',
      teaser: 'أهلاً! محتاج مساعدة؟ 👋', error: 'آسفين، مش قادرين نرد دلوقتي. جرّب تاني بعد شوية.',
      demo: 'وضع تجريبي: هنا هيظهر رد المساعد الحقيقي بناءً على مخزونك.', powered: 'بدعم من tech.performance'
    }
  };

  const ds = script.dataset;
  const tenant = ds.tenant || '';
  const theme = THEMES[ds.theme] || THEMES.other;
  const lang = (ds.lang || document.documentElement.lang || 'en').toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const T = TEXT[lang];
  const side = ds.position === 'left' ? 'left' : 'right';
  const demo = script.hasAttribute('data-demo');
  const name = (ds.name || '').trim();
  let api = ds.api || '';
  if (!api) { try { api = new URL(script.src, location.href).origin; } catch (_) { /* ignore */ } }
  if (!/^https?:\/\//i.test(api)) api = 'http://localhost:8000';   // e.g. page opened from file:// or origin unknown
  api = api.replace(/\/$/, '');

  const KEY = `tp_chat_${tenant}`;
  const store = {
    get(k) { try { return window.sessionStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { window.sessionStorage.setItem(k, v); } catch (_) { /* storage may be blocked */ } }
  };
  let history = [];
  try { history = JSON.parse(store.get(KEY) || '[]').filter((m) => m && typeof m.text === 'string').slice(-40); } catch (_) { history = []; }

  /* ---------------------------------------------------------------- DOM */
  const host = document.createElement('div');
  host.id = 'tp-widget-host';
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;bottom:0;' + side + ':0;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; font-family: "Inter","Segoe UI","Noto Sans Arabic",Tahoma,system-ui,sans-serif; }
  .wrap { position: fixed; bottom: 20px; ${side}: 20px; display: flex; flex-direction: column; align-items: ${side === 'right' ? 'flex-end' : 'flex-start'}; gap: 12px; direction: ${lang === 'ar' ? 'rtl' : 'ltr'}; }
  .bubble { position: relative; width: 60px; height: 60px; border: 0; border-radius: 50%; cursor: pointer; color: #fff;
    background: linear-gradient(135deg, ${theme.c1}, ${theme.c2}); box-shadow: 0 10px 28px -6px rgba(15,23,42,.45); display: grid; place-items: center;
    transition: transform .2s ease, box-shadow .2s ease; }
  .bubble:hover { transform: scale(1.06); }
  .bubble:focus-visible, .x:focus-visible, .send:focus-visible, input:focus-visible { outline: 3px solid #38bdf8; outline-offset: 2px; }
  .bubble svg { width: 28px; height: 28px; transition: transform .25s ease, opacity .2s ease; }
  .bubble .ic-x { position: absolute; opacity: 0; transform: rotate(-90deg) scale(.6); }
  .open .bubble .ic-chat { opacity: 0; transform: rotate(90deg) scale(.6); }
  .open .bubble .ic-x { opacity: 1; transform: none; }
  .dot { position: absolute; top: 4px; ${side === 'right' ? 'right' : 'left'}: 4px; width: 14px; height: 14px; border-radius: 50%; background: #ef4444; border: 2px solid #fff; display: none; }
  .dot.on { display: block; }
  .teaser { position: relative; max-width: 220px; padding: 10px 14px; border-radius: 14px; background: #fff; color: #0f172a; font-size: 14px; line-height: 1.5;
    box-shadow: 0 10px 28px -8px rgba(15,23,42,.35); cursor: pointer; animation: pop .4s cubic-bezier(.34,1.4,.64,1) both; }
  .teaser[hidden], .panel[hidden] { display: none; }
  .panel { width: 360px; height: min(540px, calc(100vh - 120px)); display: flex; flex-direction: column; overflow: hidden; border-radius: 20px; background: #fff; color: #0f172a;
    box-shadow: 0 24px 64px -16px rgba(15,23,42,.5), 0 0 0 1px rgba(15,23,42,.06); opacity: 0; visibility: hidden; pointer-events: none;
    transform: translateY(14px) scale(.96); transform-origin: bottom ${side}; transition: opacity .22s ease, transform .22s ease, visibility .22s; }
  .open .panel { opacity: 1; visibility: visible; pointer-events: auto; transform: none; }
  header { display: flex; align-items: center; gap: 12px; padding: 14px 16px; color: #fff; background: linear-gradient(135deg, ${theme.c1}, ${theme.c2}); }
  .av { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; font-size: 22px; background: rgba(255,255,255,.2); flex: none; }
  header div { flex: 1; min-width: 0; }
  header strong { display: block; font-size: 15px; }
  header small { display: flex; align-items: center; gap: 6px; font-size: 12px; opacity: .9; }
  header small::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #4ade80; }
  .x { width: 32px; height: 32px; border: 0; border-radius: 10px; background: rgba(255,255,255,.16); color: #fff; font-size: 20px; line-height: 1; cursor: pointer; }
  .x:hover { background: rgba(255,255,255,.28); }
  .log { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; background: #f8fafc; overscroll-behavior: contain; }
  .msg { max-width: 82%; padding: 10px 14px; border-radius: 16px; font-size: 14px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; animation: rise .22s ease both; }
  .msg.bot { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-end-start-radius: 4px; }
  .msg.user { align-self: flex-end; color: #fff; background: linear-gradient(135deg, ${theme.c1}, ${theme.c2}); border-end-end-radius: 4px; }
  .msg.err { align-self: flex-start; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; border-end-start-radius: 4px; }
  .typing { display: inline-flex; gap: 4px; padding: 14px 16px; align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; border-end-start-radius: 4px; }
  .typing i { width: 6px; height: 6px; border-radius: 50%; background: #94a3b8; animation: dot 1s ease-in-out infinite; }
  .typing i:nth-child(2) { animation-delay: .15s; } .typing i:nth-child(3) { animation-delay: .3s; }
  form { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e2e8f0; background: #fff; }
  input { flex: 1; min-width: 0; height: 44px; padding: 0 14px; border: 1.5px solid #e2e8f0; border-radius: 12px; font-size: 14px; color: #0f172a; background: #fff; }
  input:focus { border-color: ${theme.c1}; }
  .send { height: 44px; padding: 0 18px; border: 0; border-radius: 12px; color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; background: linear-gradient(135deg, ${theme.c1}, ${theme.c2}); }
  .send:disabled { opacity: .55; cursor: progress; }
  .pow { margin: 0; padding: 0 0 10px; text-align: center; font-size: 11px; color: #94a3b8; background: #fff; }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.9); } to { opacity: 1; transform: none; } }
  @keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @keyframes dot { 0%, 80%, 100% { opacity: .3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
  @media (max-width: 480px) {
    .wrap { bottom: 14px; ${side}: 14px; }
    .open { width: calc(100vw - 28px); align-items: stretch; }
    .panel { width: 100%; height: min(70vh, 560px); }
    .open .bubble { align-self: ${side === 'right' ? 'flex-end' : 'flex-start'}; }
  }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
<div class="wrap" id="wrap">
  <div class="teaser" id="teaser" hidden role="button" tabindex="0"></div>
  <section class="panel" id="panel" role="dialog" aria-label="${theme.title[lang]}">
    <header>
      <span class="av" aria-hidden="true">${theme.avatar}</span>
      <div><strong>${theme.title[lang]}</strong><small>${T.online}</small></div>
      <button class="x" id="close" type="button" aria-label="${T.close}">×</button>
    </header>
    <div class="log" id="log" role="log" aria-live="polite"></div>
    <form id="form" autocomplete="off">
      <input id="input" type="text" maxlength="300" placeholder="${T.placeholder}" aria-label="${T.placeholder}" />
      <button class="send" id="send" type="submit">${T.send}</button>
    </form>
    <p class="pow">${T.powered}</p>
  </section>
  <button class="bubble" id="bubble" type="button" aria-label="${T.open}" aria-expanded="false" aria-controls="panel">
    <svg class="ic-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.6-.8L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z"/></svg>
    <svg class="ic-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
    <span class="dot" id="dot"></span>
  </button>
</div>`;

  const $ = (id) => root.getElementById(id);
  const wrap = $('wrap'), panel = $('panel'), log = $('log'), input = $('input'), send = $('send'), bubble = $('bubble'), dot = $('dot'), teaser = $('teaser');
  let isOpen = false, busy = false, teaserTimer = 0;

  /* ---------------------------------------------------------------- UI helpers */
  const add = (cls, text) => {
    const el = document.createElement('div');
    el.className = `msg ${cls}`;
    el.textContent = text;                                // text only → no HTML injection from replies
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  };
  const save = () => store.set(KEY, JSON.stringify(history.slice(-40)));
  const greeting = () => (name ? T.greetNamed.replace('{name}', name) : T.greet);

  function setOpen(v) {
    isOpen = v;
    wrap.classList.toggle('open', v);
    bubble.setAttribute('aria-expanded', String(v));
    bubble.setAttribute('aria-label', v ? T.close : T.open);
    hideTeaser();
    if (v) { dot.classList.remove('on'); setTimeout(() => input.focus(), 230); log.scrollTop = log.scrollHeight; }
    else bubble.focus({ preventScroll: true });
  }
  function hideTeaser() { clearTimeout(teaserTimer); teaser.hidden = true; }

  /* ---------------------------------------------------------------- messaging */
  async function ask(message) {
    if (demo) { await new Promise((r) => setTimeout(r, 700)); return T.demo; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(`${api}/api/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant_id: tenant, message }), signal: ctrl.signal
      });
      if (!res.ok) throw new Error('chat ' + res.status);
      const data = await res.json();
      if (typeof data.reply !== 'string') throw new Error('bad reply');
      return data.reply;
    } finally { clearTimeout(timer); }
  }

  async function submit(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true; send.disabled = true;
    add('user', text); history.push({ from: 'user', text }); save();
    const typing = document.createElement('div');
    typing.className = 'typing'; typing.innerHTML = '<i></i><i></i><i></i>';
    log.appendChild(typing); log.scrollTop = log.scrollHeight;
    try {
      const reply = await ask(text);
      typing.remove(); add('bot', reply); history.push({ from: 'bot', text: reply }); save();
      if (!isOpen) dot.classList.add('on');
    } catch (e) {
      typing.remove(); add('err', T.error);
    }
    busy = false; send.disabled = false;
    if (isOpen) input.focus();
  }

  /* ---------------------------------------------------------------- init + events */
  add('bot', greeting());
  history.forEach((m) => add(m.from === 'user' ? 'user' : 'bot', m.text));

  bubble.addEventListener('click', () => setOpen(!isOpen));
  $('close').addEventListener('click', () => setOpen(false));
  $('form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; submit(v); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) setOpen(false); });
  teaser.addEventListener('click', () => setOpen(true));
  teaser.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } });

  // One friendly nudge per browser session, only if the visitor hasn't opened the chat.
  if (!store.get('tp_teaser_' + tenant) && !history.length) {
    teaserTimer = setTimeout(() => {
      if (isOpen) return;
      teaser.textContent = T.teaser; teaser.hidden = false; store.set('tp_teaser_' + tenant, '1');
      teaserTimer = setTimeout(hideTeaser, 8000);
    }, 4000);
  }

  const mount = () => document.body.appendChild(host);
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  window.TPWidget = {
    open: () => setOpen(true),
    close: () => setOpen(false),
    destroy() { clearTimeout(teaserTimer); host.remove(); delete window.TPWidget; }
  };
})();
