import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Gift } from 'lucide-react';
import {
  WonderlandCanvas,
  type WonderlandCanvasHandle,
} from '../components/WonderlandCanvas';
import { HolidayLoader } from '../components/HolidayLoader';
import { GreetingCard } from '../components/GreetingCard';
import { ControlDock } from '../components/ControlDock';
import { SurpriseToast, type SurpriseNotice } from '../components/SurpriseToast';
import { getPublicCardById } from '../lib/cardService';
import {
  DEFAULT_MESSAGE_TEMPLATE,
  GIFT_SURPRISES,
  type GreetingCardRecord,
} from '../lib/cardUtils';
import { holidayAudio } from '../lib/holidayAudio';
import type { CameraPreset, SceneInteractionEvent } from '../three/WonderlandEngine';

interface WonderlandPageProps {
  cardId?: string;
  onNavigateHome: () => void;
}

const GENERIC_CARD: GreetingCardRecord = {
  id: 'public-wonderland',
  receiverName: 'Dear Friend',
  senderName: 'Northstar Noel',
  message: DEFAULT_MESSAGE_TEMPLATE,
  theme: 'midnight-gold',
  musicEnabled: true,
  hasPhoto: false,
  published: true,
  ownerUid: 'public',
  createdAtIso: '2026-12-21T00:00:00.000Z',
  updatedAtIso: '2026-12-21T00:00:00.000Z',
  photoDataUrl: null,
};

export function WonderlandPage({ cardId, onNavigateHome }: WonderlandPageProps) {
  const isPersonalizedRoute = Boolean(cardId);
  const canvasRef = useRef<WonderlandCanvasHandle | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const openCardTimerRef = useRef<number | null>(null);
  const noticeCounterRef = useRef(0);

  const [sceneReady, setSceneReady] = useState(false);
  const [cardLoading, setCardLoading] = useState(isPersonalizedRoute);
  const [cardData, setCardData] = useState<GreetingCardRecord | null>(
    isPersonalizedRoute ? null : GENERIC_CARD
  );
  const [cardNotFound, setCardNotFound] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);

  // Supports ?autostart=1 for instant inspection/skipping the intro curtain
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [cardOpen, setCardOpen] = useState(autostart);
  const [cardVersion, setCardVersion] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 640;
  });
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [notice, setNotice] = useState<SurpriseNotice | null>(null);

  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!cardId) {
      setCardData(GENERIC_CARD);
      setCardNotFound(false);
      setCardLoading(false);
      return;
    }

    let cancelled = false;
    setCardLoading(true);
    setCardNotFound(false);
    setCardOpen(autostart);

    getPublicCardById(cardId)
      .then((found) => {
        if (cancelled) return;
        if (!found) {
          setCardData(null);
          setCardNotFound(true);
        } else {
          setCardData(found);
          setCardNotFound(false);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setCardData(null);
        setCardNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setCardLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cardId, autostart]);

  // Smooth loader exit once both scene and card lookup are settled
  useEffect(() => {
    if (sceneReady && !cardLoading) {
      const id = window.setTimeout(() => setLoaderDone(true), isPersonalizedRoute ? 650 : 420);
      return () => window.clearTimeout(id);
    }
  }, [sceneReady, cardLoading, isPersonalizedRoute]);

  useEffect(() => {
    holidayAudio.setSfxEnabled(sfxEnabled);
  }, [sfxEnabled]);

  useEffect(() => {
    return () => {
      holidayAudio.stopMusic();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      if (openCardTimerRef.current) window.clearTimeout(openCardTimerRef.current);
    };
  }, []);

  // Keyboard shortcut H to toggle controls (Cinema / Zen mode)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        if (
          document.activeElement?.tagName === 'INPUT' ||
          document.activeElement?.tagName === 'TEXTAREA'
        ) {
          return;
        }
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showNotice = useCallback((title: string, note: string) => {
    noticeCounterRef.current += 1;
    setNotice({ id: noticeCounterRef.current, title, note });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 4200);
  }, []);

  const openCardWithGiftBox = useCallback(() => {
    if (cardOpen || cardNotFound || !cardData) return;
    canvasRef.current?.openHeroGiftBox(true);
    holidayAudio.playGiftOpenSparkle();

    if (openCardTimerRef.current) {
      window.clearTimeout(openCardTimerRef.current);
    }

    openCardTimerRef.current = window.setTimeout(() => {
      openCardTimerRef.current = null;
      setCardOpen(true);
      setCardVersion((v) => v + 1);
      holidayAudio.playCardUnfold();
      canvasRef.current?.celebrate();
      if (cardData.musicEnabled && !musicPlaying) {
        holidayAudio.startMusic();
        setMusicPlaying(true);
      }
    }, 520);
  }, [cardOpen, cardNotFound, cardData, musicPlaying]);

  const handleSceneInteract = useCallback(
    (evt: SceneInteractionEvent) => {
      if (evt.kind === 'card-gift') {
        openCardWithGiftBox();
      } else if (evt.kind === 'gift') {
        holidayAudio.playGiftOpenSparkle();
        const surprise = GIFT_SURPRISES[evt.index % GIFT_SURPRISES.length];
        showNotice(surprise.title, surprise.note);
      } else if (evt.kind === 'bell') {
        holidayAudio.playBellChime();
        showNotice('Silver Bells Chime', 'A warm holiday melody echoes softly across the snow.');
      } else if (evt.kind === 'globe') {
        holidayAudio.playSnowSwirl();
        showNotice(
          'Snow Globe Awakened',
          'A flurry of enchanted winter snowflakes swirls inside the crystal dome.'
        );
      } else if (evt.kind === 'ornament') {
        holidayAudio.playStarTwinkle();
        showNotice('Ornament Sparkle', 'Golden candlelight ripples through the Christmas tree.');
      } else if (evt.kind === 'star') {
        holidayAudio.playStarTwinkle();
        showNotice('Make a Christmas Wish', 'Your starlight shimmered brightly over the village.');
      } else if (evt.kind === 'santa') {
        holidayAudio.playBellChime();
        showNotice(
          "Santa's Sleigh Flies Overhead",
          'Magic stardust trails behind the reindeer across the aurora sky.'
        );
      }
    },
    [showNotice, openCardWithGiftBox]
  );

  const handleCloseCard = useCallback(() => {
    if (openCardTimerRef.current) {
      window.clearTimeout(openCardTimerRef.current);
      openCardTimerRef.current = null;
    }
    setCardOpen(false);
    canvasRef.current?.openHeroGiftBox(false);
  }, []);

  const handleReplay = () => {
    if (openCardTimerRef.current) {
      window.clearTimeout(openCardTimerRef.current);
      openCardTimerRef.current = null;
    }
    setCardOpen(false);
    setActivePreset('overview');
    canvasRef.current?.openHeroGiftBox(false);
    canvasRef.current?.setCameraPreset('overview');
    window.setTimeout(() => {
      setCardVersion((v) => v + 1);
    }, 120);
  };

  const handleToggleMusic = () => {
    const playing = holidayAudio.toggleMusic();
    setMusicPlaying(playing);
  };

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    canvasRef.current?.setCameraPreset(preset);
    if (preset === 'globe') {
      canvasRef.current?.swirlGlobe();
    }
  };

  const bodyState = cardNotFound
    ? 'not-found'
    : !loaderDone
      ? 'loading'
      : cardOpen
        ? 'card-open'
        : 'intro';

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden bg-[#040914] text-[#f4f8fc] ${
        cardOpen ? 'overflow-y-auto' : 'overflow-hidden'
      }`}
      data-state={bodyState}
    >
      {/* Full-viewport 3D Christmas Wonderland canvas */}
      <WonderlandCanvas
        ref={canvasRef}
        reducedMotion={reducedMotion}
        onInteract={handleSceneInteract}
        onReady={() => setSceneReady(true)}
      />

      {/* Gentle atmospheric vignette keeping center readable without blurring canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 bg-gradient-to-b from-[#040914]/56 via-transparent to-[#040914]/70"
      />

      {/* Minimal top bar (NO link to /admin anywhere on public site!) */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-20 flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={onNavigateHome}
          className="font-display pointer-events-auto whitespace-nowrap text-xl font-semibold tracking-wide text-[#f6df9d] transition-opacity hover:opacity-85 sm:text-2xl"
        >
          Northstar Noel
        </button>

        {isPersonalizedRoute && !cardNotFound && cardData && !cardOpen && loaderDone && (
          <button
            type="button"
            onClick={openCardWithGiftBox}
            aria-label={`Open Christmas gift for ${cardData.receiverName}`}
            className="surface-night pointer-events-auto inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#e4b85e]/45 px-3.5 py-2 text-xs font-semibold text-[#f6df9d] transition-transform duration-200 hover:scale-[1.03] hover:bg-[#e4b85e]/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
          >
            <Gift className="h-3.5 w-3.5 text-[#e4b85e]" strokeWidth={2} />
            <span className="hidden sm:inline">For {cardData.receiverName} · </span>
            <span>Open Gift</span>
          </button>
        )}
      </header>

      {/* Interactive 3D feedback toast */}
      <SurpriseToast notice={notice} onDismiss={() => setNotice(null)} />

      {/* Main foreground experience */}
      <main
        className={`pointer-events-none relative z-20 flex min-h-screen flex-col items-center justify-center px-4 pt-16 sm:px-6 sm:pt-20 ${
          cardOpen ? 'pb-20 sm:pb-28' : 'pb-24 sm:pb-28'
        }`}
      >
        <AnimatePresence mode="wait">
          {cardNotFound && loaderDone && (
            <motion.section
              key="not-found"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="surface-night pointer-events-auto max-w-md rounded-2xl p-8 text-center"
            >
              <h1 className="font-display text-gold-gradient text-4xl font-semibold">
                Card Not Found
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#c9d7ee]">
                This Christmas greeting link could not be found or is no longer published.
              </p>
              <button
                type="button"
                onClick={onNavigateHome}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#e4b85e] px-5 py-2.5 text-sm font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f]"
              >
                Visit the Winter Wonderland
              </button>
            </motion.section>
          )}

          {!cardNotFound && cardData && cardOpen && loaderDone && (
            <motion.div
              key={`opened-${cardVersion}`}
              className="pointer-events-auto w-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <GreetingCard
                receiverName={cardData.receiverName}
                senderName={cardData.senderName}
                message={cardData.message}
                theme={cardData.theme}
                photoDataUrl={cardData.photoDataUrl}
                isOpen={cardOpen}
                animateLines
                onCelebrate={() => {
                  canvasRef.current?.celebrate();
                  holidayAudio.playGiftOpenSparkle();
                  showNotice(
                    'All Gifts Opened',
                    'Every ribbon in the winter village glows with holiday warmth for you.'
                  );
                }}
                onClose={handleCloseCard}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Collapsible bottom control dock */}
      {loaderDone && (
        <ControlDock
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          musicPlaying={musicPlaying}
          onToggleMusic={handleToggleMusic}
          sfxEnabled={sfxEnabled}
          onToggleSfx={() => setSfxEnabled((s) => !s)}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={() => setReducedMotion((m) => !m)}
          activePreset={activePreset}
          onSelectPreset={handleSelectPreset}
          onOpenCard={openCardWithGiftBox}
          onReplay={isPersonalizedRoute ? handleReplay : undefined}
          cardOpen={cardOpen}
          showOpenButton={Boolean(cardData && !cardNotFound)}
        />
      )}

      {/* Full-screen loading animation */}
      <AnimatePresence>
        {!loaderDone && (
          <HolidayLoader
            visible={!loaderDone}
            label={
              isPersonalizedRoute
                ? 'Unwrapping your personal winter wonderland...'
                : 'Lighting the winter village...'
            }
          />
        )}
      </AnimatePresence>
    </div>
  );
}
