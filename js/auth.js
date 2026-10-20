/* ==========================================================================
   Accounts and login session (used by index.html, register.html, app.html)
   Load order:  translations.js  ->  common.js  ->  auth.js
   NOTE: Accounts live in localStorage for now (demo only).
         Later, replace this file's logic with Supabase Auth.
   ========================================================================== */

const USERS_KEY = 'elog_users';        // all accounts (localStorage)
const SESSION_KEY = 'elog_session';    // email of the logged-in user (sessionStorage)

// Demo accounts, created the first time the app runs
const defaultUsers = [
  { email: "burak@ship.com",   pass: "1234", name: "Burak Yılmaz",     shortName: "B.Yılmaz (3.Kpt)", role: "officer3", seamanId: "TR-10452" },
  { email: "captain@ship.com", pass: "1234", name: "Kpt. Ahmet Demir", shortName: "Kpt. A.Demir",     role: "master",   seamanId: "TR-00192" },
  { email: "office@ship.com",  pass: "1234", name: "Merkez Ofis (DPA)", shortName: "Ofis",            role: "office",   seamanId: "OFFICE-01" }
];


/* ---------- Users storage ---------- */

function loadUsers() {
  try { return JSON.parse(lsGet(USERS_KEY)) || []; } catch (e) { return []; }
}

function saveUsers(users) {
  lsSet(USERS_KEY, JSON.stringify(users));
}

// First run: save the demo accounts
if (loadUsers().length === 0) saveUsers(defaultUsers);


/* ---------- Session ---------- */

function getCurrentUser() {
  let email = null;
  try { email = sessionStorage.getItem(SESSION_KEY); } catch (e) { /* ignore */ }
  if (!email) return null;
  return loadUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

// Save the session and open the main page
function startSession(user) {
  try { sessionStorage.setItem(SESSION_KEY, user.email); } catch (e) { /* ignore */ }
  location.href = 'app.html';
}

function logoutUser() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  location.href = 'index.html';
}

// Use at the top of app.html: no user -> go to the login page
function requireLogin() {
  const user = getCurrentUser();
  if (!user) location.replace('index.html');
  return user;
}

// Use on index.html and register.html: already logged in -> go to the app
function redirectIfLoggedIn() {
  if (getCurrentUser()) location.replace('app.html');
}


/* ---------- Login and register forms ---------- */

// Shows a red message above the form. It stays translated if the language changes.
function showAuthError(key) {
  const box = document.getElementById('authAlert');
  if (!box) return;
  box.dataset.i18n = key;
  box.textContent = t(key);
  box.classList.remove('d-none');
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;

  const found = loadUsers().find(u => u.email.toLowerCase() === email.toLowerCase() && u.pass === pass);
  if (found) {
    startSession(found);
  } else {
    showAuthError('invalidLogin');
  }
}

function handleRegister(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const role = document.getElementById('regRole').value;
  const seamanId = document.getElementById('regSeamanId').value.trim();
  const pass = document.getElementById('regPassword').value;

  const users = loadUsers();
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    showAuthError('emailExists');
    return;
  }

  // Short signature name, for example "Murat Kaya" -> "M.Kaya (Zabit)"
  const parts = name.split(/\s+/);
  const shortBase = parts.length > 1 ? `${parts[0][0]}.${parts[parts.length - 1]}` : parts[0];
  const roleSuffix = role === 'master' ? '(Master)' : (role === 'officer3' ? '(Zabit)' : '(Ofis)');

  const newUser = { email, pass, name, shortName: `${shortBase} ${roleSuffix}`, role, seamanId };
  users.push(newUser);
  saveUsers(users);

  startSession(newUser);
}

// Demo buttons on the login page: sign in as the first user with this role
function quickDemoLogin(role) {
  const user = loadUsers().find(u => u.role === role) || defaultUsers.find(u => u.role === role);
  startSession(user);
}
