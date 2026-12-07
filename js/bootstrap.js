// Three.jsと街の生成を始める前に、独立したロード画面を一度描画する。
const nextPaint = () => new Promise(resolve => {
  requestAnimationFrame(() => requestAnimationFrame(resolve));
});
let started = false;

export async function boot({ loadApp = () => import('./main.js'), paint = nextPaint } = {}) {
  if (started) return;
  started = true;
  const screen = document.getElementById('boot-screen');
  const status = document.getElementById('boot-status');
  const progress = document.getElementById('boot-progress');
  const retry = document.getElementById('boot-retry');
  const start = document.getElementById('start-btn');
  const stage = (value, message) => {
    if (progress) progress.value = value;
    if (status) status.textContent = message;
  };
  try {
    stage(1, '街のモデルを準備しています…');
    await paint();
    const app = await loadApp();
    stage(2, '夜景と映り込みを整えています…');
    await paint();
    await app.startRendering();
    stage(3, '出発の準備ができました');
    await paint();
    document.body.setAttribute('aria-busy', 'false');
    if (start) {
      start.disabled = false;
      start.removeAttribute('aria-disabled');
      // タイトルからの出発時は、ロード完了後に既存の開始処理へ進む。
      const area = new URLSearchParams(window.location.search).get('area');
      if (['odaiba', 'shinjuku', 'atami', 'sapporo'].includes(area)) start.click();
    }
    if (screen) {
      screen.classList.add('boot-exiting');
      screen.setAttribute('aria-hidden', 'true');
      setTimeout(() => { screen.hidden = true; }, 300);
    }
    return true;
  } catch (error) {
    console.error('Initial scene loading failed:', error);
    stage(progress ? progress.value : 0, '準備を完了できませんでした。再読み込みしてください。');
    document.body.setAttribute('aria-busy', 'false');
    if (retry) {
      retry.hidden = false;
      retry.addEventListener('click', () => window.location.reload(), { once: true });
      retry.focus();
    }
    return false;
  }
}
