import { useT } from '@/i18n';
import { Page, PageHeader } from '@/ui/Page';
import { PlatformsPanel } from '@/features/platforms/PlatformsPanel';

export default function PlatformsPage() {
  const { t } = useT();
  return (
    <Page>
      <PageHeader title={t('nav.platforms')} subtitle={t('plat.subtitle')} />
      <PlatformsPanel />
    </Page>
  );
}
