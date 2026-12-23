/* Static SVG icon factory. Names map to trusted path data only. */
(() => {
  const ICONS = Object.freeze({
    move: '<circle cx="5" cy="19" r="1.5"/><path d="M6.5 17.5 17 7"/><path d="M10 7h7v7"/>',
    attack: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
    tactic: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    recover: '<path d="M12 2 3 5v6q0 6 9 11 9-5 9-11V5zM10 9v5m4-5v5"/>',
    end: '<path d="m5 5 8 7-8 7m13-14v14"/>',
    log: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    sound:
      '<path d="M3 9h4l5-4v14l-5-4H3z"/><path class="waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="slash" d="M16 9l6 6m-6 0 6-6"/>',
    reset: '<path d="M21 10a9 9 0 1 0 0 4M21 3v7h-7"/>',
    save: '<path d="M4 3h13l3 3v15H4z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
    wreck: '<path d="m4 18 4-7 4 4 4-8 4 11H4Z"/><path d="M8 11V7m8 0v4"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    flag: '<path d="M6 21V4m0 1h11l-3 4 3 4H6"/>',
    reward: '<path d="M7 4h10v7a5 5 0 0 1-10 0z"/><path d="M9 21h6m-3-5v5M4 6h3m10 0h3"/>',
  });

  const cleanToken = (value) =>
    String(value || '')
      .replace(/[^a-z0-9_-]/gi, '')
      .slice(0, 32);
  const iconSvg = (name, options = {}) => {
    const key = cleanToken(name);
    const body = ICONS[key] || ICONS.search;
    const state = Array.isArray(options.state) ? options.state : [options.state];
    const classes = ['game-icon', `game-icon--${key}`]
      .concat(state.map(cleanToken).filter(Boolean))
      .concat(options.animated ? ['is-animated'] : []);
    const label = options.label
      ? ` role="img" aria-label="${String(options.label).replace(/["<&]/g, '')}"`
      : ' aria-hidden="true"';
    return `<svg class="${classes.join(' ')}" viewBox="0 0 24 24" focusable="false"${label}>${body}</svg>`;
  };

  window.iconSvg = iconSvg;
  const hydrate = () =>
    document.querySelectorAll('[data-icon]').forEach((node) => {
      const name = node.getAttribute('data-icon');
      const state = node.getAttribute('data-icon-state');
      const animated = node.hasAttribute('data-icon-animated');
      node.innerHTML = iconSvg(name, { state: state ? state.split(/\s+/) : [], animated });
    });
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', hydrate, { once: true });
  else hydrate();
})();
