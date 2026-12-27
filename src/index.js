import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/interface.css';
import './styles/sections.css';
import './styles/detail.css';

try {
  window.history.scrollRestoration = 'manual';
} catch (e) {
  /* embedded pages may refuse */
}
createRoot(document.getElementById('root')).render(<App />);
