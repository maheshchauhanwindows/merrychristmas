import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import {
  WonderlandEngine,
  type CameraPreset,
  type SceneInteractionEvent,
} from '../three/WonderlandEngine';
import { DEFAULT_CARD_ILLUSTRATION } from '../lib/cardUtils';

export interface WonderlandCanvasHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  celebrate: () => void;
  swirlGlobe: () => void;
  openHeroGiftBox: (open?: boolean) => void;
}

interface WonderlandCanvasProps {
  reducedMotion: boolean;
  onInteract: (evt: SceneInteractionEvent) => void;
  onReady?: () => void;
}

export const WonderlandCanvas = forwardRef<WonderlandCanvasHandle, WonderlandCanvasProps>(
  ({ reducedMotion, onInteract, onReady }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<WonderlandEngine | null>(null);
    const onInteractRef = useRef(onInteract);
    const onReadyRef = useRef(onReady);
    const [fallbackActive, setFallbackActive] = useState(false);

    onInteractRef.current = onInteract;
    onReadyRef.current = onReady;

    useImperativeHandle(
      ref,
      () => ({
        setCameraPreset(preset: CameraPreset) {
          engineRef.current?.setCameraPreset(preset);
        },
        celebrate() {
          engineRef.current?.triggerAllGiftsCelebrate();
        },
        swirlGlobe() {
          engineRef.current?.triggerSnowGlobeSwirl();
        },
        openHeroGiftBox(open = true) {
          engineRef.current?.triggerHeroCardGiftOpen(open);
        },
      }),
      []
    );

    useEffect(() => {
      if (reducedMotion || fallbackActive) {
        onReadyRef.current?.();
        return;
      }
      const mount = mountRef.current;
      if (!mount) return;

      try {
        const engine = new WonderlandEngine(mount, {
          onInteract: (evt) => onInteractRef.current(evt),
          onContextLost: () => setFallbackActive(true),
          onReady: () => onReadyRef.current?.(),
        });
        engineRef.current = engine;
        return () => {
          engine.dispose();
          engineRef.current = null;
        };
      } catch {
        setFallbackActive(true);
        onReadyRef.current?.();
      }
    }, [reducedMotion, fallbackActive]);

    if (reducedMotion || fallbackActive) {
      return (
        <div
          className="fixed inset-0 z-0 overflow-hidden bg-[#050c1d]"
          data-testid="wonderland-fallback"
        >
          <img
            src={DEFAULT_CARD_ILLUSTRATION}
            alt="Moonlit winter village with glowing cabin, Christmas tree, and aurora borealis"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#040914]/90 via-[#040914]/35 to-[#040914]/65" />
        </div>
      );
    }

    return (
      <div
        ref={mountRef}
        data-testid="wonderland-canvas"
        aria-label="Interactive 3D Christmas winter wonderland scene"
        className="fixed inset-0 z-0 h-full w-full overflow-hidden bg-[#050c1d]"
      />
    );
  }
);

WonderlandCanvas.displayName = 'WonderlandCanvas';
