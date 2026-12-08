// 🍓 二月約會大作戰 — 網站設定檔 🎀
// 修改這裡可以自訂標題、預設年份，或貼上免費的 Firebase Realtime Database 網址開啟即時多人同步！

window.KAWAII_CONFIG = {
  // 預設顯示的年份（固定顯示 2 月份；網站上也可以自由切換年份）
  defaultYear: 2027,

  // 網站主標題與副標題
  siteTitle: '二月約會大作戰',
  siteSubtitle: '快來選 2 月哪幾天見面吧！還可以在網站到處貼貼紙跟留可愛小紙條唷 ♡',

  // 【選填】想要大家不用傳連結就自動即時同步嗎？
  // 到 Firebase 建立免費 Realtime Database 後，把網址貼在下方引號裡即可（結尾不要加斜線）
  // 例如：'https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app'
  // 留空則使用「一鍵複製分享連結」＋瀏覽器自動儲存模式（免任何設定即可使用！）
  firebaseDbUrl: '',

  // 若使用 Firebase，資料會存在這個房間路徑下（改名字可以開新房間）
  roomId: 'feb-kawaii-meetup-v1',
};
