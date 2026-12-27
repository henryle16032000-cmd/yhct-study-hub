/**
 * MAIN INTERACTIVE CONTROLLER — SỔ TAY HỌC TẬP YHCT PRIVATE
 */
const DEFAULT_STATE = {
  selectedHourIdx: 2,
  selectedYinYang: 'binh',
  selectedElement: 'moc',
  selectedOrgan: 'tam',
  relationFilter: 'all',
  tongueBody: 'healthy',
  tongueCoat: 'thin-white',
  tongueView: 'svg',
  selectedPulse: 'phu',
  externalTab: 'lucdam',
  organPathIdx: 0,
  selectedSyndromeIdx: 0,
  selectedAcuFilter: 'all',
  selectedAcuId: 'LI4',
  dictCategory: 'all',
  bookmarks: [],
  studyNote: '',
  quizAnswers: {},
  quizFilter: 'all',
  flashcardCat: 'Tất cả',
  flashcardIdx: 0,
  flashcardRatings: {},
  customFlashcards: []
};

let appState = Object.assign({}, DEFAULT_STATE);
let isCardFlipped = false;
let currentFcCats = [];

function getData() {
  return window.YHCT_DATA || {};
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hideParentFigure(imgEl) {
  const fig = imgEl && imgEl.closest ? imgEl.closest('figure') : null;
  if (fig) fig.style.display = 'none';
}

function setSyncStatus(text, isWarn) {
  const el = document.getElementById('sync-status-text');
  const dot = document.getElementById('sync-dot');
  if (el) el.textContent = text;
  if (dot) dot.classList.toggle('is-warn', Boolean(isWarn));
}

function persistState() {
  window.YHCT_STORAGE.scheduleCloudSave(appState, function (msg) {
    setSyncStatus(msg, msg.indexOf('Lỗi') !== -1 || msg.indexOf('không kết nối') !== -1);
  });
}

// === PIN LOCK ===
function checkPinLock() {
  const cfg = window.YHCT_STORAGE.getSettings();
  const overlay = document.getElementById('pin-overlay');
  if (!overlay) return;
  if (cfg.privatePin && sessionStorage.getItem('yhct_pin_ok') !== cfg.privatePin) {
    overlay.classList.add('is-locked');
  } else {
    overlay.classList.remove('is-locked');
  }
}

function unlockPin() {
  const cfg = window.YHCT_STORAGE.getSettings();
  const inp = document.getElementById('pin-input');
  const err = document.getElementById('pin-error');
  if (!inp) return;
  if (inp.value.trim() === cfg.privatePin) {
    sessionStorage.setItem('yhct_pin_ok', cfg.privatePin);
    document.getElementById('pin-overlay').classList.remove('is-locked');
    if (err) err.style.display = 'none';
  } else {
    if (err) err.style.display = 'block';
  }
}

// === SETTINGS MODAL & CLOUD SYNC ===
function openSettingsModal() {
  const cfg = window.YHCT_STORAGE.getSettings();
  document.getElementById('cfg-url').value = cfg.appsScriptUrl;
  document.getElementById('cfg-secret').value = cfg.apiSecret;
  document.getElementById('cfg-pin').value = cfg.privatePin;
  document.getElementById('settings-feedback').textContent = '';
  document.getElementById('settings-modal').classList.add('is-open');
}

function closeSettingsModal() {
  document.getElementById('settings-modal').classList.remove('is-open');
}

function saveSettingsFromModal() {
  const url = document.getElementById('cfg-url').value.trim();
  const secret = document.getElementById('cfg-secret').value.trim();
  const pin = document.getElementById('cfg-pin').value.trim();
  window.YHCT_STORAGE.saveSettings({ appsScriptUrl: url, apiSecret: secret, privatePin: pin });
  if (pin) sessionStorage.setItem('yhct_pin_ok', pin);
  document.getElementById('settings-feedback').textContent = 'Đã lưu cấu hình thành công!';
  setSyncStatus(url ? 'Đã nối URL Google Sheet' : 'Lưu cục bộ (localStorage)', false);
}

async function syncNowFromCloud() {
  const cfg = window.YHCT_STORAGE.getSettings();
  if (!cfg.appsScriptUrl) {
    openSettingsModal();
    document.getElementById('settings-feedback').textContent = 'Hãy dán URL Google Apps Script Web App trước khi tải từ Sheet.';
    return;
  }
  setSyncStatus('Đang tải từ Google Sheet...', false);
  try {
    const res = await window.YHCT_STORAGE.pullFromCloud();
    if (!res || !res.ok) {
      setSyncStatus('Lỗi tải Sheet: ' + ((res && res.error) || 'Không rõ'), true);
      return;
    }
    if (res.state && typeof res.state === 'object') {
      appState = Object.assign({}, DEFAULT_STATE, res.state);
    }
    if (Array.isArray(res.customCards) && res.customCards.length > 0) {
      const map = {};
      (appState.customFlashcards || []).forEach(function (c) { map[c.id] = c; });
      res.customCards.forEach(function (c) { map[c.id] = c; });
      appState.customFlashcards = Object.values(map);
    }
    window.YHCT_STORAGE.saveLocalState(appState);
    renderAll();
    setSyncStatus('Đã tải Sheet (' + (res.updatedAt || 'ok') + ')', false);
  } catch (err) {
    setSyncStatus('Không kết nối được Sheet', true);
  }
}

async function pushStateNow() {
  const fb = document.getElementById('settings-feedback');
  const cfg = window.YHCT_STORAGE.getSettings();
  if (!cfg.appsScriptUrl) {
    if (fb) fb.textContent = 'Chưa có URL Google Apps Script.';
    return;
  }
  if (fb) fb.textContent = 'Đang đẩy dữ liệu lên Google Sheet...';
  try {
    const res = await window.YHCT_STORAGE.postToCloud({ action: 'save_state', state: appState });
    if (res && res.ok) {
      if (fb) fb.textContent = 'Đồng bộ thành công lúc ' + (res.updatedAt || 'vừa xong');
      setSyncStatus('Đã đồng bộ Sheet', false);
    } else {
      if (fb) fb.textContent = 'Lỗi: ' + ((res && res.error) || 'Không rõ');
    }
  } catch (err) {
    if (fb) fb.textContent = 'Không kết nối được Apps Script: ' + err.message;
  }
}

function exportBackupJson() {
  const dateStr = new Date().toISOString().slice(0, 10);
  window.YHCT_STORAGE.downloadFile(
    'yhct-backup-' + dateStr + '.json',
    JSON.stringify(appState, null, 2),
    'application/json;charset=utf-8'
  );
}

function importBackupJson(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      appState = Object.assign({}, DEFAULT_STATE, parsed);
      persistState();
      renderAll();
      document.getElementById('settings-feedback').textContent = 'Đã khôi phục dữ liệu từ file JSON!';
    } catch (err) {
      document.getElementById('settings-feedback').textContent = 'File JSON không hợp lệ.';
    }
  };
  reader.readAsText(file);
}

// === ORGAN CLOCK ===
function selectHour(idx) {
  appState.selectedHourIdx = idx;
  renderOrganClock();
  persistState();
}

function renderOrganClock() {
  const clock = getData().foundation.organClock;
  const cellsEl = document.getElementById('organ-clock-cells');
  const readoutEl = document.getElementById('organ-clock-readout');
  if (!cellsEl || !readoutEl) return;

  cellsEl.innerHTML = clock.map(function (item, idx) {
    const cls = idx === appState.selectedHourIdx ? 'is-peak' : item.role;
    return `<button type="button" class="season-cell ${cls}" onclick="selectHour(${idx})">
      <span>${item.branch}</span><small>${item.hours}</small>
    </button>`;
  }).join('');

  const active = clock[appState.selectedHourIdx] || clock[0];
  readoutEl.innerHTML = `
    <div style="display:grid; gap:4px;">
      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
        <span class="tag is-green">${active.branch} · ${active.hours}</span>
        <strong>Kinh ${active.organ} (${active.element}) vượng khí</strong>
      </div>
      <p style="font-size:0.93rem;">${active.tip}</p>
    </div>
    <div>
      <span class="mono-label">Tý Ngọ Lưu Chú</span>
      <div class="muted" style="font-size:0.86rem;">Gợi ý theo dõi giờ phát cơn hoặc hẹn giờ châm bổ/tả theo kinh.</div>
    </div>`;
}

// === YIN YANG ===
function selectYinYang(id) {
  appState.selectedYinYang = id;
  renderYinYang();
  persistState();
}

function renderYinYang() {
  const states = getData().foundation.yinYangStates;
  const btnsEl = document.getElementById('yinyang-buttons');
  const detailEl = document.getElementById('yinyang-detail');
  if (!btnsEl || !detailEl) return;

  btnsEl.innerHTML = states.map(function (st) {
    const active = st.id === appState.selectedYinYang ? 'is-active' : '';
    return `<button type="button" class="btn is-small ${active}" onclick="selectYinYang('${st.id}')">${st.label}</button>`;
  }).join('');

  const st = states.find(function (s) { return s.id === appState.selectedYinYang; }) || states[0];
  detailEl.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center;">
      <strong style="font-size:1.04rem;">${st.caption}</strong>
      <span class="tag">${st.type}</span>
    </div>
    <div style="display:grid; gap:6px; font-size:0.92rem;">
      <div><strong>Cơ chế:</strong> ${st.mechanism}</div>
      <div><strong>Triệu chứng:</strong> ${st.symptoms}</div>
      <div><strong>Lưỡi &amp; Mạch:</strong> ${st.tonguePulse}</div>
      <div><strong>Pháp trị:</strong> ${st.principle}</div>
    </div>`;

  const total = st.yinPct + st.yangPct;
  const yPct = Math.round((st.yinPct / total) * 100);
  document.getElementById('yin-bar').style.width = yPct + '%';
  document.getElementById('yang-bar').style.width = (100 - yPct) + '%';
  document.getElementById('yin-pct-label').textContent = 'Âm: ' + st.yinPct + '%';
  document.getElementById('yang-pct-label').textContent = 'Dương: ' + st.yangPct + '%';
  document.getElementById('taiji-svg-caption').textContent = st.caption;
  document.getElementById('taiji-svg-sub').textContent = st.sub;
  document.getElementById('taiji-yin-half').setAttribute('opacity', st.yinPct >= 50 ? '1' : '0.42');
  document.getElementById('taiji-yang-half').setAttribute('opacity', st.yangPct >= 50 ? '1' : '0.42');

  const dTable = document.getElementById('yinyang-disorders-table');
  if (dTable) {
    dTable.innerHTML = getData().foundation.yinYangDisorders.map(function (r) {
      return `<tr><td><strong>${r.group}</strong></td><td>${r.sub}</td><td>${r.note}</td></tr>`;
    }).join('');
  }
}

// === FIVE ELEMENTS ===
function selectElement(key) {
  appState.selectedElement = key;
  renderFiveElements();
  persistState();
}

function renderFiveElements() {
  const els = getData().foundation.elements;
  const keys = ['moc', 'hoa', 'tho', 'kim', 'thuy'];
  keys.forEach(function (k) {
    const btn = document.getElementById('el-btn-' + k);
    if (btn) btn.classList.toggle('is-active', k === appState.selectedElement);
    const node = document.getElementById('node-' + k);
    if (node) node.setAttribute('stroke-width', k === appState.selectedElement ? '4.5' : '2');
  });

  const el = els[appState.selectedElement] || els.moc;
  document.getElementById('element-detail').innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
      <strong style="font-size:1.06rem;">Hành ${el.name} · Tạng ${el.organ} / Phủ ${el.fu}</strong>
      <span class="tag is-green">${el.season}</span>
    </div>
    <div class="card-inner-2col" style="font-size:0.9rem;">
      <div><strong>Mẹ (Sinh ra):</strong> ${el.mother} <span class="muted">(Hư bổ mẹ)</span></div>
      <div><strong>Con (Nó sinh):</strong> ${el.child} <span class="muted">(Thực tả con)</span></div>
      <div><strong>Nó khắc:</strong> ${el.overcomes}</div>
      <div><strong>Khắc nó:</strong> ${el.overcomeBy}</div>
    </div>
    <div style="font-size:0.92rem;"><strong>Ứng dụng lâm sàng &amp; Bào chế:</strong> ${el.clinical}</div>`;

  document.getElementById('five-elements-table').innerHTML = keys.map(function (k) {
    const r = els[k];
    const hl = k === appState.selectedElement ? 'is-highlighted' : '';
    return `<tr class="${hl}" onclick="selectElement('${k}')" style="cursor:pointer;">
      <td><strong>${r.name}</strong></td><td>${r.organ} / ${r.fu}</td><td>${r.tissue}</td>
      <td>${r.sense}</td><td>${r.luster} · ${r.fluid}</td><td>${r.spirit}</td>
      <td>${r.emotion}</td><td>${r.flavor} · ${r.color} · ${r.season}</td>
    </tr>`;
  }).join('');
}

// === ORGANS & 15 RELATIONS ===
function selectOrgan(id) {
  appState.selectedOrgan = id;
  renderOrganDetail();
  persistState();
}

function renderOrganDetail() {
  const details = getData().foundation.organsDetail;
  ['tam', 'can', 'ty', 'phe', 'than'].forEach(function (k) {
    const box = document.getElementById('org-box-' + k);
    if (box) box.setAttribute('stroke-width', k === appState.selectedOrgan ? '4' : '2');
  });
  const o = details[appState.selectedOrgan] || details.tam;
  document.getElementById('organ-detail-card').innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center;">
      <strong style="font-size:1.05rem;">${o.title}</strong>
      <span class="tag">${o.fu}</span>
    </div>
    <div style="font-size:0.92rem; white-space:pre-line;"><strong>Chức năng sinh lý chính:</strong>\n${o.functions}</div>
    <div style="font-size:0.91rem;"><strong>Biểu hiện ra ngoài:</strong> ${o.manifest}</div>
    <div style="font-size:0.91rem;"><strong>Hội chứng bệnh học:</strong> ${o.syndromes}</div>`;

  const exEl = document.getElementById('extra-organs-list');
  if (exEl) {
    exEl.innerHTML = getData().foundation.extraOrgans.map(function (ex) {
      return `<div><strong>• ${ex.name}:</strong> ${ex.desc}</div>`;
    }).join('') +
    `<div style="padding-top:4px;"><strong>• Tứ Hải:</strong> Tủy hải (Não: Bách hội, Phong phủ) · Khí hải (Ngực: Đản trung, Đại chùy, Á môn, Nhân nghinh) · Thủy cốc chi hải (Vị: Khí xung, Túc tam lý) · Huyết hải (Xung mạch: Đại trữ, Thượng/Hạ cự hư).</div>`;
  }
}

function filterRelations(type) {
  appState.relationFilter = type;
  renderOrganRelations();
  persistState();
}

function renderOrganRelations() {
  ['all', 'tang-tang', 'bieu-ly'].forEach(function (t) {
    const btn = document.getElementById('rel-btn-' + t);
    if (btn) btn.classList.toggle('is-active', t === appState.relationFilter);
  });
  const list = getData().foundation.organRelations.filter(function (r) {
    return appState.relationFilter === 'all' || r.type === appState.relationFilter;
  });
  document.getElementById('organ-relations-grid').innerHTML = list.map(function (r) {
    const badge = r.type === 'tang-tang' ? '<span class="tag is-green">Tạng – Tạng</span>' : '<span class="tag">Biểu Lý</span>';
    return `<div class="card is-white-well" style="padding:var(--space-md); gap:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;"><strong>${r.pair}</strong>${badge}</div>
      <div class="mono-label">${r.axis}</div>
      <div style="font-size:0.89rem;"><strong>Sinh lý:</strong> ${r.mech}</div>
      <div style="font-size:0.89rem; color:var(--on-surface-variant);"><strong>Bệnh lý:</strong> ${r.clinical}</div>
    </div>`;
  }).join('');
}

// === CONSTITUTIONS & DIAGNOSTICS ===
function renderDiagnosticsBlocks() {
  const diag = getData().diagnostics;
  document.getElementById('constitutions-grid').innerHTML = diag.constitutions.map(function (c) {
    return `<div class="card is-white-well" style="padding:var(--space-md); gap:6px;">
      <div style="display:flex; justify-content:space-between; align-items:center;"><strong>${c.name}</strong><span class="tag is-neutral">${c.group}</span></div>
      <div style="font-size:0.88rem;"><strong>Hình thái:</strong> ${c.body}</div>
      <div style="font-size:0.88rem;"><strong>Lưỡi &amp; Mạch:</strong> ${c.tp}</div>
      <div style="font-size:0.88rem;"><strong>Xu hướng bệnh:</strong> ${c.risk}</div>
      <div style="font-size:0.88rem; color:var(--primary);"><strong>Lưu ý điều trị:</strong> ${c.care}</div>
    </div>`;
  }).join('');

  document.getElementById('five-shapes-table').innerHTML = diag.fiveShapes.map(function (s) {
    return `<tr><td><strong>${s.el}</strong></td><td>${s.desc}</td><td><strong>${s.season}</strong></td></tr>`;
  }).join('');

  document.getElementById('thinking-methods-list').innerHTML = diag.thinkingMethods.map(function (m) {
    return `<div class="card is-white-well" style="padding:10px 12px; gap:4px;"><strong>${m.name}</strong><span class="muted">${m.desc}</span></div>`;
  }).join('');

  document.getElementById('four-exams-table').innerHTML = diag.fourExamsMatrix.map(function (r) {
    return `<tr><td><strong>${r.filter}</strong></td><td>${r.excess}</td><td>${r.deficiency}</td><td>${r.traps}</td></tr>`;
  }).join('');
}

// === TONGUE ===
function setTongueView(mode) {
  appState.tongueView = mode;
  document.getElementById('tongue-mode-svg').classList.toggle('is-active', mode === 'svg');
  document.getElementById('tongue-mode-photo').classList.toggle('is-active', mode === 'photo');
  document.getElementById('tongue-svg-wrap').style.display = mode === 'svg' ? 'grid' : 'none';
  document.getElementById('tongue-photo-wrap').style.display = mode === 'photo' ? 'grid' : 'none';
  updateTongue(false);
  persistState();
}

function showTonguePhotoMissing() {
  document.getElementById('tongue-photo-fig').style.display = 'none';
  document.getElementById('tongue-photo-missing').style.display = 'grid';
}

function updateTongue(shouldPersist) {
  const diag = getData().diagnostics;
  const bodySel = document.getElementById('tongue-body-select');
  const coatSel = document.getElementById('tongue-coat-select');
  if (!bodySel || !coatSel) return;

  appState.tongueBody = bodySel.value;
  appState.tongueCoat = coatSel.value;
  if (shouldPersist !== false) persistState();

  const b = diag.tongueBodies[bodySel.value] || diag.tongueBodies.healthy;
  const c = diag.tongueCoats[coatSel.value] || diag.tongueCoats['thin-white'];

  document.getElementById('svg-tongue-body').setAttribute('fill', b.fill);
  document.getElementById('svg-tongue-teeth').setAttribute('opacity', String(b.teeth));
  document.getElementById('svg-tongue-dots').setAttribute('opacity', String(b.dots));
  document.getElementById('svg-tongue-coat').setAttribute('fill', c.fill);
  document.getElementById('svg-tongue-coat').setAttribute('opacity', String(c.op));
  document.getElementById('tongue-svg-label').textContent = 'Minh họa: ' + b.label + ' + ' + c.label;

  document.getElementById('tongue-diagnosis-output').innerHTML = `
    <div style="display:flex; flex-wrap:wrap; gap:6px;"><span class="tag is-fire">${b.label}</span><span class="tag is-neutral">${c.label}</span></div>
    <div style="font-size:0.92rem;"><strong>Chất lưỡi (Chính khí / Hàn Nhiệt):</strong> ${b.meaning}</div>
    <div style="font-size:0.92rem;"><strong>Rêu lưỡi (Tà khí / Vị khí):</strong> ${c.meaning}</div>`;

  const photoPath = b.photo;
  const img = document.getElementById('tongue-real-img');
  const fig = document.getElementById('tongue-photo-fig');
  const miss = document.getElementById('tongue-photo-missing');
  const cap = document.getElementById('tongue-photo-cap');
  const exp = document.getElementById('tongue-expected-file');
  if (img && fig && miss) {
    fig.style.display = 'block';
    miss.style.display = 'none';
    img.src = photoPath;
    if (cap) cap.textContent = b.label + ' (' + photoPath + ')';
    if (exp) exp.textContent = photoPath;
  }
}

// === PULSES ===
function selectPulse(id) {
  appState.selectedPulse = id;
  renderPulses();
  persistState();
}

function renderPulses() {
  const pulses = getData().diagnostics.pulses;
  document.getElementById('pulse-buttons').innerHTML = pulses.map(function (p) {
    const active = p.id === appState.selectedPulse ? 'is-active' : '';
    return `<button type="button" class="btn is-small ${active}" onclick="selectPulse('${p.id}')">${p.name}</button>`;
  }).join('');
  const p = pulses.find(function (x) { return x.id === appState.selectedPulse; }) || pulses[0];
  const wave = document.getElementById('pulse-wave-path');
  wave.setAttribute('d', p.path);
  wave.setAttribute('stroke', p.color);
  document.getElementById('pulse-detail-card').innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <strong style="font-size:1.05rem;">Mạch ${p.name}</strong>
      <span class="tag is-green">${p.cat}</span>
    </div>
    <p style="font-size:0.93rem;">${p.desc}</p>`;
}

// === EXTERNAL PATHOLOGY TABS ===
function selectExternalTab(tab) {
  appState.externalTab = tab;
  renderExternalTab();
  persistState();
}

function renderExternalTab() {
  ['lucdam', 'luckinh', 'vkdh', 'tamtieu', 'matrix'].forEach(function (t) {
    const b = document.getElementById('ext-tab-' + t);
    if (b) b.classList.toggle('is-active', t === appState.externalTab);
  });
  const path = getData().pathology;
  const wrap = document.getElementById('external-tab-content');

  if (appState.externalTab === 'lucdam') {
    wrap.innerHTML = `<div class="card-grid">${path.sixEvils.map(function (e) {
      return `<div class="card is-white-well" style="padding:var(--space-md); gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;"><strong>${e.name} tà</strong><span class="tag">${e.meta}</span></div>
        <div style="font-size:0.89rem;"><strong>Đặc tính:</strong> ${e.props}</div>
        <div style="font-size:0.89rem;"><strong>Nhận diện:</strong> ${e.signs}</div>
        <div style="font-size:0.88rem; color:var(--on-surface-variant);"><strong>Phối hợp &amp; Ngoại/Nội:</strong> ${e.diff}</div>
      </div>`;
    }).join('')}</div>`;
    return;
  }

  if (appState.externalTab === 'luckinh') {
    const lk = path.sixMeridians;
    wrap.innerHTML = `
      <div class="table-scroll"><table class="almanac-table">
        <thead><tr><th>Tiêu chí chốt</th><th>Ba Kinh Dương (Thái dương – Thiếu dương – Dương minh)</th><th>Ba Kinh Âm (Thái âm – Thiếu âm – Quyết âm)</th></tr></thead>
        <tbody>${lk.compare.map(function (c) { return `<tr><td><strong>${c.dim}</strong></td><td>${c.yang}</td><td>${c.yin}</td></tr>`; }).join('')}</tbody>
      </table></div>
      <div class="card-grid">${lk.channels.map(function (ch) {
        return `<div class="card is-white-well" style="padding:var(--space-md); gap:6px;">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px;"><strong>${ch.name}</strong><span class="tag is-green">${ch.group}</span></div>
          <div style="font-size:0.9rem;"><strong>Chủ chứng:</strong> ${ch.core}</div>
          <div style="font-size:0.88rem; color:var(--on-surface-variant);"><strong>Phân nhánh &amp; Chốt phân biệt:</strong> ${ch.subtypes}</div>
        </div>`;
      }).join('')}</div>
      <div class="card is-white-well" style="padding:var(--space-md); gap:6px;">
        <strong>5 Quy luật truyền biến Lục kinh:</strong>
        ${lk.transmissions.map(function (t) { return `<div style="font-size:0.89rem;">• ${t}</div>`; }).join('')}
      </div>`;
    return;
  }

  if (appState.externalTab === 'vkdh') {
    wrap.innerHTML = `
      <div class="table-scroll"><table class="almanac-table">
        <thead><tr><th>Tầng</th><th>Sốt</th><th>Khát</th><th>Thần chí</th><th>Mồ hôi</th><th>Lưỡi &amp; Mạch</th><th>Hội chứng tiêu biểu</th></tr></thead>
        <tbody>${path.vkdh.map(function (v) {
          return `<tr>
            <td><strong>${v.layer}</strong><div class="muted" style="font-size:0.78rem;">${v.depth}</div></td>
            <td>${v.fever}</td><td>${v.thirst}</td><td>${v.shen}</td><td>${v.sweat}</td>
            <td><strong>Lưỡi:</strong> ${v.tongue}<br><strong>Mạch:</strong> ${v.pulse}</td><td>${v.syndromes}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <div class="card is-leaf-highlight" style="padding:var(--space-md); gap:4px;">
        <strong>Mẹo chốt tầng nhanh trong phòng thi:</strong>
        <div style="font-size:0.91rem;">1. Còn sợ lạnh + rêu trắng mỏng → <strong>Vệ phận</strong> · 2. Hết sợ lạnh + sốt cao khát dữ + rêu vàng dày + tỉnh → <strong>Khí phận</strong> · 3. Sốt về đêm + lưỡi đỏ đậm KHÔNG rêu + mê sảng/hôn mê → <strong>Dinh phận</strong> · 4. Thêm Xuất huyết / Co giật / Vong âm dương → <strong>Huyết phận</strong>.</div>
      </div>`;
    return;
  }

  if (appState.externalTab === 'tamtieu') {
    wrap.innerHTML = `
      <div class="card-grid">${path.sanJiao.map(function (sj) {
        return `<div class="card is-white-well" style="padding:var(--space-md); gap:8px;">
          <strong>${sj.zone}</strong><span class="tag">${sj.meta}</span>
          <div style="font-size:0.9rem;"><strong>Đặc điểm phát nhiệt &amp; Triệu chứng:</strong> ${sj.signs}</div>
          <div style="font-size:0.89rem;"><strong>Lưỡi &amp; Mạch:</strong> ${sj.tp}</div>
          <div style="font-size:0.89rem; color:var(--primary);"><strong>Hội chứng chính:</strong> ${sj.syndromes}</div>
        </div>`;
      }).join('')}</div>
      <div class="card is-white-well" style="padding:var(--space-md); font-size:0.9rem;">
        <strong>Quy luật truyền biến Tam tiêu:</strong> <strong>Truyền thuận</strong> đi từ Thượng tiêu (Phế) → Trung tiêu (Vị, Tỳ) → Hạ tiêu (Can, Thận). <strong>Truyền nghịch</strong> là từ Phế đánh thẳng vào Thủ Quyết âm Tâm bào (hoặc Quyết âm Can), gây hôn mê co giật nặng.
      </div>`;
    return;
  }

  wrap.innerHTML = `<div class="table-scroll"><table class="almanac-table">
    <thead><tr><th>Mức độ tiến triển</th><th>Lục kinh (Thiên Hàn)</th><th>Vệ Khí Dinh Huyết (Ôn nhiệt)</th><th>Tam tiêu (Định vị Tạng phủ &amp; Thấp nhiệt)</th></tr></thead>
    <tbody>${path.externalMatrix.map(function (m) {
      return `<tr><td><strong>${m.stage}</strong></td><td>${m.lk}</td><td>${m.vkdh}</td><td>${m.tt}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

// === ORGAN PATHOLOGY & CLINICAL SYNDROMES ===
function selectOrganPath(idx) {
  appState.organPathIdx = idx;
  renderOrganPathology();
  persistState();
}

function renderOrganPathology() {
  const systems = getData().pathology.organPathology;
  document.getElementById('organ-path-tabs').innerHTML = systems.map(function (s, idx) {
    const active = idx === appState.organPathIdx ? 'is-active' : '';
    return `<button type="button" class="btn is-small ${active}" onclick="selectOrganPath(${idx})">${s.system}</button>`;
  }).join('');
  const cur = systems[appState.organPathIdx] || systems[0];
  document.getElementById('organ-path-grid').innerHTML = cur.items.map(function (it) {
    return `<div class="card is-white-well" style="padding:var(--space-md); gap:8px;">
      <div style="display:flex; justify-content:space-between; align-items:start; gap:6px;"><strong>${it.name}</strong><span class="tag is-green">${it.tag}</span></div>
      <div style="font-size:0.89rem;"><strong>Triệu chứng &amp; Tứ chẩn:</strong> ${it.signs}</div>
      <div style="font-size:0.88rem; color:var(--tertiary);"><strong>Điểm chốt phân biệt:</strong> ${it.key}</div>
    </div>`;
  }).join('');
}

function selectSyndrome(idx) {
  appState.selectedSyndromeIdx = idx;
  renderSyndromes();
  persistState();
}

function renderSyndromes() {
  const list = getData().pathology.clinicalSyndromes;
  document.getElementById('syndrome-tabs').innerHTML = list.map(function (s, idx) {
    const active = idx === appState.selectedSyndromeIdx ? 'is-active' : '';
    return `<button type="button" class="btn is-small ${active}" onclick="selectSyndrome(${idx})">${s.name}</button>`;
  }).join('');
  const s = list[appState.selectedSyndromeIdx] || list[0];
  document.getElementById('syndrome-viewer').innerHTML = `
    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;"><h3>${s.name}</h3><span class="tag">${s.sub}</span></div>
    <div class="card-grid">${s.compare.map(function (c) {
      return `<div class="card is-white-well">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; align-items:center;"><strong style="font-size:1.05rem;">${c.title}</strong><span class="tag is-green">${c.batCuong}</span></div>
        <div style="font-size:0.91rem;"><strong>Chứng trạng:</strong> ${c.signs}</div>
        <div style="font-size:0.91rem;"><strong>Lưỡi &amp; Mạch:</strong> ${c.tonguePulse}</div>
        <div style="font-size:0.91rem;"><strong>Pháp trị:</strong> ${c.method}</div>
        <div style="display:grid; gap:6px; padding:10px; background:var(--surface-container-low); border-radius:var(--rounded);">
          <strong style="font-size:0.91rem;">Phương thuốc: ${c.formula}</strong>
          <div class="formula-bar"><div class="formula-seg-quan" style="width:35%;"></div><div class="formula-seg-than" style="width:30%;"></div><div class="formula-seg-ta" style="width:20%;"></div><div class="formula-seg-su" style="width:15%;"></div></div>
          <div style="font-size:0.83rem;">
            <strong style="color:var(--data-3);">Quân:</strong> ${c.composition.quan} · <strong style="color:var(--data-2);">Thần:</strong> ${c.composition.than}<br>
            <strong style="color:var(--data-1);">Tá:</strong> ${c.composition.ta} · <strong style="color:var(--data-4);">Sứ:</strong> ${c.composition.su}
          </div>
        </div>
        <div style="font-size:0.9rem;"><strong>Huyệt vị:</strong> ${c.points}</div>
      </div>`;
    }).join('')}</div>`;
}

// === ACUPOINTS ===
function filterAcupoints(region) {
  appState.selectedAcuFilter = region;
  const all = getData().dictionary.acupoints;
  const visible = region === 'all' ? all : all.filter(function (a) { return a.region === region; });
  if (visible.length > 0 && !visible.some(function (a) { return a.id === appState.selectedAcuId; })) {
    appState.selectedAcuId = visible[0].id;
  }
  renderAcupoints();
  persistState();
}

function selectAcupoint(id) {
  appState.selectedAcuId = id;
  renderAcupoints();
  persistState();
}

function renderAcupoints() {
  ['all', 'head', 'arm', 'trunk', 'leg'].forEach(function (r) {
    const b = document.getElementById('acu-filter-' + r);
    if (b) b.classList.toggle('is-active', r === appState.selectedAcuFilter);
  });
  const all = getData().dictionary.acupoints;
  const visible = appState.selectedAcuFilter === 'all' ? all : all.filter(function (a) { return a.region === appState.selectedAcuFilter; });

  document.getElementById('acupoint-pins-layer').innerHTML = visible.map(function (pt) {
    const isSel = pt.id === appState.selectedAcuId;
    return `<g class="acupoint-pin" onclick="selectAcupoint('${pt.id}')" tabindex="0" role="button">
      <circle cx="${pt.x}" cy="${pt.y}" r="14" fill="transparent"></circle>
      <circle cx="${pt.x}" cy="${pt.y}" r="${isSel ? 7.5 : 5}" fill="${isSel ? 'var(--tertiary)' : 'var(--primary)'}" stroke="var(--background)" stroke-width="2"></circle>
      ${isSel ? `<text x="${pt.x}" y="${pt.y - 11}" text-anchor="middle" fill="var(--tertiary)" font-family="var(--font-label)" font-size="10.5" font-weight="700">${pt.name}</text>` : ''}
    </g>`;
  }).join('');

  document.getElementById('acupoint-quick-list').innerHTML = visible.map(function (pt) {
    const cls = pt.id === appState.selectedAcuId ? 'is-ochre is-active' : '';
    return `<button type="button" class="btn is-small ${cls}" onclick="selectAcupoint('${pt.id}')">${pt.name} (${pt.id})</button>`;
  }).join('');

  const pt = all.find(function (a) { return a.id === appState.selectedAcuId; }) || all[0];
  const imgBlock = pt.image
    ? `<figure class="photo-frame"><img src="${pt.image}" alt="Huyệt ${escapeHtml(pt.name)}" loading="lazy" onerror="hideParentFigure(this)"><figcaption>Ảnh giải phẫu huyệt ${escapeHtml(pt.name)} (${pt.id})</figcaption></figure>`
    : '';
  document.getElementById('acupoint-detail-card').innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center;">
      <strong style="font-size:1.08rem;">Huyệt ${pt.name} (${pt.id})</strong>
      <span class="tag is-green">${pt.meridian}</span>
    </div>
    ${imgBlock}
    <div style="display:grid; gap:6px; font-size:0.92rem;">
      <div><strong>Vị trí giải phẫu:</strong> ${pt.loc}</div>
      <div><strong>Công năng YHCT:</strong> ${pt.action}</div>
      <div><strong>Chủ trị &amp; Lưu ý:</strong> ${pt.ind}</div>
    </div>`;
}

// === FLASHCARDS ===
function getAllFlashcards() {
  return (getData().quizBank.flashcards || []).concat(appState.customFlashcards || []);
}

function getFilteredFlashcards() {
  const all = getAllFlashcards();
  if (appState.flashcardCat === 'Tất cả') return all;
  if (appState.flashcardCat === 'Cần ôn lại') {
    return all.filter(function (c) { return appState.flashcardRatings[c.id] !== 'easy'; });
  }
  return all.filter(function (c) { return c.cat === appState.flashcardCat; });
}

function selectFlashcardCatByIdx(catIdx) {
  const cat = currentFcCats[catIdx] || 'Tất cả';
  appState.flashcardCat = cat;
  appState.flashcardIdx = 0;
  isCardFlipped = false;
  renderFlashcards();
  persistState();
}

function flipFlashcard() {
  isCardFlipped = !isCardFlipped;
  const el = document.getElementById('flashcard-inner');
  if (el) el.classList.toggle('is-flipped', isCardFlipped);
}

function nextFlashcard() {
  const list = getFilteredFlashcards();
  if (list.length === 0) return;
  appState.flashcardIdx = (appState.flashcardIdx + 1) % list.length;
  isCardFlipped = false;
  renderFlashcards();
}

function prevFlashcard() {
  const list = getFilteredFlashcards();
  if (list.length === 0) return;
  appState.flashcardIdx = (appState.flashcardIdx - 1 + list.length) % list.length;
  isCardFlipped = false;
  renderFlashcards();
}

function rateFlashcard(level) {
  const list = getFilteredFlashcards();
  if (list.length === 0) return;
  const card = list[appState.flashcardIdx % list.length];
  appState.flashcardRatings[card.id] = level;
  persistState();
  nextFlashcard();
}

async function addCustomFlashcard() {
  const cat = document.getElementById('new-fc-cat').value.trim() || 'Tự tạo';
  const tag = document.getElementById('new-fc-tag').value.trim() || 'Ghi chú';
  const front = document.getElementById('new-fc-front').value.trim();
  const back = document.getElementById('new-fc-back').value.trim();
  const msg = document.getElementById('new-fc-msg');
  if (!front || !back) {
    if (msg) msg.textContent = 'Vui lòng nhập đủ Mặt trước và Mặt sau.';
    return;
  }
  const newCard = { id: 'custom-' + Date.now(), cat: cat, tag: tag, front: front, back: back };
  appState.customFlashcards = appState.customFlashcards || [];
  appState.customFlashcards.push(newCard);
  document.getElementById('new-fc-front').value = '';
  document.getElementById('new-fc-back').value = '';
  persistState();
  renderFlashcards();
  if (msg) msg.textContent = 'Đã thêm Flashcard mới!';

  const cfg = window.YHCT_STORAGE.getSettings();
  if (cfg.appsScriptUrl) {
    try {
      await window.YHCT_STORAGE.postToCloud({ action: 'add_card', cat: cat, tag: tag, front: front, back: back });
      if (msg) msg.textContent = 'Đã lưu vào máy và tab CustomCards trên Google Sheet!';
    } catch (e) {}
  }
}

function renderFlashcards() {
  const all = getAllFlashcards();
  currentFcCats = ['Tất cả', 'Cần ôn lại'];
  all.forEach(function (c) { if (currentFcCats.indexOf(c.cat) === -1) currentFcCats.push(c.cat); });

  const easyCount = all.filter(function (c) { return appState.flashcardRatings[c.id] === 'easy'; }).length;
  const heroFc = document.getElementById('hero-fc-progress');
  if (heroFc) heroFc.textContent = 'Flashcard thuộc: ' + easyCount + ' / ' + all.length;

  document.getElementById('fc-cat-btns').innerHTML = currentFcCats.map(function (c, i) {
    const active = c === appState.flashcardCat ? 'is-active' : '';
    return `<button type="button" class="btn is-small ${active}" onclick="selectFlashcardCatByIdx(${i})">${escapeHtml(c)}</button>`;
  }).join('');

  const list = getFilteredFlashcards();
  const inner = document.getElementById('flashcard-inner');
  if (inner) inner.classList.toggle('is-flipped', isCardFlipped);

  if (list.length === 0) {
    document.getElementById('fc-tag').textContent = 'Hoàn thành';
    document.getElementById('fc-counter').textContent = '0 / 0';
    document.getElementById('fc-question').textContent = 'Bạn đã đánh dấu thuộc hết toàn bộ thẻ trong nhóm này!';
    document.getElementById('fc-answer').textContent = 'Chuyển sang tab "Tất cả" để ôn vòng mới.';
    return;
  }

  const idx = appState.flashcardIdx % list.length;
  const card = list[idx];
  const ratingMap = { easy: 'Đã thuộc ✓', mid: 'Mơ hồ', hard: 'Cần ôn kỹ' };
  const statusText = appState.flashcardRatings[card.id] ? ratingMap[appState.flashcardRatings[card.id]] : 'Chưa chấm';

  document.getElementById('fc-tag').textContent = card.cat + ' · ' + card.tag;
  document.getElementById('fc-counter').textContent = (idx + 1) + ' / ' + list.length + ' (' + statusText + ')';
  document.getElementById('fc-question').textContent = card.front;
  document.getElementById('fc-answer').textContent = card.back;
}

// === DICTIONARY & NOTES ===
function setDictCategory(cat) {
  appState.dictCategory = cat;
  renderDictionary();
  persistState();
}

function toggleBookmark(id) {
  const idx = appState.bookmarks.indexOf(id);
  if (idx === -1) appState.bookmarks.push(id);
  else appState.bookmarks.splice(idx, 1);
  renderDictionary();
  persistState();
}

function renderDictionary() {
  ['all', 'herb', 'formula', 'point', 'symptom', 'bookmarked'].forEach(function (c) {
    const b = document.getElementById('dict-cat-' + c);
    if (b) b.classList.toggle('is-active', c === appState.dictCategory);
  });
  document.getElementById('bookmark-count').textContent = String(appState.bookmarks.length);

  const q = (document.getElementById('dict-search-input').value || '').trim().toLowerCase();
  const items = getData().dictionary.items.filter(function (item) {
    if (appState.dictCategory === 'bookmarked' && appState.bookmarks.indexOf(item.id) === -1) return false;
    if (appState.dictCategory !== 'all' && appState.dictCategory !== 'bookmarked' && item.type !== appState.dictCategory) return false;
    if (!q) return true;
    return (item.name + ' ' + item.subtitle + ' ' + item.nature + ' ' + item.meridians + ' ' + item.summary + ' ' + item.clinical).toLowerCase().indexOf(q) !== -1;
  });

  const grid = document.getElementById('dict-results-grid');
  if (items.length === 0) {
    grid.innerHTML = '<div class="card is-white-well" style="grid-column:1/-1;"><strong>Không tìm thấy mục phù hợp</strong><p class="muted">Thử từ khóa khác hoặc bỏ bộ lọc.</p></div>';
    return;
  }

  const typeNames = { herb: 'Vị thuốc', formula: 'Bài thuốc', point: 'Huyệt vị', symptom: 'Chứng trạng' };
  grid.innerHTML = items.map(function (item) {
    const isBm = appState.bookmarks.indexOf(item.id) !== -1;
    const imgHtml = item.image
      ? `<figure class="photo-frame"><img src="${item.image}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="hideParentFigure(this)">${item.imageCaption ? `<figcaption>${escapeHtml(item.imageCaption)}</figcaption>` : ''}</figure>`
      : '';
    return `<div class="card is-white-well">
      ${imgHtml}
      <div style="display:flex; justify-content:space-between; align-items:start; gap:8px;">
        <div>
          <span class="mono-label">${typeNames[item.type] || 'Mục tra cứu'}</span>
          <h3 style="margin-top:2px;">${item.name}</h3>
          <span class="muted" style="font-size:0.84rem;">${item.subtitle}</span>
        </div>
        <button type="button" class="btn is-small ${isBm ? 'is-ochre is-active' : ''}" onclick="toggleBookmark('${item.id}')">${isBm ? 'Đã lưu' : 'Đánh dấu'}</button>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px;"><span class="tag ${item.tagClass}">${item.nature}</span><span class="tag is-neutral">Quy kinh: ${item.meridians}</span></div>
      <div style="font-size:0.9rem;"><strong>Công năng / Cốt lõi:</strong> ${item.summary}</div>
      <div style="font-size:0.88rem; color:var(--on-surface-variant);"><strong>Lâm sàng &amp; Lưu ý:</strong> ${item.clinical}</div>
    </div>`;
  }).join('');
}

function saveStudyNote(val) {
  appState.studyNote = val;
  document.getElementById('save-status-label').textContent = 'Đã cập nhật (' + val.length + ' ký tự)';
  persistState();
}

function exportStudyNotes() {
  const quizzes = getData().quizBank.quizzes;
  const content =
    'SỔ TAY GHI CHÚ ÔN TẬP YHCT (PRIVATE)\n' +
    'Ngày xuất: ' + new Date().toLocaleString('vi-VN') + '\n' +
    'Các mục đã đánh dấu: ' + (appState.bookmarks.join(', ') || 'Chưa có') + '\n' +
    'Điểm ca lâm sàng: ' + computeQuizScore() + ' / ' + quizzes.length + '\n\n' +
    '--- GHI CHÚ CÁ NHÂN ---\n' + (appState.studyNote || '(Trống)') + '\n';
  window.YHCT_STORAGE.downloadFile('ghi-chu-yhct-' + new Date().toISOString().slice(0, 10) + '.txt', content, 'text/plain;charset=utf-8');
}

// === QUIZ ===
function computeQuizScore() {
  const quizzes = getData().quizBank.quizzes;
  return quizzes.reduce(function (sum, q) { return sum + (appState.quizAnswers[q.id] === q.correct ? 1 : 0); }, 0);
}

function answerQuiz(qId, optIdx) {
  appState.quizAnswers[qId] = optIdx;
  renderQuiz();
  persistState();
}

function setQuizFilter(mode) {
  appState.quizFilter = mode;
  renderQuiz();
}

function resetQuiz(btn) {
  if (btn && btn.dataset.armed !== 'true') {
    btn.dataset.armed = 'true';
    btn.textContent = 'Nhấn lại để xác nhận xóa';
    return;
  }
  if (btn) {
    btn.dataset.armed = 'false';
    btn.textContent = 'Làm lại';
  }
  appState.quizAnswers = {};
  appState.quizFilter = 'all';
  renderQuiz();
  persistState();
}

async function logQuizToSheet() {
  const msgEl = document.getElementById('quiz-log-msg');
  const cfg = window.YHCT_STORAGE.getSettings();
  if (!cfg.appsScriptUrl) {
    openSettingsModal();
    document.getElementById('settings-feedback').textContent = 'Hãy dán URL Google Apps Script để ghi lịch sử điểm vào tab QuizLog.';
    return;
  }
  const quizzes = getData().quizBank.quizzes;
  const score = computeQuizScore();
  const wrongIds = quizzes.filter(function (q) {
    return typeof appState.quizAnswers[q.id] === 'number' && appState.quizAnswers[q.id] !== q.correct;
  }).map(function (q) { return q.id; });

  msgEl.textContent = 'Đang ghi kết quả vào tab QuizLog...';
  try {
    const res = await window.YHCT_STORAGE.postToCloud({ action: 'log_quiz', score: score, total: quizzes.length, wrongIds: wrongIds });
    msgEl.textContent = (res && res.ok)
      ? 'Đã ghi kết quả (' + score + '/' + quizzes.length + ') lên Google Sheet lúc ' + (res.updatedAt || 'vừa xong') + '!'
      : 'Lỗi ghi điểm: ' + ((res && res.error) || 'Không rõ');
  } catch (err) {
    msgEl.textContent = 'Không kết nối được Apps Script.';
  }
}

function renderQuiz() {
  const quizzes = getData().quizBank.quizzes;
  const answeredCount = Object.keys(appState.quizAnswers).length;
  const score = computeQuizScore();

  document.getElementById('quiz-score-badge').textContent = 'Điểm: ' + score + ' / ' + quizzes.length;
  document.getElementById('hero-quiz-progress').textContent = 'Quiz: ' + answeredCount + ' / ' + quizzes.length;
  document.getElementById('quiz-f-all').classList.toggle('is-active', appState.quizFilter === 'all');
  document.getElementById('quiz-f-wrong').classList.toggle('is-active', appState.quizFilter === 'wrong');

  const list = appState.quizFilter === 'wrong'
    ? quizzes.filter(function (q) { return typeof appState.quizAnswers[q.id] === 'number' && appState.quizAnswers[q.id] !== q.correct; })
    : quizzes;

  const container = document.getElementById('quiz-container');
  if (list.length === 0) {
    container.innerHTML = '<div class="card is-white-well"><strong>Chưa có câu làm sai nào!</strong><p class="muted">Quay lại chế độ "Tất cả" để tiếp tục luyện tập.</p></div>';
    return;
  }

  container.innerHTML = list.map(function (q) {
    const chosen = appState.quizAnswers[q.id];
    const isAnswered = typeof chosen === 'number';
    const isRight = isAnswered && chosen === q.correct;
    return `<div class="card is-white-well">
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; align-items:center;">
        <div><span class="tag is-neutral">${q.topic}</span> <strong style="margin-left:4px;">${q.title}</strong></div>
        ${isAnswered ? `<span class="tag ${isRight ? 'is-green' : 'is-fire'}">${isRight ? 'Chính xác' : 'Cần xem lại'}</span>` : '<span class="tag is-neutral">Chưa trả lời</span>'}
      </div>
      <p style="font-size:0.93rem;">${q.vignette}</p>
      <div style="display:grid; gap:6px;">
        ${q.options.map(function (opt, idx) {
          let cls = '';
          if (isAnswered) {
            if (idx === q.correct) cls = 'is-correct';
            else if (idx === chosen) cls = 'is-wrong';
          }
          return `<button type="button" class="quiz-option ${cls}" onclick="answerQuiz('${q.id}', ${idx})"><span>${opt}</span></button>`;
        }).join('')}
      </div>
      ${isAnswered ? `<div class="feedback-box ${isRight ? 'is-pass' : 'is-fail'}"><strong>Giải thích biện chứng:</strong><span style="font-size:0.91rem;">${q.rationale}</span></div>` : ''}
    </div>`;
  }).join('');
}

// === MASTER RENDER & INIT ===
function renderAll() {
  document.getElementById('study-note-input').value = appState.studyNote || '';
  document.getElementById('tongue-body-select').value = appState.tongueBody || 'healthy';
  document.getElementById('tongue-coat-select').value = appState.tongueCoat || 'thin-white';

  renderOrganClock();
  renderYinYang();
  renderFiveElements();
  renderOrganDetail();
  renderOrganRelations();
  renderDiagnosticsBlocks();
  setTongueView(appState.tongueView || 'svg');
  renderPulses();
  renderExternalTab();
  renderOrganPathology();
  renderSyndromes();
  renderAcupoints();
  renderFlashcards();
  renderDictionary();
  renderQuiz();
}

document.addEventListener('DOMContentLoaded', function () {
  checkPinLock();
  appState = window.YHCT_STORAGE.loadLocalState(DEFAULT_STATE);
  renderAll();

  const cfg = window.YHCT_STORAGE.getSettings();
  if (cfg.appsScriptUrl) {
    setSyncStatus('Đã cấu hình Google Sheet', false);
  } else {
    setSyncStatus('Lưu cục bộ (localStorage)', false);
  }
});
