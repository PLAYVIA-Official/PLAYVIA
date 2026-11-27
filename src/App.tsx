import { lazy, Suspense } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { TitleBar } from './layout/TitleBar';
import { Sidebar } from './layout/Sidebar';
import { useAppearance, useGamepad, useHotkeys, useVisibility } from './layout/effects';
import { useRouter } from './store/router';
import { useSettings } from './store/settings';
import { ConfirmHost, ContextMenuHost, PromptHost, ToastHost } from './ui/Overlays';
import { Spinner } from './ui/Feedback';
import { GameEditor } from './features/library/GameEditor';
import { ScanDialog } from './features/scan/ScanDialog';
import { SearchPalette } from './features/search/SearchPalette';
import { Onboarding } from './pages/Onboarding';
import { CloseHintModal, DonateModal } from './features/support/Support';
import { HomePage } from './pages/Home';
import { LibraryPage } from './pages/Library';

const GamePage = lazy(() => import('./pages/Game'));
const RoulettePage = lazy(() => import('./pages/Roulette'));
const FriendsPage = lazy(() => import('./pages/Friends'));
const TogetherPage = lazy(() => import('./pages/Together'));
const CatalogPage = lazy(() => import('./pages/Catalog'));
const CatalogGamePage = lazy(() => import('./pages/CatalogGame'));
const WishlistPage = lazy(() => import('./pages/Wishlist'));
const CollectionsPage = lazy(() => import('./pages/Collections'));
const SessionsPage = lazy(() => import('./pages/Sessions'));
const GameAchievementsPage = lazy(() => import('./pages/GameAchievements'));
const AboutPage = lazy(() => import('./pages/About'));
const FavoritesPage = lazy(() => import('./pages/Favorites'));
const ChallengesPage = lazy(() => import('./pages/Challenges'));
const StatsPage = lazy(() => import('./pages/Stats'));
const WrappedPage = lazy(() => import('./pages/Wrapped'));
const HistoryPage = lazy(() => import('./pages/History'));
const AchievementsPage = lazy(() => import('./pages/Achievements'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const ProfilePage = lazy(() => import('./pages/Profile'));
const PlatformsPage = lazy(() => import('./pages/Platforms'));

function Page() {
  const route = useRouter((s) => s.route);
  switch (route.name) {
    case 'home':
      return <HomePage />;
    case 'library':
      return <LibraryPage />;
    case 'installed':
      return <LibraryPage preset="installed" />;
    case 'uninstalled':
      return <LibraryPage preset="uninstalled" />;
    case 'catalog':
      return <CatalogPage />;
    case 'catalogGame':
      return <CatalogGamePage id={route.params?.id ?? ''} />;
    case 'wishlist':
      return <WishlistPage />;
    case 'collections':
      return <CollectionsPage />;
    case 'together':
      return <TogetherPage />;
    case 'sessions':
      return <SessionsPage />;
    case 'gameAchievements':
      return <GameAchievementsPage id={route.params?.id ?? ''} />;
    case 'about':
      return <AboutPage />;
    case 'game':
      return <GamePage id={route.params?.id ?? ''} />;
    case 'roulette':
      return <RoulettePage />;
    case 'friends':
      return <FriendsPage />;
    case 'favorites':
      return <FavoritesPage />;
    case 'challenges':
      return <ChallengesPage />;
    case 'stats':
      return <StatsPage />;
    case 'wrapped':
      return <WrappedPage />;
    case 'history':
      return <HistoryPage />;
    case 'achievements':
      return <AchievementsPage />;
    case 'settings':
      return <SettingsPage section={route.params?.section} />;
    case 'profile':
      return <ProfilePage />;
    case 'platforms':
      return <PlatformsPage />;
  }
}

export function App() {
  useAppearance();
  useVisibility();
  useHotkeys();
  useGamepad();
  const onboarded = useSettings((s) => s.onboarded);
  const motionSetting = useSettings((s) => s.motion);
  const route = useRouter((s) => s.route);
  const key = route.name + (route.params?.id ?? '') + (route.params?.collection ?? '');

  return (
    <MotionConfig reducedMotion={motionSetting === 'off' ? 'always' : 'never'}>
      <div className="flex h-full flex-col">
        <TitleBar />
        {!onboarded ? (
          <Onboarding />
        ) : (
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <main id="page-scroll" className="relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: motionSetting === 'reduced' ? 0.1 : 0.2, ease: [0.2, 0, 0, 1] }}
                  className="min-h-full"
                >
                  <Suspense
                    fallback={
                      <div className="flex h-64 items-center justify-center text-fg-3">
                        <Spinner size={22} />
                      </div>
                    }
                  >
                    <Page />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        )}
      </div>
      <GameEditor />
      <DonateModal />
      <CloseHintModal />
      <ScanDialog />
      <SearchPalette />
      <ConfirmHost />
      <PromptHost />
      <ContextMenuHost />
      <ToastHost />
    </MotionConfig>
  );
}
