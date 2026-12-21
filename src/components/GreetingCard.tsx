import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { Gift } from 'lucide-react';
import {
  CARD_THEMES,
  DEFAULT_CARD_ILLUSTRATION,
  splitMessageParagraphs,
  type CardThemeId,
} from '../lib/cardUtils';

const SANTA_CUTOUT_IMAGE =
  '/assets/aistudio/Santa_s_Festive_Gift_Greeting_a2ae4e1c.png';

interface GreetingCardProps {
  receiverName: string;
  senderName?: string;
  message: string;
  theme: CardThemeId;
  photoDataUrl?: string | null;
  compact?: boolean;
  isOpen?: boolean;
  animateLines?: boolean;
  onClose?: () => void;
  onCelebrate?: () => void;
}

/** Crisp symmetrical Victorian filigree corner bracket */
function CornerFiligree({
  color,
  className = '',
}: {
  color: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 44"
      fill="none"
      className={`pointer-events-none h-9 w-9 sm:h-11 sm:w-11 ${className}`}
    >
      <path
        d="M2 42V14C2 7.37258 7.37258 2 14 2H42"
        stroke={color}
        strokeWidth="1.25"
        strokeOpacity="0.82"
      />
      <path
        d="M6 34V15C6 10.0294 10.0294 6 15 6H34"
        stroke={color}
        strokeWidth="0.7"
        strokeOpacity="0.45"
      />
      <path
        d="M2 14C7.5 14 14 7.5 14 2"
        stroke={color}
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
      <path
        d="M11 11L13.2 8.2L15.4 11L13.2 13.8Z"
        fill={color}
        fillOpacity="0.75"
      />
      <circle cx="14" cy="2" r="1.4" fill={color} fillOpacity="0.85" />
      <circle cx="2" cy="14" r="1.4" fill={color} fillOpacity="0.85" />
    </svg>
  );
}

/** Delicate 8-point North Star crest */
function NorthStarEmblem({
  color,
  className = 'h-4 w-4',
}: {
  color: string;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M12 1L13.85 9.2L22 12L13.85 14.8L12 23L10.15 14.8L2 12L10.15 9.2L12 1Z"
        fill={color}
      />
      <path
        d="M12 5.2L13.1 10.6L18.5 12L13.1 13.4L12 18.8L10.9 13.4L5.5 12L10.9 10.6L12 5.2Z"
        fill="#fff8e8"
        fillOpacity="0.72"
      />
    </svg>
  );
}

/** Delicate hanging ornament silhouette on a slender gold thread */
function HangingBauble({
  accentColor,
  bulbFill,
  height,
  delay,
}: {
  accentColor: string;
  bulbFill: string;
  height: number;
  delay: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="animate-ornament-sway pointer-events-none flex flex-col items-center"
      style={{ animationDelay: delay }}
    >
      <div
        style={{
          width: 1,
          height,
          background: `linear-gradient(to bottom, ${accentColor}15, ${accentColor}cc)`,
        }}
      />
      <svg viewBox="0 0 22 26" className="h-6 w-5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
        <rect x="8.5" y="1" width="5" height="3.2" rx="0.8" fill={accentColor} />
        <circle cx="11" cy="14" r="9" fill={bulbFill} stroke={accentColor} strokeWidth="0.9" />
        <path
          d="M3.2 12.2C7.2 15.2 14.8 15.2 18.8 12.2"
          stroke={accentColor}
          strokeWidth="0.85"
          strokeOpacity="0.8"
          fill="none"
        />
        <ellipse cx="7.8" cy="10.2" rx="2.1" ry="3.2" fill="#ffffff" fillOpacity="0.24" />
        <circle cx="11" cy="14" r="1.4" fill="#fff7dd" fillOpacity="0.85" />
      </svg>
    </div>
  );
}

const CARD_TWINKLES = [
  { top: '12%', left: '7%', size: 6, delay: '0s' },
  { top: '19%', right: '11%', size: 8, delay: '1.1s' },
  { bottom: '18%', left: '9%', size: 7, delay: '0.6s' },
  { bottom: '14%', right: '7%', size: 6, delay: '1.8s' },
  { top: '54%', left: '4%', size: 5, delay: '2.2s' },
  { top: '42%', right: '4%', size: 5, delay: '0.9s' },
];

export function GreetingCard({
  receiverName,
  senderName,
  message,
  theme,
  photoDataUrl,
  compact = false,
  isOpen = true,
  animateLines = true,
  onClose,
  onCelebrate,
}: GreetingCardProps) {
  const themeConfig = CARD_THEMES[theme] ?? CARD_THEMES['midnight-gold'];
  const paragraphs = splitMessageParagraphs(message);
  const displayName = receiverName.trim() || 'Dear Friend';
  const displaySender = senderName?.trim();
  const frameSrc = photoDataUrl || themeConfig.defaultIllustration || DEFAULT_CARD_ILLUSTRATION;
  const isCustomPhoto = Boolean(photoDataUrl);
  const isFrost = theme === 'frost-crystal';
  const accentHex = themeConfig.accentColor;
  const headlineGradientClass = isFrost ? 'text-frost-gradient' : 'text-gold-gradient';
  const senderInitial = displaySender ? displaySender.charAt(0).toUpperCase() : '';

  const baubleFill =
    theme === 'emerald-pine'
      ? '#175440'
      : theme === 'frost-crystal'
        ? '#265c8f'
        : theme === 'royal-crimson'
          ? '#871d2e'
          : '#7b1a2a';

  const cardRef = useRef<HTMLElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 5.2,
      ry: (px - 0.5) * 6.4,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  };

  return (
    <motion.div
      initial={animateLines ? { opacity: 0, y: 30, scale: 0.94, rotateX: 9 } : false}
      animate={isOpen ? { opacity: 1, y: 0, scale: 1, rotateX: 0 } : { opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformPerspective: 1200 }}
      className={`relative mx-auto w-full ${compact ? 'max-w-[530px]' : 'max-w-[860px]'}`}
    >
      {/* Layered stacked cotton-paper backing giving the card tangible heirloom thickness */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 -bottom-2 top-2 rounded-[22px] border border-white/10 bg-[#071022]/85 shadow-2xl sm:inset-x-5 sm:-bottom-2.5"
      />

      <motion.article
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
        transition={{ type: 'spring', stiffness: 220, damping: 24, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d', transformPerspective: 1200 }}
        className={`${themeConfig.surfaceClass} relative overflow-hidden rounded-[22px] text-[#f4f8fc] ${
          compact
            ? 'px-5 pt-6 pb-6 sm:px-7 sm:pt-7 sm:pb-7'
            : 'px-4 pt-5 pb-5 sm:px-10 sm:pt-10 sm:pb-9'
        }`}
      >
        {/* Interactive warm foil glare following cursor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 0.55 : 0,
            background: `radial-gradient(circle 340px at ${tilt.gx}% ${tilt.gy}%, ${accentHex}2a, transparent 62%)`,
          }}
        />

        {/* Lazy diagonal gold-foil sheen sweep */}
        <div
          aria-hidden="true"
          className="animate-foil-sweep pointer-events-none absolute inset-y-0 left-0 z-[2] w-1/3"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentHex}1c, rgba(255,250,235,0.2), transparent)`,
          }}
        />

        {/* Double hairline gilded inset frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 z-[3] rounded-[16px] border sm:inset-3.5"
          style={{ borderColor: `${accentHex}52` }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[14px] z-[3] rounded-[12px] border border-dashed sm:inset-[19px]"
          style={{ borderColor: `${accentHex}22` }}
        />

        {/* Four ornate Victorian corner filigree brackets */}
        <CornerFiligree color={accentHex} className="absolute top-2.5 left-2.5 z-[4] sm:top-3.5 sm:left-3.5" />
        <CornerFiligree
          color={accentHex}
          className="absolute top-2.5 right-2.5 z-[4] scale-x-[-1] sm:top-3.5 sm:right-3.5"
        />
        <CornerFiligree
          color={accentHex}
          className="absolute bottom-2.5 left-2.5 z-[4] scale-y-[-1] sm:bottom-3.5 sm:left-3.5"
        />
        <CornerFiligree
          color={accentHex}
          className="absolute right-2.5 bottom-2.5 z-[4] scale-[-1] sm:right-3.5 sm:bottom-3.5"
        />

        {/* Delicate swaying hanging ornaments tucked neatly inside top edge (desktop full card) */}
        {!compact && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-10 z-[5] hidden items-start gap-3 sm:flex"
          >
            <HangingBauble accentColor={accentHex} bulbFill={baubleFill} height={26} delay="0s" />
            <HangingBauble accentColor={accentHex} bulbFill={themeConfig.sealColor} height={42} delay="1.2s" />
          </div>
        )}

        {/* Twinkling ambient card starlight flecks */}
        {CARD_TWINKLES.map((t, i) => (
          <div
            key={i}
            aria-hidden="true"
            className="animate-twinkle pointer-events-none absolute z-[3]"
            style={{
              top: t.top,
              left: t.left,
              right: t.right,
              bottom: t.bottom,
              width: t.size,
              height: t.size,
              animationDelay: t.delay,
            }}
          >
            <NorthStarEmblem color={accentHex} className="h-full w-full opacity-70" />
          </div>
        ))}

        {/* Card inner layout */}
        <div
          className={`relative z-10 grid gap-3.5 sm:gap-7 ${
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12 md:items-center md:gap-9'
          }`}
        >
          {/* Heirloom Arched Gallery Portrait / Holiday Illustration Column */}
          <div className={compact ? 'mx-auto w-full max-w-[380px]' : 'md:col-span-5'}>
            <div className="relative pt-3">
              {/* North Star finial crowning the top peak of the arch */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#081224] p-1 shadow-[0_0_18px_rgba(246,223,157,0.45)]"
                style={{ border: `1px solid ${accentHex}aa` }}
              >
                <NorthStarEmblem color={accentHex} className="h-4 w-4" />
              </div>

              {/* Double-beveled metallic arch frame */}
              <div
                className="relative overflow-hidden rounded-t-[130px] rounded-b-2xl p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.5)] sm:rounded-t-[160px] sm:p-2"
                style={{
                  border: `1px solid ${themeConfig.borderColor}`,
                  background: `linear-gradient(155deg, ${accentHex}44, rgba(8,16,34,0.65) 55%, ${accentHex}24)`,
                }}
              >
                <div
                  className={`relative w-full overflow-hidden rounded-t-[122px] rounded-b-xl bg-[#060f20] sm:rounded-t-[152px] ${
                    compact ? 'aspect-[16/11]' : 'aspect-[16/10] md:aspect-[4/4.35]'
                  }`}
                  style={{ boxShadow: 'inset 0 0 24px rgba(0,0,0,0.55)' }}
                >
                  <img
                    src={frameSrc}
                    alt={
                      isCustomPhoto
                        ? `Holiday portrait for ${displayName}`
                        : 'Santa Claus flying in his golden sleigh pulled by reindeer beneath the northern lights'
                    }
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover transition-transform duration-700 hover:scale-[1.04] ${
                      isCustomPhoto ? 'object-center' : 'object-[64%_42%] sm:object-[62%_42%]'
                    }`}
                  />
                  {/* Subtle inner gilded vignette framing the art */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040914]/55 via-transparent to-[#f6df9d]/6"
                  />
                </div>
              </div>
            </div>

            {/* Subtle engraved plate label underneath arch */}
            <div className="mt-3 flex items-center justify-center gap-2.5 text-[11px] font-medium tracking-[0.18em] uppercase text-[#cbdbee]">
              <span
                aria-hidden="true"
                className="h-px w-6"
                style={{ backgroundColor: `${accentHex}55` }}
              />
              <span>{themeConfig.label}</span>
              <span aria-hidden="true" style={{ color: accentHex }}>
                ◆
              </span>
              <span>2026</span>
              <span
                aria-hidden="true"
                className="h-px w-6"
                style={{ backgroundColor: `${accentHex}55` }}
              />
            </div>
          </div>

          {/* Personalized Greeting Letter Column */}
          <div className={compact ? 'text-center' : 'text-center md:col-span-7 md:text-left'}>
            {/* Tracked Season's Greetings eyebrow with flanking hairline rules */}
            <motion.div
              initial={animateLines ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: animateLines ? 0.14 : 0, duration: 0.5 }}
              className={`flex items-center gap-2.5 ${
                compact ? 'justify-center' : 'justify-center md:justify-start'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-px w-7"
                style={{ background: `linear-gradient(90deg, transparent, ${accentHex})` }}
              />
              <NorthStarEmblem color={accentHex} className="h-3.5 w-3.5" />
              <p
                className="text-[11px] font-semibold tracking-[0.26em] uppercase"
                style={{ color: isFrost ? '#cbe7fc' : '#f1cf82' }}
              >
                Season’s Greetings
              </p>
              <NorthStarEmblem color={accentHex} className="h-3.5 w-3.5" />
              <span
                aria-hidden="true"
                className={`h-px w-7 ${compact ? '' : 'md:hidden'}`}
                style={{ background: `linear-gradient(90deg, ${accentHex}, transparent)` }}
              />
            </motion.div>

            {/* Stacked heirloom typography headline */}
            <motion.div
              initial={animateLines ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: animateLines ? 0.24 : 0, duration: 0.58 }}
              className="mt-2.5 sm:mt-3"
            >
              <p
                className={`font-display italic font-medium tracking-wide text-[#f4efe3]/92 ${
                  compact ? 'text-2xl sm:text-[26px]' : 'text-2xl sm:text-3xl'
                }`}
              >
                Merry Christmas,
              </p>
              <h2
                className={`font-display ${headlineGradientClass} mt-0.5 font-semibold leading-[1.03] [text-wrap:balance] drop-shadow-[0_2px_18px_rgba(228,184,94,0.2)] ${
                  compact ? 'text-4xl sm:text-[42px]' : 'text-4xl sm:text-6xl'
                }`}
              >
                {displayName}
              </h2>
            </motion.div>

            {/* Ornamental diamond filigree divider */}
            <div
              aria-hidden="true"
              className={`my-3.5 flex items-center gap-2 sm:my-4 ${
                compact ? 'justify-center' : 'justify-center md:justify-start'
              }`}
            >
              <div
                className="h-px w-16 sm:w-20"
                style={{ background: `linear-gradient(90deg, transparent, ${accentHex}aa)` }}
              />
              <span
                className="h-2 w-2 rotate-45 border"
                style={{ borderColor: accentHex, backgroundColor: `${accentHex}30` }}
              />
              <div
                className="h-px w-16 sm:w-20"
                style={{ background: `linear-gradient(90deg, ${accentHex}aa, transparent)` }}
              />
            </div>

            {/* Warm letter body */}
            <div
              className={`space-y-2.5 text-[#ebf2fa] sm:space-y-3 ${
                compact
                  ? 'mx-auto max-w-[400px] text-[13.5px] leading-[1.68]'
                  : 'mx-auto max-w-[480px] text-[14.5px] leading-[1.72] sm:text-[15.5px] md:mx-0'
              }`}
            >
              {paragraphs.map((line, index) => (
                <motion.p
                  key={`${index}-${line.slice(0, 12)}`}
                  initial={animateLines ? { opacity: 0, y: 10 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: animateLines ? 0.36 + index * 0.18 : 0,
                    duration: 0.55,
                  }}
                >
                  {line}
                </motion.p>
              ))}
            </div>

            {/* Embossed wax seal + sender signature paired with joyful Santa gift cutout */}
            <div
              className={`mt-4 flex items-end gap-3 sm:mt-5 ${
                compact
                  ? 'justify-between'
                  : 'justify-between md:mt-5 md:gap-4'
              }`}
            >
              {displaySender ? (
                <motion.div
                  initial={animateLines ? { opacity: 0, y: 10 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: animateLines ? 0.48 + paragraphs.length * 0.18 : 0,
                    duration: 0.55,
                  }}
                  className="flex min-w-0 items-center gap-3 pb-2 sm:gap-3.5"
                >
                  <div className="relative flex shrink-0 flex-col items-center">
                    {/* Tiny satin ribbon tails tucked underneath the wax seal */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-8 flex gap-1"
                    >
                      <span
                        className="h-5 w-2.5 -rotate-[14deg] rounded-b-[2px] brightness-125 shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                        style={{
                          backgroundColor: themeConfig.sealColor,
                          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
                        }}
                      />
                      <span
                        className="h-5 w-2.5 rotate-[14deg] rounded-b-[2px] brightness-110 shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                        style={{
                          backgroundColor: themeConfig.sealColor,
                          clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
                        }}
                      />
                    </div>
                    {/* Embossed wax seal medallion */}
                    <div
                      aria-hidden="true"
                      className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full shadow-[0_6px_16px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.28),inset_0_-3px_6px_rgba(0,0,0,0.45)] sm:h-12 sm:w-12"
                      style={{
                        background: `radial-gradient(circle at 35% 30%, ${themeConfig.sealColor}ee, ${themeConfig.sealColor} 60%, #1a0c0e 100%)`,
                        border: `2px solid ${accentHex}75`,
                      }}
                    >
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-full border sm:h-9 sm:w-9"
                        style={{ borderColor: `${accentHex}85` }}
                      >
                        {senderInitial ? (
                          <span
                            className="font-display text-lg font-semibold leading-none sm:text-xl"
                            style={{ color: '#fff3d4' }}
                          >
                            {senderInitial}
                          </span>
                        ) : (
                          <NorthStarEmblem color="#fff3d4" className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="min-w-0 text-left">
                    <p className="text-xs italic text-[#b9cde6]">With lots of love,</p>
                    <p
                      className={`font-display truncate text-2xl font-semibold leading-tight sm:text-[28px] ${
                        isFrost ? 'text-[#d8f0ff]' : 'text-[#fae2a0]'
                      }`}
                    >
                      {displaySender}
                    </p>
                  </div>
                </motion.div>
              ) : (
                <div />
              )}

              {/* Cheerful Santa holding gift box pop-up illustration */}
              <motion.div
                initial={animateLines ? { opacity: 0, scale: 0.88, y: 14 } : false}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  delay: animateLines ? 0.52 + paragraphs.length * 0.14 : 0,
                  duration: 0.6,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`pointer-events-none relative shrink-0 select-none ${
                  compact
                    ? 'w-24 sm:w-[116px] -mb-2 -mr-1'
                    : 'w-[86px] -mb-1 sm:w-28 md:w-32 lg:w-[144px] md:-mb-3 md:-mr-2'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 bottom-1 top-3 rounded-full blur-2xl"
                  style={{ background: `${accentHex}26` }}
                />
                <img
                  src={SANTA_CUTOUT_IMAGE}
                  alt="Smiling Santa Claus holding a wrapped red gift box and sack of toys"
                  className="relative z-10 h-auto w-full object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.62)]"
                />
              </motion.div>
            </div>

            {/* Action buttons (only shown on full opened card inside 3D village) */}
            {!compact && (onClose || onCelebrate) && (
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 sm:mt-5 sm:gap-3 md:justify-start">
                {onCelebrate && (
                  <button
                    type="button"
                    onClick={onCelebrate}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-[#081224] shadow-[0_10px_28px_rgba(228,184,94,0.3)] transition-all duration-200 hover:scale-[1.02] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
                    style={{
                      background: isFrost
                        ? 'linear-gradient(125deg, #dff2ff 0%, #9ad0f5 100%)'
                        : 'linear-gradient(125deg, #fae2a0 0%, #e4b85e 60%, #d49f3f 100%)',
                    }}
                  >
                    <Gift className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2} />
                    <span>Open All Gifts</span>
                  </button>
                )}
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center whitespace-nowrap rounded-xl border border-white/22 px-3.5 py-2 text-xs font-medium text-[#e8f0fa] transition-colors hover:border-[#e4b85e]/65 hover:text-[#f6df9d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] sm:px-4 sm:py-2.5 sm:text-sm"
                  >
                    Explore 3D Village
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.article>
    </motion.div>
  );
}
