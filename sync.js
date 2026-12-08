// 💌 資料同步模組：支援瀏覽器儲存 + 一鍵分享連結（壓縮寫入 URL Hash）+ Firebase Realtime DB 真・即時多人同步（逐筆防互蓋 + SSE 即時推播）
(function () {
  const STORAGE_KEY = 'feb_kawaii_meetup_state_v1';
  const FB_URL_KEY = 'feb_kawaii_firebase_url';

  let eventSource = null;

  // Firebase RTDB key 不可含 . # $ [ ] /，做可逆編碼避免任何名字出錯
  function encodeFbKey(k) {
    return String(k).replace(/[%.\#$\[\]\/]/g, (c) =>
      '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')
    );
  }

  function decodeFbKey(k) {
    try {
      return decodeURIComponent(String(k));
    } catch (_) {
      return String(k);
    }
  }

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
    return (saved || fromConfig).trim().replace(/\/+$/, '');
  }

  function setFirebaseUrl(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    try {
      if (clean) localStorage.setItem(FB_URL_KEY, clean);
      else localStorage.removeItem(FB_URL_KEY);
    } catch (_) {}
    return clean;
  }

  function getRoomBase() {
    const base = getFirebaseUrl();
    if (!base) return '';
    const room = (window.KAWAII_CONFIG && window.KAWAII_CONFIG.roomId) || 'feb-kawaii-meetup-v1';
    return `${base}/${encodeURIComponent(room)}`;
  }

  // 把 RTDB 格式（decos 可能是物件 map、key 可能編碼過）還原成 app state 格式
  function fromCloudPayload(raw) {
    if (!raw || typeof raw !== 'object') return null;

    const participants = {};
    if (raw.participants && typeof raw.participants === 'object') {
      Object.entries(raw.participants).forEach(([k, v]) => {
        if (!v || typeof v !== 'object') return;
        const name = v.name || decodeFbKey(k);
        participants[name] = { ...v, name };
      });
    }

    const votes = {};
    if (raw.votes && typeof raw.votes === 'object') {
      Object.entries(raw.votes).forEach(([dateKey, dayMap]) => {
        if (!dayMap || typeof dayMap !== 'object') return;
        const cleanDay = {};
        Object.entries(dayMap).forEach(([ukey, status]) => {
          if (status === 'yes' || status === 'maybe') {
            cleanDay[decodeFbKey(ukey)] = status;
          }
        });
        if (Object.keys(cleanDay).length > 0) votes[dateKey] = cleanDay;
      });
    }

    let decos = [];
    if (Array.isArray(raw.decos)) {
      decos = raw.decos.filter(Boolean);
    } else if (raw.decos && typeof raw.decos === 'object') {
      decos = Object.values(raw.decos).filter(Boolean);
    }

    return {
      year: raw.year,
      participants,
      votes,
      decos,
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  // 把 app state 轉成 RTDB 最適合多人併發更新的結構（decos 以 id 為 key）
  function toCloudPayload(state) {
    const participants = {};
    Object.entries(state.participants || {}).forEach(([name, val]) => {
      participants[encodeFbKey(name)] = val;
    });

    const votes = {};
    Object.entries(state.votes || {}).forEach(([dateKey, dayMap]) => {
      const encodedDay = {};
      Object.entries(dayMap || {}).forEach(([name, st]) => {
        if (st === 'yes' || st === 'maybe') encodedDay[encodeFbKey(name)] = st;
      });
      if (Object.keys(encodedDay).length > 0) votes[dateKey] = encodedDay;
    });

    const decos = {};
    (state.decos || []).forEach((d) => {
      if (d && d.id) decos[encodeFbKey(d.id)] = d;
    });

    return {
      year: state.year,
      participants,
      votes,
      decos,
      updatedAt: Date.now(),
    };
  }

  async function fetchCloudState() {
    const base = getRoomBase();
    if (!base) return null;
    try {
      const res = await fetch(`${base}.json`, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return fromCloudPayload(data);
    } catch (err) {
      console.warn('Firebase 讀取失敗:', err);
      return null;
    }
  }

  async function pushCloudState(state) {
    const base = getRoomBase();
    if (!base) return false;
    try {
      const res = await fetch(`${base}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toCloudPayload(state)),
      });
      return res.ok;
    } catch (err) {
      console.warn('Firebase 寫入失敗:', err);
      return false;
    }
  }

  // 逐筆原子更新（多人同時點擊日期、放貼紙、拖曳貼紙時不會互相覆蓋！）
  async function patchCloud(patchObj) {
    const base = getRoomBase();
    if (!base) return false;
    try {
      const body = { ...patchObj, updatedAt: Date.now() };
      const res = await fetch(`${base}.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return res.ok;
    } catch (err) {
      console.warn('Firebase PATCH 失敗:', err);
      return false;
    }
  }

  async function syncParticipant(participant) {
    if (!participant || !participant.name) return false;
    const key = encodeFbKey(participant.name);
    return patchCloud({ [`participants/${key}`]: participant });
  }

  async function syncVote(dateKey, chanName, statusOrNull) {
    const key = encodeFbKey(chanName);
    return patchCloud({ [`votes/${dateKey}/${key}`]: statusOrNull || null });
  }

  async function syncManyVotes(entries) {
    // entries: Array<[dateKey, chanName, statusOrNull]>
    const patch = {};
    entries.forEach(([dateKey, chanName, st]) => {
      patch[`votes/${dateKey}/${encodeFbKey(chanName)}`] = st || null;
    });
    return patchCloud(patch);
  }

  async function syncYear(year) {
    return patchCloud({ year });
  }

  async function syncDeco(deco) {
    if (!deco || !deco.id) return false;
    return patchCloud({ [`decos/${encodeFbKey(deco.id)}`]: deco });
  }

  async function deleteDeco(decoId) {
    if (!decoId) return false;
    return patchCloud({ [`decos/${encodeFbKey(decoId)}`]: null });
  }

  async function replaceAllDecos(decosArray) {
    const map = {};
    (decosArray || []).forEach((d) => {
      if (d && d.id) map[encodeFbKey(d.id)] = d;
    });
    return patchCloud({ decos: Object.keys(map).length ? map : null });
  }

  // 🔥 Firebase RTDB 原生 SSE 即時串流訂閱（朋友一點日期或貼貼紙，幾百毫秒內立刻同步！）
  function subscribeCloud(onRemoteChange, onStatus) {
    stopCloudSubscription();
    const base = getRoomBase();
    if (!base || typeof EventSource === 'undefined') return false;

    try {
      const es = new EventSource(`${base}.json`);
      eventSource = es;

      const handleEvent = async () => {
        const latest = await fetchCloudState();
        if (latest) onRemoteChange(latest);
        if (onStatus) onStatus('cloud-ok');
      };

      es.addEventListener('put', handleEvent);
      es.addEventListener('patch', handleEvent);
      es.onopen = () => {
        if (onStatus) onStatus('cloud-ok');
      };
      es.onerror = () => {
        if (onStatus) onStatus('cloud-reconnecting');
      };
      return true;
    } catch (err) {
      console.warn('無法建立即時串流，改用定時輪詢:', err);
      return false;
    }
  }

  function stopCloudSubscription() {
    if (eventSource) {
      try {
        eventSource.close();
      } catch (_) {}
      eventSource = null;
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
    syncParticipant,
    syncVote,
    syncManyVotes,
    syncYear,
    syncDeco,
    deleteDeco,
    replaceAllDecos,
    subscribeCloud,
    stopCloudSubscription,
  };
})();
