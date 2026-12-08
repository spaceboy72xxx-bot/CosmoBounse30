import { requestExpandedMode } from '@devvit/web/client';

const playBtn = document.getElementById('playBtn');
playBtn?.addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

async function loadPreview() {
  try {
    const r = await fetch('/api/cosmo/state');
    if (!r.ok) return;
    const d = await r.json();
    const userEl = document.getElementById('userLine');
    if (userEl) userEl.textContent = `Welcome, u/${d.username} • 🔥 ${d.streak}d Streak`;
    const raidEl = document.getElementById('raidStat');
    if (raidEl) raidEl.textContent = `👾 ${d.raidTotal} Aliens Defeated Today`;
    const lbEl = document.getElementById('lbList');
    if (lbEl && Array.isArray(d.leaderboard)) {
      lbEl.innerHTML = d.leaderboard.length
        ? d.leaderboard.slice(0, 3).map((x: any, i: number) =>
            `<div>#${i + 1} u/${x.member} — <b>${Number(x.score).toLocaleString()}</b></div>`
          ).join('')
        : '<div>Be the first to set a Daily High Score today!</div>';
    }
  } catch {}
}
loadPreview();
