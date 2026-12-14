import { animate, stagger } from 'motion';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const springy = { type: 'spring', stiffness: 420, damping: 36 } as const;

/** Moves a highlight pill behind the selected tab. */
export function slidePill(pill: HTMLElement, target: HTMLElement, axis: 'x' | 'y', instant = false) {
  const show = getComputedStyle(pill).display !== 'none';
  if (!show) return;
  const props = axis === 'y'
    ? { y: target.offsetTop, height: target.offsetHeight, opacity: 1 }
    : { x: target.offsetLeft, width: target.offsetWidth, opacity: 1 };
  if (instant || calm()) {
    pill.style.transform = axis === 'y' ? `translateY(${target.offsetTop}px)` : `translateX(${target.offsetLeft}px)`;
    if (axis === 'y') pill.style.height = `${target.offsetHeight}px`; else pill.style.width = `${target.offsetWidth}px`;
    pill.style.opacity = '1';
    return;
  }
  animate(pill, props, springy);
}

/** Fades a newly shown block in and lets its children follow one by one. */
export function reveal(el: HTMLElement) {
  if (calm()) return;
  animate(el, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] });
  el.querySelectorAll<HTMLElement>('[data-stagger]').forEach((list) => {
    if (list.offsetParent === null) return;
    const kids = Array.from(list.children) as HTMLElement[];
    animate(kids, { opacity: [0, 1], y: [8, 0] }, { delay: stagger(0.04, { startDelay: 0.08 }), duration: 0.3, ease: [0.2, 0.8, 0.2, 1] });
  });
}

/** Arrow keys, Home and End move between tabs, as the ARIA tabs pattern expects. */
export function rovingKeys(tabs: HTMLElement[], choose: (i: number) => void) {
  tabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
    const k = e.key;
    let n = -1;
    if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
    else if (k === 'Home') n = 0;
    else if (k === 'End') n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    choose(n);
    tabs[n].focus();
  }));
}

export function initJourney(root: HTMLElement) {
  const id = root.dataset.journey!;
  const total = Number(root.dataset.total || 0);
  const TICKS = id.startsWith('path-') ? '' : `kx-roadmap:${id}`; // same key as before, so saved ticks survive
  const LAST = `kx-last-stage:${id}`;
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-tab]'));
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-panel]'));
  const intro = root.querySelector<HTMLElement>('[data-intro]')!;
  const rail = root.querySelector<HTMLElement>('[data-rail]')!;
  const ind = root.querySelector<HTMLElement>('[data-ind]')!;
  const boxes = Array.from(root.querySelectorAll<HTMLInputElement>('.kx-check'));
  let current = -1;

  // ---- Parts inside each stage: one at a time
  panels.forEach((panel) => {
    const bar = panel.querySelector<HTMLElement>('[data-parts]');
    if (!bar) return;
    const btns = Array.from(bar.querySelectorAll<HTMLButtonElement>('[data-part]'));
    const pill = bar.querySelector<HTMLElement>('[data-pind]')!;
    const pps = Array.from(panel.querySelectorAll<HTMLElement>('[data-pp]'));
    const choose = (j: number, instant = false) => {
      btns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === j)); b.tabIndex = k === j ? 0 : -1; });
      pps.forEach((p) => { p.hidden = p.dataset.pp !== btns[j].dataset.part; });
      slidePill(pill, btns[j], 'x', instant);
      const shown = pps.find((p) => !p.hidden);
      if (shown && !instant) reveal(shown);
    };
    btns.forEach((b, j) => b.addEventListener('click', () => choose(j)));
    rovingKeys(btns, choose);
    (panel as any)._choosePart = choose;
    choose(0, true);
  });

  // ---- Stages
  const open = (i: number, opts: { focus?: boolean; instant?: boolean } = {}) => {
    if (i === current) return;
    current = i;
    intro.hidden = true;
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    panels.forEach((p, k) => { p.hidden = k !== i; });
    const panel = panels[i];
    const fn = (panel as any)._choosePart as ((j: number, instant?: boolean) => void) | undefined;
    fn?.(0, true);
    slidePill(ind, tabs[i], 'y', opts.instant);
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() || opts.instant ? 'auto' : 'smooth' });
    if (!opts.instant) reveal(panel);
    try { localStorage.setItem(LAST, String(i)); } catch {}
    history.replaceState(null, '', `#stage-${i + 1}`);
    if (opts.focus) {
      const top = root.querySelector<HTMLElement>('[data-stage-area]')!.getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.6) panel.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    }
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => open(i, { focus: true })));
  rovingKeys(tabs, (i) => open(i));
  root.querySelectorAll<HTMLElement>('[data-open]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.open);
    open(i, { focus: true });
    tabs[i].focus({ preventScroll: true });
  }));

  // ---- Ticks and progress
  const C = 2 * Math.PI * 15;
  const fill = root.querySelector<HTMLElement>('[data-fill]');
  const bar = root.querySelector<HTMLElement>('[data-bar]');
  const doneEl = root.querySelector<HTMLElement>('[data-done]');
  const reset = root.querySelector<HTMLButtonElement>('[data-reset]');
  let done = new Set<string>();
  if (TICKS) { try { done = new Set(JSON.parse(localStorage.getItem(TICKS) || '[]')); } catch {} }

  const render = (instant = false) => {
    const n = boxes.filter((b) => b.checked).length;
    if (doneEl) doneEl.textContent = String(n);
    bar?.setAttribute('aria-valuenow', String(n));
    if (fill) {
      const w = `${total ? (n / total) * 100 : 0}%`;
      if (instant || calm()) fill.style.width = w; else animate(fill, { width: w }, springy);
    }
    reset?.classList.toggle('hidden', n === 0);
    panels.forEach((p, i) => {
      const bs = Array.from(p.querySelectorAll<HTMLInputElement>('.kx-check'));
      if (!bs.length) return;
      const c = bs.filter((b) => b.checked).length;
      const cnt = p.querySelector('[data-stage-count] .num');
      if (cnt) cnt.textContent = String(c);
      const ring = tabs[i].querySelector<SVGCircleElement>('[data-ring]')!;
      const off = C * (1 - c / bs.length);
      if (instant || calm()) ring.style.strokeDashoffset = String(off);
      else animate(ring, { strokeDashoffset: off }, springy);
      tabs[i].toggleAttribute('data-complete', c === bs.length);
    });
  };
  boxes.forEach((b) => {
    b.checked = done.has(b.dataset.key!);
    b.addEventListener('change', () => {
      b.checked ? done.add(b.dataset.key!) : done.delete(b.dataset.key!);
      try { localStorage.setItem(TICKS, JSON.stringify([...done])); } catch {}
      if (b.checked && !calm()) animate(b.closest('label')!, { scale: [0.98, 1] }, { type: 'spring', stiffness: 600, damping: 20 });
      render();
    });
  });
  reset?.addEventListener('click', () => {
    boxes.forEach((b) => (b.checked = false));
    done.clear();
    try { localStorage.removeItem(TICKS); } catch {}
    render();
  });

  // ---- First view: nothing open, unless the link or the last visit says which stage
  root.setAttribute('data-ready', '');
  panels.forEach((p) => (p.hidden = true));
  render(true);
  const fromHash = /^#stage-(\d+)$/.exec(location.hash);
  let last = -1;
  try { last = Number(localStorage.getItem(LAST) ?? -1); } catch {}
  const start = fromHash ? Number(fromHash[1]) - 1 : last;
  if (start >= 0 && start < panels.length) open(start, { instant: true });
  else intro.hidden = false;

  addEventListener('hashchange', () => {
    const m = /^#stage-(\d+)$/.exec(location.hash);
    if (m) open(Number(m[1]) - 1, { focus: true });
  });
  addEventListener('resize', () => { if (current >= 0) slidePill(ind, tabs[current], 'y', true); });
  void rail;
}
