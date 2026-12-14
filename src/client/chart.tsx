// Expanded view: the full-size chart with creator controls.
import '@fontsource-variable/bricolage-grotesque';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PostApp } from './components/PostApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PostApp mode="expanded" />
  </StrictMode>
);
