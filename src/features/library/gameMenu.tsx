import {
  Ban,
  CircleCheck,
  FolderOpen,
  FolderPlus,
  Info,
  Link2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Star,
  StarOff,
  Trash2,
} from 'lucide-react';
import type { Game } from '@/lib/types';
import type { CtxItem } from '@/store/ui';
import { ask, askText, toast, useUi } from '@/store/ui';
import { useLibrary } from '@/store/library';
import { openGame } from '@/store/router';
import { api, errText } from '@/lib/api';
import { fetchMetaFor } from '@/lib/media';
import { tt } from '@/i18n';

export async function promptNewCollection(gameId?: string) {
  const name = await askText({ title: tt('library.newCollection'), placeholder: tt('library.collectionName') });
  if (name && name.trim()) await useLibrary.getState().createCollection(name, gameId);
}

export function gameMenu(g: Game): CtxItem[] {
  const lib = useLibrary.getState();
  const cols = lib.collections;
  return [
    {
      label: g.installed ? tt('library.ctxPlay') : tt('game.install'),
      icon: <Play size={15} />,
      run: () => void lib.launch(g.id),
    },
    { label: tt('library.ctxDetails'), icon: <Info size={15} />, run: () => openGame(g.id) },
    { separator: true },
    {
      label: g.favorite ? tt('library.ctxUnfav') : tt('library.ctxFav'),
      icon: g.favorite ? <StarOff size={15} /> : <Star size={15} />,
      run: () => void lib.toggleFavorite(g.id),
    },
    {
      label: g.rouletteExcluded ? tt('library.ctxInclude') : tt('library.ctxExclude'),
      icon: g.rouletteExcluded ? <CircleCheck size={15} /> : <Ban size={15} />,
      run: () => void lib.toggleExcluded(g.id),
    },
    {
      label: tt('library.ctxCollection'),
      icon: <FolderPlus size={15} />,
      submenu: [
        ...cols.map((c) => ({
          label: c.name,
          disabled: c.gameIds.includes(g.id),
          run: () => void lib.addToCollection(c.id, g.id),
        })),
        ...(cols.length ? [{ separator: true } as CtxItem] : []),
        { label: tt('library.newCollection'), icon: <Plus size={15} />, run: () => void promptNewCollection(g.id) },
      ],
    },
    { separator: true },
    { label: tt('library.ctxEdit'), icon: <Pencil size={15} />, run: () => useUi.getState().openEditor(g) },
    {
      label: tt('library.ctxMeta'),
      icon: <RefreshCw size={15} />,
      run: async () => {
        const ok = await fetchMetaFor(g, true);
        toast({ kind: ok ? 'success' : 'error', title: ok ? tt('library.metaDone') : tt('editor.fetchNotFound') });
      },
    },
    {
      label: tt('library.ctxFolder'),
      icon: <FolderOpen size={15} />,
      disabled: !g.installDir && !g.exePath,
      run: () => api.openFolder((g.installDir || g.exePath)!).catch((e) => toast({ kind: 'error', title: errText(e) })),
    },
    {
      label: tt('library.ctxShortcut'),
      icon: <Link2 size={15} />,
      disabled: !g.installed,
      run: () =>
        api
          .createShortcut(g.id)
          .then(() => toast({ kind: 'success', title: tt('library.shortcutCreated') }))
          .catch((e) => toast({ kind: 'error', title: errText(e) })),
    },
    { separator: true },
    {
      label: tt('library.ctxRemove'),
      icon: <Trash2 size={15} />,
      danger: true,
      run: async () => {
        const ok = await ask({ title: tt('library.removeTitle', { name: g.name }), text: tt('library.removeText'), confirm: tt('common.remove'), danger: true });
        if (ok) {
          await lib.remove(g.id);
          toast({ kind: 'info', title: tt('library.removed') });
        }
      },
    },
  ];
}

export function openGameMenu(e: React.MouseEvent, g: Game) {
  e.preventDefault();
  e.stopPropagation();
  useUi.getState().openCtx(e.clientX, e.clientY, gameMenu(g));
}
