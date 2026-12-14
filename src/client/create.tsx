// Expanded view: the "start an iceberg" screen.
import '@fontsource-variable/bricolage-grotesque';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Creator } from './components/Creator';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Creator />
  </StrictMode>
);
