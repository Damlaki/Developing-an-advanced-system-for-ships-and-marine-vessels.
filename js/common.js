/* ==========================================================================
   Shared code for ALL pages:
   - Supabase Cloud API connection (PostgreSQL REST helper)
   - Theme (dark / light) and Language (TR / EN)
   Load order in every page:  translations.js  ->  common.js
   ========================================================================== */

const THEME_KEY = 'elog_theme';
const LANG_KEY = 'elog_lang';

/* ---------- 1) Supabase Cloud Configuration ---------- */

const SUPABASE_CONFIG = {
  url: "https://hqqswhuuejtwgbksswdb.supabase.co",
  anonKey: "sb_publishable_kyjoton7n6eCruzdZ8EsvA_GqYYcurX"
};

// تتحقق مما إذا كانت إعدادات Supabase موجودة وصحيحة قبل محاولة الاتصال بالإنترنت
function isSupabaseConfigured() {
  return SUPABASE_CONFIG.url.startsWith('https://') &&
         SUPABASE_CONFIG.anonKey.length > 15;
}

// دالة موحدة للتخاطب مع قاعدة بيانات Supabase (جلب أو إرسال البيانات عبر Fetch API)
async function sbFetch(tableAndQuery, options = {}) {
  const endpoint = `${SUPABASE_CONFIG.url}/rest/v1/${tableAndQuery}`;

  const res = await fetch(endpoint, {
    ...options,
    headers: {
      'apikey': SUPABASE_CONFIG.anonKey,
      'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  // إذا حدث خطأ من السيرفر (مثلاً اسم جدول غير موجود)، نوقف العملية ونوضح سبب الخطأ
  if (!res.ok) {
    const errorDetails = await res.text();
    throw new Error(errorDetails);
  }

  // قراءة الرد القادم من قاعدة البيانات وتحويله إلى JSON (إن وجد)
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}


/* ---------- 2) LocalStorage Safe Helpers ---------- */

// Small safe helpers for localStorage (they never crash the page)
function lsGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function lsSet(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
}


/* ---------- 3) Theme (Dark / Light) ---------- */

// Runs right away (this file is loaded in <head>) so the page does not flash
document.documentElement.setAttribute('data-bs-theme', lsGet(THEME_KEY) === 'light' ? 'light' : 'dark');

function toggleTheme(event) {
  const html = document.documentElement;
  const next = html.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
  const apply = () => {
    html.setAttribute('data-bs-theme', next);
    lsSet(THEME_KEY, next);
    updateThemeIcon();
  };

  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The new theme grows like a circle out of the button that was clicked
  if (document.startViewTransition && !calm) {
    const box = event && event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
    const x = box ? box.left + box.width / 2 : window.innerWidth - 40;
    const y = box ? box.top + box.height / 2 : 30;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    document.startViewTransition(apply).ready.then(() => {
      html.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
    return;
  }

  // Older browsers, or Windows animation effects switched off: a soft color fade only
  html.classList.add('theme-fade');
  apply();
  setTimeout(() => html.classList.remove('theme-fade'), 500);
}

function updateThemeIcon() {
  const icon = document.getElementById('themeIcon');
  if (!icon) return;
  const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
  icon.className = isDark ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  if (icon.dataset.ready) {
    void icon.offsetWidth; // restart the spin animation on every switch
    icon.classList.add('theme-spin');
  }
  icon.dataset.ready = '1';
}


/* ---------- 4) Language (TR / EN) ---------- */

function getLang() {
  const saved = lsGet(LANG_KEY);
  return translations[saved] ? saved : 'tr';
}

// t('key') returns the text for the current language
function t(key) {
  const text = translations[getLang()][key];
  return text === undefined ? key : text;
}

function setLanguage(lang) {
  if (!translations[lang]) lang = 'tr';
  lsSet(LANG_KEY, lang);
  document.documentElement.lang = lang;

  // Highlight the active TR / EN button
  document.querySelectorAll('[data-lang-btn]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.langBtn === lang);
  });

  // Fill every element that has data-i18n="key"
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const text = translations[lang][el.dataset.i18n];
    if (text !== undefined) el.textContent = text;
  });

  // Fill placeholders that have data-i18n-placeholder="key"
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const text = translations[lang][el.dataset.i18nPlaceholder];
    if (text !== undefined) el.placeholder = text;
  });

  // Tell other scripts (like app.js) so they can redraw their own content
  document.dispatchEvent(new CustomEvent('elog:langchange', { detail: lang }));
}


/* ---------- 5) Theme and language buttons in the top bar ---------- */

// Each page has an empty <div id="navTools"></div>. We fill it here,
// so the buttons are written only once.
function renderNavTools() {
  const box = document.getElementById('navTools');
  if (!box) return;
  box.innerHTML = `
    <button type="button" class="btn btn-soft btn-sm" onclick="toggleTheme(event)" title="Night / Day">
      <i id="themeIcon"></i>
    </button>
    <div class="seg">
      <button type="button" data-lang-btn="tr" onclick="setLanguage('tr')">TR</button>
      <button type="button" data-lang-btn="en" onclick="setLanguage('en')">EN</button>
    </div>`;
  updateThemeIcon();
}

document.addEventListener('DOMContentLoaded', () => {
  renderNavTools();
  setLanguage(getLang());


});