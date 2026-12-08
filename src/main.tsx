import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/styles.css';

// `?workshop` opens the developer workshop instead of the game: a second, flat world with every 3D thing
// and the SQL curriculum laid out for review. It is loaded on its own, so the game and the database are
// never started (and the game's bundle stays as it was).
const params = new URLSearchParams(window.location.search);
const workshop = params.has('workshop');
// A plain `?dev` (no value) is the developer's front door: choose between testing the game and the workshop.
const chooser = !workshop && params.get('dev') === '';
const harness = params.get('harness');

async function start() {
  const root = createRoot(document.getElementById('root')!);
  if (workshop) {
    const { Workshop } = await import('./workshop/Workshop');
    await import('./workshop/workshop.css');
    root.render(
      <StrictMode>
        <Workshop />
      </StrictMode>,
    );
  } else if (harness === 'map') {
    const { MapHarness } = await import('./app/MapHarness');
    root.render(
      <StrictMode>
        <MapHarness />
      </StrictMode>,
    );
  } else if (harness === 'summary') {
    const { SummaryHarness } = await import('./app/SummaryHarness');
    root.render(
      <StrictMode>
        <SummaryHarness />
      </StrictMode>,
    );
  } else if (harness === 'blocks') {
    const { BlockHarness } = await import('./console/BlockHarness');
    root.render(
      <StrictMode>
        <BlockHarness />
      </StrictMode>,
    );
  } else if (chooser) {
    const { DevChooser } = await import('./app/DevChooser');
    root.render(
      <StrictMode>
        <DevChooser />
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
