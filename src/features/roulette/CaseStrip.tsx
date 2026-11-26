import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Game } from '@/lib/types';
import { Cover } from '@/ui/GameArt';
import { sound } from '@/lib/sound';
import { easeOut } from './engine';
import { cls } from '@/lib/format';

export interface StripHandle {
  /** Animates to `winIndex` of `items`. Resolves when the strip stops. */
  spin: (items: Game[], winIndex: number, durationMs: number, startAt?: number) => Promise<void>;
  skip: () => void;
}

const CARD = 150;
const GAP = 12;
const STEP = CARD + GAP;

/**
 * Horizontal case-opening strip. A thin accent pointer marks the center;
 * the strip decelerates with an ease-out curve and stops exactly on the winner.
 */
export const CaseStrip = forwardRef<StripHandle, { idle: Game[]; highlight?: boolean }>(function CaseStrip({ idle, highlight }, ref) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Game[]>(idle);
  const [winner, setWinner] = useState(-1);
  const skipRef = useRef<(() => void) | null>(null);
  const [vw, setVw] = useState(900);

  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setVw(e.contentRect.width));
    if (view.current) ro.observe(view.current);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (winner === -1) setItems(idle);
  }, [idle]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    skip: () => skipRef.current?.(),
    spin: (list, winIndex, durationMs, startAt) =>
      new Promise<void>((resolve) => {
        setWinner(-1);
        setItems(list);
        const width = view.current?.clientWidth ?? vw;
        const jitter = (Math.random() - 0.5) * CARD * 0.7;
        const target = winIndex * STEP + CARD / 2 - width / 2 + jitter;
        const startX = 0;
        const el = track.current!;
        el.style.transform = `translate3d(${-startX}px,0,0)`;
        let lastIdx = -1;
        let raf = 0;
        let done = false;
        const t0 = startAt ?? performance.now();
        const finish = () => {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          el.style.transform = `translate3d(${-target}px,0,0)`;
          setWinner(winIndex);
          skipRef.current = null;
          resolve();
        };
        skipRef.current = finish;
        const frame = (now: number) => {
          if (done) return;
          const p = Math.min(1, Math.max(0, (now - t0) / durationMs));
          const x = startX + (target - startX) * easeOut(p, 4.2);
          el.style.transform = `translate3d(${-x}px,0,0)`;
          const idx = Math.floor((x + width / 2) / STEP);
          if (idx !== lastIdx) {
            if (lastIdx !== -1) sound.play('tick', { pitch: 0.9 + 0.25 * (1 - p) });
            lastIdx = idx;
          }
          if (p >= 1) return finish();
          raf = requestAnimationFrame(frame);
        };
        // let React paint the new strip first
        requestAnimationFrame(() => (raf = requestAnimationFrame(frame)));
      }),
  }));

  return (
    <div ref={view} className="relative h-[262px] overflow-hidden rounded-[14px] border border-line bg-[color-mix(in_oklab,var(--panel)_70%,var(--bg))]">
      <div ref={track} className="absolute top-[18px] left-0 flex will-change-transform" style={{ gap: GAP }}>
        {items.map((g, i) => (
          <div
            key={`${g.id}-${i}`}
            className={cls(
              'ease shrink-0 transition-[opacity,transform,filter] duration-300',
              winner !== -1 && (i === winner ? 'scale-[1.04]' : 'opacity-35 saturate-50'),
            )}
            style={{ width: CARD }}
          >
            <Cover game={g} className={cls(i === winner && highlight && 'shadow-[0_0_0_2px_var(--accent),0_0_40px_-4px_var(--accent)]')} />
          </div>
        ))}
      </div>
      {/* edge fades */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[var(--bg)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-[var(--bg)] to-transparent" />
      {/* center pointer */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-accent shadow-[0_0_12px_var(--accent)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 border-x-[8px] border-t-[10px] border-x-transparent border-t-[var(--accent)]" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 border-x-[8px] border-b-[10px] border-x-transparent border-b-[var(--accent)]" />
    </div>
  );
});
