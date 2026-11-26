import { useRef, useState, useEffect, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Game } from '@/lib/types';
import { GameCard } from './GameCard';
import { IconButton } from './Button';
import { SectionTitle } from './Feedback';
import { usePlaytime, useActiveIds } from '@/lib/hooks';

/** Horizontal, scrollable row of game cards with arrow controls. */
export function GameRow({ title, hint, games, action }: { title: ReactNode; hint?: string; games: Game[]; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ l: false, r: false });
  const pt = usePlaytime();
  const active = useActiveIds();

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    update();
    const ro = new ResizeObserver(update);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [games.length]);

  if (!games.length) return null;
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="mb-8">
      <SectionTitle
        hint={hint}
        action={
          <div className="flex items-center gap-1">
            {action}
            <IconButton label="←" size="sm" onClick={() => scroll(-1)} disabled={!edges.l} silent>
              <ChevronLeft size={18} />
            </IconButton>
            <IconButton label="→" size="sm" onClick={() => scroll(1)} disabled={!edges.r} silent>
              <ChevronRight size={18} />
            </IconButton>
          </div>
        }
      >
        {title}
      </SectionTitle>
      <div ref={ref} onScroll={update} className="-mx-1 -my-2 flex gap-4 overflow-x-auto px-1 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {games.map((g) => (
          <div key={g.id} className="shrink-0" style={{ width: 'var(--card-w)' }}>
            <GameCard game={g} playtime={pt(g)} running={active.has(g.id)} />
          </div>
        ))}
      </div>
    </section>
  );
}
