for (const interaction of document.querySelectorAll('[data-initial]')) {
  // WEB-001: SVG clipping/effects may introduce arbitrarily deep wrappers.
  // Exclude nested interactions and nested states owned by a child variant.
  const states = new Map([...interaction.querySelectorAll('[data-state]')]
    .filter((state) => state.closest('[data-initial]') === interaction &&
      !interaction.contains(state.parentElement.closest('[data-state]')))
    .map((state) => [state.dataset.state, state]));
  const initial = interaction.dataset.initial;
  let committed = initial;
  let current = states.get(initial);
  if (!current) continue;

  function show(id) {
    const next = states.get(id);
    if (!next || next === current) return;
    current.setAttribute('hidden', '');
    next.removeAttribute('hidden');
    current = next;
  }

  function commit() {
    const target = current.dataset.click || states.get(committed)?.dataset.hover;
    if (!target) return;
    const clickTarget = current.dataset.click || states.get(target)?.dataset.click;
    if (!states.has(clickTarget)) return;
    committed = clickTarget;
    show(committed);
    if (interaction.hasAttribute('aria-expanded')) {
      const initiallyExpanded = interaction.dataset.expandedInitial === 'true';
      interaction.setAttribute('aria-expanded', String((committed === initial) === initiallyExpanded));
    }
  }

  interaction.addEventListener('pointerenter', () => show(current.dataset.hover));
  interaction.addEventListener('pointerleave', () => show(committed));
  interaction.addEventListener('click', commit);
  interaction.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    commit();
  });
}

for (const panel of document.querySelectorAll('[data-panel]')) {
  const states = new Map([...panel.querySelectorAll('[data-panel-state]')]
    .map((state) => [state.dataset.panelState, state]));
  let current = [...states.values()].find((state) => !state.hasAttribute('hidden'));
  function changePanel(event) {
    const button = event.target.closest('[data-panel-target]');
    const next = states.get(button?.dataset.panelTarget);
    if (!next || next === current) return;
    event.preventDefault();
    const keyboard = event.type === 'keydown';
    const index = [...current.querySelectorAll('[data-panel-target]')].indexOf(button);
    current.setAttribute('hidden', '');
    next.removeAttribute('hidden');
    current = next;
    if (keyboard) next.querySelectorAll('[data-panel-target]')[index]?.focus();
  }
  panel.addEventListener('click', changePanel);
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') changePanel(event);
  });
}

const model = document.querySelector('#console3d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function syncRotation() {
  model.toggleAttribute('auto-rotate', !motion.matches);
}
syncRotation();
motion.addEventListener('change', syncRotation);
const fallback = document.querySelector('.model-fallback');
model.addEventListener('load', () => {
  model.setAttribute('data-ready', '');
  fallback?.setAttribute('hidden', '');
});
model.addEventListener('error', () => {
  model.removeAttribute('data-ready');
  fallback?.removeAttribute('hidden');
});

import('https://cdn.jsdelivr.net/npm/@google/model-viewer@4.1.0/dist/model-viewer.min.js')
  .catch((error) => console.warn('Nintendo 3DS viewer unavailable. The Figma illustration remains visible.', error));
