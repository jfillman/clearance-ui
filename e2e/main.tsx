import { createRoot } from 'react-dom/client';
import { Shell } from '../app/src/Shell';
import { createFakeTransport } from '../src';
import { answer, session } from './fixtures';

// The real shell and the real views over the fake transport: no network, no server. Served only for the layout spec.
createRoot(document.getElementById('root')!).render(<Shell transport={createFakeTransport(answer)} session={async () => session} />);
