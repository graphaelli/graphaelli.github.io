const map = document.querySelector('#map');
const pauseTrains = document.querySelector('#pause-trains');

const { stations, lines } = JSON.parse(document.querySelector('#transit-data').textContent);
const trainLines = lines.filter(line => line.id !== 'walk');
const edges = lines.flatMap(line => line.stations.slice(1).map((end, index) => ({
  start: line.stations[index],
  end,
  line,
})));
const interchanges = new Set(Object.keys(stations).filter(station =>
  lines.filter(line => line.id !== 'walk' && line.stations.includes(station)).length > 1
));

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
  const graphics = svg('g', { 'aria-hidden': 'true' });
  for (const line of lines) {
    const journey = edges.filter(edge => edge.line === line).flatMap((edge, index) => {
      const segment = points(edge);
      return index ? segment.slice(1) : segment;
    });
    const path = roundedPath(journey);
    graphics.append(svg('path', { d: path, class: `route-track line-${line.id}` }));
    if (reducedMotion.matches || line.id === 'walk') continue;

    const train = svg('g', { class: `line-${line.id}`, 'pointer-events': 'none' });
    train.append(
      svg('rect', { x: -17, y: -8, width: 34, height: 16, rx: 5, fill: '#fff', stroke: '#14120c', 'stroke-width': 3 }),
      svg('path', { d: 'M-9-3h5v5h-5zM-1-3h5v5h-5zM7-3h4v5h-4z', class: 'train-windows' }),
      svg('animateMotion', {
        path,
        begin: '-2s',
        dur: `${6 + line.stations.length * 2}s`,
        repeatCount: 'indefinite',
        rotate: 'auto',
        calcMode: 'linear',
        keyPoints: '0;1;0',
        keyTimes: '0;0.5;1',
      })
    );
    graphics.append(train);
  }

  for (const line of trainLines) {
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
      svg('circle', { cx: x, cy: y, r: radius, fill: '#fff', stroke: '#14120c', 'stroke-width': 4 }),
      text
    );
    return link;
  });
  const focused = document.activeElement?.getAttribute('data-station');
  map.replaceChildren(graphics, ...links);
  if (focused) links.find(link => link.getAttribute('data-station') === focused)?.focus({ preventScroll: true });
  pauseTrains.hidden = reducedMotion.matches;
}

pauseTrains.addEventListener('click', () => {
  if (map.animationsPaused()) {
    map.unpauseAnimations();
    pauseTrains.textContent = 'Pause trains';
  } else {
    map.pauseAnimations();
    pauseTrains.textContent = 'Resume trains';
  }
});
map.removeAttribute('hidden');
new ResizeObserver(drawMap).observe(map);
reducedMotion.addEventListener('change', drawMap);
drawMap();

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
