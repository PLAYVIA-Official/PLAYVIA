import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/globals.css';
import { App } from './App';
import { boot } from './boot';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { invoke } from '@tauri-apps/api/core';

// Disable the browser context menu and reload shortcuts that make no sense in a desktop app.
window.addEventListener('contextmenu', (e) => {
  const el = e.target as HTMLElement;
  if (!el.closest('input, textarea')) e.preventDefault();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'F5' || (e.ctrlKey && (e.key === 'r' || e.key === 'R') && !import.meta.env.DEV)) e.preventDefault();
});

const root = ReactDOM.createRoot(document.getElementById('root')!);

/** Экран загрузки с официальным логотипом, пока поднимаются данные. */
function Splash() {
  return (
    <div style={{ height: '100%', display: 'grid', placeItems: 'center', background: '#101014' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
        <img src="/logo.png" alt="" width={128} height={128} style={{ width: 128, height: 128 }} />
        <div style={{ width: 160, height: 3, borderRadius: 3, background: '#292932', overflow: 'hidden' }}>
          <div style={{ width: '40%', height: '100%', background: '#8B5CF6', borderRadius: 3, animation: 'splash 1.1s ease-in-out infinite' }} />
        </div>
      </div>
      <style>{'@keyframes splash{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}'}</style>
    </div>
  );
}

void invoke<{ minimized: boolean }>('startup_info')
  .then((info) => {
    if (!info.minimized) {
      if (!appRendered) root.render(<Splash />);
      requestAnimationFrame(() => void getCurrentWindow().show());
    }
  })
  .catch(() => undefined);

let appRendered = false;

boot()
  .then(() => {
    appRendered = true;
    root.render(<App />);
  })
  .catch((err) => {
    console.error(err);
    root.render(
      <div style={{ padding: 32, fontFamily: 'Segoe UI, sans-serif', color: '#F5F5F5' }}>
        <h2>Не удалось запустить приложение / Failed to start</h2>
        <pre style={{ whiteSpace: 'pre-wrap', color: '#9696A3' }}>{String(err)}</pre>
      </div>,
    );
    void getCurrentWindow().show();
  });

if (import.meta.env.DEV) (window as unknown as { React: typeof React }).React = React;
