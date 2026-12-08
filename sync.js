// 💌 資料同步模組：支援瀏覽器儲存 + 一鍵分享連結（壓縮寫入 URL Hash）+ 選填 Firebase Realtime DB
(function () {
  const STORAGE_KEY = 'feb_kawaii_meetup_state_v1';
  const FB_URL_KEY = 'feb_kawaii_firebase_url';

  function bytesToBase64Url(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function encodeStateToHash(state) {
    const json = JSON.stringify(state);
    const rawBytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
        return 'z_' + bytesToBase64Url(compressed);
      } catch (_) {}
    }
    return 'j_' + bytesToBase64Url(rawBytes);
  }

  async function decodeStateFromHash(hashPayload) {
    if (!hashPayload) return null;
    try {
      if (hashPayload.startsWith('z_') && typeof DecompressionStream !== 'undefined') {
        const bytes = base64UrlToBytes(hashPayload.slice(2));
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const plain = await new Response(ds.readable).text();
        return JSON.parse(plain);
      }
      if (hashPayload.startsWith('j_')) {
        const bytes = base64UrlToBytes(hashPayload.slice(2));
        return JSON.parse(new TextDecoder().decode(bytes));
      }
    } catch (err) {
      console.warn('無法解析分享連結資料:', err);
    }
    return null;
  }

  function getFirebaseUrl() {
    let saved = '';
    try {
      saved = localStorage.getItem(FB_URL_KEY) || '';
    } catch (_) {}
    const fromConfig = (window.KAWAII_CONFIG && window.KAWAII_CONFIG.firebaseDbUrl) || '';
    const url = (saved || fromConfig).trim().replace(/\/+$/, '');
    return url;
  }

  function setFirebaseUrl(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    try {
      if (clean) localStorage.setItem(FB_URL_KEY, clean);
      else localStorage.removeItem(FB_URL_KEY);
    } catch (_) {}
    return clean;
  }

  function getRoomEndpoint() {
    const base = getFirebaseUrl();
    if (!base) return '';
    const room = (window.KAWAII_CONFIG && window.KAWAII_CONFIG.roomId) || 'feb-kawaii-meetup-v1';
    return `${base}/${encodeURIComponent(room)}.json`;
  }

  async function fetchCloudState() {
    const endpoint = getRoomEndpoint();
    if (!endpoint) return null;
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return data && typeof data === 'object' ? data : null;
    } catch (err) {
      console.warn('Firebase 讀取失敗:', err);
      return null;
    }
  }

  async function pushCloudState(state) {
    const endpoint = getRoomEndpoint();
    if (!endpoint) return false;
    try {
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      });
      return res.ok;
    } catch (err) {
      console.warn('Firebase 寫入失敗:', err);
      return false;
    }
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function saveLocalState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function extractHashData() {
    const hash = window.location.hash || '';
    const match = hash.match(/data=([A-Za-z0-9_-]+)/);
    return match ? match[1] : null;
  }

  window.KawaiiSync = {
    encodeStateToHash,
    decodeStateFromHash,
    extractHashData,
    loadLocalState,
    saveLocalState,
    getFirebaseUrl,
    setFirebaseUrl,
    fetchCloudState,
    pushCloudState,
  };
})();
