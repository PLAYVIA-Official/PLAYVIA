import { useState } from 'react';
import { Bug, Download, ExternalLink, Github, Heart, Lightbulb, ScrollText } from 'lucide-react';
import { useT } from '@/i18n';
import { useApp } from '@/store/app';
import { useUi, toast } from '@/store/ui';
import { LINKS } from '@/store/settings';
import { api } from '@/lib/api';
import { Page } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, SectionTitle } from '@/ui/Feedback';
import { Modal } from '@/ui/Overlays';
import { Logo } from '@/layout/Logo';
import { CHANGELOG, LICENSES } from '@/features/support/changelog';

function cmpVersion(a: string, b: string) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/** Проверка через GitHub Releases вашего репозитория (без отправки личных данных). */
export async function checkForUpdates(current: string, t: (k: 'about.upToDate' | 'about.available' | 'about.checkFailed', v?: Record<string, string>) => string) {
  try {
    const res = await fetch(LINKS.latestJson, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (res.status === 404) return toast({ kind: 'info', title: t('about.upToDate') });
    const j = (await res.json()) as { tag_name?: string; html_url?: string };
    const v = (j.tag_name ?? '').replace(/^v/, '');
    if (v && cmpVersion(v, current) > 0) {
      toast({ kind: 'success', title: t('about.available', { v }), action: { label: 'GitHub', run: () => void api.openExternal(j.html_url ?? LINKS.releases) } });
    } else toast({ kind: 'success', title: t('about.upToDate') });
  } catch {
    toast({ kind: 'error', title: t('about.checkFailed') });
  }
}

export default function AboutPage() {
  const { t, l } = useT();
  const version = useApp((s) => s.version);
  const [checking, setChecking] = useState(false);
  const [whatsNew, setWhatsNew] = useState(false);

  return (
    <Page>
      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-6 p-6">
          <Logo size={112} />
          <div className="min-w-0 flex-1">
            <h1 className="t-title">{t('app.name')}</h1>
            <div className="mt-1 text-fg-2">
              {t('about.version', { v: version })} · Windows Edition · Windows 10 / 11 x64
            </div>
            <p className="mt-3 max-w-[620px] text-fg-2">{t('settings.about.description')}</p>
            <p className="t-small mt-2 text-fg-3">{t('about.developer')}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line bg-bg/40 p-4">
          <Button
            variant="primary"
            icon={<Download size={16} />}
            loading={checking}
            onClick={async () => {
              setChecking(true);
              await checkForUpdates(version, t);
              setChecking(false);
            }}
          >
            {t('settings.about.check')}
          </Button>
          <Button icon={<ScrollText size={16} />} onClick={() => setWhatsNew(true)}>
            {t('about.whatsNew')}
          </Button>
          <Button icon={<Heart size={16} />} onClick={() => useUi.getState().setDonateOpen(true)}>
            {t('donate.cta')}
          </Button>
          <Button variant="ghost" icon={<Bug size={16} />} onClick={() => void api.openExternal(`${LINKS.issues}?labels=bug`)}>
            {t('about.bug')}
          </Button>
          <Button variant="ghost" icon={<Lightbulb size={16} />} onClick={() => void api.openExternal(`${LINKS.issues}?labels=enhancement`)}>
            {t('about.idea')}
          </Button>
          <Button variant="ghost" icon={<Github size={16} />} onClick={() => void api.openExternal(LINKS.github)}>
            GitHub
          </Button>
        </div>
      </Card>

      <SectionTitle>{t('settings.about.changelog')}</SectionTitle>
      <Card className="mb-6 divide-y divide-line">
        {CHANGELOG.map((c) => (
          <div key={c.v} className="p-4">
            <div className="mb-1 font-semibold">
              {c.v} <span className="t-small font-normal text-fg-3">· {c.date}</span>
            </div>
            <ul className="list-disc space-y-0.5 pl-5 text-fg-2">
              {c.items.map((x, i) => (
                <li key={i}>{l(x)}</li>
              ))}
            </ul>
          </div>
        ))}
      </Card>

      <SectionTitle>{t('settings.about.tech')}</SectionTitle>
      <Card className="mb-6 p-4 text-fg-2">Tauri 2 · Rust · WebView2 · React 18 · TypeScript · Tailwind CSS 4 · Motion · SQLite · Lucide · Inter · Steam Web API · RAWG · SteamGridDB</Card>

      <SectionTitle>{t('settings.about.licenses')}</SectionTitle>
      <Card className="mb-4 grid grid-cols-1 gap-x-8 gap-y-1.5 p-4 md:grid-cols-2">
        {LICENSES.map(([n, lic]) => (
          <div key={n} className="flex justify-between gap-3 text-sm">
            <span>{n}</span>
            <span className="text-fg-3">{lic}</span>
          </div>
        ))}
      </Card>
      <p className="t-small flex items-center gap-1.5 text-fg-3">
        <ExternalLink size={12} />
        {t('settings.about.disclaimer')}
      </p>

      <Modal open={whatsNew} onClose={() => setWhatsNew(false)} title={t('about.whatsNewTitle', { v: version })} width={560}>
        <ul className="list-disc space-y-1 pl-5 text-fg-2">
          {CHANGELOG[0].items.map((x, i) => (
            <li key={i}>{l(x)}</li>
          ))}
        </ul>
      </Modal>
    </Page>
  );
}
