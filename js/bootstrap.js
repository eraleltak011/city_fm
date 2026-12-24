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
    app.startCruise();
    if (screen) {
      screen.classList.add('boot-exiting');
      screen.setAttribute('aria-hidden', 'true');
      setTimeout(() => { screen.hidden = true; }, 300);
    }
    return true;
  } catch (error) {
    console.error('Initial scene loading failed:', error);
    // WebGL が使えない端末では、何度読み直しても始まらない。理由を先に伝える
    stage(progress ? progress.value : 0, /webgl/i.test(error?.message || '')
      ? 'このブラウザでは3Dの景色を表示できません。別のブラウザで開くか、グラフィックの設定を確かめてください。'
      : '準備を完了できませんでした。再読み込みしてください。');
    document.body.setAttribute('aria-busy', 'false');
    if (retry) {
      retry.hidden = false;
      retry.addEventListener('click', () => window.location.reload(), { once: true });
      retry.focus();
    }
    return false;
  }
}
