import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/globals.css';
import { App } from './App';
import { boot } from './boot';
import { getCurrentWindow } from '@tauri-apps/api/window';

// Disable the browser context menu and reload shortcuts that make no sense in a desktop app.
window.addEventListener('contextmenu', (e) => {
  const el = e.target as HTMLElement;
  if (!el.closest('input, textarea')) e.preventDefault();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'F5' || (e.ctrlKey && (e.key === 'r' || e.key === 'R') && !import.meta.env.DEV)) e.preventDefault();
});

const root = ReactDOM.createRoot(document.getElementById('root')!);

boot()
  .then(() => root.render(<App />))
  .catch((err) => {
    console.error(err);
    root.render(
      <div style={{ padding: 32, fontFamily: 'Segoe UI, sans-serif', color: '#F5F5F5' }}>
        <h2>Не удалось запустить приложение</h2>
        <pre style={{ whiteSpace: 'pre-wrap', color: '#9696A3' }}>{String(err)}</pre>
      </div>,
    );
    void getCurrentWindow().show();
  });

if (import.meta.env.DEV) (window as unknown as { React: typeof React }).React = React;
