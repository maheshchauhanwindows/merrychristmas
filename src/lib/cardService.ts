import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  query,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  DEMO_CARDS,
  generateUniqueCardId,
  GreetingCardInputSchema,
  isSafePhotoDataUrl,
  isValidCardId,
  MAX_PHOTO_DATA_URL_LENGTH,
  type GreetingCardInput,
  type GreetingCardRecord,
} from './cardUtils';

const CARDS_COLLECTION = 'greetingCards';
const PHOTOS_COLLECTION = 'cardPhotos';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function mapDocToCard(id: string, data: Record<string, unknown>, photoDataUrl?: string | null): GreetingCardRecord {
  const rawTheme = String(data.theme ?? 'midnight-gold');
  const validTheme =
    rawTheme === 'emerald-pine' || rawTheme === 'frost-crystal' || rawTheme === 'royal-crimson'
      ? rawTheme
      : 'midnight-gold';

  return {
    id,
    receiverName: String(data.receiverName ?? 'Friend'),
    senderName: String(data.senderName ?? ''),
    message: String(data.message ?? ''),
    theme: validTheme,
    musicEnabled: Boolean(data.musicEnabled ?? true),
    hasPhoto: Boolean(data.hasPhoto ?? false),
    published: Boolean(data.published ?? true),
    ownerUid: String(data.ownerUid ?? ''),
    createdAtIso: toIsoString(data.createdAt),
    updatedAtIso: toIsoString(data.updatedAt),
    photoDataUrl: photoDataUrl ?? null,
  };
}

/**
 * Resize and compress an uploaded image file to a crisp, lightweight JPEG data URL
 * strictly below the Firestore document safety cap.
 */
export function resizeImageToDataUrl(file: File, maxDimension = 640): Promise<{
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 12 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode the selected image.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image optimization is unavailable in this browser.'));
          return;
        }
        ctx.fillStyle = '#071124';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.84;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > MAX_PHOTO_DATA_URL_LENGTH && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > MAX_PHOTO_DATA_URL_LENGTH) {
          const scale = 0.72;
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }

        if (!isSafePhotoDataUrl(dataUrl)) {
          reject(new Error('Optimized photo is still too large. Try a smaller image.'));
          return;
        }

        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function getPublicCardById(cardId: string): Promise<GreetingCardRecord | null> {
  if (!isValidCardId(cardId)) return null;

  if (DEMO_CARDS[cardId]) {
    return DEMO_CARDS[cardId];
  }

  const cardPath = `${CARDS_COLLECTION}/${cardId}`;
  try {
    const snap = await getDoc(doc(db, CARDS_COLLECTION, cardId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    if (data.published !== true) return null;

    let photoDataUrl: string | null = null;
    if (data.hasPhoto === true) {
      try {
        const photoSnap = await getDoc(doc(db, PHOTOS_COLLECTION, cardId));
        if (photoSnap.exists()) {
          const candidate = String(photoSnap.data()?.dataUrl ?? '');
          if (isSafePhotoDataUrl(candidate)) {
            photoDataUrl = candidate;
          }
        }
      } catch {
        photoDataUrl = null;
      }
    }

    return mapDocToCard(snap.id, data, photoDataUrl);
  } catch (err) {
    // Missing or unpublished docs deny access per strict security rules; return null gracefully
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, cardPath);
  }
}

export async function listAdminCards(): Promise<GreetingCardRecord[]> {
  try {
    const q = query(
      collection(db, CARDS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToCard(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, CARDS_COLLECTION);
  }
}

export async function fetchCardPhoto(cardId: string): Promise<string | null> {
  if (!isValidCardId(cardId)) return null;
  const path = `${PHOTOS_COLLECTION}/${cardId}`;
  try {
    const snap = await getDoc(doc(db, PHOTOS_COLLECTION, cardId));
    if (!snap.exists()) return null;
    const candidate = String(snap.data()?.dataUrl ?? '');
    return isSafePhotoDataUrl(candidate) ? candidate : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createGreetingCard(
  input: GreetingCardInput,
  photo?: { dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' } | null
): Promise<GreetingCardRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in as admin to create a card.');

  const validated = GreetingCardInputSchema.parse(input);
  const cardId = generateUniqueCardId(validated.receiverName);
  const hasPhoto = Boolean(photo && isSafePhotoDataUrl(photo.dataUrl));

  const cardPath = `${CARDS_COLLECTION}/${cardId}`;
  try {
    await setDoc(doc(db, CARDS_COLLECTION, cardId), {
      id: cardId,
      receiverName: validated.receiverName,
      senderName: validated.senderName,
      message: validated.message,
      theme: validated.theme,
      musicEnabled: validated.musicEnabled,
      hasPhoto,
      published: validated.published,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, cardPath);
  }

  if (hasPhoto && photo) {
    const photoPath = `${PHOTOS_COLLECTION}/${cardId}`;
    try {
      await setDoc(doc(db, PHOTOS_COLLECTION, cardId), {
        cardId,
        dataUrl: photo.dataUrl,
        mimeType: photo.mimeType,
        ownerUid: uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      // Roll back hasPhoto flag if photo save fails
      await updateDoc(doc(db, CARDS_COLLECTION, cardId), {
        hasPhoto: false,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
      handleFirestoreError(err, OperationType.CREATE, photoPath);
    }
  }

  const nowIso = new Date().toISOString();
  return {
    id: cardId,
    ...validated,
    hasPhoto,
    ownerUid: uid,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    photoDataUrl: hasPhoto && photo ? photo.dataUrl : null,
  };
}

export async function updateGreetingCard(
  cardId: string,
  input: GreetingCardInput,
  photoUpdate:
    | { mode: 'keep'; currentHasPhoto: boolean }
    | { mode: 'remove' }
    | { mode: 'replace'; dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in as admin to edit a card.');
  if (!isValidCardId(cardId)) throw new Error('Invalid card ID.');

  const validated = GreetingCardInputSchema.parse(input);
  let nextHasPhoto = false;
  if (photoUpdate.mode === 'keep') {
    nextHasPhoto = photoUpdate.currentHasPhoto;
  } else if (photoUpdate.mode === 'replace') {
    if (!isSafePhotoDataUrl(photoUpdate.dataUrl)) {
      throw new Error('Uploaded photo is invalid or exceeds size limits.');
    }
    nextHasPhoto = true;
  }

  if (photoUpdate.mode === 'replace') {
    const photoPath = `${PHOTOS_COLLECTION}/${cardId}`;
    try {
      await setDoc(doc(db, PHOTOS_COLLECTION, cardId), {
        cardId,
        dataUrl: photoUpdate.dataUrl,
        mimeType: photoUpdate.mimeType,
        ownerUid: uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, photoPath);
    }
  } else if (photoUpdate.mode === 'remove') {
    try {
      await deleteDoc(doc(db, PHOTOS_COLLECTION, cardId));
    } catch {
      // Photo may not exist
    }
  }

  const cardPath = `${CARDS_COLLECTION}/${cardId}`;
  try {
    await updateDoc(doc(db, CARDS_COLLECTION, cardId), {
      receiverName: validated.receiverName,
      senderName: validated.senderName,
      message: validated.message,
      theme: validated.theme,
      musicEnabled: validated.musicEnabled,
      hasPhoto: nextHasPhoto,
      published: validated.published,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, cardPath);
  }
}

export async function deleteGreetingCard(cardId: string, hasPhoto: boolean): Promise<void> {
  if (!isValidCardId(cardId)) throw new Error('Invalid card ID.');
  if (hasPhoto) {
    try {
      await deleteDoc(doc(db, PHOTOS_COLLECTION, cardId));
    } catch {
      // Continue deleting card doc even if photo doc is already absent
    }
  }
  const cardPath = `${CARDS_COLLECTION}/${cardId}`;
  try {
    await deleteDoc(doc(db, CARDS_COLLECTION, cardId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, cardPath);
  }
}
