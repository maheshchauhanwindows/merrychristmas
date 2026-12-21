import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  ImagePlus,
  Link2,
  Loader2,
  MessageCircle,
  Music,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GreetingCard } from './GreetingCard';
import { createGreetingCard, resizeImageToDataUrl } from '../lib/cardService';
import {
  buildCardShareUrl,
  buildWhatsAppShareUrl,
  DEFAULT_MESSAGE_TEMPLATE,
  GreetingCardInputSchema,
  MAX_MESSAGE_LENGTH,
  MAX_RECEIVER_NAME,
  MAX_SENDER_NAME,
  THEME_LIST,
  type CardThemeId,
  type GreetingCardRecord,
} from '../lib/cardUtils';
import { auth, checkIsAuthorizedAdmin, signInWithGoogle } from '../lib/firebase';

interface PersonalizeModalProps {
  open: boolean;
  initialCard: GreetingCardRecord;
  onClose: () => void;
  onApplyCard: (card: GreetingCardRecord) => void;
}

export function PersonalizeModal({
  open,
  initialCard,
  onClose,
  onApplyCard,
}: PersonalizeModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [receiverName, setReceiverName] = useState(
    initialCard.receiverName === 'Dear Friend' ? '' : initialCard.receiverName
  );
  const [senderName, setSenderName] = useState(initialCard.senderName || '');
  const [message, setMessage] = useState(initialCard.message || DEFAULT_MESSAGE_TEMPLATE);
  const [theme, setTheme] = useState<CardThemeId>(initialCard.theme || 'midnight-gold');
  const [musicEnabled, setMusicEnabled] = useState(initialCard.musicEnabled);
  const [photo, setPhoto] = useState<{
    dataUrl: string;
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  } | null>(
    initialCard.photoDataUrl
      ? { dataUrl: initialCard.photoDataUrl, mimeType: 'image/jpeg' }
      : null
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  // Admin auth state for publishing permanent /card/:id share links
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReceiverName(
      initialCard.receiverName === 'Dear Friend' ? '' : initialCard.receiverName
    );
    setSenderName(initialCard.senderName || '');
    setMessage(initialCard.message || DEFAULT_MESSAGE_TEMPLATE);
    setTheme(initialCard.theme || 'midnight-gold');
    setMusicEnabled(initialCard.musicEnabled);
    setPhoto(
      initialCard.photoDataUrl
        ? { dataUrl: initialCard.photoDataUrl, mimeType: 'image/jpeg' }
        : null
    );
    setFormError(null);
    setSavedUrl(null);
    setCopied(false);
    setAuthNotice(null);
  }, [open, initialCard]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        const ok = await checkIsAuthorizedAdmin(user);
        setIsAdmin(ok);
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    setFormError(null);
    try {
      const optimized = await resizeImageToDataUrl(file);
      setPhoto(optimized);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validateFields = () => {
    const parsed = GreetingCardInputSchema.safeParse({
      receiverName: receiverName.trim(),
      senderName: senderName.trim(),
      message: message.trim(),
      theme,
      musicEnabled,
      published: true,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check the card details.');
      return null;
    }
    setFormError(null);
    return parsed.data;
  };

  const handleApplyAndOpen = (e: React.FormEvent) => {
    e.preventDefault();
    const validated = validateFields();
    if (!validated) return;
    const nowIso = new Date().toISOString();
    onApplyCard({
      id: `local-${Date.now()}`,
      ...validated,
      hasPhoto: Boolean(photo),
      ownerUid: 'local',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      photoDataUrl: photo?.dataUrl ?? null,
    });
    onClose();
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const user = await signInWithGoogle();
      const ok = await checkIsAuthorizedAdmin(user);
      setIsAdmin(ok);
      if (!ok) {
        setAuthNotice(
          'This account does not have publishing access. You can still apply and open your card right here.'
        );
      }
    } catch {
      setAuthNotice('Sign-in was canceled or blocked. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveShareLink = async () => {
    const validated = validateFields();
    if (!validated) return;
    setSaving(true);
    setFormError(null);
    setAuthNotice(null);
    try {
      const record = await createGreetingCard(validated, photo);
      const url = buildCardShareUrl(window.location.origin, record.id);
      setSavedUrl(url);
      onApplyCard(record);
    } catch {
      setFormError('Could not save the shareable link. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!savedUrl) return;
    try {
      await navigator.clipboard.writeText(savedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setFormError('Please select and copy the link manually.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="personalize-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#040914]/82 p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="personalize-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="surface-night relative my-auto w-full max-w-5xl rounded-2xl border border-[#e4b85e]/28 p-4 text-[#f4f8fc] shadow-[0_28px_80px_rgba(0,0,0,0.65)] sm:p-5"
          >
            {/* Header */}
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <h2
                  id="personalize-modal-title"
                  className="font-display text-gold-gradient text-2xl font-semibold sm:text-3xl"
                >
                  Personalize Your Greeting Card
                </h2>
                <p className="mt-1 text-xs text-[#c7d7ed] sm:text-sm">
                  Customize the name, message, photo, and theme with live preview.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close personalize modal"
                className="rounded-lg p-2 text-[#a8bfd9] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              {/* Left Form */}
              <form onSubmit={handleApplyAndOpen} className="space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="p-receiver-name"
                      className="mb-1.5 block text-xs font-medium text-[#dce8f8]"
                    >
                      Receiver&apos;s Name <span className="text-[#f3cf7f]">*</span>
                    </label>
                    <input
                      id="p-receiver-name"
                      type="text"
                      required
                      maxLength={MAX_RECEIVER_NAME}
                      value={receiverName}
                      onChange={(e) => setReceiverName(e.target.value)}
                      placeholder="e.g. Sophia"
                      className="w-full rounded-xl border border-white/14 bg-[#071226] px-3.5 py-2.5 text-sm text-[#f4f8fc] placeholder-[#6f87a6] transition-colors focus:border-[#e4b85e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="p-sender-name"
                      className="mb-1.5 block text-xs font-medium text-[#dce8f8]"
                    >
                      From (Optional)
                    </label>
                    <input
                      id="p-sender-name"
                      type="text"
                      maxLength={MAX_SENDER_NAME}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="e.g. Daniel"
                      className="w-full rounded-xl border border-white/14 bg-[#071226] px-3.5 py-2.5 text-sm text-[#f4f8fc] placeholder-[#6f87a6] transition-colors focus:border-[#e4b85e] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="p-message"
                    className="mb-1.5 block text-xs font-medium text-[#dce8f8]"
                  >
                    Christmas Message
                  </label>
                  <textarea
                    id="p-message"
                    rows={5}
                    maxLength={MAX_MESSAGE_LENGTH}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write a warm holiday wish..."
                    className="w-full resize-none rounded-xl border border-white/14 bg-[#071226] px-3.5 py-2.5 text-sm leading-relaxed text-[#f4f8fc] placeholder-[#6f87a6] transition-colors focus:border-[#e4b85e] focus:outline-none"
                  />
                </div>

                {/* Theme selector */}
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#dce8f8]">
                    Card Theme
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {THEME_LIST.map((t) => {
                      const active = theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTheme(t.id)}
                          aria-pressed={active}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d] ${
                            active
                              ? 'border-[#e4b85e] bg-[#e4b85e]/16 text-[#f6df9d]'
                              : 'border-white/12 bg-[#071226]/70 text-[#b8cbe4] hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/15">
                            <img
                              src={t.emblemImage}
                              alt=""
                              className={`h-full w-full object-cover ${
                                t.id === 'emerald-pine' ? 'scale-115' : ''
                              }`}
                            />
                          </div>
                          <span className="text-[11px] font-medium leading-tight">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Photo upload & music toggle row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoSelect}
                      className="sr-only"
                      id="p-photo-upload"
                    />
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/16 px-3.5 py-2 text-xs font-medium text-[#e0ebf9] transition-colors hover:border-[#e4b85e]/55 hover:text-[#f6df9d] disabled:opacity-50"
                    >
                      {photoBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                      <span>{photo ? 'Change Photo' : 'Add Photo'}</span>
                    </button>

                    {photo && (
                      <button
                        type="button"
                        onClick={() => setPhoto(null)}
                        aria-label="Remove uploaded photo"
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs text-[#f0a5a8] transition-colors hover:bg-white/8"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#d6e4f7]">
                    <input
                      type="checkbox"
                      checked={musicEnabled}
                      onChange={(e) => setMusicEnabled(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#e4b85e]"
                    />
                    <Music className="h-3.5 w-3.5 text-[#e4b85e]" />
                    <span>Play music when opened</span>
                  </label>
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-[#f59ea2]">
                    {formError}
                  </p>
                )}

                {/* Primary action */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#e4b85e] px-5 py-3 text-sm font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6df9d]"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Apply &amp; Open Card</span>
                  </button>

                  {isAdmin ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveShareLink}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#e4b85e]/45 px-4 py-3 text-xs font-semibold text-[#f6df9d] transition-colors hover:bg-[#e4b85e]/12 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Link2 className="h-4 w-4" />
                      )}
                      <span>Save &amp; Get Share Link</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={handleSignIn}
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/16 px-4 py-3 text-xs font-medium text-[#d5e3f6] transition-colors hover:border-[#e4b85e]/45 hover:text-[#f6df9d] disabled:opacity-50"
                    >
                      {authBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      <span>{authUser ? 'Switch Account' : 'Sign in for Share Link'}</span>
                    </button>
                  )}
                </div>

                {authNotice && (
                  <p className="text-xs leading-relaxed text-[#f2ce7f]/90">{authNotice}</p>
                )}

                {savedUrl && (
                  <div className="rounded-xl border border-[#e4b85e]/40 bg-[#0b1b36] p-3.5">
                    <p className="text-xs font-medium text-[#f6df9d]">
                      Shareable link ready:
                    </p>
                    <p className="mt-1 break-all font-mono text-[11px] text-[#dce8f8]">
                      {savedUrl}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#e4b85e] px-3 py-1.5 text-xs font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f]"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                      </button>
                      <a
                        href={buildWhatsAppShareUrl(receiverName, savedUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1d6b4c] px-3 py-1.5 text-xs font-semibold text-[#eafaf2] transition-colors hover:bg-[#24825c]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Share on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                )}
              </form>

              {/* Right Live Preview */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#040914]/65 p-4">
                <p className="mb-3 self-start text-[11px] font-medium tracking-[0.18em] text-[#a7bedb]">
                  Live Preview
                </p>
                <GreetingCard
                  receiverName={receiverName || 'Dear Friend'}
                  senderName={senderName}
                  message={message || DEFAULT_MESSAGE_TEMPLATE}
                  theme={theme}
                  photoDataUrl={photo?.dataUrl ?? null}
                  compact
                  isOpen
                  animateLines={false}
                />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
