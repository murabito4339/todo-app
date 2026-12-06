/* main.js : アプリ起動・日付変更の検知・Service Worker 登録（必ず最後に読み込む） */

async function initApp() {
  loadState();
  applyTheme();
  requestPersistentStorage();
  initStaticIcons();
  updateHeaderStats();
  lastRenderedDate = getTodayStr();
  selectedContribDate = lastRenderedDate;

  const cachedMd = localStorage.getItem(MD_CACHE_KEY);
  if (cachedMd) {
    currentMdText = cachedMd;
    render();
    checkExternalMdUpdate(true);
  } else {
    await fetchExternalMd();
  }
  checkPendingNotices();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const today = getTodayStr();
  if (lastRenderedDate && today !== lastRenderedDate) {
    lastRenderedDate = today;
    selectedContribDate = today;
    todayPickerSelection = null;
    loadState();
    updateHeaderStats();
    render();
    checkPendingNotices();
  } else if (!state.isCustomMd) {
    checkExternalMdUpdate(true);
  }
});

initApp();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
