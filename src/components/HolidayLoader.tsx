import { motion } from 'framer-motion';
import { Snowflake } from 'lucide-react';

interface HolidayLoaderProps {
  visible: boolean;
  label?: string;
}

export function HolidayLoader({
  visible,
  label = 'Preparing the winter wonderland...',
}: HolidayLoaderProps) {
  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040914] px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full border border-[#e4b85e]/35"
          style={{
            background:
              'radial-gradient(circle, rgba(228,184,94,0.18) 0%, rgba(4,9,20,0) 72%)',
          }}
        />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
        >
          <Snowflake className="h-9 w-9 text-[#f6df9d]" strokeWidth={1.35} />
        </motion.div>
      </div>

      <h1 className="font-display mt-6 text-3xl font-semibold tracking-wide text-[#f6df9d] sm:text-4xl">
        MerryChristmas
      </h1>
      <p className="mt-2.5 text-sm tracking-wide text-[#b5cae6]">{label}</p>
    </motion.div>
  );
}
