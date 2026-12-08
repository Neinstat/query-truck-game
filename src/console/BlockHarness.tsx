import { useState } from 'react';
import { ui } from '../i18n';
import { BlockInput } from './BlockInput';

/** A page with only the word cards, for checking them in a real browser (`?harness=blocks`; scripts/blocks-e2e.mjs drives it). */
export function BlockHarness() {
  const [sql, setSql] = useState('');
  return (
    <div style={{ maxWidth: 760, margin: '2rem auto', padding: 16 }}>
      <BlockInput blocks={['SELECT', 'name', ',', 'product', 'FROM', 'suppliers', ';', 'inventory']} onChange={setSql} t={ui.en} />
      <pre id="sql" data-testid="sql">
        {sql}
      </pre>
    </div>
  );
}
