/* ==========================================================================
   Main page logic (app.html)
   - Voyage & Ship Setup (Pre-main modal + editable anytime)
   - Draws the log table from a list of entries
   - Full Row Amendments (amends both sensor inputs AND remarks with strike-through)
   - Manual / Auto Tank Soundings entry
   ========================================================================== */



const LOGS_KEY    = 'elog_logs';
const NIGHT_KEY   = 'elog_night_order';
const TANKS_KEY   = 'elog_tanks';
const VOYAGE_KEY  = 'elog_voyage';
const PENDING_KEY = 'elog_pending';
const VOYAGE_DONE_SESSION = 'elog_voyage_confirmed';

const INPUT_FIELDS = ['time', 'courseTrue', 'courseGyro', 'speed', 'rpm', 'baro', 'wind', 'sea', 'temp'];

const seedVoyage = {
  shipName: "M/V ANADOLU YILDIZI",
  voyageNo: "VOY-2026-14B",
  fromPort: "İSTANBUL, Türkiye (TRIST)",
  toPort: "ROTTERDAM, Netherlands (NLRTM)",
  date: "2026-10-16"
};

const seedTanks = {
  hfo: 78,
  fw: 84,
  ballast: "normal",
  by: "B.Yılmaz (3.Kpt)"
};

const seedLogs = [
  {
    id: 1, time: "08:00", courseTrue: "245°", courseGyro: "246°",
    speed: "14.2 kn", rpm: "115", baro: "1014 hPa", wind: "NW / 4", sea: "Douglas 3", temp: "18.0°C",
    remarks: "Vardiya teslim alındı. ECDIS rotasında normal seyir devam ediyor.",
    signer: "B.Yılmaz (3.Kpt)", approved: false, approvedBy: null, amendments: []
  },
  {
    id: 2, time: "09:00", courseTrue: "245°", courseGyro: "246°",
    speed: "14.5 kn", rpm: "118", baro: "1013 hPa", wind: "NW / 5", sea: "Douglas 4", temp: "17.5°C",
    remarks: "EGC / NAVTEX hava uyarısı alındı, rota dışı olduğu doğrulandı.",
    signer: "B.Yılmaz (3.Kpt)", approved: false, approvedBy: null, amendments: []
  }
];

const seedNightOrder = {
  text: "Rüzgar kuvveti 6 Beaufort'u aşarsa veya görüş mesafesi 3 NM altına düşerse derhal bana haber verin.",
  by: "Kpt. A.Demir"
};

// App state
let currentUser = null;
let voyage = null;
let tanks = null;
let logs = [];
let nightOrder = null;
let pendingSyncCount = 0;
let syncState = 'local';
let amendLogId = null;

// Bootstrap Modals
let amendModal = null;
let voyageModal = null;
let tankModal = null;
let ready = false;


/* ---------- Small helpers ---------- */

const $ = id => document.getElementById(id);

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

function hhmm(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function loadJson(key, fallback) {
  try {
    const value = JSON.parse(lsGet(key));
    return value == null ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function persist() {
  lsSet(VOYAGE_KEY, JSON.stringify(voyage));
  lsSet(TANKS_KEY, JSON.stringify(tanks));
  lsSet(LOGS_KEY, JSON.stringify(logs));
  lsSet(NIGHT_KEY, JSON.stringify(nightOrder));
  lsSet(PENDING_KEY, String(pendingSyncCount));
}

function markDirty() {
  pendingSyncCount++;
  syncState = 'local';
  persist();
  renderSync();
}

// Gets the latest values of a log entry (incorporating any amendments)
function getLatestLogState(log) {
  const state = {
    time: log.time,
    courseTrue: log.courseTrue,
    courseGyro: log.courseGyro,
    speed: log.speed,
    rpm: log.rpm,
    baro: log.baro,
    wind: log.wind,
    sea: log.sea,
    temp: log.temp,
    remarks: log.remarks
  };
  log.amendments.forEach(a => {
    if (a.values) {
      INPUT_FIELDS.forEach(k => {
        if (a.values[k] !== undefined) state[k] = a.values[k];
      });
    }
    if (a.text !== undefined) state.remarks = a.text;
  });
  return state;
}

// Formats a cell value: if amended, shows original struck-through and new value highlighted
function renderFieldDiff(origVal, latestVal) {
  if (String(origVal) === String(latestVal)) {
    return esc(origVal);
  }
  return `<span class="log-struck small d-block">${esc(origVal)}</span><span class="text-warn fw-bold">${esc(latestVal)}</span>`;
}


/* ---------- Start ---------- */

function init() {
  currentUser = requireLogin();
  if (!currentUser) return;

  voyage = loadJson(VOYAGE_KEY, null) || { ...seedVoyage };
  tanks = loadJson(TANKS_KEY, null) || { ...seedTanks };
  const savedLogs = loadJson(LOGS_KEY, null);
  logs = Array.isArray(savedLogs) ? savedLogs : JSON.parse(JSON.stringify(seedLogs));
  nightOrder = loadJson(NIGHT_KEY, null) || { ...seedNightOrder };

  const savedPending = lsGet(PENDING_KEY);
  pendingSyncCount = savedPending === null ? logs.length : (parseInt(savedPending, 10) || 0);

  setupInputMasks();

  amendModal  = new bootstrap.Modal($('amendModal'));
  voyageModal = new bootstrap.Modal($('voyageModal'));
  tankModal   = new bootstrap.Modal($('tankModal'));

  $('navUserName').textContent = `${currentUser.name} [${currentUser.seamanId}]`;
  $('activeSignerBadge').textContent = currentUser.name;

  applyRoleLayout();
  ready = true;
  renderAll();

  // Show Voyage Setup automatically before main work (for Officer/Master once per session)
  let voyageConfirmed = false;
  try { voyageConfirmed = sessionStorage.getItem(VOYAGE_DONE_SESSION) === '1'; } catch (e) {}
  if (currentUser.role !== 'office' && !voyageConfirmed) {
    openVoyageModal();
  }
}

function applyRoleLayout() {
  const isOffice = currentUser.role === 'office';
  $('entryColumn').classList.toggle('d-none', isOffice);$('tableColumn').className = isOffice ? 'col-12' : 'col-xxl-8';
  $('officeAlert').classList.toggle('d-none', !isOffice);$('editNightOrderBtn').classList.toggle('d-none', currentUser.role !== 'master');
  $('editVoyageBtn').classList.toggle('d-none', isOffice);$('editTanksBtn').classList.toggle('d-none', isOffice);
}

function renderAll() {
  renderVoyageHeader();
  renderTable();
  renderNightOrder();
  renderTanks();
  renderSync();
}

document.addEventListener('elog:langchange', () => {
  if (ready) renderAll();
});

document.addEventListener('DOMContentLoaded', init);


/* ---------- 1) Voyage & Ship Setup ---------- */

function renderVoyageHeader() {
  $('dispShipName').textContent = voyage.shipName;
  $('dispVoyageNo').textContent = voyage.voyageNo;
  $('dispFromPort').textContent = voyage.fromPort;
  $('dispToPort').textContent   = voyage.toPort;

  // Format YYYY-MM-DD to DD.MM.YYYY for display
  const parts = (voyage.date || '').split('-');
  $('dispVoyageDate').textContent = parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : voyage.date;
}

function openVoyageModal() {
  if (currentUser.role === 'office') return;
  $('setupShipName').value   = voyage.shipName;
  $('setupVoyageNo').value   = voyage.voyageNo;
  $('setupFromPort').value   = voyage.fromPort;
  $('setupToPort').value     = voyage.toPort;
  $('setupVoyageDate').value = voyage.date || new Date().toISOString().slice(0, 10);
  voyageModal.show();
}

function saveVoyageSetup(event) {
  event.preventDefault();
  voyage = {
    shipName: $('setupShipName').value.trim(),
    voyageNo: $('setupVoyageNo').value.trim(),
    fromPort: $('setupFromPort').value.trim(),
    toPort:   $('setupToPort').value.trim(),
    date:     $('setupVoyageDate').value
  };
  try { sessionStorage.setItem(VOYAGE_DONE_SESSION, '1'); } catch (e) {}
  markDirty();
  renderVoyageHeader();
  voyageModal.hide();
}


/* ---------- 2) Draw the Log Table ---------- */

function renderTable() {
  const role = currentUser.role;

  $('logTableBody').innerHTML = logs.map(log => {
    const latest = getLatestLogState(log);

    const amendHtml = log.amendments.map((a, i) => {
      const isOld = i < log.amendments.length - 1;
      const changesBadge = a.changesSummary
        ? `<div class="small fw-bold mb-1"><i class="bi bi-sliders"></i> ${esc(t('changedInputsLabel'))}: ${esc(a.changesSummary)}</div>`
        : '';
      return `
        <div class="amendment">
          <div class="${isOld ? 'log-struck' : ''}">
            ${changesBadge}
            <i class="bi bi-arrow-return-right"></i>
            <strong>${esc(t('amendLabel'))} (${esc(a.time)}):</strong> ${esc(a.text)}
          </div>
          <div class="sign">${esc(t('signLabel'))}: <b>${esc(a.signer)}</b></div>
        </div>`;
    }).join('');

    let verifyHtml;
    if (log.approved) {
      verifyHtml = `
        <span class="chip chip-ok"><i class="bi bi-shield-fill-check"></i> ${esc(t('masterVerifiedBadge'))}</span>
        ${log.approvedBy ? `<span class="sub">${esc(log.approvedBy)}</span>` : ''}`;
    } else if (role === 'master') {
      verifyHtml = `
        <label class="approve-check">
          <input type="checkbox" onchange="masterApproveRow(${log.id})">
          ${esc(t('approveCheckLbl'))}
        </label>`;
    } else {
      verifyHtml = `<span class="sub"><i class="bi bi-hourglass-split"></i> ${esc(t('pendingMasterLbl'))}</span>`;
    }

    const canAmend = !log.approved && role !== 'office';
    const amendBtn = canAmend ? `
      <button type="button" class="btn btn-soft-warn btn-xs mt-2" onclick="openAmendModal(${log.id})">
        <i class="bi bi-pencil-square"></i> ${esc(t('amendBtn'))}
      </button>` : '';

    return `
      <tr>
        <td class="time">${renderFieldDiff(log.time, latest.time)}</td>
        <td class="nowrap">${renderFieldDiff(log.courseTrue, latest.courseTrue)} / ${renderFieldDiff(log.courseGyro, latest.courseGyro)}</td>
        <td>${renderFieldDiff(log.speed, latest.speed)}<span class="sub">${renderFieldDiff(log.rpm, latest.rpm)} RPM</span></td>
        <td>${renderFieldDiff(log.wind, latest.wind)}<span class="sub">${renderFieldDiff(log.sea, latest.sea)}</span></td>
        <td>${renderFieldDiff(log.baro, latest.baro)}<span class="sub">${renderFieldDiff(log.temp, latest.temp)}</span></td>
        <td class="text-start narrative">
          <span class="${log.amendments.length ? 'log-struck' : ''}">${esc(log.remarks)}</span>
          ${amendHtml}
        </td>
        <td>
          <span class="chip chip-accent"><i class="bi bi-pen-fill"></i> ${esc(log.signer)}</span>
          <div class="mt-2">${verifyHtml}</div>
          ${amendBtn}
        </td>
      </tr>`;
  }).join('');

  renderLastEntry();
}

// Shows the newest entry above the notes box so the next one can start from it
function renderLastEntry() {
  const bar = $('lastEntryBar');
  if (!bar) return;
  if (!logs.length) {
    bar.classList.add('d-none');
    return;
  }
  const s = getLatestLogState(logs[logs.length - 1]);
  $('lastEntryText').textContent = `${s.time} · ${s.courseTrue}/${s.courseGyro} · ${s.speed} · ${s.rpm} RPM · ${s.wind} · ${s.sea} · ${s.baro} · ${s.temp}`;
  bar.classList.remove('d-none');
}


/* ---------- 3) Master Approval ---------- */

function masterApproveRow(id) {
  if (currentUser.role !== 'master') return;
  const log = logs.find(l => l.id === id);
  if (!log || log.approved) return;

  log.approved = true;
  log.approvedBy = currentUser.shortName;
  markDirty();
  renderTable();
}


/* ---------- 4) Hourly Entry Form ---------- */

function autoFillSensors() {
  if (currentUser.role === 'office') return;

  const now = new Date();
  const course = 245 + Math.floor(Math.random() * 4 - 2);
  const values = {
    logTime: `${String(now.getHours()).padStart(2, '0')}:00`,
    courseTrue: `${course}°`,
    courseGyro: `${course + 1}°`,
    shipSpeed: `${(14 + Math.random()).toFixed(1)} kn`,
    engineRpm: 115 + Math.floor(Math.random() * 5),
    barometer: "1014 hPa",
    windInfo: "NW / 4",
    seaState: "Douglas 3",
    airTemp: "18.0°C"
  };

  Object.keys(values).forEach(id => {
    const el = $(id);
    el.value = values[id];
    el.classList.add('auto-filled');
    setTimeout(() => el.classList.remove('auto-filled'), 1200);
  });
  refreshMasks(ENTRY_MASK_FIELDS);
}

// The log is hourly, so start the form at the current hour
function setEntryTime() {
  $('logTime').value = `${String(new Date().getHours()).padStart(2, '0')}:00`;
}

// Fills the form with the newest entry's sensor values (time stays current)
function copyLastValues() {
  if (currentUser.role === 'office' || !logs.length) return;
  const last = getLatestLogState(logs[logs.length - 1]);
  const values = {
    courseTrue: last.courseTrue, courseGyro: last.courseGyro, shipSpeed: last.speed,
    engineRpm: last.rpm, barometer: last.baro, windInfo: last.wind,
    seaState: last.sea, airTemp: last.temp
  };
  Object.entries(values).forEach(([id, value]) => {
    const el = $(id);
    el.value = value;
    el.classList.add('auto-filled');
    setTimeout(() => el.classList.remove('auto-filled'), 1200);
  });
  refreshMasks(ENTRY_MASK_FIELDS);
  $('remarks').focus();
}

function insertTemplate(type) {
  $('remarks').value = t('tplText_' + type);
}

function saveLogEntry(event) {
  event.preventDefault();
  if (currentUser.role === 'office') return;

  const val = id => $(id).value.trim();
  const nextId = logs.reduce((max, l) => Math.max(max, l.id), 0) + 1;

  logs.push({
    id: nextId,
    time: val('logTime'),
    courseTrue: val('courseTrue'),
    courseGyro: val('courseGyro'),
    speed: val('shipSpeed'),
    rpm: val('engineRpm'),
    baro: val('barometer'),
    wind: val('windInfo'),
    sea: val('seaState'),
    temp: val('airTemp'),
    remarks: val('remarks'),
    signer: currentUser.shortName,
    approved: false,
    approvedBy: null,
    amendments: []
  });

  markDirty();
  renderTable();
  $('logForm').reset();
  setEntryTime();
  $('courseTrue').focus();
}


/* ---------- 4b) Input Masks (units are added automatically, only valid values pass) ---------- */

const WIND_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const WIND_PATTERN = /^(N|NE|E|SE|S|SW|W|NW) \/ (\d|1[0-2])$/;

const digitsOnly = maxLen => raw => raw.replace(/\D/g, '').slice(0, maxLen);

// Digits with one optional decimal point (comma is accepted as a point)
function decimalClean(maxInt, maxDec, allowNegative) {
  return raw => {
    const text = raw.replace(/,/g, '.').replace(/[^\d.-]/g, '');
    const negative = allowNegative && text.startsWith('-');
    const [intPart, ...rest] = text.replace(/-/g, '').split('.');
    let out = intPart.slice(0, maxInt);
    if (rest.length) out = (out || '0') + '.' + rest.join('').slice(0, maxDec);
    return (negative ? '-' : '') + out;
  };
}

// Compass point first, then "/", then wind force 0-12 (numbers only after the "/")
function cleanWind(raw, deleting) {
  const text = raw.toUpperCase();
  let dir = '';
  let i = 0;
  for (; i < text.length; i++) {
    const next = dir + text[i];
    if (!WIND_DIRS.some(d => d.startsWith(next))) break;
    dir = next;
  }
  if (!dir) return '';

  const rest = text.slice(i);
  let force = rest.replace(/\D/g, '').slice(0, 2);
  if (Number(force) > 12) force = force.slice(0, 1);

  const hasSeparator = /[\/\s\d]/.test(rest);
  return force || (hasSeparator && !deleting) ? `${dir} / ${force}` : dir;
}

const inRange = (min, max) => core => {
  const n = Number(core);
  return core !== '' && !isNaN(n) && n >= min && n <= max;
};

// clean(): keeps only the allowed characters.  prefix/suffix are added by the mask.
// check(): true when the finished value is acceptable.
const MASKS = {
  course: { suffix: '°', inputmode: 'numeric', clean: digitsOnly(3), check: inRange(0, 359), complete: c => c.length === 3,
            error: 'Enter a course from 0 to 359' },
  speed:  { suffix: ' kn', inputmode: 'decimal', clean: decimalClean(2, 1, false), check: inRange(0, 40), complete: c => /\.\d$/.test(c),
            error: 'Enter a speed from 0 to 40 knots' },
  rpm:    { inputmode: 'numeric', clean: digitsOnly(4), check: inRange(0, 9999), complete: c => c.length === 4,
            error: 'Enter RPM from 0 to 9999' },
  baro:   { suffix: ' hPa', inputmode: 'numeric', clean: digitsOnly(4), check: inRange(850, 1100), complete: c => c.length === 4,
            error: 'Enter a pressure from 850 to 1100 hPa' },
  sea:    { prefix: 'Douglas ', inputmode: 'numeric', clean: digitsOnly(1), check: inRange(0, 9), complete: c => c.length === 1,
            error: 'Enter a Douglas sea state from 0 to 9' },
  temp:   { suffix: '°C', inputmode: 'decimal', clean: decimalClean(2, 1, true), check: inRange(-60, 60), complete: c => /\.\d$/.test(c),
            error: 'Enter a temperature from -60 to 60 °C' },
  wind:   { inputmode: 'text', clean: cleanWind, check: core => WIND_PATTERN.test(core),
            complete: c => / \/ (1\d|[2-9])$/.test(c),
            error: 'Use N, NE, E, SE, S, SW, W or NW, then "/" and force 0-12 (e.g. NW / 4)' }
};

const ENTRY_MASK_FIELDS = {
  courseTrue: 'course', courseGyro: 'course', shipSpeed: 'speed', engineRpm: 'rpm',
  barometer: 'baro', windInfo: 'wind', seaState: 'sea', airTemp: 'temp'
};
const AMEND_MASK_FIELDS = {
  amendCourseTrue: 'course', amendCourseGyro: 'course', amendSpeed: 'speed', amendRpm: 'rpm',
  amendBaro: 'baro', amendWind: 'wind', amendSea: 'sea', amendTemp: 'temp'
};

function applyMask(el, mask, deleting) {
  let core = mask.clean(el.value, deleting);
  // Backspace on the automatic unit (e.g. the "°C") removes the last digit instead
  if (deleting && core === el.dataset.core) core = core.slice(0, -1);
  el.dataset.core = core;
  const prefix = core ? (mask.prefix || '') : '';
  const suffix = core ? (mask.suffix || '') : '';
  el.value = prefix + core + suffix;

  // Keep the cursor before the automatic unit so typing continues naturally
  if (document.activeElement === el) {
    const caret = prefix.length + core.length;
    el.setSelectionRange(caret, caret);
  }
  el.setCustomValidity(!core || mask.check(core) ? '' : mask.error);
  return core;
}

// Re-formats fields that were filled by code (auto-fetch, amendment modal)
function refreshMasks(fields) {
  Object.entries(fields).forEach(([id, name]) => applyMask($(id), MASKS[name], false));
}

// Moves the cursor to the next field of the same form / modal
function focusNext(el) {
  const box = el.closest('form') || el.closest('.modal-body');
  if (!box) return;
  const fields = [...box.querySelectorAll('input, textarea')].filter(f => f.offsetParent !== null && !f.disabled);
  const next = fields[fields.indexOf(el) + 1];
  if (next) {
    next.focus();
    if (next.select && next.tagName === 'INPUT') next.select();
  }
}

// Enter jumps to the next field instead of submitting a half-filled form
function onEnterGoNext(e) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  focusNext(e.target);
}

function setupInputMasks() {
  [ENTRY_MASK_FIELDS, AMEND_MASK_FIELDS].forEach(fields => {
    Object.entries(fields).forEach(([id, name]) => {
      const el = $(id);
      const mask = MASKS[name];
      if (name === 'rpm') el.type = 'text'; // a number input accepts "1e5" and "-"
      el.setAttribute('inputmode', mask.inputmode);
      el.setAttribute('autocomplete', 'off');
      if (name === 'wind') el.setAttribute('autocapitalize', 'characters');

      el.addEventListener('input', e => {
        const deleting = (e.inputType || '').startsWith('delete');
        const core = applyMask(el, mask, deleting);
        if (!deleting && mask.complete && mask.complete(core) && el.validity.valid) focusNext(el);
      });
      el.addEventListener('keydown', onEnterGoNext);
      // Drop a dangling decimal point such as "15.°C" when leaving the field
      el.addEventListener('blur', () => {
        el.value = el.value.replace(/\.(?=\D*$)/, '');
        applyMask(el, mask, false);
      });
    });
  });

  ['logTime', 'amendTime'].forEach(id => $(id).addEventListener('keydown', onEnterGoNext));
  setEntryTime();
}

// The amendment modal is not a <form>, so check its fields by hand
function amendFieldsValid() {
  return Object.keys(AMEND_MASK_FIELDS).every(id => $(id).reportValidity());
}


/* ---------- 5) Full Row Amendments (Inputs + Narrative) ---------- */

function openAmendModal(id) {
  const log = logs.find(l => l.id === id);
  if (!log || log.approved || currentUser.role === 'office') return;

  amendLogId = id;
  const latest = getLatestLogState(log);

  // Show summary of current record
  $('modalOldText').textContent = `[${latest.time} | ${latest.courseTrue}/${latest.courseGyro} | ${latest.speed} | ${latest.rpm} RPM] — ${latest.remarks}`;

  // Fill all input fields with current values so user can edit any of them
  $('amendTime').value       = latest.time;
  $('amendCourseTrue').value = latest.courseTrue;
  $('amendCourseGyro').value = latest.courseGyro;
  $('amendSpeed').value      = latest.speed;
  $('amendRpm').value        = parseInt(latest.rpm, 10) || 0;
  $('amendBaro').value       = latest.baro;
  $('amendWind').value       = latest.wind;
  $('amendSea').value        = latest.sea;
  $('amendTemp').value       = latest.temp;
  $('modalNewText').value    = latest.remarks;
  refreshMasks(AMEND_MASK_FIELDS);

  amendModal.show();
}

function confirmAmendment() {
  const log = logs.find(l => l.id === amendLogId);
  if (!log || log.approved) return;
  if (!amendFieldsValid()) return;

  const prev = getLatestLogState(log);
  const newValues = {
    time:       $('amendTime').value.trim(),
    courseTrue: $('amendCourseTrue').value.trim(),
    courseGyro: $('amendCourseGyro').value.trim(),
    speed:      $('amendSpeed').value.trim(),
    rpm:        String($('amendRpm').value).trim(),
    baro:       $('amendBaro').value.trim(),
    wind:       $('amendWind').value.trim(),
    sea:        $('amendSea').value.trim(),
    temp:       $('amendTemp').value.trim()
  };
  const newText = $('modalNewText').value.trim();
  if (!newText) return;

  // Build a clear audit summary of which sensor/input fields were modified
  const diffs = [];
  const labels = {
    time: 'Saat', courseTrue: 'True', courseGyro: 'Gyro',
    speed: 'Speed', rpm: 'RPM', baro: 'Baro', wind: 'Wind', sea: 'Sea', temp: 'Temp'
  };
  INPUT_FIELDS.forEach(k => {
    if (String(prev[k]) !== String(newValues[k])) {
      diffs.push(`${labels[k]}: ${prev[k]} → ${newValues[k]}`);
    }
  });

  log.amendments.push({
    time: hhmm(new Date()),
    text: newText,
    values: newValues,
    changesSummary: diffs.join(' | '),
    signer: currentUser.shortName
  });

  markDirty();
  renderTable();
  amendModal.hide();
}


/* ---------- 6) Night Orders & Manual Tank Soundings ---------- */

function renderNightOrder() {
  $('nightOrdersText').innerHTML = `${esc(nightOrder.text)} <span class="chip">${esc(nightOrder.by)}</span>`;
}

function editNightOrders() {
  if (currentUser.role !== 'master') return;

  const text = prompt(t('nightOrderPrompt'), nightOrder.text);
  if (text && text.trim() !== '') {
    nightOrder = { text: text.trim(), by: currentUser.shortName };
    markDirty();
    renderNightOrder();
  }
}

function renderTanks() {
  $('dispTankHfo').textContent = `${tanks.hfo}%`;
  $('barTankHfo').style.width  = `${tanks.hfo}%`;
  $('dispTankFw').textContent  = `${tanks.fw}%`;
  $('barTankFw').style.width   = `${tanks.fw}%`;

  const ballastKey = tanks.ballast === 'filling' ? 'ballastFilling'
                   : (tanks.ballast === 'discharging' ? 'ballastDischarging' : 'ballastNormal');
  const ballastChip = $('dispTankBallast');
  ballastChip.textContent = t(ballastKey);
  ballastChip.className = 'chip ' + (tanks.ballast === 'normal' ? 'chip-ok' : 'chip-warn');

  $('dispTankSigner').textContent = tanks.by ? `(${tanks.by})` : '';
}

function openTankModal() {
  if (currentUser.role === 'office') return;
  $('inputTankHfo').value     = tanks.hfo;
  $('inputTankFw').value      = tanks.fw;
  $('inputTankBallast').value = tanks.ballast || 'normal';
  tankModal.show();
}


function autoFillTanks() {
  $('inputTankHfo').value = Math.max(
    15,
    Math.min(98, Number($('inputTankHfo').value || 75) - 1)
  );

  $('inputTankFw').value = Math.max(
    15,
    Math.min(98, Number($('inputTankFw').value || 80) - 1)
  );

  ['inputTankHfo', 'inputTankFw'].forEach(id => {
    $(id).classList.add('auto-filled');

    setTimeout(() => {
      $(id).classList.remove('auto-filled');
    }, 1000);
  });
}


function saveTankSoundings(event) {
  event.preventDefault();
  if (currentUser.role === 'office') return;

  tanks = {
    hfo: Math.min(100, Math.max(0, parseInt($('inputTankHfo').value, 10) || 0)),
    fw:  Math.min(100, Math.max(0, parseInt($('inputTankFw').value, 10) || 0)),
    ballast: $('inputTankBallast').value,
    by: currentUser.shortName
  };

  markDirty();
  renderTanks();
  tankModal.hide();
}


/* ---------- 7) Sync with Supabase ---------- */

function renderSync() {
  $('connectionDot').className = 'status-dot dot-' + syncState;

  const textKey = syncState === 'syncing' ? 'syncingText' : (syncState === 'synced' ? 'syncedText' : 'offlineMode');
  $('connectionText').textContent = t(textKey);

  const counter = $('syncCounter');
  counter.textContent = `${pendingSyncCount} ${t('pendingText')}`;
  counter.className = 'chip ' + (pendingSyncCount > 0 ? 'chip-warn' : 'chip-ok');
}

// The vessel_state table holds one row for this ship
const VESSEL_STATE_ID = 1;

// One log entry -> one row in the deck_logs table
function toDeckLogRow(log, now) {
  return {
    id: log.id,
    time: log.time,
    course_true: log.courseTrue,
    course_gyro: log.courseGyro,
    speed: log.speed,
    rpm: log.rpm,
    baro: log.baro,
    wind: log.wind,
    sea: log.sea,
    temp: log.temp,
    remarks: log.remarks,
    signer: log.signer,
    approved: log.approved,
    approved_by: log.approvedBy,
    amendments: log.amendments,
    updated_at: now
  };
}

// Sends all logs + voyage / tanks / night order to Supabase.
// "Upsert": new rows are inserted, rows with the same id are updated.
async function syncToSupabase() {
  if (syncState === 'syncing') return;
  if (!isSupabaseConfigured()) {
    alert(t('syncFailed'));
    return;
  }

  syncState = 'syncing';
  renderSync();

  const now = new Date().toISOString();
  const upsert = { method: 'POST', headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' } };

  try {
    if (logs.length) {
      await sbFetch('deck_logs?on_conflict=id', {
        ...upsert,
        body: JSON.stringify(logs.map(log => toDeckLogRow(log, now)))
      });
    }
    await sbFetch('vessel_state?on_conflict=id', {
      ...upsert,
      body: JSON.stringify({ id: VESSEL_STATE_ID, voyage, tanks, night_order: nightOrder, updated_at: now })
    });

    pendingSyncCount = 0;
    syncState = 'synced';
    persist();
  } catch (err) {
    console.error('Supabase sync failed:', err);
    syncState = 'local';
    alert(`${t('syncFailed')}\n\n${err.message}`);
  }
  renderSync();
}
