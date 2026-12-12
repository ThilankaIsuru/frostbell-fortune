// Hand-authored SVG icons for the HUD.
const s = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
export const ICON = {
  menu: s('<g fill="currentColor"><circle cx="4.5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19.5" cy="12" r="2.2"/></g>'),
  info: s('<circle cx="12" cy="12" r="9.2" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M12 10.6v6.2" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="7.3" r="1.35" fill="currentColor"/>'),
  sound: s('<path d="M4 9.5h3.6L12.5 5v14l-4.9-4.5H4z" fill="currentColor"/><path d="M15.5 8.6a4.6 4.6 0 0 1 0 6.8M18 6.1a8.2 8.2 0 0 1 0 11.8" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"/>'),
  mute: s('<path d="M4 9.5h3.6L12.5 5v14l-4.9-4.5H4z" fill="currentColor"/><path d="M16 9.2l5 5.6M21 9.2l-5 5.6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  turbo: s('<path d="M13.2 2.8 5.6 13.4h5.2l-1.4 7.8 7.9-10.9h-5.4z" fill="currentColor"/>'),
  auto: s('<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M19.6 3.4v4.8h-4.8" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 9.2v5.6l4.6-2.8z" fill="currentColor"/>'),
  spin: s('<path d="M24.5 9.2A13 13 0 1 0 27 21.5" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M26.4 3.4l-1.6 6.8-6.6-2" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 32 32'),
  stop: s('<rect x="7" y="7" width="10" height="10" rx="2.2" fill="currentColor"/>'),
  plus: s('<path d="M12 5.5v13M5.5 12h13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  minus: s('<path d="M5.5 12h13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  close: s('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  gift: s('<rect x="3.5" y="10" width="17" height="10.5" rx="1.6" fill="currentColor" opacity=".85"/><rect x="2.5" y="7" width="19" height="4.2" rx="1.2" fill="currentColor"/><path d="M12 7v13.5" stroke="#1a0d05" stroke-width="2"/><path d="M12 7c-1.8-3.6-6.2-3.2-5.2-.6.6 1.4 3.6.6 5.2.6zm0 0c1.8-3.6 6.2-3.2 5.2-.6-.6 1.4-3.6.6-5.2.6z" fill="currentColor"/>'),
  play: s('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  fullscreen: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round"/>'),
};
