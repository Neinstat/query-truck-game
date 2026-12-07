import { MapScreen } from './MapScreen';
import { ui } from '../i18n';

/** The morning map on its own (`?harness=map`), for looking at it in a browser. */
export function MapHarness() {
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <MapScreen dayNumber={3} date="2026-11-03" goalText={null} suggested="park" lang="en" t={ui.en} onChoose={() => undefined} />
    </div>
  );
}
