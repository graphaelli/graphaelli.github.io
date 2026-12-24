const planner = document.querySelector('#planner');
const map = document.querySelector('#map');
const results = document.querySelector('#routes');
const serviceMessage = document.querySelector('#service-message');
const showMap = document.querySelector('#show-map');
const pauseTrain = document.querySelector('#pause-train');
const from = document.querySelector('#from');
const to = document.querySelector('#to');
const walk = document.querySelector('#walk');

const { stations, lines } = JSON.parse(document.querySelector('#transit-data').textContent);
const edges = lines.flatMap(line => line.stations.slice(1).flatMap((end, index) => {
  const start = line.stations[index];
  if (!stations[start] || !stations[end]) return [];
  return [{ start, end, line }];
}));
const interchanges = new Set(Object.keys(stations).filter(station =>
  lines.filter(line => line.id !== 'walk' && line.stations.includes(station)).length > 1
));

let routes = [];
let selected = 0;

function findRoutes(origin, destination, allowWalking) {
  const paths = [];

  // The site map is a small graph. Visit each stop at most once per route.
  function visit(station, visited, path) {
    if (station === destination) {
      const legs = path.map(step => step.edge.line).filter((line, index, all) => line !== all[index - 1]);
      const transfers = Math.max(0, legs.filter(line => line.id !== 'walk').length - 1);
      paths.push({ path, legs, transfers });
      return;
    }
    for (const edge of edges) {
      if (edge.line.id === 'walk' && !allowWalking) continue;
      const next = edge.start === station ? edge.end : edge.end === station ? edge.start : null;
      if (!next || visited.has(next)) continue;
      visit(next, new Set([...visited, next]), [...path, { edge, from: station }]);
    }
  }

  if (origin !== destination) visit(origin, new Set([origin]), []);
  return paths.sort((a, b) => a.transfers - b.transfers || a.path.length - b.path.length);
}

function routeCaption(route) {
  const stops = route.path.length;
  return `${stops} stop${stops === 1 ? '' : 's'}, ${route.transfers || 'no'} transfer${route.transfers === 1 ? '' : 's'}`;
}

function showRoutes() {
  const limit = Number(planner.elements.transfers.value);
  const all = findRoutes(from.value, to.value, walk.checked);
  routes = all.filter(route => route.transfers <= limit);
  selected = 0;
  results.replaceChildren();
  showMap.hidden = !routes.length;

  if (!routes.length) {
    const message = document.createElement('p');
    if (from.value === to.value) {
      message.textContent = 'You’re already there.';
    } else if (all.length) {
      message.textContent = `No trip with at most ${limit} transfer${limit === 1 ? '' : 's'}. The best takes ${all[0].transfers}.`;
    } else {
      message.textContent = 'No route between those stops. Try allowing walking.';
    }
    results.append(message);
    serviceMessage.textContent = message.textContent;
  }

  routes.forEach((route, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(index === selected));
    for (const line of route.legs) {
      if (button.childElementCount) {
        const arrow = document.createElement('span');
        arrow.textContent = '→';
        arrow.setAttribute('aria-hidden', 'true');
        button.append(arrow);
      }
      const pill = document.createElement('span');
      pill.className = `pill line-${line.id}`;
      pill.textContent = line.name;
      button.append(pill);
    }
    const count = document.createElement('span');
    count.className = 'route-count';
    count.textContent = routeCaption(route);
    button.append(count);
    button.addEventListener('click', () => {
      results.children[selected].setAttribute('aria-pressed', 'false');
      selected = index;
      button.setAttribute('aria-pressed', 'true');
      serviceMessage.textContent = `Selected route: ${routeCaption(route)}.`;
      drawMap();
    });
    results.append(button);
  });
  if (routes.length) serviceMessage.textContent = `${routes.length} route${routes.length === 1 ? '' : 's'} found.`;
  drawMap();
}

function svg(tag, attributes = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

function roundedPath(points) {
  let path = `M${points[0]}`;
  for (let index = 1; index < points.length - 1; index++) {
    const corner = points[index];
    const toward = point => {
      const length = Math.hypot(point[0] - corner[0], point[1] - corner[1]);
      const proportion = length ? Math.min(16 / length, 0.5) : 0;
      return [
        corner[0] + (point[0] - corner[0]) * proportion,
        corner[1] + (point[1] - corner[1]) * proportion,
      ];
    };
    path += `L${toward(points[index - 1])}Q${corner} ${toward(points[index + 1])}`;
  }
  return `${path}L${points.at(-1)}`;
}

const diagonalFirst = new Set(['ipython:recordings', 'gorc:loadbeat', 'routetable:job-search']);
const wideMap = matchMedia('(min-width: 1000px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function drawMap() {
  const { width, height } = map.getBoundingClientRect();
  if (!width || !height) return;
  const layout = wideMap.matches ? 'wide' : 'tall';
  const position = id => {
    const [x, y] = stations[id][layout];
    return [x * width / 100, y * height / 100];
  };
  const points = edge => {
    const start = position(edge.start);
    const end = position(edge.end);
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
    if (diagonal < 2) return [start, end];
    const step = [Math.sign(dx) * diagonal, Math.sign(dy) * diagonal];
    const middle = diagonalFirst.has(`${edge.start}:${edge.end}`)
      ? [start[0] + step[0], start[1] + step[1]]
      : [end[0] - step[0], end[1] - step[1]];
    return [start, middle, end];
  };
  const track = (edge, halo = false) => svg('path', {
    d: roundedPath(points(edge)),
    class: `route-track line-${edge.line.id}${halo ? ' route-halo' : ''}`,
  });

  const route = routes[selected]?.path ?? [];
  const active = route.map(step => step.edge);
  const graphics = svg('g', { 'aria-hidden': 'true' });
  graphics.append(...edges.map(edge => track(edge)));
  graphics.append(...active.map(edge => track(edge, true)), ...active.map(edge => track(edge)));

  for (const line of lines) {
    if (line.id === 'walk') continue;
    const [pX, pY] = line[layout];
    const signWidth = line.name.length * 6.6 + 16;
    const x = Math.max(signWidth / 2 + 6, pX * width / 100);
    const y = pY * height / 100;
    graphics.append(
      svg('rect', { x: x - signWidth / 2, y: y - 13, width: signWidth, height: 26, rx: 4, class: `line-sign line-${line.id}` }),
      svg('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'map-line-label' }, line.name)
    );
  }

  const links = Object.entries(stations).map(([id, station]) => {
    const [x, y] = position(id);
    const side = station[layout][2];
    const radius = interchanges.has(id) ? 13 : 9;
    const end = active.length && (id === from.value || id === to.value);
    const link = svg('a', { href: station.url, 'aria-label': station.title, 'data-station': id });
    const textX = side === 'right' ? x + radius + 10 : side === 'left' ? x - radius - 10 : x;
    const labelOffset = (station.label.length - 1) * 18;
    let textY = y + 5 - labelOffset / 2;
    if (side === 'top') textY = y - radius - 10 - labelOffset;
    if (side === 'bottom') textY = y + radius + 20;
    const text = svg('text', {
      'aria-hidden': 'true',
      'text-anchor': side === 'right' ? 'start' : side === 'left' ? 'end' : 'middle',
    });
    for (const [index, row] of station.label.entries()) {
      text.append(svg('tspan', { x: textX, y: textY + index * 18 }, row));
    }
    link.append(
      svg('rect', { x: x - 22, y: y - 22, width: 44, height: 44, fill: 'transparent' }),
      svg('circle', { cx: x, cy: y, r: radius, fill: end ? '#14120c' : '#fff', stroke: end ? '#fff' : '#14120c', 'stroke-width': 4 }),
      text
    );
    return link;
  });
  const focused = document.activeElement?.getAttribute('data-station');
  map.replaceChildren(graphics, ...links);
  if (focused) links.find(link => link.getAttribute('data-station') === focused)?.focus({ preventScroll: true });
  pauseTrain.hidden = !route.length || reducedMotion.matches;
  if (!pauseTrain.hidden) {
    const journey = route.flatMap(({ edge, from }, index) => {
      const segment = points(edge);
      if (from !== edge.start) segment.reverse();
      return index ? segment.slice(1) : segment;
    });
    const train = svg('g', { 'aria-hidden': 'true', 'pointer-events': 'none' });
    const motion = svg('animateMotion', {
      begin: 'indefinite',
      path: roundedPath(journey),
      dur: `${2 + route.length * 1.1}s`,
      repeatCount: 'indefinite',
      rotate: 'auto',
    });
    train.append(
      svg('rect', { x: -17, y: -8, width: 34, height: 16, rx: 5, fill: '#fff', stroke: '#14120c', 'stroke-width': 3 }),
      svg('path', { d: 'M-9-3h5v5h-5zM-1-3h5v5h-5zM7-3h4v5h-4z', fill: '#14120c' }),
      motion
    );
    map.append(train);
    motion.beginElement();
  }
}

for (const select of [from, to]) {
  const preset = select.value;
  select.append(...[...select.options].sort((a, b) => a.text.localeCompare(b.text)));
  select.value = preset;
}
planner.addEventListener('submit', event => event.preventDefault());
planner.addEventListener('change', showRoutes);
showMap.addEventListener('click', () => {
  map.focus({ preventScroll: true });
  map.scrollIntoView({ block: 'start' });
});
pauseTrain.addEventListener('click', () => {
  if (map.animationsPaused()) {
    map.unpauseAnimations();
    pauseTrain.textContent = 'Pause train';
  } else {
    map.pauseAnimations();
    pauseTrain.textContent = 'Resume train';
  }
});
map.removeAttribute('hidden');
planner.hidden = false;
new ResizeObserver(drawMap).observe(map);
reducedMotion.addEventListener('change', drawMap);
showRoutes();

const filters = document.querySelector('#filters');
filters.hidden = false;
filters.addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  filters.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');

  for (const year of document.querySelectorAll('#posts .year')) {
    const posts = [...year.querySelectorAll('[data-lines]')];
    for (const post of posts) {
      post.hidden = Boolean(button.dataset.filter && !post.dataset.lines.split(' ').includes(button.dataset.filter));
    }
    year.hidden = posts.every(post => post.hidden);
  }
});

const questions = document.querySelector('#questions');
questions.hidden = false;
questions.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const question = button.closest('.question');
  const correct = button.textContent === question.dataset.answer;
  question.querySelector('[role="status"]').textContent = correct ? question.dataset.explanation : 'Not that one. Try again.';
  button.classList.add(correct ? 'correct' : 'incorrect');
  if (correct) {
    button.setAttribute('aria-pressed', 'true');
    for (const answer of question.querySelectorAll('button')) {
      answer.disabled = answer !== button;
    }
  } else {
    button.disabled = true;
    question.querySelector('button:enabled').focus();
  }
});
