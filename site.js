// v9: الافتراضي = مقدمة بالأغنية + المؤثرات مختلطة. ?v=nosong = المؤثرات فقط.
const noSong = new URLSearchParams(location.search).get('v') === 'nosong';
const variantB = true;
document.body.classList.add('fx');
// v10.2: على الموبايل (شاشة طولية) نستخدم نسخة 9:16 مخصوصة بدل قص الفيديو العريض.
const portrait = matchMedia('(orientation:portrait)').matches;
if (noSong || portrait) {
  document.querySelector('#intro-video source').src = 'assets/intro-final-' + (noSong ? 'nosong' : 'fx') + (portrait ? '-9x16' : '') + '.mp4';
  if (portrait) document.querySelector('#intro-video').poster = 'assets/intro-final-poster-9x16.jpg';
  document.querySelector('#intro-video').load();
}

const video = document.querySelector('#intro-video');
const intro = document.querySelector('#intro');
const sound = document.querySelector('#sound');
const evilLine = document.querySelector('#evil-line');
const replay = document.querySelector('#replay');
const progress = document.querySelector('.progress i');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function updateSound() {
  sound.setAttribute('aria-pressed', String(!video.muted));
  sound.textContent = video.muted ? 'شغّل الصوت ▶' : 'اكتم الصوت ◉';
}

function startVideo(withSound, restart = false) {
  if (restart) video.currentTime = 0;
  intro.classList.remove('artist-reveal');
  if (evilLine) { evilLine.pause(); evilLine.currentTime = 0; }
  intro.classList.add('playing');
  video.muted = !withSound;
  updateSound();
  return video.play().catch(() => {
    video.muted = true;
    updateSound();
    return video.play().catch(() => {});
  });
}

let userMuted = false;
sound.addEventListener('click', () => {
  if (!video.muted) {
    userMuted = true;
    video.muted = true;
    updateSound();
    return;
  }
  userMuted = false;
  startVideo(true, video.ended || video.currentTime > 0.5);
});
// الصوت يشتغل على طول لو المتصفح سمح. لو منعه (قاعدة Chrome)، أول نقرة/لمسة/ضغطة مفتاح تشغّله،
// وبعدها أي حركة (ماوس/تمرير) تحاول تشغيله لو لسه مكتوم ومحدش كتمه بإيده.
let unmuteTimer = 0;
const tryUnmute = () => {
  if (userMuted || !video.muted || video.ended || unmuteTimer) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  video.muted = false;
  unmuteTimer = setTimeout(() => { unmuteTimer = 0; if (video.paused && !video.ended) { video.muted = true; video.play().catch(() => {}); } }, 250);
};
['pointerdown', 'keydown', 'touchend', 'click', 'wheel', 'pointermove', 'scroll'].forEach(t => addEventListener(t, tryUnmute, { passive: true }));
replay.addEventListener('click', () => { autoScroll = !reduceMotion.matches; startVideo(!video.muted, true); });
video.addEventListener('volumechange', updateSound);
// Auto-scroll: once the intro ends the page glides down to the next section by itself.
// It is cancelled if the visitor scrolls/taps first, and only fires once per visit
// (clicking the replay button re-arms it).
let autoScroll = !reduceMotion.matches;
let autoScrollTimer = null;
let gliding = false, glideY = 0, glidePauseUntil = 0;
const cancelAutoScroll = () => { autoScroll = false; gliding = false; clearTimeout(autoScrollTimer); };
['wheel', 'touchstart', 'keydown', 'mousedown', 'pointerdown'].forEach(type =>
  window.addEventListener(type, cancelAutoScroll, {passive: true}));

video.addEventListener('ended', () => {
  intro.classList.remove('playing');
  intro.classList.add('artist-reveal');
  if (!autoScroll) return;
  // v9: بعد المقدمة الموقع ينزل لوحده ببطء ويقف عند كل مجموعة مربعات لحد ما تترسم، ويوقف أول ما الزائر يتدخل.
  autoScrollTimer = setTimeout(() => {
    if (!autoScroll) return;
    gliding = true; glideY = scrollY; glidePauseUntil = 0;
    if (window.__evilKick) window.__evilKick();
  }, 1800);
});
video.addEventListener('timeupdate', () => {
  progress.style.width = video.duration ? `${100 * video.currentTime / video.duration}%` : '0';
});
if ('IntersectionObserver' in window && !reduceMotion.matches) {
  let leftIntro = false;
  new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < 0.3) leftIntro = true;
      else if (leftIntro && video.ended) {
        leftIntro = false;
        startVideo(!video.muted, true);
      }
    }
  }, {threshold: 0.3}).observe(video);
}
video.addEventListener('error', () => {
  video.style.display = 'none';
  intro.classList.remove('playing');
  intro.classList.add('artist-reveal');
  sound.disabled = true;
  replay.disabled = true;
});
if (reduceMotion.matches) {
  video.autoplay = false;
  video.pause();
  intro.classList.add('artist-reveal');
} else {
  startVideo(true);
}
updateSound();

const clipDialog = document.querySelector('#clip-dialog');
const clipPlayer = document.querySelector('#clip-player');
if (typeof clipDialog.showModal === 'function') {
  let trigger = null;
  document.querySelectorAll('[data-video]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      // YouTube may block file:// embeds. The original link works from a local file.
      if (location.protocol === 'file:') return;
      event.preventDefault();
      video.pause();
      trigger = link;
      document.querySelector('#clip-title').textContent = link.dataset.title;
      document.querySelector('#clip-external').href = link.href;
      clipPlayer.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`;
      clipDialog.showModal();
    });
  });
  document.querySelector('#clip-close').addEventListener('click', () => clipDialog.close());
  clipDialog.addEventListener('click', event => {
    if (event.target === clipDialog) clipDialog.close();
  });
  clipDialog.addEventListener('close', () => {
    clipPlayer.removeAttribute('src');
    trigger?.focus();
  });
}

document.querySelectorAll('img[data-fallback]').forEach(img => {
  const replace = () => {
    const fallback = img.dataset.fallback;
    if (fallback) {
      delete img.dataset.fallback;
      img.src = fallback;
      img.alt = 'صورة من كليب إيفل، ١١١ حرب';
      document.querySelector('.photo-credit').textContent = '١١١ حرب ↗';
      document.querySelector('.photo-credit').href = 'https://www.youtube.com/watch?v=SJPBDLZdVhw';
    }
  };
  img.addEventListener('error', replace);
  if (img.complete && !img.naturalWidth) replace();
});

if ('IntersectionObserver' in window && !reduceMotion.matches) {
  document.documentElement.classList.add('js');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('drawn');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {threshold: 0.12});
  document.querySelectorAll('.reveal, .framed').forEach(element => revealObserver.observe(element));
}

// Lightweight, original drifting dust and feather-like ember trails over the intro.
const canvas = document.querySelector('#dust');
const ctx = canvas.getContext('2d');
if (ctx && !reduceMotion.matches) {
  let width, height, ratio, particles = [], active = true;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    particles = Array.from({length: Math.min(55, Math.round(width / 16))}, () => ({
      x: Math.random() * width, y: Math.random() * height,
      speed: 0.24 + Math.random() * 0.8, length: 1 + Math.random() * 8,
      opacity: 0.08 + Math.random() * 0.35
    }));
  }
  function draw() {
    if (!active) return;
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.x += p.speed;
      p.y -= p.speed * .58;
      if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      ctx.strokeStyle = `rgba(201,42,58,${p.opacity})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.length, p.y + p.length * .58);
      ctx.stroke();
    }
    requestAnimationFrame(draw);
  }
  resize();
  addEventListener('resize', resize, {passive:true});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const visible = entries[0].isIntersecting;
      if (visible && !active) { active = true; draw(); }
      else if (!visible) active = false;
    }).observe(canvas);
  }
  draw();
}

// live clips: play only while visible
(() => {
  const clips = document.querySelectorAll('.live-tile video');
  if (!clips.length || !('IntersectionObserver' in window)) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (reduce) return;
    e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause();
  }), { threshold: 0.35 });
  clips.forEach(v => io.observe(v));
})();

// scroll effect: small eagles circle while scrolling, then a selection box lands on each real tile before it appears
(() => {
  const cv = document.querySelector('#cursors'); if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cx = cv.getContext('2d'), N = 7; let W, H, dpr;
  const fit = () => { dpr = Math.min(devicePixelRatio || 1, 1.5); W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr; };
  fit(); addEventListener('resize', fit);
  const targets = [...document.querySelectorAll('.shot, .live-tile, .video-card, .artist-picture, .stat, .platform, .feature-visual')];
  targets.forEach(el => el.classList.remove('reveal'));   // one effect for everything: no competing slide-up animation, so the box fits exactly
  const pending = new Set(); let waitSince = 0;
  targets.forEach(el => { if (el.getBoundingClientRect().top > innerHeight * .9) el.classList.add('selwait'); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.classList.contains('selwait')) { pending.add(e.target); if (!waitSince) waitSince = performance.now(); kick(); } else pending.delete(e.target); }), { threshold: .2 });
  targets.forEach(el => io.observe(el));
  let lastY = scrollY, vel = 0, quiet = 0, ctr = { x: .5, y: .5 }, ang = 0, boxes = [], mode = 'idle', T = 0;
  // a small eagle, seen from above, wings flapping; heading = direction of travel in radians
  const eagle = (x, y, a, heading, ph, s = 1) => { const f = Math.sin(T * 13 + ph);
    cx.save(); cx.globalAlpha = a; cx.translate(x, y); cx.rotate(heading + Math.PI / 2); cx.scale(dpr * s, dpr * s);
    cx.fillStyle = '#150b0c'; cx.strokeStyle = '#e4d3bb'; cx.lineWidth = 1; cx.lineJoin = 'round';
    // raptor seen from above: broad wings with splayed "fingers" at the tips, fanned tail, hooked beak (dark body, light outline: reads as an eagle, not a dove)
    [-1, 1].forEach(sd => { cx.save(); cx.scale(sd, 1); cx.beginPath(); cx.moveTo(1.5, -4);
      cx.bezierCurveTo(9, -8 - f * 4, 17, -10 - f * 9, 28, -7 - f * 14);
      cx.lineTo(31, -3 - f * 15); cx.lineTo(26, -2 - f * 12); cx.lineTo(29, 2 - f * 12); cx.lineTo(24, 2 - f * 9);
      cx.lineTo(26, 6 - f * 8); cx.lineTo(20, 5 - f * 6); cx.lineTo(21, 9 - f * 4); cx.lineTo(14, 7 - f * 3); cx.lineTo(8, 9); cx.lineTo(1.5, 8);
      cx.closePath(); cx.fill(); cx.stroke(); cx.restore(); });
    cx.beginPath(); cx.moveTo(-3.2, 9); cx.lineTo(-5.5, 20); cx.lineTo(-1.8, 18); cx.lineTo(0, 21); cx.lineTo(1.8, 18); cx.lineTo(5.5, 20); cx.lineTo(3.2, 9); cx.closePath(); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(0, 1, 3.2, 9.5, 0, 0, 6.283); cx.fill(); cx.stroke();
    cx.beginPath(); cx.arc(0, -9.5, 2.5, 0, 6.283); cx.fill(); cx.stroke();
    cx.fillStyle = '#c92a3a'; cx.beginPath(); cx.moveTo(-1.5, -11.5); cx.lineTo(1.5, -11.5); cx.quadraticCurveTo(1.6, -15, -0.4, -16); cx.lineTo(0, -13); cx.closePath(); cx.fill(); cx.restore(); };
  // small eagles that follow the mouse pointer (desktop / fine pointers only)
  const fine = matchMedia('(pointer: fine)').matches;
  const mouse = { x: 0, y: 0, seen: 0 };
  const fol = Array.from({ length: 5 }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, a: i * 1.257, h: 0, init: false }));
  if (fine) addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = performance.now(); });
  const drawFollowers = (now, dt) => {
    if (!mouse.seen) return; const idle = (now - mouse.seen) / 1000, al = idle < 3 ? 1 : Math.max(0, 1 - (idle - 3) / 1.2); if (al < .02) { fol.forEach(f => f.init = false); return; }
    fol.forEach((f, i) => { if (!f.init) { f.x = mouse.x; f.y = mouse.y; f.vx = f.vy = 0; f.init = true; }
      f.a += dt * (1.7 + i * .18); const rad = 30 + i * 9, tx = mouse.x + Math.cos(f.a) * rad, ty = mouse.y + Math.sin(f.a) * rad * .8;
      f.vx += ((tx - f.x) * 16 - f.vx * 5.5) * dt; f.vy += ((ty - f.y) * 16 - f.vy * 5.5) * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (Math.hypot(f.vx, f.vy) > 25) f.h = Math.atan2(f.vy, f.vx);
      eagle(f.x * dpr, f.y * dpr, al * .92, f.h, i * 1.7, .6); }); };
  const startSelect = () => { boxes = [...pending].filter(el => el.classList.contains('selwait')).slice(0, 10).map((el, i) => ({ el, t: -i * .12, done: false })); pending.clear(); waitSince = 0; mode = boxes.length ? 'select' : 'idle'; };
  const drawBox = (b, i) => { const r = b.el.getBoundingClientRect(), x = r.left * dpr, y = r.top * dpr, w0 = r.width * dpr, h0 = r.height * dpr;
    const e = Math.min(1, Math.max(0, b.t / .7)), ease = 1 - Math.pow(1 - e, 3), fade = b.t > 1 ? Math.max(0, 1 - (b.t - 1) / .4) : 1;
    if (b.t >= .7 && !b.done) { b.done = true; b.el.classList.remove('selwait'); }
    if (b.t < 0 || fade <= .02) return; const w = w0 * ease, h = h0 * ease;
    cx.save(); cx.globalAlpha = fade; cx.fillStyle = 'rgba(201,42,58,.10)'; cx.strokeStyle = '#e0404f'; cx.lineWidth = 1.6 * dpr; cx.shadowColor = '#c92a3a'; cx.shadowBlur = 14 * dpr;
    cx.fillRect(x, y, w, h); cx.strokeRect(x, y, w, h); cx.shadowBlur = 0; cx.fillStyle = '#e4d3bb';
    [[0,0],[w,0],[0,h],[w,h]].forEach(([u, v]) => cx.fillRect(x + u - 3 * dpr, y + v - 3 * dpr, 6 * dpr, 6 * dpr)); cx.restore();
    eagle(x + w + 14 * dpr, y + h + 14 * dpr, fade, Math.PI * .25 + (e < 1 ? 0 : Math.sin(T * 3 + i) * .25), i, 1.15); };
  let prev = performance.now();
  let running = false; const kick = () => { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(loop); } };
  const loop = now => { const dt = Math.min(.05, (now - prev) / 1000); prev = now; T = now / 1000;
    const dy = scrollY - lastY; lastY = scrollY; vel = vel * .86 + Math.abs(dy) * .14; cx.clearRect(0, 0, W, H); drawFollowers(now, dt);
    if (gliding) {
      if (mode === 'select' || pending.size > 0) { glidePauseUntil = now + 450; glideY = scrollY; }
      else if (now >= glidePauseUntil) {
        glideY += 105 * dt; const maxY = document.documentElement.scrollHeight - innerHeight;
        if (glideY >= maxY - 2) gliding = false; else { scrollTo({ top: glideY, behavior: 'instant' }); lastY = scrollY; }
      }
    }
    const away = scrollY > innerHeight * .55;
    if (mode !== 'select') {
      if (away && vel > 2.2) { if (mode !== 'swarm') { mode = 'swarm'; ctr = { x: .2 + Math.random() * .6, y: .25 + Math.random() * .4 }; } quiet = 0; }
      else if (mode === 'swarm') { quiet += dt; if (quiet > .3) { quiet = 0; mode = 'idle'; if (pending.size) startSelect(); } }
      else if (pending.size && vel < 1 && now - waitSince > 350) startSelect();
    }
    if (mode === 'swarm') { ang += dt * (2.6 + vel * .1); const r = (80 + Math.min(vel, 40) * 3) * dpr;
      for (let i = 0; i < N; i++) { const a = ang + i * 6.283 / N; eagle(ctr.x * W + Math.cos(a) * r, ctr.y * H + Math.sin(a) * r * .8, Math.min(1, vel / 6), a + Math.PI / 2, i * 1.7, .95); } }
    if (mode === 'select') { boxes.forEach(drawBox); if (boxes.every(b => b.t > 1.5)) { mode = 'idle'; boxes = []; } boxes.forEach(b => b.t += dt); }
    // v7: يتوقف الرسم لما مفيش حركة (توفير المعالج)، ويصحى عند التمرير أو حركة الماوس
    const busy = mode !== 'idle' || pending.size > 0 || vel > .25 || gliding || (mouse.seen && now - mouse.seen < 4600);
    if (busy) requestAnimationFrame(loop); else { running = false; cx.clearRect(0, 0, W, H); }
  };
  setTimeout(() => pending.forEach(el => el.classList.remove('selwait')), 15000);
  addEventListener('scroll', kick, { passive: true }); addEventListener('pointermove', kick, { passive: true });
  new MutationObserver(kick).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  window.__evilKick = kick;
  kick();
})();


