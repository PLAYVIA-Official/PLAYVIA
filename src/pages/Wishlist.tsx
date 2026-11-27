import { Heart, Trash2 } from 'lucide-react';
import { useT } from '@/i18n';
import { useWishlist } from '@/store/wishlist';
import { go } from '@/store/router';
import { Page, PageHeader } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Card, EmptyState } from '@/ui/Feedback';

export default function WishlistPage() {
  const { t, lang } = useT();
  const { items, remove } = useWishlist();
  return (
    <Page wide>
      <PageHeader title={t('nav2.wishlist')} subtitle={t('wish.subtitle', { n: items.length })} actions={<Button onClick={() => go('catalog')}>{t('nav2.catalog')}</Button>} />
      {items.length === 0 ? (
        <Card>
          <EmptyState icon={<Heart size={26} />} title={t('wish.empty')} text={t('wish.emptyHint')} action={<Button variant="primary" onClick={() => go('catalog')}>{t('nav2.catalog')}</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {items.map((i) => {
            const upcoming = i.released && new Date(i.released).getTime() > Date.now();
            return (
              <div key={i.key} className="group min-w-0">
                <button onClick={() => go('catalogGame', { id: String(i.rawgId) })} className="block w-full text-left">
                  <div className="aspect-video overflow-hidden rounded-[10px] bg-[var(--cover-fallback)]">
                    {i.image && <img src={i.image} alt={i.name} loading="lazy" className="h-full w-full object-cover" />}
                  </div>
                </button>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{i.name}</div>
                    <div className={upcoming ? 't-small text-accent-2' : 't-small text-fg-3'}>
                      {i.released ? (upcoming ? t('wish.releases', { date: new Date(i.released).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-US') }) : i.released.slice(0, 4)) : 'TBA'}
                    </div>
                  </div>
                  <IconButton label={t('common.remove')} size="sm" onClick={() => remove(i.key)}>
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Page>
  );
}
