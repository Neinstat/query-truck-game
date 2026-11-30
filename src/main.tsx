import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/styles.css';

// `?showroom` opens the developer showroom instead of the game: a second, flat world with every 3D thing
// and the SQL curriculum laid out for review. It is loaded on its own, so the game and the database are
// never started (and the game's bundle stays as it was).
const showroom = new URLSearchParams(window.location.search).has('showroom');

async function start() {
  const root = createRoot(document.getElementById('root')!);
  if (showroom) {
    const { Showroom } = await import('./showroom/Showroom');
    await import('./showroom/showroom.css');
    root.render(
      <StrictMode>
        <Showroom />
      </StrictMode>,
    );
  } else {
    const { TruckApp } = await import('./app/TruckApp');
    root.render(
      <StrictMode>
        <TruckApp />
      </StrictMode>,
    );
  }
}
void start();
