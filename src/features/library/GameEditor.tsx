import { useEffect, useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { FolderOpen, ImagePlus, Sparkles, X } from 'lucide-react';
import { useUi, toast } from '@/store/ui';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useT } from '@/i18n';
import { api, errText, fileSrc } from '@/lib/api';
import type { Game, GameTag, PlatformId } from '@/lib/types';
import { Modal } from '@/ui/Overlays';
import { Button, IconButton } from '@/ui/Button';
import { Chip, Field, Input, Select, Textarea } from '@/ui/Controls';
import { PlatformIcon } from '@/ui/icons';
import { useProgress } from '@/store/progress';

const PLATFORMS: PlatformId[] = ['manual', 'steam', 'epic', 'xbox', 'roblox', 'ubisoft', 'ea', 'battlenet', 'rockstar', 'gog', 'riot', 'wargaming'];
const TAGS: GameTag[] = ['single', 'multi', 'coop', 'free'];

type Draft = {
  name: string;
  exePath: string;
  workingDir: string;
  launchArgs: string;
  launchUri: string;
  platform: PlatformId;
  genres: string;
  description: string;
  tags: GameTag[];
  releaseYear: string;
  coverPath: string | null;
  heroPath: string | null;
  logoPath: string | null;
  coverUrl: string | null;
  heroUrl: string | null;
  logoUrl: string | null;
  steamAppid: number | null;
  storeUrl: string | null;
  developer: string | null;
};

function toDraft(g: Game | null): Draft {
  return {
    name: g?.name ?? '',
    exePath: g?.exePath ?? '',
    workingDir: g?.workingDir ?? '',
    launchArgs: g?.launchArgs ?? '',
    launchUri: g?.launchUri ?? '',
    platform: g?.platform ?? 'manual',
    genres: (g?.genres ?? []).join(', '),
    description: g?.description ?? '',
    tags: g?.tags ?? [],
    releaseYear: g?.releaseYear ? String(g.releaseYear) : '',
    coverPath: g?.coverPath ?? null,
    heroPath: g?.heroPath ?? null,
    logoPath: g?.logoPath ?? null,
    coverUrl: g?.coverUrl ?? null,
    heroUrl: g?.heroUrl ?? null,
    logoUrl: g?.logoUrl ?? null,
    steamAppid: g?.steamAppid ?? null,
    storeUrl: g?.storeUrl ?? null,
    developer: g?.developer ?? null,
  };
}

function ImagePick({ label, path, onPick, onClear, tall }: { label: string; path: string | null; onPick: () => void; onClear: () => void; tall?: boolean }) {
  const src = fileSrc(path);
  const { t } = useT();
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-medium text-fg-2">{label}</div>
      <div className={`relative overflow-hidden rounded-[10px] border border-dashed border-line bg-bg ${tall ? 'aspect-[2/3]' : 'aspect-video'}`}>
        {src ? (
          <img src={src} alt="" className={`h-full w-full ${tall ? 'object-cover' : 'object-contain'}`} />
        ) : (
          <button onClick={onPick} className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-fg-3 hover:bg-hover hover:text-fg-2">
            <ImagePlus size={20} />
            <span className="t-small">{t('editor.pickFile')}</span>
          </button>
        )}
        {src && (
          <div className="absolute top-1.5 right-1.5 flex gap-1">
            <IconButton label={t('editor.pickFile')} size="sm" variant="secondary" onClick={onPick}>
              <ImagePlus size={14} />
            </IconButton>
            <IconButton label={t('editor.resetImage')} size="sm" variant="secondary" onClick={onClear}>
              <X size={14} />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  );
}

export function GameEditor() {
  const editor = useUi((s) => s.editor);
  const close = useUi((s) => s.closeEditor);
  const { t } = useT();
  const [d, setD] = useState<Draft>(toDraft(null));
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const game = editor?.game ?? null;

  useEffect(() => {
    if (editor) setD(toDraft(editor.game));
  }, [editor]);

  const up = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  const pickExe = async () => {
    const f = await open({ multiple: false, filters: [{ name: t('editor.exeFilter'), extensions: ['exe', 'lnk', 'url', 'bat', 'cmd'] }] });
    if (typeof f === 'string') {
      const dir = f.replace(/[\\/][^\\/]+$/, '');
      const base = f.split(/[\\/]/).pop()!.replace(/\.(exe|lnk|url|bat|cmd)$/i, '');
      up({ exePath: f, workingDir: d.workingDir || dir, name: d.name || base });
    }
  };
  const pickDir = async () => {
    const f = await open({ directory: true });
    if (typeof f === 'string') up({ workingDir: f });
  };
  const pickImage = async (kind: 'coverPath' | 'heroPath' | 'logoPath') => {
    const f = await open({ multiple: false, filters: [{ name: t('editor.imageFilter'), extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] });
    if (typeof f !== 'string') return;
    try {
      const p = await api.importFile(f, 'image');
      up({ [kind]: p } as Partial<Draft>);
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    }
  };

  const fetchMeta = async () => {
    if (!d.name.trim()) return toast({ kind: 'error', title: t('editor.required') });
    setFetching(true);
    try {
      const s = useSettings.getState().library;
      const m = await api.fetchMetadata(d.name.trim(), d.steamAppid, useSettings.getState().language === 'en' ? 'en' : 'ru', s.sgdbKey || null);
      if (!m) {
        toast({ kind: 'error', title: t('editor.fetchNotFound') });
        return;
      }
      const [cover, hero, logo] = await Promise.all([
        d.coverPath ? Promise.resolve(d.coverPath) : api.cacheImage(m.coverUrls),
        d.heroPath ? Promise.resolve(d.heroPath) : api.cacheImage(m.heroUrls),
        d.logoPath ? Promise.resolve(d.logoPath) : api.cacheImage(m.logoUrls),
      ]);
      up({
        description: d.description || m.description || '',
        genres: d.genres || m.genres.join(', '),
        tags: d.tags.length ? d.tags : m.tags,
        releaseYear: d.releaseYear || (m.releaseYear ? String(m.releaseYear) : ''),
        coverPath: cover ?? null,
        heroPath: hero ?? null,
        logoPath: logo ?? null,
        coverUrl: m.coverUrls.join('\n') || null,
        heroUrl: m.heroUrls.join('\n') || null,
        logoUrl: m.logoUrls.join('\n') || null,
        steamAppid: m.steamAppid ?? d.steamAppid,
        storeUrl: m.storeUrl ?? d.storeUrl,
        developer: m.developer ?? d.developer,
      });
      toast({ kind: 'success', title: t('editor.fetchOk') });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    } finally {
      setFetching(false);
    }
  };

  const save = async () => {
    if (!d.name.trim()) return toast({ kind: 'error', title: t('editor.required') });
    if (!game && !d.exePath.trim() && !d.launchUri.trim()) return toast({ kind: 'error', title: t('editor.needLaunch') });
    setSaving(true);
    const data: Partial<Game> = {
      name: d.name.trim(),
      exePath: d.exePath.trim() || null,
      workingDir: d.workingDir.trim() || null,
      launchArgs: d.launchArgs.trim() || null,
      launchUri: d.launchUri.trim() || null,
      platform: d.platform,
      genres: d.genres.split(',').map((x) => x.trim()).filter(Boolean),
      description: d.description.trim() || null,
      tags: d.tags,
      releaseYear: d.releaseYear ? Number(d.releaseYear) || null : null,
      coverPath: d.coverPath,
      heroPath: d.heroPath,
      logoPath: d.logoPath,
      coverUrl: d.coverUrl,
      heroUrl: d.heroUrl,
      logoUrl: d.logoUrl,
      steamAppid: d.steamAppid,
      storeUrl: d.storeUrl,
      developer: d.developer,
      userEdited: true,
      metaStatus: d.coverUrl || d.description ? 'ok' : 'manual',
    };
    try {
      if (game) {
        await useLibrary.getState().patch(game.id, data);
      } else {
        const g = await api.gameSave({ ...data, id: '', favorite: false, rouletteExcluded: false, platformPlaytime: 0, installed: true, sourceId: '', addedAt: 0 } as Game);
        useLibrary.getState().setLocal(g);
        void useLibrary.getState().reloadHistory();
      }
      toast({ kind: 'success', title: t('editor.saved') });
      useProgress.getState().evaluate();
      close();
    } catch (e) {
      const m = errText(e);
      toast({ kind: 'error', title: m === 'URI_NOT_ALLOWED' ? t('editor.uri') : m });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!editor}
      onClose={close}
      width={820}
      title={game ? t('editor.titleEdit', { name: game.name }) : t('editor.titleAdd')}
      footer={
        <>
          <Button variant="outline" icon={<Sparkles size={16} />} loading={fetching} onClick={fetchMeta} className="mr-auto">
            {fetching ? t('editor.fetching') : t('editor.fetch')}
          </Button>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" loading={saving} onClick={save}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_200px] gap-6">
        <div className="space-y-4">
          <Field label={t('editor.name')}>
            <Input value={d.name} onChange={(e) => up({ name: e.target.value })} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('editor.platform')}>
              <Select
                value={d.platform}
                onChange={(v) => up({ platform: v })}
                className="w-full"
                options={PLATFORMS.map((p) => ({ value: p, label: t(`platform.${p}`), icon: <PlatformIcon id={p} size={15} /> }))}
              />
            </Field>
            <Field label={t('editor.year')}>
              <Input value={d.releaseYear} inputMode="numeric" maxLength={4} onChange={(e) => up({ releaseYear: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </div>
          <Field label={t('editor.exe')}>
            <div className="flex gap-2">
              <Input className="flex-1" value={d.exePath} onChange={(e) => up({ exePath: e.target.value })} placeholder="C:\\Games\\…\\game.exe" />
              <Button icon={<FolderOpen size={16} />} onClick={pickExe}>
                {t('common.browse')}
              </Button>
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('editor.workingDir')}>
              <div className="flex gap-2">
                <Input className="flex-1" value={d.workingDir} onChange={(e) => up({ workingDir: e.target.value })} />
                <IconButton label={t('common.browse')} variant="outline" onClick={pickDir}>
                  <FolderOpen size={16} />
                </IconButton>
              </div>
            </Field>
            <Field label={t('editor.args')}>
              <Input value={d.launchArgs} onChange={(e) => up({ launchArgs: e.target.value })} placeholder="-windowed" />
            </Field>
          </div>
          <Field label={t('editor.uri')}>
            <Input value={d.launchUri} onChange={(e) => up({ launchUri: e.target.value })} placeholder="steam://rungameid/…" />
          </Field>
          <Field label={t('editor.genres')} hint={t('editor.genresHint')}>
            <Input value={d.genres} onChange={(e) => up({ genres: e.target.value })} />
          </Field>
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-fg-2">{t('editor.tags')}</div>
            <div className="flex flex-wrap gap-2">
              {TAGS.map((tg) => (
                <Chip key={tg} active={d.tags.includes(tg)} onClick={() => up({ tags: d.tags.includes(tg) ? d.tags.filter((x) => x !== tg) : [...d.tags, tg] })}>
                  {t(`tags.${tg}`)}
                </Chip>
              ))}
            </div>
          </div>
          <Field label={t('editor.description')}>
            <Textarea value={d.description} onChange={(e) => up({ description: e.target.value })} rows={4} />
          </Field>
        </div>
        <div className="space-y-4">
          <ImagePick label={t('editor.cover')} tall path={d.coverPath} onPick={() => pickImage('coverPath')} onClear={() => up({ coverPath: null, coverUrl: null })} />
          <ImagePick label={t('editor.hero')} path={d.heroPath} onPick={() => pickImage('heroPath')} onClear={() => up({ heroPath: null, heroUrl: null })} />
          <ImagePick label={t('editor.logo')} path={d.logoPath} onPick={() => pickImage('logoPath')} onClear={() => up({ logoPath: null, logoUrl: null })} />
        </div>
      </div>
    </Modal>
  );
}
