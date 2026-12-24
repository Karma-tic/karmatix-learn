const root = document.querySelector<HTMLElement>('.ai');
if (root) init(root);
function init(root: HTMLElement) {
  const all = <T extends HTMLElement = HTMLElement>(sel: string, el: Element = root) =>
    Array.from(el.querySelectorAll<T>(sel));
  const one = <T extends HTMLElement = HTMLElement>(sel: string, el: Element = root) =>
    el.querySelector<T>(sel)!;
  const canvas = one<HTMLCanvasElement>('header canvas');
  const ctx = canvas.getContext('2d');
  // Project a twisted ring of points onto the hero.
  if (ctx) {
    for (let j = 0; j < 50; j++)
      for (let i = 0; i < 160; i++) {
        const t = (i * Math.PI) / 80,
          b = (j * Math.PI) / 25 + 2 * t;
        const r = 247 + 119 * Math.cos(b),
          x = r * Math.cos(t),
          y = r * Math.sin(t) * 0.48 + 110 * Math.sin(b) + 50 * Math.sin(3 * t);
        const z = (1 + Math.sin(t + b)) / 2;
        ctx.fillStyle =
          'rgba(255,' +
          Math.floor(91 + 104 * z) +
          ',' +
          Math.floor(40 + 113 * z) +
          ',' +
          (0.24 + 0.75 * z) +
          ')';
        ctx.beginPath();
        ctx.arc(440 + x * 0.97 + y * 0.23, 260 + y * 0.97 - x * 0.23, 1.1 + 1.8 * z, 0, 7);
        ctx.fill();
      }
  }
  const stages = all('[data-stage]'),
    links = all<HTMLAnchorElement>('aside a'),
    parts = ['Learn', 'Practise', 'Build', 'Prove'];
  const key = 'kx-ai-v1';
  let state: { done: string[]; saved: string[]; last: string } = {
    done: [],
    saved: [],
    last: '#stage-1',
  };
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    if (
      Array.isArray(data?.done) &&
      Array.isArray(data.saved) &&
      /^#stage-\d+(-[1-3])?$/.test(data.last)
    )
      state = data;
  } catch {}
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      one('#storage').textContent = 'Storage unavailable. Changes last for this visit.';
    }
    one('#meter').textContent = state.done.length + ' / ' + stages.length + ' complete · 9 to 12 months';
    one<HTMLProgressElement>('aside progress').value = state.done.length;
    links.forEach((a) => {
      if (state.done.includes(a.hash)) one('span', a).textContent = '✓';
    });
    one('#badges').textContent = ['AI explorer', 'Creative operator', 'AI builder', 'AI engineer']
      .filter((_, i) => links.slice(3 * i, 3 * i + 3).every((a) => state.done.includes(a.hash)))
      .map((b) => '✦ ' + b)
      .join(' · ');
    const resume = one<HTMLAnchorElement>('#resume');
    resume.href = state.last;
    if (state.last !== '#stage-1' || state.done.length)
      resume.textContent =
        state.done.length === stages.length ? 'Review course →' : 'Continue learning →';
  }
  function navigate(hash: string) {
    if (location.hash === hash) render(true);
    else location.hash = hash;
  }
  function render(scroll: boolean) {
    const hash = (location.hash === '#course' ? state.last : location.hash).slice(1);
    const match = /^stage-(\d+)(?:-([1-3]))?$/.exec(hash);
    const n = match && stages[Number(match[1]) - 1] ? Number(match[1]) - 1 : 0;
    const step = Number(match?.[2] || 0);
    const extra = ['cost', 'retrieval'].includes(hash);
    const view = extra ? 'labs' : all('[data-view]').some((v) => v.id === hash) ? hash : 'course';
    all('[data-view]').forEach((v) => (v.hidden = v.id !== view));
    all<HTMLAnchorElement>('nav a').forEach((a) =>
      a.setAttribute('aria-current', String(a.hash === '#' + view)),
    );
    let target = one('#' + (extra ? hash : view));
    if (view === 'course') {
      const page = stages[n],
        base = '#' + page.id;
      stages.forEach((v, i) => (v.hidden = n !== i));
      links.forEach((a, i) => a.setAttribute('aria-current', String(n === i)));
      links[n].closest('details')!.open = true;
      if (match) state.last = base + (step ? '-' + step : '');
      all('[data-step]', page).forEach((b, i) => {
        b.setAttribute('aria-pressed', String(i === step));
        b.onclick = () => navigate(base + (i ? '-' + i : ''));
      });
      all('[data-part]', page).forEach((v, i) => (v.hidden = i !== step));
      const prev = one('[data-prev]', page),
        next = one<HTMLButtonElement>('[data-next]', page);
      prev.hidden = !n && !step;
      prev.onclick = () =>
        navigate(step ? base + (step > 1 ? '-' + (step - 1) : '') : '#stage-' + n + '-3');
      next.textContent =
        step === 3
          ? n === stages.length - 1
            ? 'Finish course ✓'
            : 'Complete & continue →'
          : parts[step + 1] + ' →';
      next.disabled = step === 3 && !state.done.includes(base) && !page.dataset.passed;
      next.onclick = () => {
        if (step < 3) return navigate(base + '-' + (step + 1));
        if (!state.done.includes(base)) state.done.push(base);
        save();
        if (n === stages.length - 1 && state.done.length === stages.length) {
          one('#meter').textContent = '12 / 12 complete · AI explorer ✦';
          next.textContent = 'Course complete ✓';
          next.disabled = true;
        } else navigate(links[n + 1]?.hash || links.find((a) => !state.done.includes(a.hash))!.hash);
      };
      if (match && hash === location.hash.slice(1)) target = page;
    }
    save();
    if (scroll) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
  }
  stages.forEach((page) => {
    all('.choice', page).forEach(
      (b) =>
        (b.onclick = () => {
          const pass = b.dataset.right === 'yes',
            status = one('[data-why]', page);
          status.textContent = (pass ? 'Correct. ' : 'Try again. ') + status.dataset.why;
          if (pass) {
            page.dataset.passed = '1';
            one<HTMLButtonElement>('[data-next]', page).disabled = false;
          }
        }),
    );
    const lang = one<HTMLSelectElement>('select', page);
    lang.onchange = () => {
      const list = all('[data-lang]', page);
      list.forEach((a) => (a.hidden = !a.dataset.lang!.includes(lang.value)));
      one('.resources p', page).hidden = list.some((a) => !a.hidden);
    };
  });
  window.addEventListener('hashchange', () => render(true));
  all<HTMLAnchorElement>('nav a,aside a,.intro a').forEach(
    (a) =>
      (a.onclick = () => {
        if (a.hash === location.hash) render(true);
      }),
  );
  render(Boolean(location.hash));
  const filters = one('.filters'),
    [search, saved] = all<HTMLInputElement>('input', filters),
    [category, cost] = all<HTMLSelectElement>('select', filters);
  function filter() {
    let count = 0;
    all('[data-tool]').forEach((card) => {
      const { tool, group, cost: price } = card.dataset,
        marked = state.saved.includes(tool!);
      const b = one('button', card);
      b.textContent = marked ? '★ Saved' : '☆ Save';
      b.setAttribute('aria-pressed', String(marked));
      b.onclick = () => {
        state.saved = marked ? state.saved.filter((x) => x !== tool) : [...state.saved, tool!];
        save();
        filter();
      };
      card.hidden = !!(
        (saved.checked && !marked) ||
        (category.value && category.value !== group) ||
        (cost.value && cost.value !== price) ||
        !card.textContent!.toLowerCase().includes(search.value.toLowerCase().trim())
      );
      if (!card.hidden) count++;
    });
    one('#matches').textContent = count
      ? count + (count === 1 ? ' tool' : ' tools')
      : 'No matches. Try removing a filter.';
  }
  filters.oninput = filter;
  filter();
  all<HTMLSelectElement>('#models select').forEach((s) => {
    const update = () =>
      all('[data-model]', s.parentElement!).forEach((d, i) => (d.hidden = i !== s.selectedIndex));
    s.onchange = update;
    update();
  });
  const vote = one('#vote'),
    status = one('#judge [role=status]'),
    entries = all<HTMLTextAreaElement>('#judge textarea');
  one('#shuffle').onclick = () => {
    if (entries.some((t) => !t.value.trim())) {
      status.textContent = 'Enter both responses first.';
      return;
    }
    const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
    vote.hidden = false;
    entries[0].parentElement!.hidden = true;
    status.textContent = 'Pick the answer you trust.';
    all('div', vote).forEach((d, i) => {
      one('p', d).textContent = entries[order[i]].value;
      one('button', d).onclick = () => {
        status.textContent =
          'You chose response ' + (order[i] ? 'B' : 'A') + '. Check its claims before deciding.';
        vote.hidden = true;
        entries[0].parentElement!.hidden = false;
      };
    });
  };
  function lab(id: string, update: (inputs: HTMLInputElement[], out: HTMLElement) => void) {
    const el = one('#' + id),
      inputs = all<HTMLInputElement>('input', el);
    const run = () => update(inputs, one('output', el));
    el.oninput = run;
    run();
  }
  lab('mug', ([m, w, s], o) => {
    const guess = s.checked ? m.checked : w.checked;
    o.textContent =
      'Prediction · ' +
      (guess ? 'Mug' : 'No mug') +
      (guess === m.checked ? ' ✓ Try another scene.' : ' ✗ The background fooled the rule.');
  });
  lab('sample', ([t], o) => {
    const weights = [0.65, 0.25, 0.1].map((x) => x ** (1 / +t.value)),
      total = weights.reduce((a, b) => a + b);
    const bars = all<HTMLProgressElement>('#sample progress');
    bars.forEach((b, i) => {
      b.value = weights[i] / total;
      b.nextElementSibling!.textContent = (100 * b.value).toFixed(1) + '%';
    });
    o.textContent = 'Temperature ' + t.value;
    one('#sample button').onclick = () => {
      let x = Math.random();
      o.textContent =
        'Temperature ' +
        t.value +
        ' · ' +
        bars.find((b) => (x -= b.value) <= 0)?.getAttribute('aria-label');
    };
  });
  lab('retrieval', ([q, s], o) => {
    const words: string[] = q.value.toLowerCase().match(/[a-z]+/g) || [];
    if (s.checked && words.includes('money') && words.includes('back')) words.push('refund');
    const hits = [
      '§1 · Refund requests close after 14 days.',
      '§2 · Delivery takes three days.',
      '§3 · Exchanges require a receipt.',
    ].filter((line) => words.some((w) => w.length > 2 && line.toLowerCase().split(/\W+/).includes(w)));
    o.textContent = hits.join(' ') || 'No passage found. Ask for clarification.';
  });
  lab('cost', (inputs, o) => {
    const [n, i, u, a, b] = inputs.map((v) => v.valueAsNumber);
    o.textContent = inputs.some((v) => !v.validity.valid || !v.value)
      ? 'Use non-negative values.'
      : 'Estimated total · $' + ((n * (i * a + u * b)) / 1e6).toFixed(4);
  });
  // A nearest-neighbour classifier on a discrete 2D feature space.
  const grid = one('.fruit-grid');
  const mode = one<HTMLSelectElement>('#train select');
  const initial = new Map([
    [24, 'Apple'],
    [38, 'Apple'],
    [85, 'Mango'],
    [108, 'Mango'],
  ]);
  let examples = new Map(initial),
    query = 60;
  const describe = (i: number) => 'Sweetness ' + (i % 11) + ', crunch ' + (10 - Math.floor(i / 11));
  function nearest(i: number) {
    let distance = Infinity,
      label = 'Unknown';
    for (const [j, fruit] of examples) {
      const squared = ((i % 11) - (j % 11)) ** 2 + (Math.floor(i / 11) - Math.floor(j / 11)) ** 2;
      if (squared < distance) {
        distance = squared;
        label = fruit;
      }
    }
    return label;
  }
  function paint() {
    all('button', grid).forEach((b, i) => {
      const label = examples.get(i);
      b.dataset.region = nearest(i);
      b.dataset.query = String(i === query);
      b.textContent = i === query ? '?' : label === 'Apple' ? '●' : label ? '◆' : '';
      b.title = describe(i) + ' · ' + (label || 'Unlabelled');
      b.setAttribute('aria-label', b.title + (i === query ? ' · Mystery' : ''));
    });
    one('#train output').textContent =
      describe(query) + ' → ' + nearest(query) + ' · ' + examples.size + ' training examples';
  }
  for (let i = 0; i < 121; i++) {
    const cell = document.createElement('button');
    cell.tabIndex = i === 60 ? 0 : -1;
    cell.onkeydown = (e) => {
      const delta = (
        { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -11, ArrowDown: 11 } as Record<string, number>
      )[e.key];
      if (!delta) return;
      e.preventDefault();
      const next = grid.children[i + delta] as HTMLElement | undefined;
      if (next) {
        cell.tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
      }
    };
    cell.onclick = () => {
      if (mode.selectedIndex === 2) {
        if (examples.has(i)) {
          one('#train output').textContent = 'Choose an empty square to test a new fruit.';
          return;
        }
        query = i;
      } else {
        if (query === i) {
          one('#train output').textContent = 'Move the mystery fruit first.';
          return;
        }
        examples.set(i, mode.value);
      }
      paint();
    };
    grid.append(cell);
  }
  one('#train .ghost').onclick = () => {
    examples = new Map(initial);
    query = 60;
    mode.selectedIndex = 2;
    paint();
  };
  paint();
  const picks = all<HTMLDetailsElement>('[data-recipe]');
  const pick = picks[Math.floor(Date.now() / 604800000) % picks.length];
  pick.open = true;
  picks[0].before(pick);
}
