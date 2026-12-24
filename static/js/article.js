const article = document.querySelector('.article .prose');

for (const code of article.querySelectorAll('pre > code')) {
  const pre = code.parentElement;
  const panel = pre.closest('.highlight') ?? document.createElement('div');
  if (!panel.contains(pre)) {
    pre.before(panel);
    panel.append(pre);
  }
  panel.classList.add('code-panel');

  const bar = document.createElement('div');
  bar.className = 'code-bar';
  const language = document.createElement('span');
  language.textContent = code.dataset.lang ?? 'Code';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy';
  copy.setAttribute('aria-label', `Copy ${language.textContent} code`);
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  let reset;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
      status.textContent = 'Code copied.';
    } catch {
      copy.textContent = 'Select to copy';
      status.textContent = 'Could not access the clipboard. Select the code to copy it.';
    }
    clearTimeout(reset);
    reset = setTimeout(() => {
      copy.textContent = 'Copy';
      status.textContent = '';
    }, 1600);
  });
  bar.append(language, copy, status);
  panel.prepend(bar);
}

const stops = [...document.querySelectorAll('.article-stops nav a')];
const headings = new Map(stops.map(link => [document.getElementById(decodeURIComponent(link.hash.slice(1))), link]));
let current;
function markStop() {
  let active;
  for (const [heading, link] of headings) {
    if (heading && heading.getBoundingClientRect().top <= innerHeight * 0.45) active = link;
  }
  if (active === current) return;
  current?.removeAttribute('aria-current');
  active?.setAttribute('aria-current', 'location');
  current = active;
}
if (stops.length) {
  addEventListener('scroll', markStop, { passive: true });
  markStop();
}
