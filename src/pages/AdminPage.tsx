import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GreetingCard } from '../components/GreetingCard';
import { CursorPicker } from '../components/CursorPicker';
import {
  auth,
  checkIsAuthorizedAdmin,
  signInWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import {
  createGreetingCard,
  deleteGreetingCard,
  fetchCardPhoto,
  listAdminCards,
  resizeImageToDataUrl,
  updateGreetingCard,
} from '../lib/cardService';
import {
  buildCardShareUrl,
  buildWhatsAppShareUrl,
  DEFAULT_MESSAGE_TEMPLATE,
  formatDisplayDate,
  GreetingCardInputSchema,
  MAX_MESSAGE_LENGTH,
  MAX_RECEIVER_NAME,
  MAX_SENDER_NAME,
  THEME_LIST,
  type CardThemeId,
  type GreetingCardRecord,
} from '../lib/cardUtils';

interface AdminPageProps {
  onNavigateHome: () => void;
  onOpenCard: (cardId: string) => void;
}

export function AdminPage({ onNavigateHome, onOpenCard }: AdminPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [cards, setCards] = useState<GreetingCardRecord[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Create / edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingOriginalHasPhoto, setEditingOriginalHasPhoto] = useState(false);
  const [receiverName, setReceiverName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState(DEFAULT_MESSAGE_TEMPLATE);
  const [theme, setTheme] = useState<CardThemeId>('midnight-gold');
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [published, setPublished] = useState(true);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoPending, setPhotoPending] = useState<{
    mode: 'none' | 'replace' | 'remove';
    dataUrl?: string;
    mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  }>({ mode: 'none' });
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [generatedCard, setGeneratedCard] = useState<GreetingCardRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const ok = await checkIsAuthorizedAdmin(nextUser);
        setIsAdmin(ok);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshCards = async () => {
    setCardsLoading(true);
    setStatusError(null);
    try {
      const rows = await listAdminCards();
      setCards(rows);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to load greeting cards right now.'
      );
    } finally {
      setCardsLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void refreshCards();
    }
  }, [authReady, isAdmin]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const signedIn = await signInWithGoogle();
      const allowed = await checkIsAuthorizedAdmin(signedIn);
      if (!allowed) {
        setAuthError(
          'This Google account is not authorized to access the administrator studio.'
        );
      }
      setIsAdmin(allowed);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Sign-in was canceled or failed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingOriginalHasPhoto(false);
    setReceiverName('');
    setSenderName('');
    setMessage(DEFAULT_MESSAGE_TEMPLATE);
    setTheme('midnight-gold');
    setMusicEnabled(true);
    setPublished(true);
    setPhotoPreviewUrl(null);
    setPhotoPending({ mode: 'none' });
    setPhotoError(null);
    setFormError(null);
  };

  const handlePhotoChange = async (file: File | undefined) => {
    setPhotoError(null);
    if (!file) return;
    try {
      const optimized = await resizeImageToDataUrl(file, 640);
      setPhotoPreviewUrl(optimized.dataUrl);
      setPhotoPending({
        mode: 'replace',
        dataUrl: optimized.dataUrl,
        mimeType: optimized.mimeType,
      });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleRemovePhoto = () => {
    setPhotoPreviewUrl(null);
    setPhotoError(null);
    setPhotoPending(editingOriginalHasPhoto ? { mode: 'remove' } : { mode: 'none' });
  };

  const handleEditCard = async (card: GreetingCardRecord) => {
    setEditingId(card.id);
    setEditingOriginalHasPhoto(card.hasPhoto);
    setReceiverName(card.receiverName);
    setSenderName(card.senderName);
    setMessage(card.message);
    setTheme(card.theme);
    setMusicEnabled(card.musicEnabled);
    setPublished(card.published);
    setPhotoPending({ mode: 'none' });
    setPhotoError(null);
    setFormError(null);
    setGeneratedCard(null);
    setPhotoPreviewUrl(card.photoDataUrl ?? null);

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (card.hasPhoto && !card.photoDataUrl) {
      try {
        const fetched = await fetchCardPhoto(card.id);
        setPhotoPreviewUrl(fetched);
      } catch {
        setPhotoPreviewUrl(null);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = GreetingCardInputSchema.safeParse({
      receiverName,
      senderName,
      message,
      theme,
      musicEnabled,
      published,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Please check your card details.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        const photoUpdate =
          photoPending.mode === 'replace' && photoPending.dataUrl && photoPending.mimeType
            ? {
                mode: 'replace' as const,
                dataUrl: photoPending.dataUrl,
                mimeType: photoPending.mimeType,
              }
            : photoPending.mode === 'remove'
              ? { mode: 'remove' as const }
              : { mode: 'keep' as const, currentHasPhoto: editingOriginalHasPhoto };

        await updateGreetingCard(editingId, parsed.data, photoUpdate);
        const updatedRecord: GreetingCardRecord = {
          id: editingId,
          ...parsed.data,
          hasPhoto:
            photoUpdate.mode === 'replace'
              ? true
              : photoUpdate.mode === 'remove'
                ? false
                : editingOriginalHasPhoto,
          ownerUid: user?.uid ?? '',
          createdAtIso:
            cards.find((c) => c.id === editingId)?.createdAtIso ?? new Date().toISOString(),
          updatedAtIso: new Date().toISOString(),
          photoDataUrl: photoPreviewUrl,
        };
        setGeneratedCard(updatedRecord);
        await refreshCards();
        resetForm();
      } else {
        const photoArg =
          photoPending.mode === 'replace' && photoPending.dataUrl && photoPending.mimeType
            ? { dataUrl: photoPending.dataUrl, mimeType: photoPending.mimeType }
            : null;

        const created = await createGreetingCard(parsed.data, photoArg);
        setGeneratedCard(created);
        setCards((prev) => [created, ...prev]);
        resetForm();
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save the greeting card.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (card: GreetingCardRecord) => {
    setStatusError(null);
    try {
      await deleteGreetingCard(card.id, card.hasPhoto);
      setCards((prev) => prev.filter((item) => item.id !== card.id));
      if (editingId === card.id) resetForm();
      if (generatedCard?.id === card.id) setGeneratedCard(null);
      setConfirmDeleteId(null);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Failed to delete the greeting card.'
      );
    }
  };

  const handleCopyLink = async (cardId: string) => {
    const origin = window.location.origin;
    const shareUrl = buildCardShareUrl(origin, cardId);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(cardId);
      window.setTimeout(() => setCopiedId((prev) => (prev === cardId ? null : prev)), 2200);
    } catch {
      setStatusError(`Copy failed. Share link: ${shareUrl}`);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#040914] text-[#d6e4f7]">
        <p className="text-sm tracking-wide">Checking administrator session...</p>
      </div>
    );
  }

  // Unauthenticated admin login portal
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#040914] px-5 py-12 text-[#f4f8fc]">
        <div className="surface-night w-full max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#e4b85e]/35 bg-[#e4b85e]/10 text-[#f6df9d]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="font-display text-gold-gradient mt-4 text-4xl font-semibold">
            Private Card Studio
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#b5cae6]">
            Sign in with your administrator Google account to create, manage, and share
            personalized 3D Christmas greeting cards.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-400/35 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleSignIn}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#e4b85e] px-5 py-3 text-sm font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f] disabled:opacity-60"
          >
            {authBusy ? 'Signing in...' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            onClick={onNavigateHome}
            className="mt-4 text-xs text-[#9cb4d4] transition-colors hover:text-[#f6df9d]"
          >
            Back to Winter Wonderland
          </button>
        </div>
      </div>
    );
  }

  // Signed in but unauthorized Google account
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#040914] px-5 py-12 text-[#f4f8fc]">
        <div className="surface-night w-full max-w-md rounded-2xl p-8 text-center">
          <h1 className="font-display text-3xl font-semibold text-[#f6df9d]">
            Access Restricted
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#b5cae6]">
            {user.email} is not listed as an administrator for this greeting card studio.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-2 text-sm text-[#e5eef9] hover:border-[#e4b85e]/60"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="rounded-lg bg-[#e4b85e] px-4 py-2 text-sm font-semibold text-[#081224]"
            >
              Public Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <div className="min-h-screen bg-[#040914] text-[#f4f8fc]">
      {/* Clean single-row Admin Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050c1d]/95 px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6">
          <button
            type="button"
            onClick={onNavigateHome}
            className="font-display whitespace-nowrap text-2xl font-semibold text-[#f6df9d]"
          >
            MerryChristmas
          </button>

          <div className="hidden items-center gap-2 text-xs text-[#9fb6d4] sm:flex">
            <span>Admin Studio</span>
            <span aria-hidden="true">·</span>
            <span>{user.email}</span>
          </div>

          <div className="flex items-center gap-3">
            <CursorPicker direction="down" />
            <button
              type="button"
              onClick={onNavigateHome}
              className="whitespace-nowrap text-xs font-medium text-[#d4e3f6] transition-colors hover:text-[#f6df9d]"
            >
              View Site
            </button>
            <button
              type="button"
              onClick={() => void signOutAdmin()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/16 px-3 py-1.5 text-xs font-medium text-[#dbe8f9] transition-colors hover:border-[#e4b85e]/60 hover:text-[#f6df9d]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Generated link success banner */}
        {generatedCard && (
          <section
            aria-label="Generated shareable link"
            className="surface-card-emerald mb-8 rounded-2xl p-6"
          >
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <p className="text-xs font-medium tracking-[0.16em] text-[#e4b85e]">
                  Card Ready to Share
                </p>
                <h2 className="font-display mt-1 text-3xl font-semibold text-[#f8f4e8]">
                  Greeting for {generatedCard.receiverName}
                </h2>
                <p className="mt-1.5 break-all font-mono text-xs text-[#d0ebe0]">
                  {buildCardShareUrl(origin, generatedCard.id)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopyLink(generatedCard.id)}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#e4b85e] px-4 py-2.5 text-xs font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f]"
                >
                  {copiedId === generatedCard.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <a
                  href={buildWhatsAppShareUrl(
                    generatedCard.receiverName,
                    buildCardShareUrl(origin, generatedCard.id)
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-300/40 bg-emerald-900/50 px-4 py-2.5 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-800/70"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share on WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => onOpenCard(generatedCard.id)}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/22 px-4 py-2.5 text-xs font-medium text-[#edf5ff] transition-colors hover:border-[#e4b85e]/60"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Preview Experience</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGeneratedCard(null)}
                  aria-label="Dismiss generated link banner"
                  className="rounded-lg p-2 text-[#b8d8cc] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Create / Edit Studio Split: Form + Live Card Preview */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="surface-night rounded-2xl p-6 sm:p-7 lg:col-span-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-gold-gradient text-3xl font-semibold sm:text-4xl">
                  {editingId ? 'Edit Greeting Card' : 'Create a Christmas Card'}
                </h1>
                <p className="mt-1 text-sm text-[#aec4e0]">
                  Personalize the message, upload an optional portrait, and generate a unique
                  private link.
                </p>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/18 px-3 py-1.5 text-xs text-[#d6e4f7] hover:border-[#e4b85e]/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Card</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="receiverName"
                    className="mb-1.5 block text-xs font-medium text-[#d8e6f8]"
                  >
                    Receiver’s Name *
                  </label>
                  <input
                    id="receiverName"
                    type="text"
                    required
                    maxLength={MAX_RECEIVER_NAME}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="e.g. Elena"
                    className="w-full rounded-lg border border-white/16 bg-[#071124] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6f87a8] focus:border-[#e4b85e] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="senderName"
                    className="mb-1.5 block text-xs font-medium text-[#d8e6f8]"
                  >
                    Sender’s Name (optional)
                  </label>
                  <input
                    id="senderName"
                    type="text"
                    maxLength={MAX_SENDER_NAME}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g. Mahesh"
                    className="w-full rounded-lg border border-white/16 bg-[#071124] px-3.5 py-2.5 text-sm text-white placeholder:text-[#6f87a8] focus:border-[#e4b85e] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="personalMessage"
                    className="text-xs font-medium text-[#d8e6f8]"
                  >
                    Personal Christmas Message
                  </label>
                  <span className="text-xs tabular-nums text-[#8da5c4]">
                    {message.length}/{MAX_MESSAGE_LENGTH}
                  </span>
                </div>
                <textarea
                  id="personalMessage"
                  required
                  rows={4}
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full resize-y rounded-lg border border-white/16 bg-[#071124] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-[#6f87a8] focus:border-[#e4b85e] focus:outline-none"
                />
              </div>

              {/* Optional Receiver Photo Upload */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[#d8e6f8]">
                  Receiver’s Photo (optional)
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="receiverPhoto"
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e4b85e]/38 bg-[#0b1831] px-3.5 py-2 text-xs font-medium text-[#f6df9d] transition-colors hover:bg-[#132548]"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span>{photoPreviewUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                    <input
                      id="receiverPhoto"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        void handlePhotoChange(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {photoPreviewUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="text-xs text-[#f2a6ad] transition-colors hover:text-red-300"
                    >
                      Remove Photo
                    </button>
                  )}

                  <span className="text-xs text-[#8da5c4]">
                    Automatically optimized for fast mobile delivery
                  </span>
                </div>
                {photoError && (
                  <p className="mt-1.5 text-xs text-red-300" role="alert">
                    {photoError}
                  </p>
                )}
              </div>

              {/* Card Theme Selection */}
              <div>
                <span className="mb-2 block text-xs font-medium text-[#d8e6f8]">
                  Stationery Theme
                </span>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {THEME_LIST.map((t) => {
                    const selected = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`group overflow-hidden rounded-xl border p-1.5 text-left transition-colors ${
                          selected
                            ? 'border-[#e4b85e] bg-[#e4b85e]/12'
                            : 'border-white/12 bg-[#071124] hover:border-white/30'
                        }`}
                      >
                        <div className="aspect-square w-full overflow-hidden rounded-lg bg-[#050c1d]">
                          <img
                            src={t.emblemImage}
                            alt={t.label}
                            referrerPolicy="no-referrer"
                            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-110 ${
                              t.id === 'emerald-pine' ? 'scale-115' : ''
                            }`}
                          />
                        </div>
                        <p className="mt-1.5 truncate text-center text-xs font-medium text-[#e7f0fb]">
                          {t.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#d6e4f7]">
                  <input
                    type="checkbox"
                    checked={musicEnabled}
                    onChange={(e) => setMusicEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#e4b85e]"
                  />
                  <span>Play background music on card open</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#d6e4f7]">
                  <input
                    type="checkbox"
                    checked={published}
                    onChange={(e) => setPublished(e.target.checked)}
                    className="h-4 w-4 accent-[#e4b85e]"
                  />
                  <span>Publish link immediately</span>
                </label>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-400/35 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e4b85e] px-6 py-3.5 text-sm font-semibold text-[#081224] transition-colors hover:bg-[#f2ce7f] disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {submitting
                    ? 'Saving Card...'
                    : editingId
                      ? 'Save Card Changes'
                      : 'Generate My Christmas Card'}
                </span>
              </button>
            </form>
          </div>

          {/* Live Greeting Card Preview */}
          <div className="lg:sticky lg:top-24 lg:col-span-6">
            <div className="mb-3 flex items-center justify-between text-xs text-[#9fb6d4]">
              <span className="font-medium tracking-wide text-[#e4b85e]">Live Card Preview</span>
              <span>Updates as you type</span>
            </div>
            <GreetingCard
              receiverName={receiverName || 'Elena'}
              senderName={senderName || 'Mahesh'}
              message={message || DEFAULT_MESSAGE_TEMPLATE}
              theme={theme}
              photoDataUrl={photoPreviewUrl}
              compact
              animateLines={false}
            />
          </div>
        </section>

        {/* Saved Greeting Cards Library */}
        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4 border-b border-white/10 pb-3">
            <h2 className="font-display text-3xl font-semibold text-[#f8f3e3]">
              Saved Greeting Cards
            </h2>
            <p className="text-xs tabular-nums text-[#9fb6d4]">
              {cards.length} {cards.length === 1 ? 'card' : 'cards'} created
            </p>
          </div>

          {statusError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-400/35 bg-red-950/50 px-4 py-3 text-xs text-red-200"
            >
              {statusError}
            </div>
          )}

          {cardsLoading ? (
            <p className="py-10 text-center text-sm text-[#9fb6d4]">
              Loading your greeting cards...
            </p>
          ) : cards.length === 0 ? (
            <div className="surface-night rounded-2xl p-10 text-center">
              <p className="font-display text-2xl text-[#f6df9d]">No cards created yet</p>
              <p className="mt-2 text-sm text-[#aec4e0]">
                Fill in a receiver’s name above and generate your first personalized 3D
                Christmas link.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#071124]">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-[#9fb6d4]">
                    <th className="px-5 py-3.5 font-medium">Recipient</th>
                    <th className="px-4 py-3.5 font-medium">Theme &amp; Status</th>
                    <th className="px-4 py-3.5 font-medium">Created</th>
                    <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {cards.map((card) => {
                    const shareUrl = buildCardShareUrl(origin, card.id);
                    const waUrl = buildWhatsAppShareUrl(card.receiverName, shareUrl);
                    return (
                      <tr key={card.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#f4f8fc]">{card.receiverName}</p>
                          <p className="mt-0.5 text-xs text-[#8da5c4]">
                            {card.senderName ? `From ${card.senderName}` : 'No sender name'}
                            {' · '}
                            <span className="font-mono">{card.id}</span>
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs text-[#c7d8ee]">
                          <span className="capitalize">
                            {card.theme.replace('-', ' ')}
                          </span>
                          {' · '}
                          <span
                            className={
                              card.published ? 'text-emerald-300' : 'text-amber-300'
                            }
                          >
                            {card.published ? 'Published' : 'Draft'}
                          </span>
                          {card.hasPhoto && (
                            <>
                              {' · '}
                              <span>Photo</span>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs tabular-nums text-[#9fb6d4]">
                          {formatDisplayDate(card.createdAtIso)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopyLink(card.id)}
                              aria-label={`Copy link for ${card.receiverName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/14 px-2.5 py-1.5 text-xs text-[#dce8f8] hover:border-[#e4b85e]/60 hover:text-[#f6df9d]"
                            >
                              {copiedId === card.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Share ${card.receiverName}'s card on WhatsApp`}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 px-2.5 py-1.5 text-xs text-emerald-200 hover:bg-emerald-900/40"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>WhatsApp</span>
                            </a>

                            <button
                              type="button"
                              onClick={() => onOpenCard(card.id)}
                              aria-label={`Preview ${card.receiverName}'s card`}
                              className="rounded-lg border border-white/14 p-1.5 text-[#dce8f8] hover:border-[#e4b85e]/60 hover:text-[#f6df9d]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleEditCard(card)}
                              aria-label={`Edit ${card.receiverName}'s card`}
                              className="rounded-lg border border-white/14 p-1.5 text-[#dce8f8] hover:border-[#e4b85e]/60 hover:text-[#f6df9d]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {confirmDeleteId === card.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(card)}
                                  className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-500"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-white/14 px-2 py-1.5 text-xs text-[#c7d8ee]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(card.id)}
                                aria-label={`Delete ${card.receiverName}'s card`}
                                className="rounded-lg border border-red-400/20 p-1.5 text-red-300 hover:bg-red-950/60"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
