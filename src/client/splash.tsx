// Inline view: what people see in the feed and on the post page.
import '@fontsource-variable/bricolage-grotesque';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PostApp } from './components/PostApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PostApp mode="inline" />
  </StrictMode>
);
