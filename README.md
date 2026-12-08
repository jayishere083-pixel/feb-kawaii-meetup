# 🎀 二月約會大作戰 ♡ Feb Kawaii Meetup 🍓

一個**極致卡哇伊、粉紅草莓牛奶風格**的 2 月朋友聚會約時間網站！專為 **GitHub Pages** 打造，免編譯、免建置工具，上傳到 GitHub 就能馬上開站使用 ✨

## ✨ 超可愛特色功能

1. **💖 大家的名字通通自動變身「XX醬」**
   - 輸入任何名字（例如 `小明`、`Amy`、`小花`），系統會自動顯示為 `小明醬`、`Amy醬`、`小花醬`（若原本結尾已是 `醬`，會貼心避免變成 `XX醬醬`）。
   - 還可以挑選專屬可愛頭像（🐰🐱🐻🍓🎀🧁🦄🐼🍑🌸🍒🧸）與夢幻馬卡龍底色！
   - 選日期時、月曆上、好友名單、人氣排行榜以及貼紙留言上，通通都會用可愛的 **`XX醬`** 呈現！

2. **🗓️ 2 月份聚會日期投票月曆 + 👑 人氣排行榜**
   - 點 1 下：`💖 可以去！`、點 2 下：`💭 可能可以`、點 3 下：`🧹 取消選擇`。
   - 支援「🎀 一鍵全選週末」與切換年份（預設 2027 年 2 月）。
   - 自動統計呼聲最高的聚會日期，戴上王冠 👑 並列出當天所有可以出席的 `XX醬`！

3. **🍓 全站自由貼貼紙、貼圖＆超可愛字體留言！**
   - 點擊畫面下方浮動的 **「🎀 貼紙＆可愛字百寶箱」**，就能在**網站任何地方**貼上：
     - **22 款原創粉嫩 SVG 貼紙＆拍貼機字貼圖**（草莓兔兔、櫻花貓咪、奶茶小熊、草莓鮮奶油蛋糕、珍珠奶茶、焦糖布丁君、粉紅蝴蝶結、魔法少女魔杖、「約起來♡」、「超可愛✨」、「貼貼♡」…）。
     - **5 種超可愛字體 × 6 種夢幻樣式的自訂文字貼紙**（泡泡圓體、手寫萌體、魔法少女、棉花糖體、復古點陣；搭配蕾絲粉卡、雲朵泡泡、彩虹閃亮字、草莓便條、緞帶標籤、拍貼霓虹字）。
   - 貼上去後，可隨時**拖曳移動、旋轉 ↺↻、放大縮小 ＋－、調整圖層前後 ⬆、刪除 🗑**。
   - 頂部快捷列還能隨時**一鍵顯示/隱藏貼紙**、**鎖定貼紙避免選日期誤觸**、開關**滑鼠愛心特效**與**可愛音效**！

4. **💌 免後端一鍵分享連結（＆選配免費即時同步）**
   - **預設模式（免任何設定）**：按下 **「💌 複製專屬分享連結」**，就會把所有投票、XX醬名單、全站貼紙＆可愛文字壓縮進網址列，傳到 LINE 群組讓朋友接力填寫！
   - **進階即時同步模式（選配）**：支援免費的 Firebase Realtime Database，只要把資料庫網址貼進網站的「☁️ 即時同步設定」或寫進 `config.js`，所有朋友打開同一個網址就會自動即時同步！

---

## 🚀 如何 3 步驟免費架設到 GitHub Pages

1. **建立 GitHub Repository**
   - 到 [GitHub](https://github.com/new) 建立一個新的公開儲存庫（例如命名為 `feb-kawaii-meetup`）。
2. **上傳本資料夾內的所有檔案**
   - 可以直接在 GitHub 網頁點選 **Add file → Upload files**，把這個資料夾內所有檔案（`index.html`, `styles.css`, `app.js`, `stickers.js`, `sound.js`, `sync.js`, `config.js`, `.nojekyll`, `README.md`）整批拖進去並 Commit。
   - 或用指令推送：
     ```bash
     git init
     git add .
     git commit -m "🎀 Init Feb Kawaii Meetup"
     git branch -M main
     git remote add origin https://github.com/你的帳號/feb-kawaii-meetup.git
     git push -u origin main
     ```
3. **開啟 GitHub Pages**
   - 進入儲存庫的 **Settings → Pages**
   - 在 **Build and deployment → Source** 選擇 **Deploy from a branch**
   - Branch 選擇 **`main`**、資料夾選擇 **`/ (root)`**，按下 **Save**！
   - 等待約 1 分鐘，你的專屬超可愛網站網址 `https://你的帳號.github.io/feb-kawaii-meetup/` 就上線囉 🍓

---

## ☁️ 選配：開啟多人自動即時同步（Firebase 免費版）

如果希望朋友打開同一個網址就直接即時看到彼此的投票和貼紙（不需要互相傳更新後的連結）：

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立免費專案。
2. 左側選單選擇 **Build → Realtime Database → Create Database**（測試期間可先以 test mode 啟用讀寫規則）。
3. 複製資料庫網址（長得像 `https://xxxx-default-rtdb.asia-southeast1.firebasedatabase.app`）。
4. 打開 `config.js`，把網址貼到 `firebaseDbUrl: '你的網址'`，推送回 GitHub 就完成囉！
