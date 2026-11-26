import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { AlertCircle, CheckCircle2, Circle, FolderSearch } from 'lucide-react';
import { api, errText } from '@/lib/api';
import type { Detected, PlatformId, ScanProgress } from '@/lib/types';
import { useT } from '@/i18n';
import { PlatformIcon } from '@/ui/icons';
import { Spinner } from '@/ui/Feedback';
import { Checkbox } from '@/ui/Controls';
import { cls } from '@/lib/format';
import { useLibrary } from '@/store/library';

export type RowState = { stage: 'wait' | 'start' | 'done' | 'error'; found: number; message?: string | null };

/** Runs a real scan and reports live per-platform progress. */
export function useScan() {
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [result, setResult] = useState<Detected[] | null>(null);
  const [running, setRunning] = useState(false);
  const unlisten = useRef<(() => void) | null>(null);

  useEffect(() => () => unlisten.current?.(), []);

  const run = async (platforms: string[], folders: string[]) => {
    setRunning(true);
    setResult(null);
    const init: Record<string, RowState> = {};
    for (const p of platforms) init[p] = { stage: 'wait', found: 0 };
    if (folders.length) init.folders = { stage: 'wait', found: 0 };
    setRows(init);
    unlisten.current?.();
    unlisten.current = await listen<ScanProgress>('scan://progress', (e) => {
      setRows((r) => ({ ...r, [e.payload.platform]: { stage: e.payload.stage, found: e.payload.found, message: e.payload.message } }));
    });
    try {
      const rep = await api.scanPlatforms(platforms, folders);
      setResult(rep.games);
      return rep.games;
    } catch (e) {
      setRows((r) => ({ ...r, _: { stage: 'error', found: 0, message: errText(e) } }));
      setResult([]);
      return [];
    } finally {
      setRunning(false);
      unlisten.current?.();
      unlisten.current = null;
    }
  };
  return { rows, result, running, run };
}

export function ScanRows({ rows }: { rows: Record<string, RowState> }) {
  const { t } = useT();
  return (
    <div className="divide-y divide-line overflow-hidden rounded-[12px] border border-line">
      {Object.entries(rows).map(([p, r]) => (
        <div key={p} className="flex h-12 items-center gap-3 bg-panel px-4">
          {p === 'folders' ? <FolderSearch size={18} className="text-fg-2" /> : <PlatformIcon id={p as PlatformId} size={18} className="text-fg-2" />}
          <span className="flex-1 truncate font-medium">{p === 'folders' ? t('onboarding.folders') : p === '_' ? t('common.error') : t(`platform.${p as PlatformId}`)}</span>
          <span className={cls('t-small flex items-center gap-2', r.stage === 'error' ? 'text-fg-3' : 'text-fg-2')}>
            {r.stage === 'wait' && (
              <>
                <Circle size={14} className="text-fg-3" />
                {t('onboarding.scanWaiting')}
              </>
            )}
            {r.stage === 'start' && (
              <>
                <Spinner size={14} className="text-accent" />
                {t('onboarding.scanRunning')}
              </>
            )}
            {r.stage === 'done' && (
              <>
                <CheckCircle2 size={14} className="text-success" />
                {t('onboarding.scanFound', { n: r.found })}
              </>
            )}
            {r.stage === 'error' && (
              <span className="flex max-w-[320px] items-center gap-2 truncate" title={r.message ?? ''}>
                <AlertCircle size={14} className="shrink-0 text-warning" />
                <span className="truncate">{t('onboarding.scanError', { error: r.message ?? '' })}</span>
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Review list of detected games with checkboxes (already-known games hidden). */
export function ReviewList({ games, selected, setSelected }: { games: Detected[]; selected: Set<string>; setSelected: (s: Set<string>) => void }) {
  const { t } = useT();
  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setSelected(s);
  };
  return (
    <div>
      <div className="mb-2 flex gap-3">
        <button className="t-small font-medium text-accent-2 hover:underline" onClick={() => setSelected(new Set(games.map((g) => g.id)))}>
          {t('onboarding.selectAll')}
        </button>
        <button className="t-small font-medium text-fg-2 hover:underline" onClick={() => setSelected(new Set())}>
          {t('onboarding.selectNone')}
        </button>
      </div>
      <div className="max-h-[360px] divide-y divide-line overflow-auto rounded-[12px] border border-line">
        {games.map((g) => (
          <div key={g.id} className="flex items-center gap-3 bg-panel px-4 py-2.5 hover:bg-hover">
            <Checkbox checked={selected.has(g.id)} onChange={() => toggle(g.id)} />
            <PlatformIcon id={g.platform} size={16} className="shrink-0 text-fg-2" />
            <div className="min-w-0 flex-1" onClick={() => toggle(g.id)}>
              <div className="truncate font-medium">{g.name}</div>
              <div className="t-small truncate text-fg-3">{g.exePath || g.installDir || g.launchUri}</div>
            </div>
            {g.needsReview && <span className="t-small shrink-0 rounded-[6px] bg-hover px-2 py-0.5 text-fg-2">{t('onboarding.fromFolders')}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Games not yet in the library; folder candidates start unchecked when unsure. */
export function newOnly(found: Detected[]) {
  const ids = new Set(useLibrary.getState().games.map((g) => g.id));
  return found.filter((g) => !ids.has(g.id));
}
