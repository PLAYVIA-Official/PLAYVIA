import { FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useT } from '@/i18n';
import { useLibrary } from '@/store/library';
import { go } from '@/store/router';
import { ask, askText, useUi } from '@/store/ui';
import { promptNewCollection } from '@/features/library/gameMenu';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';
import { Cover } from '@/ui/GameArt';

export default function CollectionsPage() {
  const { t } = useT();
  const collections = useLibrary((s) => s.collections);
  const games = useLibrary((s) => s.games);
  const save = useLibrary((s) => s.saveCollections);

  return (
    <Page wide>
      <PageHeader
        title={t('nav2.collections')}
        subtitle={t('library.count', { n: collections.length, total: collections.length })}
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => void promptNewCollection()}>
            {t('library.newCollection')}
          </Button>
        }
      />
      {collections.length === 0 ? (
        <Card>
          <EmptyState icon={<FolderPlus size={26} />} title={t('library.noCollections')} text={t('lib2.collectionsHint')} />
        </Card>
      ) : (
        <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
          {collections.map((c) => {
            const covers = c.gameIds.map((id) => games.find((g) => g.id === id)).filter(Boolean).slice(0, 3);
            return (
              <button
                key={c.id}
                onClick={() => go('library', { collection: c.id })}
                onContextMenu={(e) => {
                  e.preventDefault();
                  useUi.getState().openCtx(e.clientX, e.clientY, [
                    {
                      label: t('common.rename'),
                      icon: <Pencil size={15} />,
                      run: async () => {
                        const name = await askText({ title: t('common.rename'), value: c.name });
                        if (name) await save(collections.map((x) => (x.id === c.id ? { ...x, name } : x)));
                      },
                    },
                    {
                      label: t('library.deleteCollection'),
                      icon: <Trash2 size={15} />,
                      danger: true,
                      run: async () => {
                        if (await ask({ title: `${t('library.deleteCollection')}: ${c.name}`, text: t('library.deleteCollectionText'), danger: true, confirm: t('common.delete') }))
                          await save(collections.filter((x) => x.id !== c.id));
                      },
                    },
                  ]);
                }}
                className="group rounded-[12px] border border-line bg-panel p-3 text-left transition-colors hover:border-fg-3"
              >
                <div className="relative mb-3 grid h-[150px] grid-cols-3 gap-1.5 overflow-hidden">
                  {covers.length ? (
                    covers.map((g) => (
                      <div key={g!.id} className="overflow-hidden rounded-[6px]">
                        <Cover game={g!} rounded={false} className="h-full !aspect-auto" />
                      </div>
                    ))
                  ) : (
                    <div className="col-span-3 flex items-center justify-center rounded-[8px] bg-hover text-fg-3">
                      <FolderPlus size={28} />
                    </div>
                  )}
                </div>
                <div className="truncate font-semibold">{c.name}</div>
                <div className="t-small text-fg-3">{t('common.games', { n: c.gameIds.length })}</div>
              </button>
            );
          })}
        </div>
      )}
    </Page>
  );
}
