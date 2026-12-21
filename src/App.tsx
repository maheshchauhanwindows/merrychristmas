import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WonderlandPage } from './pages/WonderlandPage';
import { AdminPage } from './pages/AdminPage';
import { StudioPage } from './pages/StudioPage';
import { parseAppRoute } from './lib/cardUtils';
import { testFirestoreConnection } from './lib/firebase';
import { CursorThemeProvider } from './lib/cursorThemes';

export default function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    void testFirestoreConnection();
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  const route = parseAppRoute(pathname);

  return (
    <ErrorBoundary>
      <CursorThemeProvider>
        <MotionConfig reducedMotion="user">
        {route.view === 'admin' ? (
          <AdminPage
            onNavigateHome={() => navigate('/')}
            onOpenCard={(cardId) => navigate(`/card/${encodeURIComponent(cardId)}`)}
          />
        ) : route.view === 'card' ? (
          <WonderlandPage
            cardId={route.cardId}
            onNavigateHome={() => navigate('/')}
          />
        ) : (
          <StudioPage
            onOpenCard={(cardId) => navigate(`/card/${encodeURIComponent(cardId)}`)}
          />
        )}
        </MotionConfig>
      </CursorThemeProvider>
    </ErrorBoundary>
  );
}
