// 🍓 二月約會大作戰 — 主程式邏輯（XX醬變身、2月投票月曆、排行榜、全站貼紙＆可愛字畫布）🎀
(function () {
  const AVATARS = ['🐰', '🐱', '🐻', '🍓', '🎀', '🧁', '🦄', '🐼', '🍑', '🌸', '🍒', '🧸'];
  const COLORS = [
    { id: 'strawberry', bg: '#ffd1e6', label: '草莓奶昔粉' },
    { id: 'peach', bg: '#ffdbc8', label: '蜜桃奶油橘' },
    { id: 'butter', bg: '#fff1b3', label: '布丁奶油黃' },
    { id: 'lavender', bg: '#e8d4ff', label: '夢幻薰衣草' },
    { id: 'mint', bg: '#cff7e2', label: '薄荷蘇打綠' },
    { id: 'sky', bg: '#cdeaff', label: '棉花糖天藍' },
  ];

  // 固定陽曆節日（2月）
  const FEB_SPECIAL_DAYS = {
    14: '💘 情人節',
    28: '🌸 紀念日',
  };

  // 🧧 台灣官方農曆過年日期表（依行政院人事行政總處／中央氣象署，標示小年夜、除夕到初五）
  // 儲存各年「大年初一」的西元日期 [month(1-based), day]
  const LUNAR_NEW_YEAR_DAY1 = {
    2025: [1, 29],
    2026: [2, 17],
    2027: [2, 6],
    2028: [1, 26],
    2029: [2, 13],
    2030: [2, 3],
    2031: [1, 23],
    2032: [2, 11],
    2033: [1, 31],
    2034: [2, 19],
    2035: [2, 8],
  };

  const CNY_OFFSETS = [
    { offset: -2, label: '🏮 小年夜', kind: 'eve-pre' },
    { offset: -1, label: '🧧 除夕', kind: 'eve' },
    { offset: 0, label: '🎆 初一', kind: 'day1' },
    { offset: 1, label: '🧧 初二', kind: 'cny' },
    { offset: 2, label: '🏮 初三', kind: 'cny' },
    { offset: 3, label: '🍊 初四', kind: 'cny' },
    { offset: 4, label: '🧧 初五', kind: 'cny' },
  ];

  // 取得指定年份 2 月份的過年標示對照表 { [febDay]: { label, kind } }
  function getFebCnyMap(year) {
    const map = {};
    const d1 = LUNAR_NEW_YEAR_DAY1[year];
    if (!d1) return map;
    const base = new Date(year, d1[0] - 1, d1[1]);
    CNY_OFFSETS.forEach(({ offset, label, kind }) => {
      const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
      if (dt.getFullYear() === year && dt.getMonth() === 1) {
        map[dt.getDate()] = { label, kind };
      }
    });
    return map;
  }

  // === 核心狀態 ===
  const defaultYear = (window.KAWAII_CONFIG && window.KAWAII_CONFIG.defaultYear) || 2027;
  let state = {
    year: defaultYear,
    // participants: { [chanName]: { name: 'XX醬', avatar: '🐰', color: '#ffd1e6' } }
    participants: {},
    // votes: { '2027-02-14': { '小明醬': 'yes' | 'maybe' } }
    votes: {},
    // decos: Array<{ id, type:'sticker'|'text', ... }>
    decos: cloneStarterDecos(),
    updatedAt: Date.now(),
  };

  // 本地 UI 狀態
  let currentUser = null; // 儲存「XX醬」格式名稱
  let selectedAvatar = AVATARS[0];
  let selectedColor = COLORS[0].bg;
  let highlightedFriend = null;

  // 貼紙／可愛字 UI 狀態
  let stickersVisible = true;
  let stickersLocked = false;
  let sparklesEnabled = true;
  let selectedDecoId = null;
  let activeStickerCategory = 'all';
  let activeNoteFont = 'mochiy';
  let activeNoteStyle = 'lace-pink';
  let placementPending = null; // { type: 'sticker', stickerId } 或 { type: 'text', text, font, style }
  let cloudPollTimer = null;
  let saveTimer = null;

  function cloneStarterDecos() {
    return (window.KAWAII_STARTER_DECOS || []).map((d) => ({ ...d }));
  }

  // === ✨ 核心規則：把大家輸入的名字通通變成「XX醬」！ ===
  function formatToChan(rawName) {
    const trimmed = String(rawName || '').trim();
    if (!trimmed) return '';
    // 如果結尾已經是 醬 或 酱，統一顯示「XX醬」避免變成「XX醬醬」
    if (trimmed.endsWith('醬')) return trimmed;
    if (trimmed.endsWith('酱')) return trimmed.slice(0, -1) + '醬';
    return trimmed + '醬';
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDateKey(year, day) {
    return `${year}-02-${String(day).padStart(2, '0')}`;
  }

  function getDaysInFeb(year) {
    return new Date(year, 2, 0).getDate();
  }

  function getWeekdayLabel(year, day) {
    const labels = ['日', '一', '二', '三', '四', '五', '六'];
    return labels[new Date(year, 1, day).getDay()];
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'kawaii-toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.3s, transform 0.3s';
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(() => el.remove(), 320);
    }, 3100);
  }

  function burstConfetti(x, y, emojis = ['💖', '🍓', '🎀', '✨', '🌸', '💕']) {
    const layer = document.getElementById('confetti-layer');
    if (!layer) return;
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('span');
      p.className = 'confetti-piece';
      p.textContent = emojis[i % emojis.length];
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.4;
      const dist = 55 + Math.random() * 95;
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist - 30}px`);
      p.style.setProperty('--rot', `${(Math.random() - 0.5) * 320}deg`);
      layer.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  // === 🌸 背景飄落櫻花＆愛心 ===
  function initFloatingBackground() {
    const bg = document.getElementById('floating-bg');
    if (!bg) return;
    const icons = ['🌸', '💗', '🎀', '✨', '🍓', '🤍', '🌷'];
    for (let i = 0; i < 22; i++) {
      const span = document.createElement('span');
      span.className = 'float-petal';
      span.textContent = icons[i % icons.length];
      span.style.left = `${Math.random() * 100}%`;
      span.style.fontSize = `${14 + Math.random() * 16}px`;
      span.style.animationDuration = `${11 + Math.random() * 13}s`;
      span.style.animationDelay = `${-Math.random() * 20}s`;
      bg.appendChild(span);
    }
  }

  // === ✨ 滑鼠愛心星星軌跡 ===
  function initCursorSparkles() {
    const layer = document.getElementById('cursor-sparkle-layer');
    const icons = ['✨', '💗', '🌸', '⭐', '♡'];
    let lastTime = 0;
    document.addEventListener('pointermove', (e) => {
      if (!sparklesEnabled || placementPending) return;
      const now = Date.now();
      if (now - lastTime < 75) return;
      lastTime = now;
      const sp = document.createElement('span');
      sp.className = 'cursor-sparkle';
      sp.textContent = icons[Math.floor(Math.random() * icons.length)];
      sp.style.left = `${e.clientX}px`;
      sp.style.top = `${e.clientY}px`;
      layer.appendChild(sp);
      setTimeout(() => sp.remove(), 860);
    });
  }

  // === 💾 狀態持久化與雲端同步 ===
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object') return;
    const nextYear = Number(raw.year) || defaultYear;
    const nextParticipants = {};
    if (raw.participants && typeof raw.participants === 'object') {
      Object.entries(raw.participants).forEach(([key, val]) => {
        const chan = formatToChan(val && val.name ? val.name : key);
        if (!chan) return;
        nextParticipants[chan] = {
          name: chan,
          avatar: (val && val.avatar) || AVATARS[0],
          color: (val && val.color) || COLORS[0].bg,
        };
      });
    }

    const nextVotes = {};
    if (raw.votes && typeof raw.votes === 'object') {
      Object.entries(raw.votes).forEach(([dateKey, dayMap]) => {
        if (!dayMap || typeof dayMap !== 'object') return;
        const cleanDay = {};
        Object.entries(dayMap).forEach(([uname, status]) => {
          if (status === 'yes' || status === 'maybe') {
            const chan = formatToChan(uname);
            cleanDay[chan] = status;
            if (!nextParticipants[chan]) {
              nextParticipants[chan] = {
                name: chan,
                avatar: AVATARS[Object.keys(nextParticipants).length % AVATARS.length],
                color: COLORS[Object.keys(nextParticipants).length % COLORS.length].bg,
              };
            }
          }
        });
        if (Object.keys(cleanDay).length > 0) {
          nextVotes[dateKey] = cleanDay;
        }
      });
    }

    const nextDecos = Array.isArray(raw.decos) ? raw.decos : cloneStarterDecos();

    state = {
      year: nextYear,
      participants: nextParticipants,
      votes: nextVotes,
      decos: nextDecos,
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  function persistLocalOnly() {
    state.updatedAt = Date.now();
    window.KawaiiSync.saveLocalState(state);
  }

  async function runCloudSync(fn) {
    persistLocalOnly();
    if (!window.KawaiiSync.getFirebaseUrl()) return;
    const ok = await fn();
    if (ok) updateSyncStatusUI('cloud-ok');
  }

  function updateSyncStatusUI(mode) {
    const pill = document.getElementById('sync-status-pill');
    const txt = document.getElementById('sync-status-text');
    if (!pill || !txt) return;
    const fbUrl = window.KawaiiSync.getFirebaseUrl();
    if (fbUrl) {
      pill.classList.add('cloud-on');
      if (mode === 'cloud-reconnecting') {
        txt.textContent = '☁️ 重新連線中...';
      } else {
        txt.textContent = mode === 'cloud-ok' ? '☁️ 多人即時同步中 ♡' : '☁️ 已連結雲端同步';
      }
    } else {
      pill.classList.remove('cloud-on');
      txt.textContent = '💌 分享連結模式';
    }
  }

  function startCloudLiveSync() {
    if (cloudPollTimer) clearInterval(cloudPollTimer);
    window.KawaiiSync.stopCloudSubscription();
    if (!window.KawaiiSync.getFirebaseUrl()) return;

    const applyRemote = (remote) => {
      if (!remote) return;
      if (Number(remote.updatedAt) >= Number(state.updatedAt)) {
        normalizeState(remote);
        window.KawaiiSync.saveLocalState(state);
        renderAll();
      }
    };

    // 優先使用 Firebase 原生 SSE 即時串流（毫秒級同步）
    window.KawaiiSync.subscribeCloud(applyRemote, (st) => updateSyncStatusUI(st));

    // 備援定時同步（避免手機待機斷線後漏同步）
    cloudPollTimer = setInterval(async () => {
      const remote = await window.KawaiiSync.fetchCloudState();
      if (remote && Number(remote.updatedAt) > Number(state.updatedAt)) {
        applyRemote(remote);
      }
    }, 15000);
  }

  // === 🎀 渲染：頭像與顏色選擇器 ===
  function renderPickers() {
    const avatarBox = document.getElementById('avatar-picker');
    const colorBox = document.getElementById('color-picker');

    avatarBox.innerHTML = '';
    AVATARS.forEach((emo) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `avatar-opt${emo === selectedAvatar ? ' selected' : ''}`;
      btn.textContent = emo;
      btn.setAttribute('aria-label', `選擇頭像 ${emo}`);
      btn.addEventListener('click', () => {
        selectedAvatar = emo;
        window.KawaiiSound.softPop();
        renderPickers();
      });
      avatarBox.appendChild(btn);
    });

    colorBox.innerHTML = '';
    COLORS.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `color-opt${c.bg === selectedColor ? ' selected' : ''}`;
      btn.style.backgroundColor = c.bg;
      btn.title = c.label;
      btn.setAttribute('aria-label', c.label);
      btn.addEventListener('click', () => {
        selectedColor = c.bg;
        window.KawaiiSound.softPop();
        renderPickers();
      });
      colorBox.appendChild(btn);
    });
  }

  // === 💖 渲染：目前登入的 XX醬 與 好友名單 ===
  function renderIdentityUI() {
    const formWrap = document.getElementById('identity-form-wrap');
    const banner = document.getElementById('current-user-banner');
    const avatarEl = document.getElementById('current-user-avatar');
    const nameEl = document.getElementById('current-user-name');

    if (currentUser && state.participants[currentUser]) {
      const me = state.participants[currentUser];
      formWrap.classList.add('hidden');
      banner.classList.remove('hidden');
      avatarEl.textContent = me.avatar;
      nameEl.textContent = me.name;
    } else {
      formWrap.classList.remove('hidden');
      banner.classList.add('hidden');
    }

    // 同步更新可愛留言預覽的作者簽名
    updateNotePreview();

    // 渲染所有已報到的 XX醬 好友名單
    const listEl = document.getElementById('friends-list');
    const participants = Object.values(state.participants);
    if (participants.length === 0) {
      listEl.innerHTML = '<span class="empty-hint">還沒有寶貝報到～快當第一個 XX醬 吧 ♡</span>';
      return;
    }

    listEl.innerHTML = '';
    participants.forEach((p) => {
      // 計算該位 XX醬 在目前年份 2 月選了幾天
      let count = 0;
      const prefix = `${state.year}-02-`;
      Object.entries(state.votes).forEach(([dk, voters]) => {
        if (dk.startsWith(prefix) && voters[p.name]) count++;
      });

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `friend-chip${currentUser === p.name ? ' is-me' : ''}`;
      chip.style.backgroundColor = p.color || COLORS[0].bg;
      chip.title = `點一下高亮 ${p.name} 選的日期；雙擊切換成 ${p.name} 填寫`;
      chip.innerHTML = `
        <span>${escapeHtml(p.avatar)}</span>
        <span>${escapeHtml(p.name)}</span>
        <span class="day-count">${count}天</span>
      `;
      chip.addEventListener('click', () => {
        window.KawaiiSound.softPop();
        if (highlightedFriend === p.name) {
          highlightedFriend = null;
        } else {
          highlightedFriend = p.name;
          showToast(`✨ 已高亮顯示「${p.name}」選的日期！（雙擊可切換身分唷）`);
        }
        renderCalendar();
      });
      chip.addEventListener('dblclick', () => {
        currentUser = p.name;
        selectedAvatar = p.avatar;
        selectedColor = p.color;
        try {
          localStorage.setItem('kawaii_current_user', currentUser);
        } catch (_) {}
        window.KawaiiSound.welcome();
        showToast(`🎀 已切換身分為「${p.name}」！`);
        renderIdentityUI();
        renderCalendar();
      });
      listEl.appendChild(chip);
    });
  }

  // === 👑 計算排行榜資料 ===
  function computeRanking() {
    const daysCount = getDaysInFeb(state.year);
    const items = [];
    for (let day = 1; day <= daysCount; day++) {
      const key = getDateKey(state.year, day);
      const votersMap = state.votes[key] || {};
      const yesList = [];
      const maybeList = [];
      Object.entries(votersMap).forEach(([uname, st]) => {
        const chan = formatToChan(uname);
        if (st === 'yes') yesList.push(chan);
        else if (st === 'maybe') maybeList.push(chan);
      });
      const total = yesList.length + maybeList.length;
      if (total > 0) {
        // 滿分計分：可以=2分、可能=1分
        const score = yesList.length * 2 + maybeList.length;
        items.push({ day, key, yesList, maybeList, total, score });
      }
    }
    items.sort((a, b) => b.score - a.score || b.yesList.length - a.yesList.length || a.day - b.day);
    return items;
  }

  // === 🗓️ 渲染：2 月份聚會月曆 ===
  function renderCalendar() {
    const yearLabel = document.getElementById('calendar-year-label');
    const grid = document.getElementById('calendar-grid');
    yearLabel.textContent = `${state.year}年 2月`;

    const firstWeekday = new Date(state.year, 1, 1).getDay(); // 0=日..6=六
    const daysCount = getDaysInFeb(state.year);
    const cnyMap = getFebCnyMap(state.year);

    const ranking = computeRanking();
    const topScore = ranking.length > 0 ? ranking[0].score : 0;

    grid.innerHTML = '';

    // 補月初空白格
    for (let i = 0; i < firstWeekday; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-empty';
      empty.setAttribute('aria-hidden', 'true');
      grid.appendChild(empty);
    }

    for (let day = 1; day <= daysCount; day++) {
      const key = getDateKey(state.year, day);
      const weekday = new Date(state.year, 1, day).getDay();
      const votersMap = state.votes[key] || {};
      const myStatus = currentUser ? votersMap[currentUser] : null;
      const cnyInfo = cnyMap[day] || null;

      // 算此日分數確認是否為人氣王
      let yesN = 0;
      let maybeN = 0;
      Object.values(votersMap).forEach((v) => {
        if (v === 'yes') yesN++;
        else if (v === 'maybe') maybeN++;
      });
      const dayScore = yesN * 2 + maybeN;
      const isTop = topScore > 0 && dayScore === topScore;

      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-day';
      if (weekday === 0) cell.classList.add('is-sun');
      if (weekday === 6) cell.classList.add('is-sat');
      if (cnyInfo) {
        cell.classList.add('is-cny');
        if (cnyInfo.kind === 'eve' || cnyInfo.kind === 'day1') {
          cell.classList.add('is-cny-major');
        }
      }
      if (myStatus === 'yes') cell.classList.add('my-yes');
      if (myStatus === 'maybe') cell.classList.add('my-maybe');
      if (isTop) cell.classList.add('is-top-date');
      if (highlightedFriend && votersMap[highlightedFriend]) {
        cell.classList.add('highlight-friend');
      }

      const myIcon = myStatus === 'yes' ? '💖' : myStatus === 'maybe' ? '💭' : '';
      const tagParts = [];
      if (cnyInfo) {
        tagParts.push(`<span class="day-cny-tag cny-${cnyInfo.kind}">${cnyInfo.label}</span>`);
      }
      if (FEB_SPECIAL_DAYS[day]) {
        tagParts.push(`<span class="day-holiday-tag">${FEB_SPECIAL_DAYS[day]}</span>`);
      }
      const tagsHtml = tagParts.length ? `<div class="day-tags">${tagParts.join('')}</div>` : '';

      // 產生每個投票人的「XX醬」小膠囊
      const voterEntries = Object.entries(votersMap);
      const votersHtml = voterEntries
        .map(([uname, st]) => {
          const chan = formatToChan(uname);
          const p = state.participants[chan] || { avatar: '🌸', color: '#ffd6e8' };
          const statusMark = st === 'yes' ? '💖' : '💭';
          return `<span class="voter-pill status-${st}" style="background:${escapeHtml(p.color)}" title="${escapeHtml(chan)}：${st === 'yes' ? '可以去！' : '可能可以'}">${escapeHtml(p.avatar)} ${escapeHtml(chan)}${statusMark}</span>`;
        })
        .join('');

      cell.innerHTML = `
        <div class="day-head">
          <span class="day-num">${day}</span>
          <span class="my-state-icon">${myIcon}</span>
        </div>
        ${tagsHtml}
        <div class="day-voters">${votersHtml}</div>
      `;

      cell.addEventListener('click', (e) => handleDayClick(day, e));
      grid.appendChild(cell);
    }

    renderRanking(ranking);
  }

  function handleDayClick(day, event) {
    if (!currentUser) {
      window.KawaiiSound.softPop();
      showToast('🎀 請先在上方 STEP 1 輸入你的名字，變身「XX醬」再選日期唷！');
      const input = document.getElementById('name-input');
      input.focus();
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const key = getDateKey(state.year, day);
    if (!state.votes[key]) state.votes[key] = {};
    const cur = state.votes[key][currentUser];
    let nextStatus = null;

    if (!cur) {
      nextStatus = 'yes';
      state.votes[key][currentUser] = 'yes';
      window.KawaiiSound.pop();
      if (event) burstConfetti(event.clientX, event.clientY, ['💖', '🍓', '✨', '🎀']);
    } else if (cur === 'yes') {
      nextStatus = 'maybe';
      state.votes[key][currentUser] = 'maybe';
      window.KawaiiSound.softPop();
    } else {
      nextStatus = null;
      delete state.votes[key][currentUser];
      if (Object.keys(state.votes[key]).length === 0) delete state.votes[key];
      window.KawaiiSound.delete();
    }

    runCloudSync(() => window.KawaiiSync.syncVote(key, currentUser, nextStatus));
    renderIdentityUI();
    renderCalendar();
  }

  // === 👑 渲染：人氣最高聚會日排行榜 ===
  function renderRanking(ranking) {
    const banner = document.getElementById('top-winner-banner');
    const list = document.getElementById('ranking-list');

    if (!ranking || ranking.length === 0) {
      banner.innerHTML = '✨ 快選幾個 2 月的日期，看看哪一天呼聲最高吧！ ✨';
      list.innerHTML = '<div class="empty-hint" style="text-align:center; padding: 12px 0;">還沒有投票紀錄～大家快來點點月曆 🍓</div>';
      return;
    }

    const cnyMap = getFebCnyMap(state.year);
    const topScore = ranking[0].score;
    const winners = ranking.filter((r) => r.score === topScore);
    const winnerText = winners
      .map((w) => {
        const cny = cnyMap[w.day] ? ` ${cnyMap[w.day].label}` : '';
        return `2/${w.day}(${getWeekdayLabel(state.year, w.day)}${cny})`;
      })
      .join('、');

    banner.innerHTML = `🎉 目前呼聲最高：<strong>${escapeHtml(winnerText)}</strong>！<br/>共有 <strong>${winners[0].yesList.length} 位確定可以</strong>${winners[0].maybeList.length ? `＋${winners[0].maybeList.length} 位可能可以` : ''} 💖`;

    list.innerHTML = '';
    ranking.slice(0, 6).forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = `rank-item${idx === 0 ? ' rank-first' : ''}`;
      const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🌸';
      const cnyTag = cnyMap[item.day]
        ? ` <span class="day-cny-tag cny-${cnyMap[item.day].kind}">${cnyMap[item.day].label}</span>`
        : '';

      const pillsHtml = [
        ...item.yesList.map((chan) => {
          const p = state.participants[chan] || { avatar: '🍓', color: '#ffd1e6' };
          return `<span class="voter-pill" style="background:${escapeHtml(p.color)}">${escapeHtml(p.avatar)} ${escapeHtml(chan)}💖</span>`;
        }),
        ...item.maybeList.map((chan) => {
          const p = state.participants[chan] || { avatar: '💭', color: '#fff1b3' };
          return `<span class="voter-pill status-maybe" style="background:${escapeHtml(p.color)}">${escapeHtml(p.avatar)} ${escapeHtml(chan)}💭</span>`;
        }),
      ].join('');

      row.innerHTML = `
        <div class="rank-left">
          <div class="rank-date-title">${medal} ${state.year}/2/${item.day} (週${getWeekdayLabel(state.year, item.day)})${cnyTag}</div>
          <div class="rank-names">${pillsHtml}</div>
        </div>
        <span class="rank-score-badge">${item.yesList.length} 可以${item.maybeList.length ? ` · ${item.maybeList.length} 可能` : ''}</span>
      `;
      list.appendChild(row);
    });
  }

  // ==========================================================================
  // 🎀 全站自由貼貼紙＆可愛字體留言系統
  // ==========================================================================

  function getStickerById(id) {
    return (window.KAWAII_STICKERS || []).find((s) => s.id === id);
  }

  function renderStickerCatalog() {
    const grid = document.getElementById('sticker-grid');
    if (!grid) return;
    const stickers = (window.KAWAII_STICKERS || []).filter(
      (s) => activeStickerCategory === 'all' || s.category === activeStickerCategory
    );
    grid.innerHTML = '';
    stickers.forEach((st) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sticker-pick-btn';
      btn.innerHTML = `${st.svg}<span class="sticker-pick-name">${escapeHtml(st.name)}</span>`;
      btn.addEventListener('click', () => {
        window.KawaiiSound.pop();
        startPlacementMode({ type: 'sticker', stickerId: st.id, name: st.name });
      });
      grid.appendChild(btn);
    });
  }

  function updateNotePreview() {
    const preview = document.getElementById('cute-note-preview');
    const input = document.getElementById('cute-note-input');
    if (!preview || !input) return;
    const text = input.value.trim() || '好想跟大家2月見面♡';
    const author = currentUser || '神秘醬';
    preview.className = `deco-text-node style-${activeNoteStyle} font-${activeNoteFont}`;
    preview.innerHTML = `
      <span class="deco-text-content">${escapeHtml(text)}</span>
      <span class="deco-text-author">by ${escapeHtml(author)}</span>
    `;
  }

  function startPlacementMode(item) {
    placementPending = item;
    // 自動開啟貼紙顯示並解鎖
    if (!stickersVisible) toggleStickersVisibility(true);
    if (stickersLocked) toggleStickersLock(false);

    // 收合百寶箱讓畫面全開好挑位置
    setDockOpen(false);

    const overlay = document.getElementById('placement-overlay');
    const bannerTxt = document.getElementById('placement-banner-text');
    const ghost = document.getElementById('placement-ghost');

    overlay.classList.remove('hidden');
    if (item.type === 'sticker') {
      const st = getStickerById(item.stickerId);
      bannerTxt.textContent = `✨ 點擊網站「任何地方」貼上「${item.name}」貼紙！`;
      ghost.innerHTML = st ? st.svg : '🎀';
    } else {
      bannerTxt.textContent = '✨ 點擊網站「任何地方」貼上你的可愛文字留言！';
      const author = currentUser || '神秘醬';
      ghost.innerHTML = `
        <div class="deco-text-node style-${escapeHtml(item.style)} font-${escapeHtml(item.font)}">
          <span class="deco-text-content">${escapeHtml(item.text)}</span>
          <span class="deco-text-author">by ${escapeHtml(author)}</span>
        </div>
      `;
    }
  }

  function cancelPlacementMode() {
    placementPending = null;
    const overlay = document.getElementById('placement-overlay');
    const ghost = document.getElementById('placement-ghost');
    overlay.classList.add('hidden');
    ghost.innerHTML = '';
  }

  function placePendingAt(clientX, clientY) {
    if (!placementPending) return;
    const canvas = document.getElementById('page-canvas');
    const rect = canvas.getBoundingClientRect();

    // X 用百分比相對於頁面寬度（方便不同螢幕大小對齊），Y 用相對於 page-canvas 頂部的 px
    const xPct = Math.max(2, Math.min(92, ((clientX - rect.left) / rect.width) * 100 - 4));
    const yPx = Math.max(16, Math.round(clientY - rect.top - 42));

    const maxZ = state.decos.reduce((m, d) => Math.max(m, d.zIndex || 10), 10);
    const id = 'deco-' + Date.now() + '-' + Math.floor(Math.random() * 999);
    const author = currentUser || '可愛路人醬';

    const newDeco =
      placementPending.type === 'sticker'
        ? {
            id,
            type: 'sticker',
            stickerId: placementPending.stickerId,
            x: Number(xPct.toFixed(2)),
            y: yPx,
            scale: 1,
            rotate: Math.round((Math.random() - 0.5) * 18),
            author,
            zIndex: maxZ + 1,
          }
        : {
            id,
            type: 'text',
            text: placementPending.text,
            font: placementPending.font,
            style: placementPending.style,
            x: Number(xPct.toFixed(2)),
            y: yPx,
            scale: 1,
            rotate: Math.round((Math.random() - 0.5) * 10),
            author,
            zIndex: maxZ + 1,
          };

    state.decos.push(newDeco);
    selectedDecoId = id;
    cancelPlacementMode();
    window.KawaiiSound.sticker();
    burstConfetti(clientX, clientY, ['✨', '🎀', '💖', '🌸']);
    runCloudSync(() => window.KawaiiSync.syncDeco(newDeco));
    renderDecos();
    showToast('🎀 貼上去啦！可隨時拖曳移動、旋轉或調整大小唷 ♡');
  }

  function renderDecos() {
    const layer = document.getElementById('deco-layer');
    const countBadge = document.getElementById('deco-count-badge');
    const manageCount = document.getElementById('manage-deco-count');

    layer.classList.toggle('is-hidden', !stickersVisible);
    layer.classList.toggle('is-locked', stickersLocked);

    countBadge.textContent = String(state.decos.length);
    if (manageCount) manageCount.textContent = String(state.decos.length);

    layer.innerHTML = '';

    state.decos.forEach((deco) => {
      const el = document.createElement('div');
      el.className = `placed-deco type-${deco.type}${selectedDecoId === deco.id ? ' is-selected' : ''}`;
      el.dataset.id = deco.id;
      el.style.left = `${deco.x}%`;
      el.style.top = `${deco.y}px`;
      el.style.zIndex = String(deco.zIndex || 15);
      el.style.transform = `rotate(${deco.rotate || 0}deg) scale(${deco.scale || 1})`;

      let contentHtml = '';
      if (deco.type === 'sticker') {
        const st = getStickerById(deco.stickerId);
        const isWide = st && st.category === 'stamp';
        contentHtml = `<div class="sticker-svg-wrap${isWide ? ' is-wide' : ''}">${st ? st.svg : '🎀'}</div>`;
      } else {
        contentHtml = `
          <div class="deco-text-node style-${escapeHtml(deco.style || 'lace-pink')} font-${escapeHtml(deco.font || 'mochiy')}">
            <span class="deco-text-content">${escapeHtml(deco.text || '')}</span>
            <span class="deco-text-author">by ${escapeHtml(deco.author || '神秘醬')}</span>
          </div>
        `;
      }

      const authorPill =
        deco.type === 'sticker' && deco.author
          ? `<span class="deco-author-tag">by ${escapeHtml(deco.author)}</span>`
          : '';

      el.innerHTML = `
        <div class="deco-controls" data-no-drag="true">
          <button type="button" class="deco-ctrl-btn" data-act="rot-l" title="向左轉">↺</button>
          <button type="button" class="deco-ctrl-btn" data-act="rot-r" title="向右轉">↻</button>
          <button type="button" class="deco-ctrl-btn" data-act="scale-up" title="放大">＋</button>
          <button type="button" class="deco-ctrl-btn" data-act="scale-down" title="縮小">－</button>
          <button type="button" class="deco-ctrl-btn" data-act="front" title="移到最上層">⬆</button>
          <button type="button" class="deco-ctrl-btn btn-del" data-act="delete" title="刪除">🗑</button>
        </div>
        <div class="placed-deco-inner">
          ${contentHtml}
          ${authorPill}
        </div>
      `;

      // 操作按鈕事件
      el.querySelectorAll('.deco-ctrl-btn').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleDecoAction(deco.id, btn.dataset.act);
        });
      });

      // 拖曳事件（支援滑鼠＆手機觸控）
      bindDecoDrag(el, deco);

      layer.appendChild(el);
    });
  }

  function handleDecoAction(id, action) {
    const idx = state.decos.findIndex((d) => d.id === id);
    if (idx === -1) return;
    const deco = state.decos[idx];

    if (action === 'rot-l') {
      deco.rotate = (deco.rotate || 0) - 12;
      window.KawaiiSound.softPop();
    } else if (action === 'rot-r') {
      deco.rotate = (deco.rotate || 0) + 12;
      window.KawaiiSound.softPop();
    } else if (action === 'scale-up') {
      deco.scale = Math.min(2.1, Number(((deco.scale || 1) + 0.15).toFixed(2)));
      window.KawaiiSound.softPop();
    } else if (action === 'scale-down') {
      deco.scale = Math.max(0.5, Number(((deco.scale || 1) - 0.15).toFixed(2)));
      window.KawaiiSound.softPop();
    } else if (action === 'front') {
      const maxZ = state.decos.reduce((m, d) => Math.max(m, d.zIndex || 10), 10);
      deco.zIndex = maxZ + 1;
      window.KawaiiSound.pop();
    } else if (action === 'delete') {
      state.decos.splice(idx, 1);
      selectedDecoId = null;
      window.KawaiiSound.delete();
      showToast('🧹 已移除這張貼紙囉！');
      runCloudSync(() => window.KawaiiSync.deleteDeco(id));
      renderDecos();
      return;
    }

    runCloudSync(() => window.KawaiiSync.syncDeco(deco));
    renderDecos();
  }

  function bindDecoDrag(el, deco) {
    el.addEventListener('pointerdown', (e) => {
      if (stickersLocked) return;
      if (e.target.closest('[data-no-drag="true"]')) return;
      e.stopPropagation();

      if (selectedDecoId !== deco.id) {
        selectedDecoId = deco.id;
        // 即時更新選中樣式而不中斷這次拖曳
        document.querySelectorAll('.placed-deco.is-selected').forEach((n) => n.classList.remove('is-selected'));
        el.classList.add('is-selected');
      }

      const canvas = document.getElementById('page-canvas');
      const rect = canvas.getBoundingClientRect();
      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startXPx = (deco.x / 100) * rect.width;
      const startYPx = deco.y;
      let moved = false;

      el.setPointerCapture(e.pointerId);

      function onMove(ev) {
        const dx = ev.clientX - startClientX;
        const dy = ev.clientY - startClientY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
        const nextXPct = Math.max(0, Math.min(94, ((startXPx + dx) / rect.width) * 100));
        const nextYPx = Math.max(8, Math.round(startYPx + dy));
        deco.x = Number(nextXPct.toFixed(2));
        deco.y = nextYPx;
        el.style.left = `${deco.x}%`;
        el.style.top = `${deco.y}px`;
      }

      function onUp(ev) {
        el.releasePointerCapture(ev.pointerId);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        if (moved) {
          runCloudSync(() => window.KawaiiSync.syncDeco(deco));
        }
      }

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    });
  }

  function setDockOpen(isOpen) {
    const panel = document.getElementById('deco-dock-panel');
    const toggle = document.getElementById('btn-toggle-dock');
    if (isOpen) {
      panel.classList.remove('hidden');
      toggle.classList.add('hidden');
      toggle.setAttribute('aria-expanded', 'true');
    } else {
      panel.classList.add('hidden');
      toggle.classList.remove('hidden');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  function toggleStickersVisibility(force) {
    stickersVisible = typeof force === 'boolean' ? force : !stickersVisible;
    const btn = document.getElementById('btn-toggle-stickers');
    const label = document.getElementById('label-toggle-stickers');
    label.textContent = stickersVisible ? '貼紙顯示中' : '貼紙已隱藏';
    btn.classList.toggle('is-active', !stickersVisible);
    renderDecos();
  }

  function toggleStickersLock(force) {
    stickersLocked = typeof force === 'boolean' ? force : !stickersLocked;
    const btn = document.getElementById('btn-toggle-lock');
    const label = document.getElementById('label-toggle-lock');
    btn.firstChild.textContent = stickersLocked ? '🔒 ' : '🔓 ';
    label.textContent = stickersLocked ? '已鎖定貼紙' : '可拖曳';
    btn.classList.toggle('is-active', stickersLocked);
    if (stickersLocked) selectedDecoId = null;
    renderDecos();
  }

  // === 💌 複製專屬分享連結 ===
  async function copyShareLink() {
    const baseUrl = window.location.href.split('#')[0];
    const hasCloud = Boolean(window.KawaiiSync.getFirebaseUrl());
    let shareUrl = baseUrl;

    if (!hasCloud) {
      const encoded = await window.KawaiiSync.encodeStateToHash(state);
      shareUrl = `${baseUrl}#data=${encoded}`;
      try {
        window.history.replaceState(null, '', `#data=${encoded}`);
      } catch (_) {}
    }

    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        copied = true;
      } catch (_) {}
    }
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        copied = true;
      } catch (_) {}
      ta.remove();
    }

    window.KawaiiSound.sparkle();
    burstConfetti(window.innerWidth / 2, window.innerHeight / 2, ['💌', '💖', '🎀', '✨', '🍓']);
    showToast(
      copied
        ? hasCloud
          ? '☁️ 雲端即時同步網址已複製！直接貼給朋友就會自動同步囉 ♡'
          : '💌 專屬分享連結已複製！快貼到群組給其他 XX醬 吧～'
        : '💌 網址已準備好，直接複製瀏覽器網址列即可！'
    );
  }

  function renderAll() {
    renderPickers();
    renderIdentityUI();
    renderCalendar();
    renderDecos();
  }

  // === 🎀 綁定所有互動事件 ===
  function bindEvents() {
    // 名字即時變身「XX醬」預覽
    const nameInput = document.getElementById('name-input');
    const previewName = document.getElementById('chan-preview-name');
    nameInput.addEventListener('input', () => {
      const formatted = formatToChan(nameInput.value);
      previewName.textContent = formatted || '？？醬';
    });

    function joinAsChan(ev) {
      const chan = formatToChan(nameInput.value);
      if (!chan) {
        window.KawaiiSound.softPop();
        showToast('🍓 請先輸入你的名字再變身唷！');
        nameInput.focus();
        return;
      }
      currentUser = chan;
      state.participants[chan] = {
        name: chan,
        avatar: selectedAvatar,
        color: selectedColor,
      };
      try {
        localStorage.setItem('kawaii_current_user', chan);
      } catch (_) {}
      window.KawaiiSound.welcome();
      const rect = document.getElementById('btn-join').getBoundingClientRect();
      burstConfetti(rect.left + rect.width / 2, rect.top, ['💖', '🎀', '✨', selectedAvatar, '🍓']);
      showToast(`✨ 變身成功！歡迎「${chan}」加入二月約會大作戰！✨`);
      runCloudSync(() => window.KawaiiSync.syncParticipant(state.participants[chan]));
      renderIdentityUI();
      renderCalendar();
    }

    document.getElementById('btn-join').addEventListener('click', joinAsChan);
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') joinAsChan(e);
    });

    // 切換使用者 / 改名字
    document.getElementById('btn-switch-user').addEventListener('click', () => {
      window.KawaiiSound.softPop();
      currentUser = null;
      nameInput.value = '';
      previewName.textContent = '？？醬';
      renderIdentityUI();
      renderCalendar();
      nameInput.focus();
    });

    // 切換年份（固定 2 月）
    document.getElementById('btn-prev-year').addEventListener('click', () => {
      state.year = Math.max(2025, state.year - 1);
      window.KawaiiSound.softPop();
      runCloudSync(() => window.KawaiiSync.syncYear(state.year));
      renderIdentityUI();
      renderCalendar();
    });
    document.getElementById('btn-next-year').addEventListener('click', () => {
      state.year = Math.min(2035, state.year + 1);
      window.KawaiiSound.softPop();
      runCloudSync(() => window.KawaiiSync.syncYear(state.year));
      renderIdentityUI();
      renderCalendar();
    });

    // 一鍵全選週末
    document.getElementById('btn-select-weekends').addEventListener('click', (e) => {
      if (!currentUser) {
        showToast('🎀 請先輸入名字變身「XX醬」再全選週末唷！');
        document.getElementById('name-input').focus();
        return;
      }
      const daysCount = getDaysInFeb(state.year);
      const batch = [];
      for (let d = 1; d <= daysCount; d++) {
        const wd = new Date(state.year, 1, d).getDay();
        if (wd === 0 || wd === 6) {
          const key = getDateKey(state.year, d);
          if (!state.votes[key]) state.votes[key] = {};
          state.votes[key][currentUser] = 'yes';
          batch.push([key, currentUser, 'yes']);
        }
      }
      window.KawaiiSound.sparkle();
      burstConfetti(e.clientX, e.clientY, ['🎀', '💖', '🍓', '✨']);
      showToast(`🎀 已幫「${currentUser}」一鍵勾選 2 月所有週末囉！`);
      runCloudSync(() => window.KawaiiSync.syncManyVotes(batch));
      renderIdentityUI();
      renderCalendar();
    });

    // 清除我的日期
    document.getElementById('btn-clear-mine').addEventListener('click', () => {
      if (!currentUser) {
        showToast('🍓 還沒有登入 XX醬 唷！');
        return;
      }
      const prefix = `${state.year}-02-`;
      const batch = [];
      Object.keys(state.votes).forEach((dk) => {
        if (dk.startsWith(prefix) && state.votes[dk][currentUser]) {
          delete state.votes[dk][currentUser];
          batch.push([dk, currentUser, null]);
          if (Object.keys(state.votes[dk]).length === 0) delete state.votes[dk];
        }
      });
      window.KawaiiSound.delete();
      showToast(`🧹 已清除「${currentUser}」在 ${state.year}年2月 的選擇！`);
      runCloudSync(() => window.KawaiiSync.syncManyVotes(batch));
      renderIdentityUI();
      renderCalendar();
    });

    // 分享連結按鈕
    document.getElementById('btn-copy-share-link').addEventListener('click', copyShareLink);

    document.getElementById('btn-open-deco-from-share').addEventListener('click', () => {
      window.KawaiiSound.pop();
      setDockOpen(true);
    });

    // 頂部快速按鈕
    document.getElementById('btn-toggle-stickers').addEventListener('click', () => {
      window.KawaiiSound.softPop();
      toggleStickersVisibility();
    });

    document.getElementById('btn-toggle-lock').addEventListener('click', () => {
      window.KawaiiSound.softPop();
      toggleStickersLock();
    });

    const sparkleBtn = document.getElementById('btn-toggle-sparkles');
    sparkleBtn.classList.add('is-active');
    sparkleBtn.addEventListener('click', () => {
      sparklesEnabled = !sparklesEnabled;
      sparkleBtn.classList.toggle('is-active', sparklesEnabled);
      window.KawaiiSound.softPop();
      showToast(sparklesEnabled ? '✨ 滑鼠愛心特效已開啟！' : '✨ 滑鼠愛心特效已關閉');
    });

    const soundBtn = document.getElementById('btn-toggle-sound');
    const soundLabel = document.getElementById('label-toggle-sound');
    function syncSoundBtn() {
      const on = window.KawaiiSound.isEnabled();
      soundBtn.firstChild.textContent = on ? '🔊 ' : '🔇 ';
      soundLabel.textContent = on ? '音效開' : '靜音中';
      soundBtn.classList.toggle('is-active', on);
    }
    syncSoundBtn();
    soundBtn.addEventListener('click', () => {
      window.KawaiiSound.toggle();
      syncSoundBtn();
    });

    // 貼紙百寶箱開關與分頁
    document.getElementById('btn-toggle-dock').addEventListener('click', () => {
      window.KawaiiSound.pop();
      setDockOpen(true);
    });
    document.getElementById('btn-close-dock').addEventListener('click', () => {
      window.KawaiiSound.softPop();
      setDockOpen(false);
    });

    document.querySelectorAll('.dock-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        window.KawaiiSound.softPop();
        document.querySelectorAll('.dock-tab').forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        const target = tab.dataset.tab;
        document.getElementById('dock-tab-stickers').classList.toggle('hidden', target !== 'stickers');
        document.getElementById('dock-tab-text').classList.toggle('hidden', target !== 'text');
        document.getElementById('dock-tab-manage').classList.toggle('hidden', target !== 'manage');
      });
    });

    // 貼紙分類篩選
    document.querySelectorAll('#sticker-cat-pills .cat-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        window.KawaiiSound.softPop();
        document.querySelectorAll('#sticker-cat-pills .cat-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        activeStickerCategory = pill.dataset.cat;
        renderStickerCatalog();
      });
    });

    // 可愛文字製作器
    document.getElementById('cute-note-input').addEventListener('input', updateNotePreview);

    document.querySelectorAll('#font-picker .style-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.KawaiiSound.softPop();
        document.querySelectorAll('#font-picker .style-chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeNoteFont = btn.dataset.font;
        updateNotePreview();
      });
    });

    document.querySelectorAll('#note-style-picker .style-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.KawaiiSound.softPop();
        document.querySelectorAll('#note-style-picker .style-chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeNoteStyle = btn.dataset.style;
        updateNotePreview();
      });
    });

    document.getElementById('btn-place-cute-text').addEventListener('click', () => {
      const input = document.getElementById('cute-note-input');
      const text = input.value.trim();
      if (!text) {
        window.KawaiiSound.softPop();
        showToast('💌 先輸入一句可愛的話再貼上去唷！');
        input.focus();
        return;
      }
      window.KawaiiSound.pop();
      startPlacementMode({
        type: 'text',
        text,
        font: activeNoteFont,
        style: activeNoteStyle,
      });
      input.value = '';
      updateNotePreview();
    });

    // 管理貼紙按鈕
    document.getElementById('btn-restore-starters').addEventListener('click', () => {
      const existingIds = new Set(state.decos.map((d) => d.id));
      const added = [];
      cloneStarterDecos().forEach((d) => {
        if (!existingIds.has(d.id)) {
          state.decos.push(d);
          added.push(d);
        }
      });
      window.KawaiiSound.sparkle();
      runCloudSync(async () => {
        for (const d of added) await window.KawaiiSync.syncDeco(d);
        return true;
      });
      renderDecos();
      showToast('🍓 兔兔店長的預設可愛貼紙回來囉！');
    });

    document.getElementById('btn-clear-all-decos').addEventListener('click', () => {
      if (state.decos.length === 0) return;
      state.decos = [];
      selectedDecoId = null;
      window.KawaiiSound.delete();
      runCloudSync(() => window.KawaiiSync.replaceAllDecos([]));
      renderDecos();
      showToast('🧹 已清空網站上的所有貼紙與留言！');
    });

    // 貼上模式覆蓋層事件
    const overlay = document.getElementById('placement-overlay');
    const ghost = document.getElementById('placement-ghost');
    overlay.addEventListener('pointermove', (e) => {
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
    });
    overlay.addEventListener('click', (e) => {
      if (e.target.closest('.placement-banner')) return;
      placePendingAt(e.clientX, e.clientY);
    });
    document.getElementById('btn-cancel-placement').addEventListener('click', (e) => {
      e.stopPropagation();
      window.KawaiiSound.softPop();
      cancelPlacementMode();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && placementPending) cancelPlacementMode();
    });

    // 點擊頁面空白處取消選取貼紙
    document.addEventListener('pointerdown', (e) => {
      if (!selectedDecoId) return;
      if (!e.target.closest('.placed-deco')) {
        selectedDecoId = null;
        document.querySelectorAll('.placed-deco.is-selected').forEach((n) => n.classList.remove('is-selected'));
      }
    });

    // 雲端同步 Modal
    const cloudModal = document.getElementById('cloud-modal');
    const fbInput = document.getElementById('firebase-url-input');
    document.getElementById('btn-cloud-settings').addEventListener('click', () => {
      window.KawaiiSound.softPop();
      fbInput.value = window.KawaiiSync.getFirebaseUrl();
      cloudModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-cloud-modal').addEventListener('click', () => {
      cloudModal.classList.add('hidden');
    });
    cloudModal.addEventListener('click', (e) => {
      if (e.target === cloudModal) cloudModal.classList.add('hidden');
    });
    document.getElementById('btn-save-firebase').addEventListener('click', async () => {
      const url = window.KawaiiSync.setFirebaseUrl(fbInput.value);
      cloudModal.classList.add('hidden');
      if (!url) {
        updateSyncStatusUI();
        showToast('💌 已切回分享連結模式！');
        return;
      }
      showToast('☁️ 正在連線到 Firebase 雲端...');
      const remote = await window.KawaiiSync.fetchCloudState();
      if (remote) {
        normalizeState(remote);
        window.KawaiiSync.saveLocalState(state);
        renderAll();
      } else {
        await window.KawaiiSync.pushCloudState(state);
      }
      updateSyncStatusUI('cloud-ok');
      startCloudLiveSync();
      window.KawaiiSound.sparkle();
      showToast('☁️ 雲端即時同步設定成功！大家現在會自動同步囉 ♡');
    });
    document.getElementById('btn-clear-firebase').addEventListener('click', () => {
      window.KawaiiSync.setFirebaseUrl('');
      window.KawaiiSync.stopCloudSubscription();
      if (cloudPollTimer) clearInterval(cloudPollTimer);
      cloudModal.classList.add('hidden');
      updateSyncStatusUI();
      showToast('💌 已切回「複製分享連結」模式！');
    });
  }

  // === 🚀 啟動初始化 ===
  async function init() {
    // 套用設定檔標題
    if (window.KAWAII_CONFIG) {
      if (window.KAWAII_CONFIG.siteTitle) {
        const titleEl = document.querySelector('#site-title .title-gradient');
        if (titleEl) titleEl.textContent = window.KAWAII_CONFIG.siteTitle;
        document.title = `🎀 ${window.KAWAII_CONFIG.siteTitle} ♡ Kawaii Meetup 🍓`;
      }
      if (window.KAWAII_CONFIG.siteSubtitle) {
        const subEl = document.getElementById('site-subtitle');
        if (subEl) subEl.textContent = window.KAWAII_CONFIG.siteSubtitle;
      }
    }

    initFloatingBackground();
    initCursorSparkles();
    renderStickerCatalog();
    bindEvents();

    // 載入資料優先順序：1. Firebase 雲端 -> 2. URL 分享連結 #data=... -> 3. localStorage
    let loaded = false;
    if (window.KawaiiSync.getFirebaseUrl()) {
      const remote = await window.KawaiiSync.fetchCloudState();
      if (remote) {
        normalizeState(remote);
        loaded = true;
        updateSyncStatusUI('cloud-ok');
      } else {
        // 全新雲端房間：自動播種預設年份與兔兔店長貼紙
        const seeded = await window.KawaiiSync.pushCloudState(state);
        if (seeded) updateSyncStatusUI('cloud-ok');
        else updateSyncStatusUI();
      }
      startCloudLiveSync();
    } else {
      updateSyncStatusUI();
    }

    if (!loaded) {
      const hashPayload = window.KawaiiSync.extractHashData();
      if (hashPayload) {
        const fromHash = await window.KawaiiSync.decodeStateFromHash(hashPayload);
        if (fromHash) {
          normalizeState(fromHash);
          window.KawaiiSync.saveLocalState(state);
          loaded = true;
          setTimeout(() => showToast('💌 已載入朋友分享的 2 月約會進度與可愛貼紙囉！'), 400);
        }
      }
    }

    if (!loaded) {
      const local = window.KawaiiSync.loadLocalState();
      if (local) {
        normalizeState(local);
      }
    }

    // 嘗試恢復上次登入的 XX醬 身分
    try {
      const savedUser = localStorage.getItem('kawaii_current_user');
      if (savedUser && state.participants[savedUser]) {
        currentUser = savedUser;
        selectedAvatar = state.participants[savedUser].avatar;
        selectedColor = state.participants[savedUser].color;
      }
    } catch (_) {}

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
