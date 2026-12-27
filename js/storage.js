/**
 * HYBRID STORAGE ENGINE: localStorage (tức thì, chạy cả offline) + Google Apps Script Sync
 */
(function () {
  const STATE_KEY = 'yhct_private_state_v2';
  const SETTINGS_KEY = 'yhct_private_settings_v2';
  let syncTimer = null;

  function getSettings() {
    const base = window.YHCT_CONFIG || {};
    let saved = {};
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (e) {}
    return {
      appsScriptUrl: (saved.appsScriptUrl !== undefined ? saved.appsScriptUrl : (base.APPS_SCRIPT_URL || '')).trim(),
      apiSecret: (saved.apiSecret !== undefined ? saved.apiSecret : (base.API_SECRET || '')).trim(),
      privatePin: (saved.privatePin !== undefined ? saved.privatePin : (base.PRIVATE_PIN || '')).trim(),
      debounceMs: Number(base.AUTO_SYNC_DEBOUNCE_MS || 2500)
    };
  }

  function saveSettings(partial) {
    const merged = Object.assign(getSettings(), partial);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        appsScriptUrl: merged.appsScriptUrl,
        apiSecret: merged.apiSecret,
        privatePin: merged.privatePin
      }));
    } catch (e) {}
    return merged;
  }

  function loadLocalState(defaultState) {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        return Object.assign({}, defaultState, JSON.parse(raw));
      }
    } catch (e) {}
    return Object.assign({}, defaultState);
  }

  function saveLocalState(state) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  async function pullFromCloud() {
    const cfg = getSettings();
    if (!cfg.appsScriptUrl) {
      return { ok: false, reason: 'no_url' };
    }
    const sep = cfg.appsScriptUrl.indexOf('?') === -1 ? '?' : '&';
    const url = cfg.appsScriptUrl + sep + 'token=' + encodeURIComponent(cfg.apiSecret) + '&t=' + Date.now();
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  }

  async function postToCloud(payload) {
    const cfg = getSettings();
    if (!cfg.appsScriptUrl) {
      return { ok: false, reason: 'no_url' };
    }
    // Dung text/plain de tranh CORS preflight voi Google Apps Script
    const body = Object.assign({ token: cfg.apiSecret }, payload);
    const res = await fetch(cfg.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  }

  function scheduleCloudSave(state, onStatus) {
    saveLocalState(state);
    const cfg = getSettings();
    if (!cfg.appsScriptUrl) {
      if (onStatus) onStatus('Đã lưu trên máy (localStorage)');
      return;
    }
    if (onStatus) onStatus('Đang chờ đồng bộ Google Sheet...');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async function () {
      try {
        if (onStatus) onStatus('Đang đồng bộ lên Google Sheet...');
        const data = await postToCloud({ action: 'save_state', state: state });
        if (data && data.ok) {
          if (onStatus) onStatus('Đã đồng bộ Sheet (' + (data.updatedAt || 'vừa xong') + ')');
        } else {
          if (onStatus) onStatus('Lỗi đồng bộ: ' + ((data && data.error) || 'Không rõ'));
        }
      } catch (err) {
        if (onStatus) onStatus('Lưu cục bộ (không kết nối được Sheet)');
      }
    }, cfg.debounceMs);
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  window.YHCT_STORAGE = {
    getSettings: getSettings,
    saveSettings: saveSettings,
    loadLocalState: loadLocalState,
    saveLocalState: saveLocalState,
    pullFromCloud: pullFromCloud,
    postToCloud: postToCloud,
    scheduleCloudSave: scheduleCloudSave,
    downloadFile: downloadFile
  };
})();
