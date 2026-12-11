/**
 * Small line icons for the pause menu (owner, 11 Dec 2026: no emoji, a proper icon set). One stroke weight and one colour (they take
 * the text colour), drawn on a 24 grid with round ends, so the set reads as one family.
 */
const base = { width: 32, height: 32, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const IconProgress = () => (
  <svg {...base}>
    <path d="M5 20V13M12 20V5M19 20V9" />
  </svg>
);
export const IconJournal = () => (
  <svg {...base}>
    <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
    <path d="M8 4v16M11.5 9h4" />
  </svg>
);
export const IconHelp = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1 1-1.1 1.7" />
    <circle cx="12" cy="17.2" r="0.6" fill="currentColor" />
  </svg>
);
export const IconSettings = () => (
  <svg {...base}>
    <path d="M4 7h8M18 7h2M4 12h2M12 12h8M4 17h9M19 17h1" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="16" cy="17" r="2" />
  </svg>
);
export const IconHome = () => (
  <svg {...base} width={20} height={20}>
    <path d="M4 11l8-7 8 7v9H5z" />
    <path d="M10 20v-6h4v6" />
  </svg>
);
export const IconExit = () => (
  <svg {...base} width={20} height={20}>
    <path d="M10 4H5v16h5" />
    <path d="M14 8l4 4-4 4M18 12H9" />
  </svg>
);
export const IconTools = () => (
  <svg {...base} width={20} height={20}>
    <path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z" />
  </svg>
);
