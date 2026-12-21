import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export interface SurpriseNotice {
  id: number;
  title: string;
  note: string;
}

interface SurpriseToastProps {
  notice: SurpriseNotice | null;
  onDismiss: () => void;
}

export function SurpriseToast({ notice, onDismiss }: SurpriseToastProps) {
  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          key={notice.id}
          initial={{ opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="surface-night pointer-events-auto fixed top-16 left-1/2 z-40 w-[min(420px,92vw)] -translate-x-1/2 rounded-xl px-4 py-3 text-left"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-lg font-semibold leading-snug text-[#f6df9d]">
                {notice.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#d7e5f7]">{notice.note}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss message"
              className="rounded-md p-1 text-[#9fb6d4] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
