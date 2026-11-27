import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { open } from '@tauri-apps/plugin-dialog';
import { Check, FolderPlus, ImagePlus, Trash2 } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings, ACCENTS, ALL_PLATFORMS, type ThemeSetting } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { useLibrary } from '@/store/library';
import { useRouter } from '@/store/router';
import { api, errText } from '@/lib/api';
import { queueMetadata } from '@/lib/media';
import type { Detected, PlatformId, PlatformInfo } from '@/lib/types';
import { Button, IconButton } from '@/ui/Button';
import { Checkbox, Input, Radio } from '@/ui/Controls';
import { PlatformIcon } from '@/ui/icons';
import { Logo } from '@/layout/Logo';
import { Avatar } from '@/layout/Sidebar';
import { ReviewList, ScanRows, useScan } from '@/features/scan/scan';
import { cls } from '@/lib/format';
import { toast } from '@/store/ui';
import { useProgress } from '@/store/progress';

const STEPS = ['welcome', 'language', 'theme', 'profile', 'platforms', 'scan', 'review', 'finish'] as const;
type Step = (typeof STEPS)[number];

function ThemeTile({ id, active, onClick, label }: { id: Exclude<ThemeSetting, 'system'> | 'system'; active: boolean; onClick: () => void; label: string }) {
  const c = {
    dark: ['#101014', '#1C1C24', '#292932'],
    light: ['#F5F5F8', '#FFFFFF', '#E2E2E8'],
    amoled: ['#000000', '#101013', '#222228'],
    system: ['#101014', '#F5F5F8', '#292932'],
  }[id];
  return (
    <button onClick={onClick} className={cls('ease rounded-[12px] border p-2 text-left transition-colors', active ? 'border-accent bg-accent-soft' : 'border-line hover:bg-hover')}>
      <div className="relative mb-2 aspect-[16/10] overflow-hidden rounded-[8px]" style={{ background: id === 'system' ? `linear-gradient(135deg, ${c[0]} 50%, ${c[1]} 50%)` : c[0] }}>
        {id !== 'system' && (
          <>
            <div className="absolute top-0 bottom-0 left-0 w-1/4" style={{ background: c[1], borderRight: `1px solid ${c[2]}` }} />
            <div className="absolute top-3 right-3 left-[32%] h-3 rounded" style={{ background: c[1] }} />
            <div className="absolute right-3 bottom-3 left-[32%] grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="aspect-[2/3] rounded" style={{ background: i === 0 ? 'var(--accent)' : c[2] }} />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="flex items-center justify-between px-1 text-sm font-medium">
        {label}
        {active && <Check size={15} className="text-accent-2" />}
      </div>
    </button>
  );
}

export function Onboarding() {
  const { t } = useT();
  const s = useSettings();
  const profile = useProfile();
  const [step, setStep] = useState<Step>('welcome');
  const [info, setInfo] = useState<PlatformInfo[]>([]);
  const [platforms, setPlatforms] = useState<PlatformId[]>(s.library.platforms);
  const [folders, setFolders] = useState<string[]>(s.library.folders);
  const { rows, run, running } = useScan();
  const [found, setFound] = useState<Detected[]>([]);
  const [owned, setOwned] = useState<Detected[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [count, setCount] = useState(0);
  const idx = STEPS.indexOf(step);

  useEffect(() => {
    void api.platformsInfo().then((list) => {
      setInfo(list);
      // Preselect platforms whose launcher is installed
      setPlatforms(list.filter((p) => p.launcherFound).map((p) => p.id));
    });
  }, []);

  useEffect(() => {
    if (step !== 'scan') return;
    s.set({ library: { platforms: platforms.length ? platforms : ALL_PLATFORMS, folders } });
    void run(platforms, folders).then((all) => {
      // Купленные, но не установленные игры добавляются без ручной проверки
      const games = all.filter((g) => !g.ownedOnly);
      setOwned(all.filter((g) => g.ownedOnly));
      setFound(games);
      setSel(new Set(games.filter((g) => !g.needsReview || games.length < 60).map((g) => g.id)));
    });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = () => {
    s.set({ onboarded: true });
    useRouter.getState().replace(count > 0 ? 'library' : 'home');
    queueMetadata(useLibrary.getState().games);
    useProgress.getState().evaluate();
  };

  const doImport = async () => {
    setImporting(true);
    try {
      const chosen = found.filter((g) => sel.has(g.id));
      await api.gamesImport(chosen, [], true);
      if (owned.length) await api.gamesImport(owned, [], false);
      await useLibrary.getState().reloadGames();
      await useLibrary.getState().reloadHistory();
      setCount(useLibrary.getState().games.length);
      setStep('finish');
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    } finally {
      setImporting(false);
    }
  };

  const next = () => {
    if (step === 'review') return void doImport();
    if (step === 'finish') return finish();
    setStep(STEPS[idx + 1]);
  };
  const prev = () => idx > 0 && setStep(STEPS[idx - 1]);

  const pickAvatar = async () => {
    const f = await open({ filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (typeof f === 'string') profile.set({ avatarPath: await api.importFile(f, 'image') });
  };
  const addFolder = async () => {
    const f = await open({ directory: true, multiple: false });
    if (typeof f === 'string' && !folders.includes(f)) setFolders([...folders, f]);
  };

  return (
    <div className="flex min-h-0 flex-1 bg-bg">
      {/* stepper */}
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-line bg-sidebar p-6">
        <div className="mb-8 flex items-center gap-3">
          <Logo size={32} />
          <span className="font-semibold">{t('app.name')}</span>
        </div>
        <ol className="space-y-1">
          {STEPS.map((st, i) => (
            <li key={st} className={cls('flex h-9 items-center gap-3 rounded-[8px] px-2 text-sm', i === idx ? 'bg-hover font-medium text-fg' : i < idx ? 'text-fg-2' : 'text-fg-3')}>
              <span
                className={cls(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                  i < idx ? 'bg-accent text-accent-fg' : i === idx ? 'border-2 border-accent text-accent-2' : 'border border-line',
                )}
              >
                {i < idx ? <Check size={13} strokeWidth={3} /> : i + 1}
              </span>
              {t(`onboarding.steps.${st}`)}
            </li>
          ))}
        </ol>
        {step !== 'finish' && step !== 'review' && (
          <button onClick={() => s.set({ onboarded: true })} className="mt-auto text-left text-sm text-fg-3 hover:text-fg">
            {t('onboarding.skipAll')}
          </button>
        )}
      </aside>

      {/* content */}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="mx-auto flex min-h-full w-full max-w-[720px] flex-col justify-center px-10 py-10"
            >
              {step === 'welcome' && (
                <div>
                  <Logo size={72} />
                  <h1 className="t-display mt-6 mb-3">{t('onboarding.welcomeTitle')}</h1>
                  <p className="max-w-[560px] text-[15px] leading-relaxed text-fg-2">{t('onboarding.welcomeText')}</p>
                  <div className="mt-8 flex gap-3">
                    <Button variant="primary" size="lg" onClick={next}>
                      {t('onboarding.start')}
                    </Button>
                    <Button variant="ghost" size="lg" onClick={() => s.set({ onboarded: true })}>
                      {t('onboarding.skipAll')}
                    </Button>
                  </div>
                </div>
              )}

              {step === 'language' && (
                <div>
                  <h2 className="t-title mb-6">{t('onboarding.languageTitle')}</h2>
                  <div className="grid gap-2">
                    {(['ru', 'en', 'auto'] as const).map((l) => (
                      <Radio key={l} checked={s.language === l} onChange={() => s.set({ language: l })} label={t(`settings.language.${l}`)} />
                    ))}
                  </div>
                </div>
              )}

              {step === 'theme' && (
                <div>
                  <h2 className="t-title mb-6">{t('onboarding.themeTitle')}</h2>
                  <div className="grid grid-cols-4 gap-3">
                    {(['dark', 'light', 'amoled', 'system'] as const).map((th) => (
                      <ThemeTile key={th} id={th} active={s.theme === th} onClick={() => s.set({ theme: th })} label={t(`settings.appearance.themes.${th}`)} />
                    ))}
                  </div>
                  <h3 className="t-h mt-8 mb-3">{t('onboarding.accentTitle')}</h3>
                  <div className="flex gap-3">
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        aria-label={c}
                        onClick={() => s.set({ accent: c })}
                        className={cls('flex h-9 w-9 items-center justify-center rounded-full ring-offset-2 ring-offset-bg transition-transform hover:scale-110', s.accent.toLowerCase() === c.toLowerCase() && 'ring-2 ring-fg')}
                        style={{ background: c }}
                      >
                        {s.accent.toLowerCase() === c.toLowerCase() && <Check size={16} className="text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 'profile' && (
                <div>
                  <h2 className="t-title mb-1">{t('onboarding.profileTitle')}</h2>
                  <p className="mb-6 text-fg-2">{t('onboarding.profileText')}</p>
                  <div className="flex items-center gap-5">
                    <button onClick={pickAvatar} className="group relative" aria-label={t('profile.avatar')}>
                      <Avatar size={80} />
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <ImagePlus size={20} className="text-white" />
                      </span>
                    </button>
                    <Input
                      className="flex-1"
                      value={profile.name}
                      maxLength={32}
                      placeholder={t('profile.namePlaceholder')}
                      onChange={(e) => profile.set({ name: e.target.value })}
                      autoFocus
                    />
                  </div>
                </div>
              )}

              {step === 'platforms' && (
                <div>
                  <h2 className="t-title mb-1">{t('onboarding.platformsTitle')}</h2>
                  <p className="mb-5 text-fg-2">{t('onboarding.platformsText')}</p>
                  <div className="grid grid-cols-2 gap-2 rounded-[12px] border border-line bg-panel p-4">
                    {ALL_PLATFORMS.map((p) => {
                      const i = info.find((x) => x.id === p);
                      return (
                        <Checkbox
                          key={p}
                          checked={platforms.includes(p)}
                          onChange={(v) => setPlatforms(v ? [...platforms, p] : platforms.filter((x) => x !== p))}
                          label={
                            <span className="flex items-center gap-2">
                              <PlatformIcon id={p} size={15} className="text-fg-2" />
                              {t(`platform.${p}`)}
                            </span>
                          }
                          hint={i ? (i.launcherFound ? t('onboarding.detected') : t('onboarding.notDetected')) : '…'}
                        />
                      );
                    })}
                  </div>
                  <h3 className="t-h mt-6 mb-1">{t('onboarding.folders')}</h3>
                  <p className="t-small mb-3 text-fg-3">{t('onboarding.foldersHint')}</p>
                  <div className="space-y-2">
                    {folders.map((f) => (
                      <div key={f} className="flex h-10 items-center gap-3 rounded-[8px] border border-line bg-panel pr-1 pl-3">
                        <span className="flex-1 truncate">{f}</span>
                        <IconButton label={t('common.remove')} size="sm" onClick={() => setFolders(folders.filter((x) => x !== f))}>
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    ))}
                    <Button variant="outline" icon={<FolderPlus size={16} />} onClick={addFolder}>
                      {t('onboarding.addFolder')}
                    </Button>
                  </div>
                </div>
              )}

              {step === 'scan' && (
                <div>
                  <h2 className="t-title mb-5">{t('onboarding.scanTitle')}</h2>
                  <ScanRows rows={rows} />
                </div>
              )}

              {step === 'review' && (
                <div>
                  <h2 className="t-title mb-1">{t('onboarding.reviewTitle', { n: found.length })}</h2>
                  {found.length ? (
                    <>
                      <p className="mb-4 text-fg-2">{t('onboarding.reviewText')}</p>
                      <ReviewList games={found} selected={sel} setSelected={setSel} />
                    </>
                  ) : (
                    <p className="text-fg-2">{t('onboarding.reviewEmpty')}</p>
                  )}
                </div>
              )}

              {step === 'finish' && (
                <div>
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-[16px] bg-accent text-accent-fg">
                    <Check size={32} strokeWidth={2.5} />
                  </div>
                  <h1 className="t-display mb-2">{t('onboarding.finishTitle')}</h1>
                  <p className="text-[15px] text-fg-2">{t('onboarding.finishText', { n: count })}</p>
                  <Button variant="primary" size="lg" className="mt-8" onClick={finish}>
                    {t('onboarding.finishButton')}
                  </Button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        {step !== 'welcome' && step !== 'finish' && (
          <footer className="flex h-[72px] shrink-0 items-center justify-between border-t border-line px-10">
            <Button variant="ghost" onClick={prev} disabled={running || importing}>
              {t('common.prev')}
            </Button>
            <div className="t-small text-fg-3">
              {idx + 1} / {STEPS.length}
            </div>
            <Button variant="primary" onClick={next} disabled={running || (step === 'platforms' && !platforms.length && !folders.length)} loading={importing}>
              {step === 'review' ? (importing ? t('onboarding.importing') : `${t('common.add')} (${sel.size})`) : t('common.next')}
            </Button>
          </footer>
        )}
      </section>
    </div>
  );
}
