import { useEffect } from 'react';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useSettings, type HotkeyAction } from '@/store/settings';
import { useRouter } from '@/store/router';
import { useUi } from '@/store/ui';
import { useApp } from '@/store/app';
import { useLibrary } from '@/store/library';
import { api } from '@/lib/api';
import { tt, useT } from '@/i18n';

const CARD_W = { small: 150, medium: 180, large: 220 } as const;

/** Applies theme, accent, motion, blur, scale and card size to the document. */
export function useAppearance() {
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const theme = s.theme === 'system' ? (mq.matches ? 'dark' : 'light') : s.theme;
      root.dataset.theme = theme;
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', s.accent);
    root.dataset.motion = s.motion;
    root.style.setProperty('--motion', s.motion === 'full' ? '1' : s.motion === 'reduced' ? '0.5' : '0');
    root.dataset.blur = s.blur ? 'on' : 'off';
    root.style.setProperty('--card-w', `${CARD_W[s.cardSize]}px`);
  }, [s.accent, s.motion, s.blur, s.cardSize]);

  useEffect(() => {
    void getCurrentWebview()
      .setZoom(s.scale)
      .catch(() => undefined);
  }, [s.scale]);

  const { lang } = useT();
  const active = useLibrary((s) => s.active);
  const paused = useApp((s) => s.trackingPaused);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    updateTray();
  }, [lang, active, paused]);
}

/** Тексты пунктов трея (порядок совпадает с lib.rs). */
export function updateTray() {
  const lib = useLibrary.getState();
  const cur = lib.active[0] ? lib.games.find((g) => g.id === lib.active[0].gameId) : undefined;
  void api
    .setTrayLabels([
      tt('tray.open'),
      tt('tray.random'),
      cur ? tt('tray.playing', { game: cur.name }) : tt('tray.noSession'),
      tt('tray.rescan'),
      tt('tray.sync'),
      useApp.getState().trackingPaused ? tt('tray.resume') : tt('tray.pause'),
      tt('tray.settings'),
      tt('tray.quit'),
    ])
    .catch(() => undefined);
}

/** Pauses CSS animations while the window is hidden or minimized. */
export function useVisibility() {
  const setHidden = useUi((s) => s.setAppHidden);
  useEffect(() => {
    const on = () => {
      const hidden = document.visibilityState === 'hidden';
      setHidden(hidden);
      document.body.classList.toggle('app-hidden', hidden);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [setHidden]);
}

export function comboFromEvent(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  let k = e.key;
  if (k === ' ') k = 'Space';
  else if (k.length === 1) k = k.toUpperCase();
  if (!['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) parts.push(k);
  return parts.join('+');
}

function typing(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export function runAction(a: HotkeyAction) {
  const go = useRouter.getState().go;
  switch (a) {
    case 'search':
      useUi.getState().setSearchOpen(true);
      break;
    case 'roulette':
      go('roulette');
      break;
    case 'spin':
      if (useRouter.getState().route.name !== 'roulette') go('roulette');
      useApp.getState().requestSpin();
      break;
    case 'library':
      go('library');
      break;
    case 'home':
      go('home');
      break;
    case 'settings':
      go('settings');
      break;
    case 'sidebar':
      useSettings.getState().set({ sidebarCollapsed: !useSettings.getState().sidebarCollapsed });
      break;
    case 'fullscreen': {
      const w = getCurrentWindow();
      void w.isFullscreen().then((f) => w.setFullscreen(!f));
      break;
    }
  }
}

export function useHotkeys() {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((window as unknown as { __recordingHotkey?: boolean }).__recordingHotkey) return;
      const combo = comboFromEvent(e);
      if (e.key === 'Escape' && !typing(e)) {
        const ui = useUi.getState();
        if (ui.ctx || ui.confirm || ui.editor || ui.scanOpen || ui.searchOpen || ui.prompt) return;
        if (useRouter.getState().route.name === 'game') useRouter.getState().back();
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        useRouter.getState().back();
        return;
      }
      const hk = useSettings.getState().hotkeys;
      const action = (Object.keys(hk) as HotkeyAction[]).find((a) => hk[a] === combo);
      if (!action) return;
      if (typing(e) && !combo.includes('Ctrl') && !combo.startsWith('F')) return;
      if (action === 'spin' && (document.activeElement?.tagName === 'BUTTON' || useUi.getState().editor)) return;
      e.preventDefault();
      runAction(action);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
}

// ---------------- Gamepad ----------------

function focusables(): HTMLElement[] {
  const scope = document.querySelector('[role="dialog"]') ?? document.body;
  return [...scope.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, [tabindex]:not([tabindex="-1"])')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 40 && r.top < window.innerHeight;
  });
}

function moveFocus(dx: number, dy: number) {
  const els = focusables();
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !els.includes(cur)) {
    els[0]?.focus();
    return;
  }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of els) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const bx = b.left + b.width / 2;
    const by = b.top + b.height / 2;
    const ddx = bx - ax;
    const ddy = by - ay;
    const along = dx !== 0 ? ddx * dx : ddy * dy;
    if (along <= 4) continue;
    const across = dx !== 0 ? Math.abs(ddy) : Math.abs(ddx);
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (best) {
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

export function useGamepad() {
  const enabled = useSettings((s) => s.gamepad);
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    // next allowed fire time per held button: first repeat after 380 ms, then every 130 ms
    const last: Record<string, number> = {};
    const fire = (key: string, fn: () => void, now: number, repeat = true) => {
      const next = last[key];
      if (next === undefined) {
        fn();
        last[key] = repeat ? now + 380 : Infinity;
      } else if (now >= next) {
        fn();
        last[key] = now + 130;
      }
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
      const pads = navigator.getGamepads?.() ?? [];
      const p = [...pads].find(Boolean);
      if (!p) return;
      const b = (i: number) => !!p.buttons[i]?.pressed;
      const ax = p.axes[0] ?? 0;
      const ay = p.axes[1] ?? 0;
      const held: Record<string, boolean> = {
        up: b(12) || ay < -0.6,
        down: b(13) || ay > 0.6,
        left: b(14) || ax < -0.6,
        right: b(15) || ax > 0.6,
        a: b(0),
        b: b(1),
        y: b(3),
        lb: b(4),
        rb: b(5),
      };
      for (const k of Object.keys(held)) if (!held[k]) delete last[k];
      if (held.up) fire('up', () => moveFocus(0, -1), now);
      if (held.down) fire('down', () => moveFocus(0, 1), now);
      if (held.left) fire('left', () => moveFocus(-1, 0), now);
      if (held.right) fire('right', () => moveFocus(1, 0), now);
      if (held.a) fire('a', () => (document.activeElement as HTMLElement | null)?.click(), now, false);
      if (held.b)
        fire(
          'b',
          () => {
            const ui = useUi.getState();
            if (ui.ctx) ui.closeCtx();
            else if (document.querySelector('[role="dialog"]')) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
            else useRouter.getState().back();
          },
          now,
          false,
        );
      if (held.y) fire('y', () => runAction('spin'), now, false);
      if (held.rb) fire('rb', () => document.getElementById('page-scroll')?.scrollBy({ top: 400, behavior: 'smooth' }), now);
      if (held.lb) fire('lb', () => document.getElementById('page-scroll')?.scrollBy({ top: -400, behavior: 'smooth' }), now);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
}
