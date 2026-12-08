// @ts-nocheck
(window as any).CosmoBridge = {
  async getState() {
    const r = await fetch('/api/cosmo/state');
    if (!r.ok) throw new Error('state failed');
    return r.json();
  },
  async saveScore(payload: { score: number; level: number; won: boolean; aliensKilled: number }) {
    const r = await fetch('/api/cosmo/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) throw new Error('save failed');
    return r.json();
  },
  async shareScore(text: string) {
    const r = await fetch('/api/cosmo/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    return r.json();
  }
};


    const LW = 360, LH = 430, PADDLE_Y = LH - 30, PADDLE_H = 13, BASE_PADDLE_W = 86, BALL_R = 7.5, BASE_SPEED = 230, TOTAL_LEVELS = 30;
    const WORLDS = [
      { name: "Nebula Prime", bossName: "ZORGON EYE", sky: ["#090418", "#190e3d", "#09182c"], nebula: ["rgba(168,85,247,0.26)", "rgba(34,211,238,0.18)"], mountainFar: "#101638", mountainNear: "#080d22", accent: "#22d3ee", sporeColor: "#34d399", sporeMode: "rise" },
      { name: "Magma Moon", bossName: "PYRO-KRAKEN", sky: ["#170408", "#3b0a18", "#451a03"], nebula: ["rgba(239,68,68,0.26)", "rgba(245,158,11,0.2)"], mountainFar: "#2b0c12", mountainNear: "#140609", accent: "#fb923c", sporeColor: "#fbbf24", sporeMode: "rise" },
      { name: "Cryo Glacier", bossName: "CRYO-SENTINEL", sky: ["#04101e", "#0c2847", "#164e63"], nebula: ["rgba(56,189,248,0.25)", "rgba(165,243,252,0.16)"], mountainFar: "#0d2b45", mountainNear: "#061526", accent: "#7dd3fc", sporeColor: "#e0f2fe", sporeMode: "fall" },
      { name: "Bio-Toxic Jungle", bossName: "SPORE-QUEEN", sky: ["#04140c", "#0b2e1b", "#14532d"], nebula: ["rgba(16,185,129,0.25)", "rgba(163,230,53,0.18)"], mountainFar: "#0a291a", mountainNear: "#05140c", accent: "#a3e635", sporeColor: "#bef264", sporeMode: "rise" },
      { name: "Cyber Citadel", bossName: "MECHA-OVERLORD", sky: ["#050816", "#11183b", "#1e1b4b"], nebula: ["rgba(59,130,246,0.24)", "rgba(236,72,153,0.2)"], mountainFar: "#10193d", mountainNear: "#070b1f", accent: "#f472b6", sporeColor: "#38bdf8", sporeMode: "fall" },
      { name: "Omega Singularity", bossName: "OMEGA VOID-KING", sky: ["#080312", "#240b36", "#0f0720"], nebula: ["rgba(251,191,36,0.22)", "rgba(168,85,247,0.25)"], mountainFar: "#1f0e38", mountainNear: "#0c041a", accent: "#fbbf24", sporeColor: "#fde68a", sporeMode: "rise" }
    ];
    function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function mulberry32(a) { return function () { let t = (a += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const todayKey = () => new Date().toISOString().slice(0, 10);
    let audioCtx = null, muted = false;
    function beep(freq, dur = 0.06, type = "sine", vol = 0.08) {
      if (muted) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === "suspended") audioCtx.resume();
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
        g.gain.setValueAtTime(vol, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
      } catch {}
    }
    const SAVE_KEY = "cosmobounce30_v1";
    let netState = { username: "Redditor", dailyBest: 0, streak: 0, unlockedLevel: 1, raidTotal: 0 };
    const getSave = () => { try { return { ...netState, ...(JSON.parse(localStorage.getItem(SAVE_KEY)) || {}) }; } catch { return { ...netState }; } };
    const setSave = (d) => { netState = { ...netState, ...d }; try { localStorage.setItem(SAVE_KEY, JSON.stringify(netState)); } catch {} };
    const arenaWrap = document.getElementById("arenaWrap"), canvas = document.getElementById("gameCanvas"), ctx = canvas.getContext("2d");
    const launchHint = document.getElementById("launchHint"), bossBanner = document.getElementById("bossBanner"), slidePad = document.getElementById("slidePad"), slideKnob = document.getElementById("slideKnob");
    const worldLabelEl = document.getElementById("worldLabel"), scoreValEl = document.getElementById("scoreVal"), levelValEl = document.getElementById("levelVal"), livesValEl = document.getElementById("livesVal");
    const streakValEl = document.getElementById("streakVal"), barTitleEl = document.getElementById("barTitle"), topBarFillEl = document.getElementById("topBarFill"), bestTextEl = document.getElementById("bestText");
    const modalBgEl = document.getElementById("modalBg"), levelsModalEl = document.getElementById("levelsModal");
    const bgCanvas = document.createElement("canvas"); bgCanvas.width = LW * 2; bgCanvas.height = LH * 2; const bctx = bgCanvas.getContext("2d");
    let renderedWorldIdx = -1;
    function buildWorldBackground(worldIdx) {
      if (renderedWorldIdx === worldIdx) return;
      renderedWorldIdx = worldIdx;
      const w = WORLDS[worldIdx]; bctx.setTransform(2, 0, 0, 2, 0, 0);
      const sky = bctx.createLinearGradient(0, 0, 0, LH); sky.addColorStop(0, w.sky[0]); sky.addColorStop(0.55, w.sky[1]); sky.addColorStop(1, w.sky[2]);
      bctx.fillStyle = sky; bctx.fillRect(0, 0, LW, LH);
      const n1 = bctx.createRadialGradient(80, 110, 10, 80, 110, 160); n1.addColorStop(0, w.nebula[0]); n1.addColorStop(1, "transparent"); bctx.fillStyle = n1; bctx.fillRect(0, 0, LW, LH);
      const n2 = bctx.createRadialGradient(280, 210, 10, 280, 210, 150); n2.addColorStop(0, w.nebula[1]); n2.addColorStop(1, "transparent"); bctx.fillStyle = n2; bctx.fillRect(0, 0, LW, LH);
      if (worldIdx === 0) {
        bctx.fillStyle = "#10b981"; bctx.beginPath(); bctx.arc(58, 76, 20, 0, Math.PI * 2); bctx.fill();
        bctx.fillStyle = "rgba(0,0,0,0.28)"; bctx.beginPath(); bctx.arc(52, 72, 4, 0, Math.PI * 2); bctx.fill(); bctx.beginPath(); bctx.arc(65, 81, 3, 0, Math.PI * 2); bctx.fill();
        bctx.strokeStyle = "rgba(103,232,249,0.35)"; bctx.lineWidth = 6; bctx.beginPath(); bctx.ellipse(280, 100, 70, 17, -0.35, Math.PI, Math.PI * 2); bctx.stroke();
        const pg = bctx.createRadialGradient(266, 86, 5, 280, 100, 40); pg.addColorStop(0, "#f0abfc"); pg.addColorStop(0.5, "#7e22ce"); pg.addColorStop(1, "#1e1b4b");
        bctx.fillStyle = pg; bctx.beginPath(); bctx.arc(280, 100, 40, 0, Math.PI * 2); bctx.fill();
        bctx.strokeStyle = "rgba(34,211,238,0.55)"; bctx.lineWidth = 6; bctx.beginPath(); bctx.ellipse(280, 100, 70, 17, -0.35, 0, Math.PI); bctx.stroke();
      } else if (worldIdx === 1) {
        const pg = bctx.createRadialGradient(260, 95, 8, 275, 110, 48); pg.addColorStop(0, "#fde047"); pg.addColorStop(0.45, "#ea580c"); pg.addColorStop(1, "#450a0a");
        bctx.fillStyle = pg; bctx.beginPath(); bctx.arc(275, 110, 46, 0, Math.PI * 2); bctx.fill();
        bctx.strokeStyle = "#fef08a"; bctx.lineWidth = 2; bctx.beginPath(); bctx.moveTo(250, 95); bctx.lineTo(275, 112); bctx.lineTo(298, 98); bctx.stroke();
      } else if (worldIdx === 2) {
        const aur = bctx.createLinearGradient(0, 40, LW, 160); aur.addColorStop(0, "rgba(52,211,153,0.05)"); aur.addColorStop(0.5, "rgba(56,189,248,0.22)"); aur.addColorStop(1, "rgba(168,85,247,0.08)");
        bctx.fillStyle = aur; bctx.beginPath(); bctx.moveTo(0, 90); bctx.quadraticCurveTo(180, 30, LW, 110); bctx.lineTo(LW, 155); bctx.quadraticCurveTo(180, 85, 0, 140); bctx.closePath(); bctx.fill();
        const pg = bctx.createRadialGradient(75, 95, 5, 85, 105, 38); pg.addColorStop(0, "#e0f2fe"); pg.addColorStop(0.5, "#0284c7"); pg.addColorStop(1, "#082f49");
        bctx.fillStyle = pg; bctx.beginPath(); bctx.arc(85, 105, 38, 0, Math.PI * 2); bctx.fill();
      } else if (worldIdx === 3) {
        const m1 = bctx.createRadialGradient(270, 95, 6, 280, 105, 42); m1.addColorStop(0, "#d9f99d"); m1.addColorStop(0.55, "#16a34a"); m1.addColorStop(1, "#052e16");
        bctx.fillStyle = m1; bctx.beginPath(); bctx.arc(280, 105, 42, 0, Math.PI * 2); bctx.fill();
        bctx.fillStyle = "#4ade80"; bctx.beginPath(); bctx.arc(70, 85, 16, 0, Math.PI * 2); bctx.fill();
      } else if (worldIdx === 4) {
        const sun = bctx.createLinearGradient(180, 50, 180, 140); sun.addColorStop(0, "#f472b6"); sun.addColorStop(1, "#6366f1");
        bctx.fillStyle = sun; bctx.beginPath(); bctx.arc(180, 105, 46, 0, Math.PI * 2); bctx.fill();
        bctx.fillStyle = w.sky[1]; for (let y = 85; y < 145; y += 11) bctx.fillRect(125, y, 110, 4);
      } else {
        bctx.strokeStyle = "rgba(251,191,36,0.55)"; bctx.lineWidth = 10; bctx.beginPath(); bctx.ellipse(180, 115, 95, 22, -0.2, 0, Math.PI * 2); bctx.stroke();
        bctx.strokeStyle = "rgba(168,85,247,0.5)"; bctx.lineWidth = 4; bctx.beginPath(); bctx.ellipse(180, 115, 72, 16, -0.2, 0, Math.PI * 2); bctx.stroke();
        bctx.fillStyle = "#000000"; bctx.beginPath(); bctx.arc(180, 115, 34, 0, Math.PI * 2); bctx.fill(); bctx.strokeStyle = "#fde68a"; bctx.lineWidth = 2; bctx.stroke();
      }
      bctx.fillStyle = w.mountainFar; bctx.beginPath(); bctx.moveTo(0, LH); bctx.lineTo(0, 324); bctx.lineTo(48, 286); bctx.lineTo(98, 315); bctx.lineTo(148, 270); bctx.lineTo(202, 312); bctx.lineTo(256, 278); bctx.lineTo(312, 308); bctx.lineTo(LW, 276); bctx.lineTo(LW, LH); bctx.closePath(); bctx.fill();
      bctx.fillStyle = w.mountainNear; bctx.beginPath(); bctx.moveTo(0, LH); bctx.lineTo(0, 360); bctx.lineTo(42, 342); bctx.lineTo(88, 368); bctx.lineTo(142, 352); bctx.lineTo(195, 374); bctx.lineTo(248, 346); bctx.lineTo(306, 370); bctx.lineTo(LW, 354); bctx.lineTo(LW, LH); bctx.closePath(); bctx.fill();
      bctx.save(); bctx.fillStyle = w.accent; bctx.globalAlpha = 0.72;
      if (worldIdx === 4) { bctx.fillRect(26, 330, 12, 36); bctx.fillRect(318, 326, 14, 42); }
      else { [[28, 356, 22], [112, 364, 15], [248, 352, 21], [336, 362, 18]].forEach(([cx, cy, h]) => { bctx.beginPath(); bctx.moveTo(cx, cy - h); bctx.lineTo(cx + 5, cy - h * 0.3); bctx.lineTo(cx + 3, cy); bctx.lineTo(cx - 3, cy); bctx.lineTo(cx - 5, cy - h * 0.3); bctx.closePath(); bctx.fill(); }); }
      bctx.restore();
    }
    const bgStars = Array.from({ length: 28 }, (_, i) => ({ x: (i * 53 + 17) % LW, y: (i * 89 + 11) % 270, r: (i % 3 === 0) ? 1.6 : 1, phase: i * 0.7 }));
    const spores = Array.from({ length: 16 }, (_, i) => ({ x: (i * 27 + 10) % LW, y: 40 + ((i * 41) % 360), vy: 10 + (i % 4) * 4, phase: i * 0.9, r: 1.4 + (i % 2) * 0.8 }));
    let isPractice = false, level = 1, rand = null, paddle = { x: (LW - BASE_PADDLE_W) / 2, w: BASE_PADDLE_W };
    let wideTimer = 0, shrinkTimer = 0, fireTimer = 0, balls = [], aliens = [], boss = null, bossBolts = [], powerups = [], particles = [], popups = [];
    let score = 0, lives = 3, airCombo = 0, maxCombo = 1, stageKilled = 0, waitingLaunch = true, stageEnded = false, lastTime = performance.now();
    const getWorldIdx = (lvl) => Math.min(5, Math.floor((lvl - 1) / 5));
    function resizeCanvas() { const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(arenaWrap.clientWidth * dpr); canvas.height = Math.round(arenaWrap.clientHeight * dpr); }
    function spawnParticles(x, y, color, count = 12) { for (let i = 0; i < count; i++) { const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4, spd = 45 + Math.random() * 115; particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 2 + Math.random() * 2.5, color, life: 1 }); } }
    const spawnPopup = (x, y, text, color = "#fbbf24") => popups.push({ x, y, text, color, life: 1 });
    function shakeArena() { arenaWrap.classList.remove("shake"); void arenaWrap.offsetWidth; arenaWrap.classList.add("shake"); }
    function setupLevel(lvl) {
      level = Math.max(1, Math.min(TOTAL_LEVELS, lvl));
      const wIdx = getWorldIdx(level);
      buildWorldBackground(wIdx);
      const seedStr = isPractice ? `prac-l${level}` : `daily-${todayKey()}-l${level}`;
      rand = mulberry32(hashStr(seedStr));
      aliens = []; boss = null; bossBolts = []; powerups = []; particles = []; popups = [];
      wideTimer = 0; shrinkTimer = 0; fireTimer = 0; lives = 3; airCombo = 0; stageKilled = 0; stageEnded = false;
      paddle = { x: (LW - BASE_PADDLE_W) / 2, w: BASE_PADDLE_W };
      modalBgEl.classList.remove("open");
      if (level % 5 === 0) {
        const bossTier = level / 5, maxHp = 8 + bossTier * 4;
        boss = { id: bossTier, name: WORLDS[wIdx].bossName, x: LW / 2 - 48, y: 44, w: 96, h: 52, vx: 42 + bossTier * 9, hp: maxHp, maxHp, hitFlash: 0, fireCooldown: 2.6, hitsTaken: 0 };
        for (let c = 0; c < 4; c++) aliens.push({ x: 34 + c * 82, y: 122, w: 46, h: 20, hp: 1 + (bossTier >= 4 ? 1 : 0), maxHp: 1 + (bossTier >= 4 ? 1 : 0), type: "guard", hitFlash: 0, phase: c });
        bossBanner.textContent = `⚠️ BOSS ${bossTier}/6: ${boss.name}!`;
        bossBanner.classList.add("show");
        setTimeout(() => bossBanner.classList.remove("show"), 2200);
      } else {
        bossBanner.classList.remove("show");
        const cols = 7, rows = Math.min(5, 3 + Math.floor(wIdx / 2)), padX = 18, gapX = 6, gapY = 7;
        const aw = (LW - padX * 2 - gapX * (cols - 1)) / cols, ah = 24, startY = 40;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const mirrorC = c < cols / 2 ? c : cols - 1 - c;
            const roll = hashStr(`${seedStr}-${r}-${mirrorC}`) % 100;
            if (r > 0 && roll < 20) continue;
            let hp = 1, type = "scout";
            if (r === 0 && level >= 6) { hp = 2 + (level >= 18 ? 1 : 0); type = hp === 3 ? "boss" : "guard"; }
            else if (r === 1 && level >= 12 && roll > 50) { hp = 2; type = "guard"; }
            aliens.push({ x: padX + c * (aw + gapX), y: startY + r * (ah + gapY), w: aw, h: ah, hp, maxHp: hp, type, hitFlash: 0, phase: c * 0.6 + r * 0.4 });
          }
        }
        if (aliens.length === 0) aliens.push({ x: LW / 2 - 22, y: 60, w: 44, h: 24, hp: 1, maxHp: 1, type: "scout", hitFlash: 0, phase: 0 });
      }
      resetBallOnPaddle(); updateHUD(); resizeCanvas();
    }
    function resetBallOnPaddle() {
      waitingLaunch = true; launchHint.classList.remove("hidden");
      balls = [{ x: paddle.x + paddle.w / 2, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, trail: [], bossCd: 0 }];
    }
    function launchBall() {
      if (!waitingLaunch || stageEnded) return;
      waitingLaunch = false; launchHint.classList.add("hidden");
      const spd = Math.min(350, BASE_SPEED + (level - 1) * 3.8);
      const angle = (rand() > 0.5 ? 1 : -1) * (0.34 + rand() * 0.18);
      balls[0].vx = Math.sin(angle) * spd; balls[0].vy = -Math.cos(angle) * spd;
      beep(520, 0.08, "triangle", 0.08);
    }
    function updateHUD() {
      const save = getSave(), wIdx = getWorldIdx(level);
      worldLabelEl.textContent = `W${wIdx + 1}: ${WORLDS[wIdx].name} • u/${save.username}`;
      scoreValEl.textContent = score.toLocaleString();
      levelValEl.textContent = `${level} / ${TOTAL_LEVELS}`;
      livesValEl.textContent = lives > 0 ? "🟢".repeat(lives) : "💀";
      streakValEl.textContent = `🔥 ${save.streak}d`;
      bestTextEl.textContent = `Best: ${Math.max(save.dailyBest || 0, score).toLocaleString()}`;
      if (boss) {
        barTitleEl.innerHTML = `👹 <b>${boss.name}:</b> ${boss.hp} / ${boss.maxHp} HP`;
        topBarFillEl.classList.add("boss"); topBarFillEl.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      } else {
        barTitleEl.innerHTML = `🌌 <b>Galaxy Progress:</b> Level ${level} / 30`;
        topBarFillEl.classList.remove("boss"); topBarFillEl.style.width = `${(level / TOTAL_LEVELS) * 100}%`;
      }
      slideKnob.style.left = `${((paddle.x + paddle.w / 2) / LW) * 100}%`;
    }
    function spawnPowerupAt(x, y, force = false) {
      if (!force && rand() > 0.25) return;
      const types = ["multi", "wide", "fire"];
      powerups.push({ x, y, vy: 95, kind: types[Math.floor(rand() * types.length)] });
    }
    function applyPowerup(kind, x, y) {
      beep(780, 0.12, "triangle", 0.09);
      if (kind === "multi") {
        spawnPopup(x, y, "MULTI-BALL!", "#22d3ee");
        const src = balls[0] || { x: paddle.x + paddle.w / 2, y: PADDLE_Y - 12, vx: 120, vy: -200 };
        const spd = Math.hypot(src.vx, src.vy) || BASE_SPEED;
        for (const off of [-0.42, 0.42]) {
          if (balls.length >= 6) break;
          const ang = Math.atan2(src.vy, src.vx) + off;
          balls.push({ x: src.x, y: src.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, trail: [], bossCd: 0 });
        }
      } else if (kind === "wide") {
        wideTimer = 10; shrinkTimer = 0; paddle.w = 126; paddle.x = Math.min(paddle.x, LW - paddle.w);
        spawnPopup(x, y, "WIDE PADDLE!", "#34d399");
      } else { fireTimer = 7; spawnPopup(x, y, "FIREBALL!", "#fbbf24"); }
    }
    async function syncToReddit(won) {
      const save = getSave();
      if (won && !isPractice && level >= save.unlockedLevel && level < TOTAL_LEVELS) save.unlockedLevel = level + 1;
      if (!isPractice && score > (save.dailyBest || 0)) save.dailyBest = score;
      setSave(save);
      if (!isPractice && window.CosmoBridge) {
        try {
          const fresh = await window.CosmoBridge.saveScore({ score, level, won, aliensKilled: stageKilled });
          stageKilled = 0; setSave(fresh); updateHUD();
        } catch {}
      }
    }
    function openStageModal(won) {
      stageEnded = true;
      if (won) {
        score += 200 + level * 25 + (level % 5 === 0 ? 500 : 0);
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.14, "triangle", 0.09), i * 80));
      }
      syncToReddit(won); updateHUD();
      const modalTitle = document.getElementById("modalTitle"), modalSub = document.getElementById("modalSub");
      const primBtn = document.getElementById("modalPrimaryBtn"), secBtn = document.getElementById("modalSecondaryBtn");
      if (won && level === TOTAL_LEVELS) {
        modalTitle.textContent = "GALAXY SAVED! 👑"; modalSub.textContent = "All 30 Levels & 6 Alien Bosses Defeated!"; modalSub.style.color = "#fbbf24";
        primBtn.textContent = "Play Lv 1"; primBtn.dataset.action = "restart1"; secBtn.textContent = "Post Score"; secBtn.dataset.action = "share";
      } else if (won) {
        modalTitle.textContent = level % 5 === 0 ? "BOSS DEFEATED! 💥" : `Level ${level} Clear! 🚀`;
        modalSub.textContent = level % 5 === 0 ? `Entering World ${getWorldIdx(level + 1) + 1}: ${WORLDS[getWorldIdx(level + 1)].name}!` : `Score: ${score.toLocaleString()}`;
        modalSub.style.color = "#34d399";
        primBtn.textContent = `Level ${level + 1} ▶`; primBtn.dataset.action = "next"; secBtn.textContent = "Post Score"; secBtn.dataset.action = "share";
      } else {
        modalTitle.textContent = "Stage Failed! 👾"; modalSub.textContent = `Stopped at Level ${level} • Score: ${score.toLocaleString()}`; modalSub.style.color = "#f43f5e";
        primBtn.textContent = "Retry Level"; primBtn.dataset.action = "retry"; secBtn.textContent = "Post Score"; secBtn.dataset.action = "share";
      }
      const s = getSave();
      document.getElementById("shareBox").textContent = [
        `🛸 CosmoBounce 30 (${isPractice ? "Practice" : "Daily " + todayKey()})`,
        `🌌 Level ${level}/30 • ${WORLDS[getWorldIdx(level)].name}`,
        `🏆 Score: ${score.toLocaleString()} • ⚡ Max Combo: x${maxCombo} • 🔥 ${s.streak}d`
      ].join("\n");
      setTimeout(() => modalBgEl.classList.add("open"), 340);
    }
    function stepPhysics(dt) {
      const w = WORLDS[getWorldIdx(level)];
      for (const sp of spores) {
        if (w.sporeMode === "rise") { sp.y -= sp.vy * dt; if (sp.y < 10) { sp.y = LH - 10; sp.x = (sp.x + 73) % LW; } }
        else { sp.y += sp.vy * dt; if (sp.y > LH - 10) { sp.y = 10; sp.x = (sp.x + 73) % LW; } }
      }
      if (stageEnded) return;
      if (wideTimer > 0) { wideTimer -= dt; if (wideTimer <= 0 && shrinkTimer <= 0) paddle.w = BASE_PADDLE_W; }
      if (shrinkTimer > 0) { shrinkTimer -= dt; if (shrinkTimer <= 0) paddle.w = wideTimer > 0 ? 126 : BASE_PADDLE_W; }
      paddle.x = Math.max(4, Math.min(LW - paddle.w - 4, paddle.x));
      if (fireTimer > 0) fireTimer -= dt;
      if (boss) {
        if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 6);
        boss.x += boss.vx * dt;
        if (boss.x <= 14) { boss.x = 14; boss.vx = Math.abs(boss.vx); }
        else if (boss.x + boss.w >= LW - 14) { boss.x = LW - 14 - boss.w; boss.vx = -Math.abs(boss.vx); }
        if (!waitingLaunch) {
          boss.fireCooldown -= dt;
          if (boss.fireCooldown <= 0) {
            boss.fireCooldown = Math.max(1.5, 3.2 - boss.id * 0.25);
            for (const ox of (boss.id >= 4 ? [-18, 18] : [0])) bossBolts.push({ x: boss.x + boss.w / 2 + ox, y: boss.y + boss.h, vy: 125 + boss.id * 10, color: w.accent });
          }
        }
      }
      for (let i = bossBolts.length - 1; i >= 0; i--) {
        const bt = bossBolts[i]; bt.y += bt.vy * dt;
        if (bt.y + 6 >= PADDLE_Y && bt.y - 6 <= PADDLE_Y + PADDLE_H && bt.x >= paddle.x && bt.x <= paddle.x + paddle.w) {
          shrinkTimer = 2.5; wideTimer = 0; paddle.w = 56; shakeArena(); beep(190, 0.14, "sawtooth", 0.08);
          spawnParticles(bt.x, PADDLE_Y, "#f43f5e", 10); spawnPopup(paddle.x + paddle.w / 2, PADDLE_Y - 14, "ZAPPED!", "#f43f5e");
          bossBolts.splice(i, 1); continue;
        }
        if (bt.y > LH + 12) bossBolts.splice(i, 1);
      }
      for (let i = powerups.length - 1; i >= 0; i--) {
        const p = powerups[i]; p.y += p.vy * dt;
        if (p.y + 10 >= PADDLE_Y && p.y - 10 <= PADDLE_Y + PADDLE_H && p.x >= paddle.x - 6 && p.x <= paddle.x + paddle.w + 6) {
          applyPowerup(p.kind, p.x, PADDLE_Y - 12); powerups.splice(i, 1); continue;
        }
        if (p.y > LH + 20) powerups.splice(i, 1);
      }
      if (waitingLaunch) { if (balls[0]) { balls[0].x = paddle.x + paddle.w / 2; balls[0].y = PADDLE_Y - BALL_R - 1; } return; }
      const SUBS = 3, sdt = dt / SUBS;
      for (let bIdx = balls.length - 1; bIdx >= 0; bIdx--) {
        const b = balls[bIdx]; if (b.bossCd > 0) b.bossCd -= dt; let lost = false;
        for (let s = 0; s < SUBS; s++) {
          b.x += b.vx * sdt; b.y += b.vy * sdt;
          if (b.x - BALL_R < 0) { b.x = BALL_R; b.vx = Math.abs(b.vx); beep(300, 0.04); }
          else if (b.x + BALL_R > LW) { b.x = LW - BALL_R; b.vx = -Math.abs(b.vx); beep(300, 0.04); }
          if (b.y - BALL_R < 0) { b.y = BALL_R; b.vy = Math.abs(b.vy); beep(340, 0.04); }
          if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y - BALL_R <= PADDLE_Y + PADDLE_H && b.x + BALL_R >= paddle.x && b.x - BALL_R <= paddle.x + paddle.w) {
            b.y = PADDLE_Y - BALL_R;
            const hit = Math.max(-0.92, Math.min(0.92, (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)));
            const angle = hit * (Math.PI * 0.36), curSpd = Math.min(355, BASE_SPEED + (level - 1) * 3.8);
            b.vx = Math.sin(angle) * curSpd; b.vy = -Math.cos(angle) * curSpd; airCombo = 0; beep(420, 0.06, "triangle", 0.07);
          }
          if (boss && b.bossCd <= 0) {
            const cx = Math.max(boss.x, Math.min(b.x, boss.x + boss.w)), cy = Math.max(boss.y, Math.min(b.y, boss.y + boss.h));
            const dx = b.x - cx, dy = b.y - cy;
            if (dx * dx + dy * dy <= BALL_R * BALL_R) {
              b.bossCd = 0.09;
              const overlapX = (boss.w / 2 + BALL_R) - Math.abs(b.x - (boss.x + boss.w / 2));
              const overlapY = (boss.h / 2 + BALL_R) - Math.abs(b.y - (boss.y + boss.h / 2));
              if (overlapX < overlapY) { b.vx = b.x < boss.x + boss.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); b.x = b.x < boss.x + boss.w / 2 ? boss.x - BALL_R - 1 : boss.x + boss.w + BALL_R + 1; }
              else { b.vy = b.y < boss.y + boss.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); b.y = b.y < boss.y + boss.h / 2 ? boss.y - BALL_R - 1 : boss.y + boss.h + BALL_R + 1; }
              const dmg = fireTimer > 0 ? 2 : 1; boss.hp = Math.max(0, boss.hp - dmg); boss.hitFlash = 1; boss.hitsTaken++; score += 60 * dmg;
              spawnParticles(cx, cy, "#fbbf24", 10); spawnPopup(cx, cy, `-${dmg} HP`, "#fbbf24"); beep(320, 0.08, "square", 0.07);
              if (boss.hitsTaken % 3 === 0) spawnPowerupAt(boss.x + boss.w / 2, boss.y + boss.h, true);
              if (boss.hp <= 0) {
                stageKilled += 5; shakeArena(); spawnParticles(boss.x + boss.w / 2, boss.y + boss.h / 2, "#fbbf24", 32);
                boss = null; bossBolts = []; aliens = []; openStageModal(true); return;
              }
              updateHUD();
            }
          }
          for (let aIdx = aliens.length - 1; aIdx >= 0; aIdx--) {
            const a = aliens[aIdx], cx = Math.max(a.x, Math.min(b.x, a.x + a.w)), cy = Math.max(a.y, Math.min(b.y, a.y + a.h));
            const dx = b.x - cx, dy = b.y - cy;
            if (dx * dx + dy * dy <= BALL_R * BALL_R) {
              if (!(fireTimer > 0 && a.hp === 1)) {
                const overlapX = (a.w / 2 + BALL_R) - Math.abs(b.x - (a.x + a.w / 2));
                const overlapY = (a.h / 2 + BALL_R) - Math.abs(b.y - (a.y + a.h / 2));
                if (overlapX < overlapY) b.vx = -b.vx; else b.vy = -b.vy;
              }
              if (Math.abs(b.vy) < 60) b.vy = (b.vy >= 0 ? 1 : -1) * 90;
              a.hp--; a.hitFlash = 1; airCombo++; if (airCombo > maxCombo) maxCombo = airCombo;
              if (a.hp <= 0) {
                stageKilled++; const mult = Math.min(6, airCombo), pts = (a.maxHp * 25) * mult; score += pts;
                const col = a.type === "boss" ? "#fbbf24" : a.type === "guard" ? "#a855f7" : "#34d399";
                spawnParticles(a.x + a.w / 2, a.y + a.h / 2, col, 12);
                spawnPopup(a.x + a.w / 2, a.y, mult >= 2 ? `+${pts} x${mult}!` : `+${pts}`, col);
                spawnPowerupAt(a.x + a.w / 2, a.y + a.h / 2, false); aliens.splice(aIdx, 1);
                beep(460 + Math.min(400, airCombo * 55), 0.08, "triangle", 0.08);
                if (mult >= 3) shakeArena();
              } else { score += 15; spawnParticles(cx, cy, "#e2e8f0", 6); beep(280, 0.06, "square", 0.06); }
              updateHUD(); break;
            }
          }
          if (b.y - BALL_R > LH + 8) { lost = true; break; }
        }
        b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 7) b.trail.shift();
        if (lost) balls.splice(bIdx, 1);
      }
      if (balls.length === 0) {
        lives--; airCombo = 0; beep(160, 0.22, "sawtooth", 0.08); shakeArena(); updateHUD();
        if (lives <= 0) openStageModal(false); else resetBallOnPaddle();
        return;
      }
      if (!boss && aliens.length === 0) openStageModal(true);
    }
    function drawBoss(b, now) {
      const hover = Math.sin(now * 0.005) * 3, x = b.x, y = b.y + hover, cx = x + b.w / 2, cy = y + b.h / 2, flash = b.hitFlash > 0.2;
      ctx.save();
      if (b.id === 1) {
        ctx.fillStyle = flash ? "#fff" : "#7e22ce"; ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(cx, cy + 8, b.w / 2, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#fff" : "#38bdf8"; ctx.beginPath(); ctx.arc(cx, cy - 2, 22, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy + 6, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(cx, cy + 6, 5, 0, Math.PI * 2); ctx.fill();
      } else if (b.id === 2) {
        ctx.strokeStyle = flash ? "#fff" : "#f97316"; ctx.lineWidth = 5; ctx.lineCap = "round";
        for (let i = -1.5; i <= 1.5; i++) { const tx = cx + i * 22, sway = Math.sin(now * 0.008 + i) * 8; ctx.beginPath(); ctx.moveTo(tx, cy + 10); ctx.quadraticCurveTo(tx + sway, cy + 24, tx - sway * 0.5, cy + 32); ctx.stroke(); }
        ctx.fillStyle = flash ? "#fff" : "#dc2626"; ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(x + 8, y, b.w - 16, b.h - 10, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(cx - 14, cy - 2, 5, 0, Math.PI * 2); ctx.arc(cx + 14, cy - 2, 5, 0, Math.PI * 2); ctx.fill();
      } else if (b.id === 3) {
        ctx.fillStyle = flash ? "#fff" : "#0284c7"; ctx.strokeStyle = "#bae6fd"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(cx, y - 4); ctx.lineTo(x + b.w, cy); ctx.lineTo(cx + 26, y + b.h); ctx.lineTo(cx - 26, y + b.h); ctx.lineTo(x, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#e0f2fe"; ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 12, cy); ctx.closePath(); ctx.fill();
      } else if (b.id === 4) {
        const flap = Math.sin(now * 0.015) * 6;
        ctx.fillStyle = flash ? "#fff" : "#16a34a"; ctx.strokeStyle = "#bef264"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x + 18, cy + flap * 0.4, 22, 16, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x + b.w - 18, cy + flap * 0.4, 22, 16, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#fff" : "#15803d"; ctx.beginPath(); ctx.ellipse(cx, cy, 18, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(cx - 7, cy - 6, 4, 0, Math.PI * 2); ctx.arc(cx + 7, cy - 6, 4, 0, Math.PI * 2); ctx.fill();
      } else if (b.id === 5) {
        ctx.fillStyle = flash ? "#fff" : "#1e293b"; ctx.strokeStyle = "#f472b6"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x + b.w, y + 6); ctx.lineTo(cx, y + b.h + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(cx, cy - 2, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f43f5e"; ctx.fillRect(x + 12, y + 14, 8, 12); ctx.fillRect(x + b.w - 20, y + 14, 8, 12);
      } else {
        ctx.fillStyle = flash ? "#fff" : "#3b0764"; ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(x + 6, y + 8, b.w - 12, b.h - 10, 14); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.moveTo(cx - 26, y + 8); ctx.lineTo(cx - 18, y - 10); ctx.lineTo(cx - 6, y + 8); ctx.lineTo(cx, y - 14); ctx.lineTo(cx + 6, y + 8); ctx.lineTo(cx + 18, y - 10); ctx.lineTo(cx + 26, y + 8); ctx.fill();
        ctx.fillStyle = "#22d3ee"; ctx.beginPath(); ctx.arc(cx - 15, cy + 4, 5, 0, Math.PI * 2); ctx.arc(cx + 15, cy + 4, 5, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) { const ang = now * 0.004 + (Math.PI * 2 * i) / 3; ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 56, cy + Math.sin(ang) * 24, 4.5, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }
    function draw(now, dt) {
      ctx.setTransform(canvas.width / LW, 0, 0, canvas.height / LH, 0, 0);
      const w = WORLDS[getWorldIdx(level)]; ctx.drawImage(bgCanvas, 0, 0, LW, LH);
      for (const st of bgStars) { ctx.fillStyle = `rgba(255,255,255,${(0.25 + 0.65 * Math.abs(Math.sin(now * 0.002 + st.phase))).toFixed(2)})`; ctx.fillRect(st.x, st.y, st.r, st.r); }
      for (const sp of spores) { ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = w.sporeColor; ctx.beginPath(); ctx.arc(sp.x + Math.sin(now * 0.002 + sp.phase) * 6, sp.y, sp.r, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      if (boss) drawBoss(boss, now);
      for (const bt of bossBolts) { ctx.save(); ctx.shadowColor = bt.color; ctx.shadowBlur = 10; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bt.x, bt.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      for (const a of aliens) {
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt * 6);
        const ax = a.x, ay = a.y + Math.sin(now * 0.005 + a.phase) * 2;
        let fill = "#10b981", stroke = "#6ee7b7";
        if (a.type === "guard") { fill = a.hp === 2 ? "#7c3aed" : "#a855f7"; stroke = a.hp === 2 ? "#38bdf8" : "#e9d5ff"; }
        else if (a.type === "boss") { fill = "#d97706"; stroke = "#fde68a"; }
        if (a.hitFlash > 0.2) fill = "#ffffff";
        ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = a.hp > 1 ? 2.2 : 1.5;
        ctx.beginPath(); ctx.roundRect(ax, ay, a.w, a.h, 6); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(ax + a.w * 0.28, ay); ctx.lineTo(ax + a.w * 0.2, ay - 4); ctx.moveTo(ax + a.w * 0.72, ay); ctx.lineTo(ax + a.w * 0.8, ay - 4); ctx.stroke();
        ctx.fillStyle = "#080b18"; ctx.beginPath(); ctx.arc(ax + a.w * 0.34, ay + a.h * 0.48, 2.8, 0, Math.PI * 2); ctx.arc(ax + a.w * 0.66, ay + a.h * 0.48, 2.8, 0, Math.PI * 2); ctx.fill();
        if (a.hp > 1) { ctx.fillStyle = "#fff"; ctx.font = "900 9px sans-serif"; ctx.textAlign = "center"; ctx.fillText(a.hp, ax + a.w / 2, ay + a.h - 2); }
      }
      for (const p of powerups) {
        const col = p.kind === "multi" ? "#22d3ee" : p.kind === "wide" ? "#34d399" : "#fbbf24";
        const icon = p.kind === "multi" ? "⚡" : p.kind === "wide" ? "↔" : "🔥";
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#080b18"; ctx.font = "900 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(icon, p.x, p.y + 1);
      }
      ctx.save(); ctx.shadowColor = shrinkTimer > 0 ? "#f43f5e" : wideTimer > 0 ? "#34d399" : "#22d3ee"; ctx.shadowBlur = 12;
      const grad = ctx.createLinearGradient(paddle.x, PADDLE_Y, paddle.x + paddle.w, PADDLE_Y);
      grad.addColorStop(0, shrinkTimer > 0 ? "#f43f5e" : "#38bdf8"); grad.addColorStop(0.5, "#ffffff"); grad.addColorStop(1, wideTimer > 0 ? "#34d399" : "#a855f7");
      ctx.fillStyle = grad; ctx.beginPath(); ctx.roundRect(paddle.x, PADDLE_Y, paddle.w, PADDLE_H, 7); ctx.fill(); ctx.restore();
      const ballCol = fireTimer > 0 ? "#fbbf24" : "#22d3ee";
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          ctx.save(); ctx.globalAlpha = ((i + 1) / b.trail.length) * 0.35; ctx.fillStyle = ballCol;
          ctx.beginPath(); ctx.arc(b.trail[i].x, b.trail[i].y, BALL_R * ((i + 2) / (b.trail.length + 2)), 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        ctx.save(); ctx.shadowColor = ballCol; ctx.shadowBlur = 12; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]; ctx.save(); ctx.globalAlpha = pt.life; ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt * 2.2; if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i]; ctx.save(); ctx.globalAlpha = pop.life; ctx.fillStyle = pop.color; ctx.font = "900 13px sans-serif"; ctx.textAlign = "center"; ctx.fillText(pop.text, pop.x, pop.y); ctx.restore();
        pop.y -= 28 * dt; pop.life -= dt * 1.4; if (pop.life <= 0) popups.splice(i, 1);
      }
    }
    function loop(now) { const dt = Math.min(0.033, (now - lastTime) / 1000); lastTime = now; stepPhysics(dt); draw(now, dt); requestAnimationFrame(loop); }
    function movePaddleToClientX(clientX, rect) {
      const relX = ((clientX - rect.left) / rect.width) * LW;
      paddle.x = Math.max(4, Math.min(LW - paddle.w - 4, relX - paddle.w / 2));
      slideKnob.style.left = `${((paddle.x + paddle.w / 2) / LW) * 100}%`;
    }
    let activePad = false;
    slidePad.addEventListener("pointerdown", (e) => { activePad = true; slidePad.setPointerCapture(e.pointerId); movePaddleToClientX(e.clientX, slidePad.getBoundingClientRect()); });
    slidePad.addEventListener("pointermove", (e) => { if (activePad) movePaddleToClientX(e.clientX, slidePad.getBoundingClientRect()); });
    slidePad.addEventListener("pointerup", () => (activePad = false)); slidePad.addEventListener("pointercancel", () => (activePad = false));
    let arenaDrag = null;
    arenaWrap.addEventListener("pointerdown", (e) => { arenaDrag = { x: e.clientX, moved: false }; movePaddleToClientX(e.clientX, arenaWrap.getBoundingClientRect()); });
    arenaWrap.addEventListener("pointermove", (e) => { if (!arenaDrag) return; if (Math.abs(e.clientX - arenaDrag.x) > 8) arenaDrag.moved = true; movePaddleToClientX(e.clientX, arenaWrap.getBoundingClientRect()); });
    arenaWrap.addEventListener("pointerup", () => { if (arenaDrag && !arenaDrag.moved && waitingLaunch) launchBall(); arenaDrag = null; });
    function openLevelMap() {
      const save = getSave(), grid = document.getElementById("levelsGrid");
      document.getElementById("lvlMapHint").textContent = isPractice ? "Practice Mode: All 30 levels & 6 Bosses unlocked!" : `Campaign Mode: Unlocked up to Level ${save.unlockedLevel}. (Tap Practice to test any Boss!)`;
      grid.innerHTML = "";
      for (let w = 0; w < 6; w++) {
        const box = document.createElement("div"); box.className = "world-group";
        const title = document.createElement("div"); title.className = "world-title"; title.textContent = `World ${w + 1}: ${WORLDS[w].name} (Boss: ${WORLDS[w].bossName})`; box.appendChild(title);
        const row = document.createElement("div"); row.className = "lvl-row";
        for (let i = 1; i <= 5; i++) {
          const lvlNum = w * 5 + i, btn = document.createElement("button"), locked = !isPractice && lvlNum > save.unlockedLevel;
          btn.className = "lvl-btn"; if (i === 5) btn.classList.add("boss-lvl"); if (locked) btn.classList.add("locked"); if (lvlNum === level) btn.classList.add("current");
          btn.textContent = i === 5 ? `👹${lvlNum}` : lvlNum; btn.disabled = locked;
          btn.addEventListener("click", () => { levelsModalEl.classList.remove("open"); setupLevel(lvlNum); });
          row.appendChild(btn);
        }
        box.appendChild(row); grid.appendChild(box);
      }
      levelsModalEl.classList.add("open");
    }
    document.getElementById("levelsBtn").addEventListener("click", openLevelMap);
    document.getElementById("closeLevelsBtn").addEventListener("click", () => levelsModalEl.classList.remove("open"));
    async function handleModalAction(action, btnEl) {
      if (action === "next") setupLevel(level + 1);
      else if (action === "retry") setupLevel(level);
      else if (action === "restart1") { score = 0; setupLevel(1); }
      else if (action === "share") {
        const txt = document.getElementById("shareBox").textContent;
        if (window.CosmoBridge) {
          btnEl.textContent = "Posting...";
          try { const r = await window.CosmoBridge.shareScore(txt); if (r?.ok) { btnEl.textContent = "Posted to Comments! ✓"; return; } } catch {}
        }
        navigator.clipboard?.writeText(txt).then(() => { btnEl.textContent = "Copied! ✓"; }).catch(() => alert(txt));
      }
    }
    document.getElementById("modalPrimaryBtn").addEventListener("click", (e) => handleModalAction(e.target.dataset.action, e.target));
    document.getElementById("modalSecondaryBtn").addEventListener("click", (e) => handleModalAction(e.target.dataset.action, e.target));
    document.getElementById("modeBtn").addEventListener("click", (e) => { isPractice = !isPractice; e.target.classList.toggle("active", isPractice); score = 0; setupLevel(1); });
    document.getElementById("soundBtn").addEventListener("click", (e) => { muted = !muted; e.target.textContent = muted ? "🔇" : "🔊"; });
    window.addEventListener("resize", resizeCanvas);
    setupLevel(1); requestAnimationFrame(loop);
    if (window.CosmoBridge) { window.CosmoBridge.getState().then((st) => { setSave(st); updateHUD(); }).catch(() => {}); }
  
launchHint.addEventListener('pointerdown', (e) => e.stopPropagation());
launchHint.addEventListener('pointerup', (e) => { e.stopPropagation(); launchBall(); });
