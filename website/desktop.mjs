for (const disclosure of document.querySelectorAll('[data-history]')) {
  const button = disclosure.querySelector('[data-history-button]');
  function toggle() {
    const expanded = disclosure.dataset.expanded === 'false';
    disclosure.dataset.expanded = String(expanded);
    button.setAttribute('aria-expanded', String(expanded));
  }
  disclosure.addEventListener('click', () => {
    if (getSelection()?.isCollapsed !== false) toggle();
  });
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggle();
  });
}

for (const panel of document.querySelectorAll('[data-panel]')) {
  const states = new Map([...panel.querySelectorAll('[data-panel-state]')]
    .map((state) => [state.dataset.panelState, state]));
  const tabs = [...panel.querySelectorAll('[data-panel-target]')];
  let selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');

  function select(tab) {
    if (tab === selected) return;
    states.get(selected.dataset.panelTarget).setAttribute('hidden', '');
    selected.setAttribute('aria-selected', 'false');
    selected.setAttribute('tabindex', '-1');
    selected = tab;
    states.get(tab.dataset.panelTarget).removeAttribute('hidden');
    tab.setAttribute('aria-selected', 'true');
    tab.setAttribute('tabindex', '0');
    tab.focus({ preventScroll: true });
  }

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('[data-panel-target]');
    if (button) select(button);
  });
  panel.addEventListener('keydown', (event) => {
    const button = event.target.closest('[data-panel-target]');
    if (!button) return;
    const index = tabs.indexOf(button);
    let next;
    switch (event.key) {
      case 'Enter':
      case ' ': next = button; break;
      case 'ArrowRight': next = tabs[(index + 1) % tabs.length]; break;
      case 'ArrowLeft': next = tabs[(index + tabs.length - 1) % tabs.length]; break;
      case 'Home': next = tabs[0]; break;
      case 'End': next = tabs.at(-1); break;
      default: return;
    }
    event.preventDefault();
    select(next);
  });
}

const model = document.querySelector('#console3d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
function syncRotation() {
  model.toggleAttribute('auto-rotate', !motion.matches);
}
syncRotation();
motion.addEventListener('change', syncRotation);

const modelStatus = document.querySelector('[data-model-status]');
function showModelError() {
  modelStatus.hidden = false;
}
model.addEventListener('load', () => { modelStatus.hidden = true; });
model.addEventListener('error', showModelError);
import('./vendor/model-viewer.min.js').catch(showModelError);
