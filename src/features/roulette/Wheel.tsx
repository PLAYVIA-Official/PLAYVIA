import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import type { Game } from '@/lib/types';
import { sound } from '@/lib/sound';
import { easeOut } from './engine';
import { hashStr } from '@/lib/format';

export interface WheelHandle {
  spin: (segments: Game[], winIndex: number, durationMs: number) => Promise<void>;
  skip: () => void;
}

const R = 210;
const C = 230;

function arc(i: number, n: number) {
  const a0 = (i / n) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
  const x0 = C + R * Math.cos(a0);
  const y0 = C + R * Math.sin(a0);
  const x1 = C + R * Math.cos(a1);
  const y1 = C + R * Math.sin(a1);
  return `M${C},${C} L${x0},${y0} A${R},${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1} Z`;
}

/** Wheel of fortune. Segments are tinted from the accent colour; the pointer sits on top. */
export const Wheel = forwardRef<WheelHandle, { segments: Game[] }>(function Wheel({ segments: initial }, ref) {
  const [segs, setSegs] = useState<Game[]>(initial);
  const [win, setWin] = useState(-1);
  const g = useRef<SVGGElement>(null);
  const rot = useRef(0);
  const skipRef = useRef<(() => void) | null>(null);
  const shown = win === -1 && !skipRef.current ? initial : segs;
  const n = Math.max(shown.length, 1);

  useImperativeHandle(ref, () => ({
    skip: () => skipRef.current?.(),
    spin: (list, winIndex, durationMs) =>
      new Promise<void>((resolve) => {
        setSegs(list);
        setWin(-1);
        const k = list.length;
        const seg = 360 / k;
        const base = rot.current % 360;
        const jitter = (Math.random() - 0.5) * seg * 0.6;
        // the pointer is at the top (0°); bring the middle of the winning segment there
        const target = base + 360 * (5 + Math.floor(durationMs / 2500)) + (360 - ((winIndex + 0.5) * seg + base) % 360) + jitter;
        const start = base;
        let lastSeg = -1;
        let raf = 0;
        let done = false;
        const t0 = performance.now();
        const finish = () => {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          rot.current = target;
          g.current?.setAttribute('transform', `rotate(${target} ${C} ${C})`);
          setWin(winIndex);
          skipRef.current = null;
          resolve();
        };
        skipRef.current = finish;
        const frame = (now: number) => {
          if (done) return;
          const p = Math.min(1, (now - t0) / durationMs);
          const a = start + (target - start) * easeOut(p, 3.6);
          g.current?.setAttribute('transform', `rotate(${a} ${C} ${C})`);
          const s = Math.floor(((360 - (a % 360)) % 360) / seg);
          if (s !== lastSeg) {
            if (lastSeg !== -1) sound.play('tick', { pitch: 0.85 + 0.3 * (1 - p) });
            lastSeg = s;
          }
          if (p >= 1) return finish();
          raf = requestAnimationFrame(frame);
        };
        requestAnimationFrame(() => (raf = requestAnimationFrame(frame)));
      }),
  }));

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      <svg viewBox="0 0 460 460" className="h-full w-full drop-shadow-[0_20px_40px_rgb(0_0_0/0.35)]">
        <circle cx={C} cy={C} r={R + 10} fill="var(--panel)" stroke="var(--line)" strokeWidth="2" />
        <g ref={g} transform={`rotate(${rot.current} ${C} ${C})`}>
          {shown.map((game, i) => {
            const mid = ((i + 0.5) / n) * 360 - 90;
            const tone = i % 2 === 0 ? 'var(--accent)' : `color-mix(in oklab, var(--accent) ${35 + (hashStr(game.id) % 20)}%, var(--hover))`;
            const label = game.name.length > 18 ? `${game.name.slice(0, 17)}…` : game.name;
            return (
              <g key={`${game.id}-${i}`} opacity={win === -1 || win === i ? 1 : 0.45}>
                <path d={arc(i, n)} fill={tone} stroke="var(--panel)" strokeWidth="2" />
                <text
                  x={C + R * 0.58}
                  y={C}
                  transform={`rotate(${mid} ${C} ${C})`}
                  fill="#fff"
                  fontSize={n > 10 ? 11 : 13}
                  fontWeight={600}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  style={{ fontFamily: 'var(--font-sans)' }}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
        <circle cx={C} cy={C} r={34} fill="var(--panel)" stroke="var(--line)" strokeWidth="2" />
        <circle cx={C} cy={C} r={8} fill="var(--accent)" />
      </svg>
      <div className="absolute top-[2px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[13px] border-t-[22px] border-x-transparent border-t-[var(--fg)] drop-shadow-[0_2px_4px_rgb(0_0_0/0.4)]" />
    </div>
  );
});
