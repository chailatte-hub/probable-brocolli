/* Museum engine: hangs one long wall, left to right, newest first.
   1. window.COLLECTION — the hand-hung pieces (layout set by hand in collection.js)
   2. window.TUMBLR     — every Tumblr post, hung automatically in the same salon style.
      A post with several photos shows its first one; clicking opens all of them. */
window.Museum = function (opts) {
  const o = Object.assign({
    centre: 0.46,   // eye level: where the middle of each column sits, share of screen height
    gap: 0.05,      // space between columns, share of screen height
    tighten: 0.5,   // scales every hand-set and automatic gap between columns
    stackGap: 0.03, // space between stacked pieces
    lead: 0.30,     // space before the first piece (where the name sits)
    tail: 0.30,     // space after the last piece
    top: 0.10,      // keep art below the navigation…
    bottom: 0.90,   // …and above the floor
  }, opts);

  const room = document.getElementById('room');
  const track = document.getElementById('track');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1L12 7L3 13Z" fill="currentColor"/></svg>';
  const PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12" fill="currentColor"/><rect x="8.5" y="1" width="3.5" height="12" fill="currentColor"/></svg>';
  const H = () => room.clientHeight;
  const label = p => [p.place, p.note, (p.tags || []).slice(0, 3).join(', ')].filter(Boolean).join('. ') || 'Artwork';

  /* ── 1. Hand-hung pieces ── */
  const pieces = window.COLLECTION.map(p => ({
    ...p,
    slides: p.more ? [{ image: p.image, video: p.video, poster: p.poster, ratio: p.ratio }, ...p.more] : [{ image: p.image, video: p.video, poster: p.poster, ratio: p.ratio }],
  }));

  /* ── 2. Tumblr posts, hung automatically ──
     The hang is reshuffled once a day: which pieces pair up, their sizes and heights. */
  // A new hang each day, like a museum rotating its wall: same all day, different tomorrow
  const d = new Date(); let seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const between = (a, b) => a + (b - a) * rnd();
  const shapeOf = r => r < 0.9 ? 'portrait' : r <= 1.15 ? 'square' : 'landscape';
  const cropFor = r => shapeOf(r) === 'portrait' ? 0.8 : shapeOf(r) === 'square' ? 1 : Math.min(r, [1.25, 1.4, 1.5][Math.floor(rnd() * 3)]);

  /* Hand-hung pieces: keep their crop and focus, but size, height and pairing are random each visit */
  { let sg = 1;
    pieces.forEach(p => {
      delete p.stack; delete p.shift;
      const c = p.crop || p.ratio || 0.8;
      p.height = c > 1.15 ? between(0.24, 0.32) : c >= 0.78 ? between(0.30, 0.38) : between(0.38, 0.50);
      sg = -sg; p.nudge = sg * between(0.02, 0.12);
      p.space = between(0.09, 0.13);
    });
  }
  /* Pair up some of the hand-hung singles too: two neighbours from the same year can share a
     column when neither is a tall portrait (landscapes, squares, Polaroids). Never more than two. */
  const yearOf = p => (String(p.place || '').match(/\d{4}/) || [''])[0];
  const kind = p => { const c = p.crop || p.ratio || 0.8; return c > 1.15 ? 'wide' : c >= 0.78 ? 'squarish' : 'tall'; };
  for (let k = 1; k < pieces.length; k++) {
    const a = pieces[k - 1], b = pieces[k], before = pieces[k - 2], after = pieces[k + 1];
    const aSingle = !a.stack && !b.stack && !(after && after.stack);
    if (!aSingle || a._inPair) continue;
    if (yearOf(a) !== yearOf(b) || (a.place || '') !== (b.place || '') || kind(a) === 'tall' || kind(b) === 'tall') continue;
    if (rnd() > 0.6) continue;
    const hOf = p => kind(p) === 'wide' ? 0.21 : 0.27, h = [hOf(a) + 0.01, hOf(b)];
    a.height = h[0]; b.height = h[1]; b.stack = true; b.shift = between(0.02, 0.04) * (rnd() < 0.5 ? -1 : 1);
    a._inPair = b._inPair = true; k++;
  }

  let canStack = false, sign = 1;
  (window.TUMBLR || []).forEach(t => {
    const r = t.r[0], shape = shapeOf(r);
    const p = {
      place: t.place, note: t.note, tags: t.tags,
      image: `assets/archive/thumb/${t.f[0]}.jpg`, full: `assets/archive/full/${t.f[0]}.jpg`,
      ratio: r, crop: cropFor(r),
      slides: t.f.map((f, k) => ({ image: `assets/archive/full/${f}.jpg`, ratio: t.r[k] })),
    };
    if (canStack && shape !== 'portrait' && rnd() < 0.65) {
      // hang under the previous piece, as a pair
      const prev = pieces[pieces.length - 1];
      prev.height = between(0.19, 0.24);
      p.stack = true; p.height = between(0.17, 0.23); p.shift = between(0.02, 0.045) * (rnd() < 0.5 ? -1 : 1);
      canStack = false;
    } else {
      p.height = shape === 'portrait' ? between(0.34, 0.50) : shape === 'square' ? between(0.26, 0.36) : between(0.22, 0.32);
      sign = -sign;
      p.nudge = sign * between(0.03, 0.11);
      p.space = between(0.08, 0.13);
      canStack = shape !== 'portrait';
    }
    pieces.push(p);
  });

  /* ── Build the wall: pieces hang in columns; a "stack" piece joins the column before it ── */
  const set = document.createElement('div');
  set.className = 'set';
  set.style.paddingLeft = `calc(var(--H) * ${o.lead})`;
  set.style.paddingRight = `calc(var(--H) * ${Math.max(0, o.tail - o.gap)})`;
  set.innerHTML = `<p class="name" aria-label="Museum of Chai">Museum of <b>Chai</b></p><p class="hint" aria-hidden="true">scroll <span>→</span></p>`;

  const columns = [];
  pieces.forEach(p => {
    if (p.stack && columns.length) columns[columns.length - 1].push(p);
    else columns.push([p]);
  });

  const wallMedia = (p, w) => p.video
    ? `<video src="${p.video}" ${p.poster ? `poster="${p.poster}"` : ''} muted loop playsinline preload="metadata" aria-hidden="true"></video>`
    : p.full
      ? `<img src="${p.image}" srcset="${p.image} 560w, ${p.full} 1280w" sizes="${Math.round(w * 1000) / 10}vh" alt="" loading="lazy" decoding="async">`
      : `<img src="${p.image}" alt="" loading="lazy" decoding="async">`;

  const frag = document.createDocumentFragment();
  columns.forEach(col => {
    const heights = col.map(p => p.height || 0.4);
    const total = heights.reduce((a, b) => a + b, 0) + o.stackGap * (col.length - 1);
    let top = o.centre - total / 2 + (col[0].nudge || 0);
    top = Math.max(o.top, Math.min(o.bottom - total, top));
    const bay = document.createElement('div');
    bay.className = 'bay';
    bay.style.cssText = `margin-top:calc(var(--H) * ${top});margin-right:calc(var(--H) * ${(col[0].space != null ? col[0].space * o.tighten : o.gap)});gap:calc(var(--H) * ${o.stackGap});`;

    col.forEach(p => {
      const h = p.height || 0.4, w = h * (p.crop || p.ratio || 0.8);
      const el = document.createElement('div');
      el.className = 'piece' + (p.video ? ' moving' : '');
      el.style.cssText = `width:calc(var(--H) * ${w});height:calc(var(--H) * ${h});--focus:${p.focus || '50% 50%'};transform:translateX(calc(var(--H) * ${p.shift || 0}));`;
      el.innerHTML = `
        <button class="art" type="button" aria-label="${label(p)}${p.slides.length > 1 ? `. ${p.slides.length} photos` : ''}. View up close">${wallMedia(p, w)}</button>
        ${p.video ? `<button class="motion-toggle" type="button" aria-label="Pause ${label(p)}">${PAUSE}</button>` : ''}`;
      el.querySelector('.art').addEventListener('click', () => openViewer(p));
      bay.appendChild(el);
      if (p.video) wireMotion(el, label(p));
    });
    frag.appendChild(bay);
  });
  set.appendChild(frag);
  track.appendChild(set);

  /* A hint that the wall carries on to the right: a small "scroll →" under the name,
     and on touch screens one gentle peek of the wall. Both go once the visitor moves. */
  const hint = set.querySelector('.hint');
  const gone = () => { hint.classList.add('gone'); room.removeEventListener('scroll', onFirst); };
  const onFirst = () => { if (room.scrollLeft > 30) gone(); };
  room.addEventListener('scroll', onFirst, { passive: true });
  if (matchMedia('(hover: none)').matches && !reduce) {
    setTimeout(() => { if (room.scrollLeft < 5) { room.scrollTo({ left: 70, behavior: 'smooth' }); setTimeout(() => room.scrollTo({ left: 0, behavior: 'smooth' }), 650); } }, 1400);
  }

  /* Vertical wheel and arrow keys walk sideways */
  const dlg = document.getElementById('closeup');
  room.addEventListener('wheel', e => {
    if (dlg.open || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    e.preventDefault();
    room.scrollLeft += e.deltaY;
  }, { passive: false });
  room.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { room.scrollLeft += H() * 0.3; e.preventDefault(); }
    if (e.key === 'ArrowLeft')  { room.scrollLeft -= H() * 0.3; e.preventDefault(); }
  });

  function wireMotion(el, name) {
    const btn = el.querySelector('.motion-toggle');
    const video = el.querySelector('video');
    let userPaused = reduce;
    const set = playing => {
      el.classList.toggle('paused', !playing);
      playing ? video.play().catch(() => {}) : video.pause();
      btn.innerHTML = playing ? PAUSE : PLAY;
      btn.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + name);
    };
    set(false);
    btn.addEventListener('click', () => { userPaused = !userPaused; set(!userPaused); });
    new IntersectionObserver(([e]) => { if (!userPaused) set(e.isIntersecting); },
      { root: room, threshold: 0.25 }).observe(el);
  }
};
