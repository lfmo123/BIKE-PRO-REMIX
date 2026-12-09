import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  runTransaction
} from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

// Firebase configuration from AI Studio
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let app, db;

try {
  const configContent = fs.readFileSync(firebaseConfigPath, 'utf8');
  const firebaseConfig = JSON.parse(configContent);
  app = initializeApp(firebaseConfig);
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
} catch (error) {
  console.error('Failed to initialize Firebase:', error);
}

function getSafeCardLockId(cardNumber) {
  return encodeURIComponent(String(cardNumber || '').trim().toUpperCase()).replace(/\./g, '%2E') || 'EMPTY';
}

function removeUndefinedFields(obj) {
  const clean = {};
  Object.entries(obj || {}).forEach(([k, v]) => {
    if (v !== undefined) clean[k] = v;
  });
  return clean;
}

// ------------------------------------
// Server-Side In-Memory Cache & Deduplication
// Prevents repeated Firestore Read Units & Data Transfer Out
// ------------------------------------
const TTL_OPERATIONAL_MS = 5 * 60 * 1000; // 5 min (invalidated immediately on any write)
const TTL_REFERENCE_MS = 10 * 60 * 1000;  // 10 min (invalidated immediately on any write)
const MAX_CACHED_PHOTOS = 60;

// Safety query bounds to prevent unbounded full-collection scans
const LIMIT_VEHICLES_FULL = 2000;
const LIMIT_VEHICLES_ACTIVE = 1000;
const LIMIT_VEHICLES_RECENT = 600;
const LIMIT_HISTORY_DEFAULT = 2000;
const LIMIT_REFERENCE_DEFAULT = 500;

const cacheStore = new Map(); // cacheKey -> { data, updatedAt, inFlight }
const photoCache = new Map(); // vehicleId -> { photoData, updatedAt }
let lastAutoArchiveAt = 0;
const AUTO_ARCHIVE_INTERVAL_MS = 30 * 60 * 1000; // Run 30-day check at most every 30 min

async function getCached(key, loaderFn, ttlMs = TTL_OPERATIONAL_MS, forceRefresh = false) {
  const now = Date.now();
  const entry = cacheStore.get(key);

  if (!forceRefresh && entry && entry.data !== undefined && now - entry.updatedAt < ttlMs) {
    return entry.data;
  }

  if (!forceRefresh && entry?.inFlight) {
    return entry.inFlight;
  }

  const inFlight = (async () => {
    try {
      const data = await loaderFn();
      cacheStore.set(key, { data, updatedAt: Date.now(), inFlight: null });
      return data;
    } catch (err) {
      const current = cacheStore.get(key);
      if (current && current.inFlight === inFlight) {
        cacheStore.set(key, { data: current.data, updatedAt: current.updatedAt || 0, inFlight: null });
      }
      throw err;
    }
  })();

  cacheStore.set(key, {
    data: entry?.data,
    updatedAt: entry?.updatedAt || 0,
    inFlight
  });

  return inFlight;
}

export function invalidateCache(...keys) {
  for (const key of keys) {
    cacheStore.delete(key);
  }
}

export function invalidateAllCaches() {
  cacheStore.clear();
  photoCache.clear();
}

export function getCacheStats() {
  const keys = [];
  const now = Date.now();
  cacheStore.forEach((val, key) => {
    keys.push({
      key,
      cached: val.data !== undefined,
      ageMs: val.updatedAt ? now - val.updatedAt : null,
      count: Array.isArray(val.data) ? val.data.length : val.data ? 1 : 0
    });
  });
  return { entries: keys, cachedPhotos: photoCache.size };
}

function cachePhoto(vehicleId, photoData) {
  if (!vehicleId) return;
  if (photoCache.size >= MAX_CACHED_PHOTOS) {
    const oldestKey = photoCache.keys().next().value;
    if (oldestKey) photoCache.delete(oldestKey);
  }
  photoCache.set(String(vehicleId), { photoData: photoData || null, updatedAt: Date.now() });
}

function stripHeavyVehicleFields(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const { photoData, ...rest } = raw;
  const hasPhoto = Boolean(raw.hasPhoto || photoData);
  return hasPhoto ? { ...rest, hasPhoto: true } : rest;
}

// ------------------------------------
// Vehicles (bounded queries, cache, lazy photo subcollection)
// ------------------------------------
export function invalidateVehiclesCache() {
  invalidateCache('vehicles', 'vehicles_sync');
}

export async function getVehicles(forceRefresh = false) {
  return getCached(
    'vehicles',
    async () => {
      const now = Date.now();
      const thirtyDaysAgo = now - 2592000000;

      // Always fetch ALL active & stored vehicles separately so vehicles parked
      // longer than the most recent 2,000 check-ins (e.g. >30 days in Depósito)
      // are NEVER cut off by the recent-history limit.
      const [activeAndStoredSnap, recentSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'vehicles'),
            where('status', 'in', ['active', 'stored']),
            limit(LIMIT_VEHICLES_ACTIVE)
          )
        ),
        getDocs(
          query(
            collection(db, 'vehicles'),
            orderBy('checkInTime', 'desc'),
            limit(LIMIT_VEHICLES_FULL)
          )
        )
      ]);

      const byId = new Map();
      const removedDuplicateIds = new Set();
      const activeSpotMap = new Map();

      activeAndStoredSnap.forEach(docSnap => {
        const raw = docSnap.data();
        if (raw.photoData && raw.id) {
          cachePhoto(raw.id, raw.photoData);
        }
        const v = stripHeavyVehicleFields(raw);

        if (v.status === 'active' && v.checkInTime <= thirtyDaysAgo) {
          v.status = 'stored';
          updateDoc(docSnap.ref, { status: 'stored' }).catch(console.error);
        }

        if (v.status === 'active' && v.cardNumber) {
          const existing = activeSpotMap.get(v.cardNumber);
          if (existing) {
            if (v.checkInTime > existing.checkInTime) {
              deleteDoc(doc(db, 'vehicles', existing.id)).catch(console.error);
              byId.delete(existing.id);
              removedDuplicateIds.add(existing.id);
              activeSpotMap.set(v.cardNumber, v);
              byId.set(v.id, v);
            } else {
              deleteDoc(doc(db, 'vehicles', v.id)).catch(console.error);
              removedDuplicateIds.add(v.id);
            }
            return;
          }
          activeSpotMap.set(v.cardNumber, v);
        }

        byId.set(v.id, v);
      });

      lastAutoArchiveAt = now;

      recentSnap.forEach(docSnap => {
        const raw = docSnap.data();
        const id = raw.id || docSnap.id;
        if (byId.has(id) || removedDuplicateIds.has(id)) return;
        if (raw.photoData && raw.id) {
          cachePhoto(raw.id, raw.photoData);
        }
        byId.set(id, stripHeavyVehicleFields(raw));
      });

      return Array.from(byId.values()).sort((a, b) => b.checkInTime - a.checkInTime);
    },
    TTL_OPERATIONAL_MS,
    forceRefresh
  );
}

export async function getSyncVehicles(windowHours = 48, forceRefresh = false) {
  return getCached(
    'vehicles_sync',
    async () => {
      const now = Date.now();
      const cutoff = now - windowHours * 60 * 60 * 1000;
      const thirtyDaysAgo = now - 2592000000;

      const [activeSnap, recentCompletedSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'vehicles'),
            where('status', 'in', ['active', 'stored']),
            limit(LIMIT_VEHICLES_ACTIVE)
          )
        ),
        getDocs(
          query(
            collection(db, 'vehicles'),
            where('checkOutTime', '>=', cutoff),
            orderBy('checkOutTime', 'desc'),
            limit(LIMIT_VEHICLES_RECENT)
          )
        )
      ]);

      const byId = new Map();
      const removedDuplicateIds = new Set();
      const activeSpotMap = new Map();

      activeSnap.forEach(docSnap => {
        const raw = docSnap.data();
        if (raw.photoData && raw.id) {
          cachePhoto(raw.id, raw.photoData);
        }
        const v = stripHeavyVehicleFields(raw);

        if (v.status === 'active' && v.checkInTime <= thirtyDaysAgo) {
          v.status = 'stored';
          updateDoc(docSnap.ref, { status: 'stored' }).catch(console.error);
        }

        if (v.status === 'active' && v.cardNumber) {
          const existing = activeSpotMap.get(v.cardNumber);
          if (existing) {
            if (v.checkInTime > existing.checkInTime) {
              deleteDoc(doc(db, 'vehicles', existing.id)).catch(console.error);
              byId.delete(existing.id);
              removedDuplicateIds.add(existing.id);
              activeSpotMap.set(v.cardNumber, v);
              byId.set(v.id, v);
            } else {
              deleteDoc(doc(db, 'vehicles', v.id)).catch(console.error);
              removedDuplicateIds.add(v.id);
            }
            return;
          }
          activeSpotMap.set(v.cardNumber, v);
        }
        byId.set(v.id, v);
      });

      lastAutoArchiveAt = now;

      recentCompletedSnap.forEach(docSnap => {
        const raw = docSnap.data();
        const id = raw.id || docSnap.id;
        if (byId.has(id) || removedDuplicateIds.has(id)) return;
        if (raw.photoData && raw.id) {
          cachePhoto(raw.id, raw.photoData);
        }
        byId.set(id, stripHeavyVehicleFields(raw));
      });

      return Array.from(byId.values()).sort((a, b) => b.checkInTime - a.checkInTime);
    },
    TTL_OPERATIONAL_MS,
    forceRefresh
  );
}

// Cursor-based pagination (Enterprise deterministic orderBy + documentId + startAfter)
export async function getVehiclesPage({
  pageSize = 50,
  cursorCheckInTime = null,
  cursorId = null,
  status = null
} = {}) {
  const safeLimit = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
  const constraints = [];
  if (status) {
    constraints.push(where('status', '==', status));
  }
  constraints.push(orderBy('checkInTime', 'desc'), orderBy(documentId(), 'desc'));
  if (cursorCheckInTime !== null && cursorId) {
    constraints.push(startAfter(Number(cursorCheckInTime), String(cursorId)));
  }
  constraints.push(limit(safeLimit));

  const snap = await getDocs(query(collection(db, 'vehicles'), ...constraints));
  const items = snap.docs.map(docSnap => {
    const raw = docSnap.data();
    if (raw.photoData && raw.id) cachePhoto(raw.id, raw.photoData);
    return stripHeavyVehicleFields(raw);
  });
  const last = snap.docs[snap.docs.length - 1];

  return {
    items,
    nextCursor: last ? { checkInTime: last.data().checkInTime, id: last.id } : null,
    hasMore: snap.docs.length === safeLimit
  };
}

// On-demand vehicle inspection photo (reads subcollection first, falls back to legacy inline field)
export async function getVehiclePhoto(vehicleId) {
  const safeId = String(vehicleId || '').trim();
  if (!safeId) return null;

  const cached = photoCache.get(safeId);
  if (cached && Date.now() - cached.updatedAt < TTL_REFERENCE_MS) {
    return cached.photoData;
  }

  // 1. Check optimized subcollection vehicles/{id}/media/photo
  const mediaSnap = await getDoc(doc(db, 'vehicles', safeId, 'media', 'photo'));
  if (mediaSnap.exists() && mediaSnap.data()?.photoData) {
    const photoData = mediaSnap.data().photoData;
    cachePhoto(safeId, photoData);
    return photoData;
  }

  // 2. Backwards compatibility for legacy vehicles that still have inline photoData
  const vehSnap = await getDoc(doc(db, 'vehicles', safeId));
  const legacyPhoto = vehSnap.exists() ? vehSnap.data()?.photoData || null : null;
  cachePhoto(safeId, legacyPhoto);
  return legacyPhoto;
}

export async function getStuckCardLostVehicles() {
  const q = query(
    collection(db, 'vehicles'),
    where('cardLost', '==', true),
    limit(100)
  );
  const snap = await getDocs(q);
  const results = [];
  snap.forEach(docSnap => results.push(stripHeavyVehicleFields(docSnap.data())));
  return results;
}

export async function checkSpotTaken(cardNumber) {
  const cleanCard = String(cardNumber || '').trim();
  if (!cleanCard) return false;

  // Fast path: check direct lock document first (1 point read instead of collection scan)
  const lockSnap = await getDoc(doc(db, 'spotLocks', getSafeCardLockId(cleanCard)));
  if (lockSnap.exists() && lockSnap.data()?.active && lockSnap.data()?.vehicleId) {
    const vSnap = await getDoc(doc(db, 'vehicles', lockSnap.data().vehicleId));
    if (vSnap.exists() && (vSnap.data().status === 'active' || vSnap.data().status === 'stored')) {
      return true;
    }
  }

  // Bounded legacy fallback (at most 1 document read when composite index exists)
  try {
    const q = query(
      collection(db, 'vehicles'),
      where('cardNumber', '==', cleanCard),
      where('status', 'in', ['active', 'stored']),
      limit(1)
    );
    const snapshot = await getDocs(q);
    return !snapshot.empty;
  } catch (err) {
    if (err?.code === 'failed-precondition') {
      const fallbackSnap = await getDocs(
        query(collection(db, 'vehicles'), where('cardNumber', '==', cleanCard), limit(50))
      );
      return fallbackSnap.docs.some(d => {
        const st = d.data()?.status;
        return st === 'active' || st === 'stored';
      });
    }
    throw err;
  }
}

export async function checkInVehicle(vehicle) {
  const cleanVehicle = removeUndefinedFields(vehicle);
  const { photoData, ...lightFields } = cleanVehicle;
  const hasPhoto = Boolean(photoData);
  const storedVehicle = hasPhoto ? { ...lightFields, hasPhoto: true } : lightFields;

  const lockId = getSafeCardLockId(storedVehicle.cardNumber);
  const lockRef = doc(db, 'spotLocks', lockId);
  const vehicleRef = doc(db, 'vehicles', storedVehicle.id);
  const photoRef = doc(db, 'vehicles', storedVehicle.id, 'media', 'photo');

  // Check warm in-memory active cache first to avoid unnecessary Firestore reads
  const cachedVehicles = cacheStore.get('vehicles_sync')?.data || cacheStore.get('vehicles')?.data;
  if (Array.isArray(cachedVehicles)) {
    const takenInCache = cachedVehicles.some(
      v => v.cardNumber === storedVehicle.cardNumber && (v.status === 'active' || v.status === 'stored')
    );
    if (takenInCache) {
      const err = new Error('Esta vaga/cartão já está ocupada por outro veículo.');
      err.statusCode = 409;
      throw err;
    }
  }

  await runTransaction(db, async (tx) => {
    const lockSnap = await tx.get(lockRef);
    let existingVehSnap = null;
    if (lockSnap.exists() && lockSnap.data().active && lockSnap.data().vehicleId) {
      existingVehSnap = await tx.get(doc(db, 'vehicles', lockSnap.data().vehicleId));
    }

    if (
      existingVehSnap &&
      existingVehSnap.exists() &&
      (existingVehSnap.data().status === 'active' || existingVehSnap.data().status === 'stored')
    ) {
      const err = new Error('Esta vaga/cartão acabou de ser ocupada em outro aparelho.');
      err.statusCode = 409;
      throw err;
    }

    tx.set(vehicleRef, storedVehicle);
    if (hasPhoto) {
      tx.set(photoRef, { photoData, updatedAt: Date.now() });
    }
    tx.set(lockRef, {
      cardNumber: storedVehicle.cardNumber,
      vehicleId: storedVehicle.id,
      active: true,
      updatedAt: Date.now()
    });
  });

  if (hasPhoto) {
    cachePhoto(storedVehicle.id, photoData);
  }
  invalidateVehiclesCache();
  return storedVehicle;
}

export async function revertCheckOut(id) {
  const vehicleRef = doc(db, 'vehicles', id);
  const vehicleSnap = await getDoc(vehicleRef);
  if (!vehicleSnap.exists()) return null;
  const data = stripHeavyVehicleFields(vehicleSnap.data());

  await updateDoc(vehicleRef, {
    status: 'active',
    checkOutTime: null,
    price: null,
    paymentMethod: null
  });

  if (data.cardNumber) {
    const lockRef = doc(db, 'spotLocks', getSafeCardLockId(data.cardNumber));
    await setDoc(lockRef, {
      cardNumber: data.cardNumber,
      vehicleId: id,
      active: true,
      updatedAt: Date.now()
    }).catch(console.error);
  }

  invalidateVehiclesCache();
  return { ...data, status: 'active', checkOutTime: null, price: null, paymentMethod: null };
}

export async function revertCheckIn(id) {
  const vehicleRef = doc(db, 'vehicles', id);
  const snap = await getDoc(vehicleRef);
  const cardNumber = snap.exists() ? snap.data().cardNumber : null;
  const hasPhoto = snap.exists() ? Boolean(snap.data().hasPhoto) : false;

  await deleteDoc(vehicleRef);
  if (hasPhoto) {
    await deleteDoc(doc(db, 'vehicles', id, 'media', 'photo')).catch(() => {});
  }
  photoCache.delete(String(id));

  if (cardNumber) {
    const lockRef = doc(db, 'spotLocks', getSafeCardLockId(cardNumber));
    await setDoc(lockRef, { active: false, updatedAt: Date.now() }, { merge: true }).catch(console.error);
  }
  invalidateVehiclesCache();
  return true;
}

export async function checkOutVehicle(
  id,
  price,
  paymentMethod,
  checkOutTime,
  customerCardId,
  checkInTime,
  checkOutOperatorName,
  rentalId
) {
  const vehicleRef = doc(db, 'vehicles', id);

  let resolvedCardId = customerCardId;
  if (!resolvedCardId && (paymentMethod === 'card' || paymentMethod === 'postpaid_card')) {
    const vPreSnap = await getDoc(vehicleRef);
    if (vPreSnap.exists()) {
      const vData = vPreSnap.data();
      const cardsSnap = await getDocs(
        query(collection(db, 'customerCards'), where('cardNumber', '==', vData.cardNumber), limit(1))
      );
      if (!cardsSnap.empty) {
        resolvedCardId = cardsSnap.docs[0].id;
      }
    }
  }

  const cardRef =
    (paymentMethod === 'card' || paymentMethod === 'postpaid_card') && resolvedCardId
      ? doc(db, 'customerCards', resolvedCardId)
      : null;

  const result = await runTransaction(db, async (tx) => {
    const vehicleSnap = await tx.get(vehicleRef);
    if (!vehicleSnap.exists()) return null;

    const currentData = vehicleSnap.data();
    if (currentData.status === 'completed') {
      const err = new Error('Este veículo já foi finalizado em outro dispositivo.');
      err.statusCode = 409;
      throw err;
    }

    let cardSnap = null;
    if (cardRef) {
      cardSnap = await tx.get(cardRef);
    }

    const updatedData = removeUndefinedFields({
      status: 'completed',
      price,
      paymentMethod,
      checkOutTime,
      checkInTime: checkInTime || undefined,
      customerCardId: resolvedCardId || undefined,
      checkOutOperatorName: checkOutOperatorName || undefined,
      rentalId: rentalId || undefined
    });

    tx.update(vehicleRef, updatedData);

    if (currentData.cardNumber) {
      const lockRef = doc(db, 'spotLocks', getSafeCardLockId(currentData.cardNumber));
      tx.set(lockRef, { active: false, updatedAt: Date.now() }, { merge: true });
    }

    if (cardSnap && cardSnap.exists()) {
      const cardData = cardSnap.data();
      const prevBalance = Number(cardData.balance) || 0;
      const numPrice = Number(price) || 0;
      const newBalance = paymentMethod === 'card' ? prevBalance - numPrice : prevBalance + numPrice;
      tx.update(cardRef, { balance: newBalance });
    }

    return stripHeavyVehicleFields({ ...currentData, ...updatedData });
  });

  invalidateVehiclesCache();
  if (cardRef) {
    invalidateCache('customerCards');
  }
  return result;
}

export async function payFiado(id, paymentMethod, paymentDate, amountToPay, discountAmount = 0) {
  const vehicleRef = doc(db, 'vehicles', id);
  const res = await runTransaction(db, async (tx) => {
    const vehicleSnap = await tx.get(vehicleRef);
    if (!vehicleSnap.exists()) return null;

    const currentData = vehicleSnap.data();
    const totalPrice = Number(currentData.price) || 0;
    const currentPaid = Number(currentData.fiadoPaidAmount) || 0;
    const currentDiscount = Number(currentData.fiadoDiscountAmount) || 0;
    const remainingBefore = Math.max(0, totalPrice - currentPaid);
    const appliedPay = Math.min(remainingBefore, Math.max(0, Number(amountToPay) || 0));
    const appliedDisc = Math.min(Math.max(0, remainingBefore - appliedPay), Math.max(0, Number(discountAmount) || 0));
    const newPaid = Math.min(totalPrice, Number((currentPaid + appliedPay + appliedDisc).toFixed(2)));
    const newDiscount = Number((currentDiscount + appliedDisc).toFixed(2));
    const isFullyPaid = newPaid >= totalPrice - 0.001;

    const updatedData = {
      fiadoPaidAmount: newPaid,
      ...(newDiscount > 0 ? { fiadoDiscountAmount: newDiscount } : {}),
      fiadoPaymentDate: paymentDate,
      fiadoPaymentMethod: paymentMethod,
      ...(isFullyPaid ? { isFiadoPaid: true } : {})
    };

    tx.update(vehicleRef, updatedData);
    return stripHeavyVehicleFields({ ...currentData, ...updatedData });
  });
  invalidateVehiclesCache();
  return res;
}

// ------------------------------------
// Transactions (cached + bounded + cursor pagination)
// ------------------------------------
export async function getTransactions(forceRefresh = false) {
  return getCached(
    'transactions',
    async () => {
      const q = query(
        collection(db, 'transactions'),
        orderBy('date', 'desc'),
        limit(LIMIT_HISTORY_DEFAULT)
      );
      const snapshot = await getDocs(q);
      const transactions = [];
      snapshot.forEach(docSnap => transactions.push(docSnap.data()));
      return transactions;
    },
    TTL_OPERATIONAL_MS,
    forceRefresh
  );
}

export async function getTransactionsPage({ pageSize = 50, cursorDate = null, cursorId = null } = {}) {
  const safeLimit = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
  const constraints = [orderBy('date', 'desc'), orderBy(documentId(), 'desc')];
  if (cursorDate !== null && cursorId) {
    constraints.push(startAfter(Number(cursorDate), String(cursorId)));
  }
  constraints.push(limit(safeLimit));

  const snap = await getDocs(query(collection(db, 'transactions'), ...constraints));
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const last = snap.docs[snap.docs.length - 1];
  return {
    items,
    nextCursor: last ? { date: last.data().date, id: last.id } : null,
    hasMore: snap.docs.length === safeLimit
  };
}

export async function addTransaction(transaction) {
  const clean = removeUndefinedFields(transaction);
  await setDoc(doc(db, 'transactions', clean.id), clean);
  invalidateCache('transactions');
  return clean;
}

export async function removeTransaction(id) {
  await deleteDoc(doc(db, 'transactions', id));
  invalidateCache('transactions');
}

export async function payFiadoTransaction(id, paymentMethod, paymentDate, amountToPay, discountAmount = 0) {
  const transRef = doc(db, 'transactions', id);
  const result = await runTransaction(db, async (tx) => {
    const transSnap = await tx.get(transRef);
    if (!transSnap.exists()) return null;

    const currentData = transSnap.data();
    const totalAmount = Number(currentData.amount) || 0;
    const currentPaid = Number(currentData.fiadoPaidAmount) || 0;
    const currentDiscount = Number(currentData.fiadoDiscountAmount) || 0;
    const remainingBefore = Math.max(0, totalAmount - currentPaid);
    const appliedPay = Math.min(remainingBefore, Math.max(0, Number(amountToPay) || 0));
    const appliedDisc = Math.min(Math.max(0, remainingBefore - appliedPay), Math.max(0, Number(discountAmount) || 0));
    const newPaid = Math.min(totalAmount, Number((currentPaid + appliedPay + appliedDisc).toFixed(2)));
    const newDiscount = Number((currentDiscount + appliedDisc).toFixed(2));
    const isFullyPaid = newPaid >= totalAmount - 0.001;

    const updatedData = {
      fiadoPaidAmount: newPaid,
      ...(newDiscount > 0 ? { fiadoDiscountAmount: newDiscount } : {}),
      fiadoPaymentDate: paymentDate,
      fiadoPaymentMethod: paymentMethod,
      ...(isFullyPaid ? { isFiadoPaid: true } : {})
    };

    tx.update(transRef, updatedData);
    return { ...currentData, ...updatedData };
  });
  invalidateCache('transactions');
  return result;
}

// ------------------------------------
// Customer Cards (cached + bounded)
// ------------------------------------
export async function getCustomerCards(forceRefresh = false) {
  return getCached(
    'customerCards',
    async () => {
      const snapshot = await getDocs(query(collection(db, 'customerCards'), limit(LIMIT_REFERENCE_DEFAULT)));
      const cards = [];
      snapshot.forEach(docSnap => cards.push(docSnap.data()));
      return cards;
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function addCustomerCard(card) {
  const clean = removeUndefinedFields(card);
  await setDoc(doc(db, 'customerCards', clean.id), clean);
  invalidateCache('customerCards');
  return clean;
}

export async function updateCustomerCard(id, data) {
  const cardRef = doc(db, 'customerCards', id);
  const updated = await runTransaction(db, async (tx) => {
    const cardSnap = await tx.get(cardRef);
    if (!cardSnap.exists()) return null;
    const updatedData = removeUndefinedFields({ ...cardSnap.data(), ...data });
    tx.update(cardRef, updatedData);
    return updatedData;
  });
  invalidateCache('customerCards');
  return updated;
}

export async function removeCustomerCard(id) {
  await deleteDoc(doc(db, 'customerCards', id));
  invalidateCache('customerCards');
}

// ------------------------------------
// Spot Rentals (cached + bounded)
// ------------------------------------
export async function getSpotRentals(forceRefresh = false) {
  return getCached(
    'spotRentals',
    async () => {
      const snapshot = await getDocs(query(collection(db, 'spotRentals'), limit(LIMIT_REFERENCE_DEFAULT)));
      const rentals = [];
      snapshot.forEach(docSnap => rentals.push(docSnap.data()));
      return rentals.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function addSpotRental(rental) {
  const clean = removeUndefinedFields(rental);
  await setDoc(doc(db, 'spotRentals', clean.id), clean);
  invalidateCache('spotRentals');
  return clean;
}

export async function updateSpotRental(id, data) {
  const rentalRef = doc(db, 'spotRentals', id);
  const updated = await runTransaction(db, async (tx) => {
    const rentalSnap = await tx.get(rentalRef);
    if (!rentalSnap.exists()) return null;
    const updatedData = removeUndefinedFields({ ...rentalSnap.data(), ...data });
    tx.set(rentalRef, updatedData);
    return updatedData;
  });
  invalidateCache('spotRentals');
  return updated;
}

export async function removeSpotRental(id) {
  await deleteDoc(doc(db, 'spotRentals', id));
  invalidateCache('spotRentals');
}

// ------------------------------------
// Operators (cached + bounded)
// ------------------------------------
export async function getOperators(forceRefresh = false) {
  return getCached(
    'operators',
    async () => {
      const snapshot = await getDocs(query(collection(db, 'operators'), limit(LIMIT_REFERENCE_DEFAULT)));
      const operators = [];
      snapshot.forEach(docSnap => operators.push(docSnap.data()));
      return operators;
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function addOperator(operator) {
  const clean = removeUndefinedFields(operator);
  await setDoc(doc(db, 'operators', clean.id), clean);
  invalidateCache('operators');
  return clean;
}

export async function removeOperator(id) {
  await deleteDoc(doc(db, 'operators', id));
  invalidateCache('operators');
}

// ------------------------------------
// Shifts (cached + bounded)
// ------------------------------------
export async function getShifts(forceRefresh = false) {
  return getCached(
    'shifts',
    async () => {
      const snapshot = await getDocs(
        query(collection(db, 'shifts'), orderBy('startTime', 'desc'), limit(LIMIT_REFERENCE_DEFAULT))
      );
      const shifts = [];
      snapshot.forEach(docSnap => shifts.push(docSnap.data()));
      return shifts;
    },
    TTL_OPERATIONAL_MS,
    forceRefresh
  );
}

export async function addShift(shift) {
  const clean = removeUndefinedFields(shift);
  await setDoc(doc(db, 'shifts', clean.id), clean);
  invalidateCache('shifts');
  return clean;
}

export async function updateShift(id, data) {
  const shiftRef = doc(db, 'shifts', id);
  const updated = await runTransaction(db, async (tx) => {
    const shiftSnap = await tx.get(shiftRef);
    if (!shiftSnap.exists()) return null;
    const updatedData = removeUndefinedFields({ ...shiftSnap.data(), ...data });
    tx.update(shiftRef, updatedData);
    return updatedData;
  });
  invalidateCache('shifts');
  return updated;
}

// ------------------------------------
// Lost Cards (cached + bounded)
// ------------------------------------
export async function getLostCards(forceRefresh = false) {
  return getCached(
    'lostCards',
    async () => {
      const snapshot = await getDocs(query(collection(db, 'lostCards'), limit(LIMIT_REFERENCE_DEFAULT)));
      const cards = [];
      snapshot.forEach(docSnap => cards.push(docSnap.data()));
      return cards;
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function addLostCard(cardNumber, name, phone) {
  const cardId = cardNumber.replace(/\W/g, '');
  const newCard = { cardNumber, name, phone, date: Date.now() };
  await setDoc(doc(db, 'lostCards', cardId), newCard);
  invalidateCache('lostCards');
  return newCard;
}

export async function removeLostCard(cardNumber) {
  const cardId = cardNumber.replace(/\W/g, '');
  await deleteDoc(doc(db, 'lostCards', cardId));
  invalidateCache('lostCards');
}

export async function recoverVehicleCardLost(cardNumber) {
  const vehiclesCol = collection(db, 'vehicles');
  const q = query(
    vehiclesCol,
    where('cardNumber', '==', cardNumber),
    where('cardLost', '==', true),
    limit(50)
  );
  const snap = await getDocs(q);
  const updatePromises = snap.docs.map(docSnap =>
    updateDoc(doc(db, 'vehicles', docSnap.id), { cardLost: false })
  );
  await Promise.all(updatePromises);
  invalidateVehiclesCache();
}

export async function updateVehicleCard(id, newCardNumber) {
  const vehicleRef = doc(db, 'vehicles', id);
  const vehicleSnap = await getDoc(vehicleRef);
  if (!vehicleSnap.exists()) return null;
  await updateDoc(vehicleRef, { cardNumber: newCardNumber });
  invalidateVehiclesCache();
  return stripHeavyVehicleFields({ ...vehicleSnap.data(), cardNumber: newCardNumber });
}

export async function reportLostCard(vehicleId, lostCardName, lostCardPhone) {
  const vehicleRef = doc(db, 'vehicles', vehicleId);
  const vehicleSnap = await getDoc(vehicleRef);
  if (!vehicleSnap.exists()) return null;

  const updatedData = { cardLost: true, lostCardName, lostCardPhone };
  await updateDoc(vehicleRef, updatedData);
  invalidateVehiclesCache();

  return stripHeavyVehicleFields({ ...vehicleSnap.data(), ...updatedData });
}

// ------------------------------------
// Pricing (cached — eliminates 1 read every 15s!)
// ------------------------------------
export async function getPricing(forceRefresh = false) {
  return getCached(
    'pricing',
    async () => {
      const docSnap = await getDoc(doc(db, 'config', 'pricing'));
      let pricingData;
      if (docSnap.exists()) {
        pricingData = docSnap.data();
        if (pricingData.bicycle && typeof pricingData.bicycle === 'object') {
          pricingData = null;
        }
      }
      if (pricingData) {
        return pricingData;
      }
      const defaultPricing = {
        bicycle: 15,
        ebike: 20,
        motorcycle: 30,
        car: 60,
        lostCardFee: 50,
        totalSpots: 300
      };
      await setDoc(doc(db, 'config', 'pricing'), defaultPricing);
      return defaultPricing;
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function updatePricing(newPricing) {
  const clean = removeUndefinedFields(newPricing);
  const prevCached = cacheStore.get('pricing')?.data || {};
  await setDoc(doc(db, 'config', 'pricing'), clean, { merge: true });
  const merged = { ...prevCached, ...clean };
  cacheStore.set('pricing', { data: merged, updatedAt: Date.now(), inFlight: null });
  return merged;
}

// ------------------------------------
// Store (Products & Sales — cached, bounded, direct transactionId link)
// ------------------------------------
export async function getProducts(forceRefresh = false) {
  return getCached(
    'products',
    async () => {
      const snapshot = await getDocs(query(collection(db, 'products'), limit(LIMIT_REFERENCE_DEFAULT)));
      const products = [];
      snapshot.forEach(docSnap => products.push(docSnap.data()));
      return products;
    },
    TTL_REFERENCE_MS,
    forceRefresh
  );
}

export async function addProduct(product) {
  const clean = removeUndefinedFields(product);
  await setDoc(doc(db, 'products', clean.id), clean);
  invalidateCache('products');
  return clean;
}

export async function updateProduct(product) {
  const clean = removeUndefinedFields(product);
  await updateDoc(doc(db, 'products', clean.id), clean);
  invalidateCache('products');
  return clean;
}

export async function removeProduct(id) {
  await deleteDoc(doc(db, 'products', id));
  invalidateCache('products');
}

export async function getSales(forceRefresh = false) {
  return getCached(
    'sales',
    async () => {
      const snapshot = await getDocs(
        query(collection(db, 'sales'), orderBy('date', 'desc'), limit(LIMIT_HISTORY_DEFAULT))
      );
      const sales = [];
      snapshot.forEach(docSnap => sales.push(docSnap.data()));
      return sales;
    },
    TTL_OPERATIONAL_MS,
    forceRefresh
  );
}

export async function getSalesPage({ pageSize = 50, cursorDate = null, cursorId = null } = {}) {
  const safeLimit = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
  const constraints = [orderBy('date', 'desc'), orderBy(documentId(), 'desc')];
  if (cursorDate !== null && cursorId) {
    constraints.push(startAfter(Number(cursorDate), String(cursorId)));
  }
  constraints.push(limit(safeLimit));

  const snap = await getDocs(query(collection(db, 'sales'), ...constraints));
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const last = snap.docs[snap.docs.length - 1];
  return {
    items,
    nextCursor: last ? { date: last.data().date, id: last.id } : null,
    hasMore: snap.docs.length === safeLimit
  };
}

export async function addSale(sale) {
  const transId = Math.random().toString(36).substring(2, 9);
  const cleanSale = removeUndefinedFields({ ...sale, transactionId: transId });
  const saleRef = doc(db, 'sales', cleanSale.id);
  const productRef = doc(db, 'products', cleanSale.productId);
  const transRef = doc(db, 'transactions', transId);

  const paymentText =
    cleanSale.paymentMethod === 'machine'
      ? 'MÁQUINA'
      : cleanSale.paymentMethod === 'card'
        ? 'CARTÃO'
        : cleanSale.paymentMethod === 'cash'
          ? 'DINHEIRO'
          : cleanSale.paymentMethod === 'pix'
            ? 'PIX'
            : cleanSale.paymentMethod
              ? cleanSale.paymentMethod.toUpperCase()
              : 'N/A';

  await runTransaction(db, async (tx) => {
    const productSnap = await tx.get(productRef);
    tx.set(saleRef, cleanSale);

    if (productSnap.exists()) {
      const product = productSnap.data();
      const newStock = Math.max(0, (Number(product.stock) || 0) - (Number(cleanSale.quantity) || 0));
      tx.update(productRef, { stock: newStock });
    }

    tx.set(
      transRef,
      removeUndefinedFields({
        id: transId,
        description: `Venda na Loja: ${cleanSale.quantity}x ${cleanSale.productName} (${paymentText})`,
        amount: cleanSale.totalPrice,
        date: cleanSale.date,
        type: 'income',
        operator: cleanSale.operatorName || undefined
      })
    );
  });

  invalidateCache('sales', 'products', 'transactions');
  return cleanSale;
}

export async function updateSale(id, data) {
  const saleRef = doc(db, 'sales', id);
  const saleSnap = await getDoc(saleRef);
  if (!saleSnap.exists()) return null;
  const oldSale = saleSnap.data();
  const updatedData = removeUndefinedFields({ ...oldSale, ...data });
  await updateDoc(saleRef, updatedData);

  if (data.quantity !== undefined || data.productId !== undefined) {
    const oldQty = Number(oldSale.quantity) || 0;
    const newQty = Number(data.quantity ?? oldSale.quantity) || 0;
    const qtyDiff = newQty - oldQty;
    const prodId = data.productId ?? oldSale.productId;
    const productRef = doc(db, 'products', prodId);

    await runTransaction(db, async (tx) => {
      const productSnap = await tx.get(productRef);
      if (productSnap.exists()) {
        const product = productSnap.data();
        tx.update(productRef, { stock: Math.max(0, (Number(product.stock) || 0) - qtyDiff) });
      }
    });
  }

  const paymentText =
    updatedData.paymentMethod === 'machine'
      ? 'MÁQUINA'
      : updatedData.paymentMethod === 'card'
        ? 'CARTÃO'
        : updatedData.paymentMethod === 'cash'
          ? 'DINHEIRO'
          : updatedData.paymentMethod === 'pix'
            ? 'PIX'
            : updatedData.paymentMethod
              ? updatedData.paymentMethod.toUpperCase()
              : 'N/A';

  const txPatch = {
    description: `Venda na Loja: ${updatedData.quantity}x ${updatedData.productName} (${paymentText})`,
    amount: updatedData.totalPrice,
    date: updatedData.date ?? oldSale.date
  };

  // Direct ID update when transactionId is present (0 collection queries)
  if (oldSale.transactionId) {
    await updateDoc(doc(db, 'transactions', oldSale.transactionId), txPatch).catch(console.error);
  } else {
    const transSnap = await getDocs(
      query(collection(db, 'transactions'), where('date', '==', oldSale.date), limit(5))
    );
    await Promise.all(
      transSnap.docs.map(docSnap => updateDoc(docSnap.ref, txPatch).catch(console.error))
    );
  }

  invalidateCache('sales', 'products', 'transactions');
  return updatedData;
}

export async function removeSale(id) {
  const saleRef = doc(db, 'sales', id);
  const saleSnap = await getDoc(saleRef);
  if (saleSnap.exists()) {
    const sale = saleSnap.data();
    const productRef = doc(db, 'products', sale.productId);
    await runTransaction(db, async (tx) => {
      const productSnap = await tx.get(productRef);
      if (productSnap.exists()) {
        const product = productSnap.data();
        tx.update(productRef, { stock: (Number(product.stock) || 0) + (Number(sale.quantity) || 0) });
      }
      tx.delete(saleRef);
    });

    if (sale.transactionId) {
      await deleteDoc(doc(db, 'transactions', sale.transactionId)).catch(console.error);
    } else {
      const transSnap = await getDocs(
        query(collection(db, 'transactions'), where('date', '==', sale.date), limit(5))
      );
      await Promise.all(transSnap.docs.map(docSnap => deleteDoc(docSnap.ref).catch(console.error)));
    }
    invalidateCache('sales', 'products', 'transactions');
  }
}

export async function updateVehicle(id, data) {
  const vehicleRef = doc(db, 'vehicles', id);
  const vehicleSnap = await getDoc(vehicleRef);
  if (!vehicleSnap.exists()) return null;

  const { photoData, ...restData } = data || {};
  const existing = vehicleSnap.data();
  const updatedData = removeUndefinedFields({
    ...existing,
    ...restData,
    ...(photoData ? { hasPhoto: true } : {})
  });
  delete updatedData.photoData;

  await updateDoc(vehicleRef, updatedData);
  if (photoData) {
    await setDoc(doc(db, 'vehicles', id, 'media', 'photo'), { photoData, updatedAt: Date.now() });
    cachePhoto(id, photoData);
  }
  invalidateVehiclesCache();
  return stripHeavyVehicleFields(updatedData);
}

export async function removeVehicle(id) {
  const vehicleRef = doc(db, 'vehicles', id);
  const snap = await getDoc(vehicleRef);
  const cardNumber = snap.exists() ? snap.data().cardNumber : null;
  const hasPhoto = snap.exists() ? Boolean(snap.data().hasPhoto) : false;

  await deleteDoc(vehicleRef);
  if (hasPhoto) {
    await deleteDoc(doc(db, 'vehicles', id, 'media', 'photo')).catch(() => {});
  }
  photoCache.delete(String(id));

  if (cardNumber) {
    const lockRef = doc(db, 'spotLocks', getSafeCardLockId(cardNumber));
    await setDoc(lockRef, { active: false, updatedAt: Date.now() }, { merge: true }).catch(console.error);
  }
  invalidateVehiclesCache();
}

export async function updateTransaction(id, data) {
  const transRef = doc(db, 'transactions', id);
  const transSnap = await getDoc(transRef);
  if (!transSnap.exists()) return null;
  const updatedData = removeUndefinedFields({ ...transSnap.data(), ...data });
  await updateDoc(transRef, updatedData);
  invalidateCache('transactions');
  return updatedData;
}

async function commitInChunks(operations) {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach(op => op(batch));
    await batch.commit();
  }
}

export async function resetDatabase() {
  const ops = [];
  const vehiclesSnapshot = await getDocs(query(collection(db, 'vehicles'), limit(LIMIT_VEHICLES_FULL)));
  vehiclesSnapshot.forEach(document => ops.push(b => b.delete(doc(db, 'vehicles', document.id))));

  const transactionsSnapshot = await getDocs(query(collection(db, 'transactions'), limit(LIMIT_HISTORY_DEFAULT)));
  transactionsSnapshot.forEach(document => ops.push(b => b.delete(doc(db, 'transactions', document.id))));

  const lostCardsSnapshot = await getDocs(query(collection(db, 'lostCards'), limit(LIMIT_REFERENCE_DEFAULT)));
  lostCardsSnapshot.forEach(document => ops.push(b => b.delete(doc(db, 'lostCards', document.id))));

  const locksSnapshot = await getDocs(query(collection(db, 'spotLocks'), limit(LIMIT_VEHICLES_FULL)));
  locksSnapshot.forEach(document => ops.push(b => b.delete(doc(db, 'spotLocks', document.id))));

  await commitInChunks(ops);
  invalidateAllCaches();
}

export async function restoreBackup(data) {
  const ops = [];

  if (data.pricing && typeof data.pricing === 'object') {
    ops.push(b => b.set(doc(db, 'config', 'pricing'), removeUndefinedFields(data.pricing), { merge: true }));
  }

  if (Array.isArray(data.vehicles)) {
    data.vehicles.forEach(v => {
      if (v && v.id) {
        const clean = removeUndefinedFields(v);
        const { photoData, ...light } = clean;
        const stored = photoData ? { ...light, hasPhoto: true } : light;
        ops.push(b => b.set(doc(db, 'vehicles', String(stored.id)), stored));
        if (photoData) {
          ops.push(b =>
            b.set(doc(db, 'vehicles', String(stored.id), 'media', 'photo'), {
              photoData,
              updatedAt: Date.now()
            })
          );
        }
        if ((stored.status === 'active' || stored.status === 'stored') && stored.cardNumber) {
          ops.push(b =>
            b.set(doc(db, 'spotLocks', getSafeCardLockId(stored.cardNumber)), {
              cardNumber: stored.cardNumber,
              vehicleId: String(stored.id),
              active: true,
              updatedAt: Date.now()
            })
          );
        }
      }
    });
  }

  if (Array.isArray(data.transactions)) {
    data.transactions.forEach(t => {
      if (t && t.id) {
        ops.push(b => b.set(doc(db, 'transactions', String(t.id)), removeUndefinedFields(t)));
      }
    });
  }

  if (Array.isArray(data.lostCards)) {
    data.lostCards.forEach(lc => {
      const cardObj = typeof lc === 'string' ? { cardNumber: lc } : lc;
      if (cardObj && cardObj.cardNumber) {
        const cardId = String(cardObj.cardNumber).replace(/\W/g, '');
        if (cardId) {
          ops.push(b => b.set(doc(db, 'lostCards', cardId), removeUndefinedFields(cardObj)));
        }
      }
    });
  }

  if (Array.isArray(data.customerCards)) {
    data.customerCards.forEach(cc => {
      if (cc && cc.id) {
        ops.push(b => b.set(doc(db, 'customerCards', String(cc.id)), removeUndefinedFields(cc)));
      }
    });
  }

  if (Array.isArray(data.products)) {
    data.products.forEach(p => {
      if (p && p.id) {
        ops.push(b => b.set(doc(db, 'products', String(p.id)), removeUndefinedFields(p)));
      }
    });
  }

  if (Array.isArray(data.sales)) {
    data.sales.forEach(s => {
      if (s && s.id) {
        ops.push(b => b.set(doc(db, 'sales', String(s.id)), removeUndefinedFields(s)));
      }
    });
  }

  if (Array.isArray(data.shifts)) {
    data.shifts.forEach(sh => {
      if (sh && sh.id) {
        ops.push(b => b.set(doc(db, 'shifts', String(sh.id)), removeUndefinedFields(sh)));
      }
    });
  }

  if (Array.isArray(data.operators)) {
    data.operators.forEach(op => {
      if (op && op.id) {
        ops.push(b => b.set(doc(db, 'operators', String(op.id)), removeUndefinedFields(op)));
      }
    });
  }

  if (Array.isArray(data.spotRentals)) {
    data.spotRentals.forEach(sr => {
      if (sr && sr.id) {
        ops.push(b => b.set(doc(db, 'spotRentals', String(sr.id)), removeUndefinedFields(sr)));
      }
    });
  }

  for (const [key, colName] of [
    ['financialAccounts', 'financialAccounts'],
    ['financialOwners', 'financialOwners'],
    ['financialEntries', 'financialEntries'],
    ['financialPayables', 'financialPayables'],
    ['financialCategories', 'financialCategories']
  ]) {
    if (Array.isArray(data[key])) {
      data[key].forEach(item => {
        if (item && item.id) {
          ops.push(b => b.set(doc(db, colName, String(item.id)), removeUndefinedFields(item)));
        }
      });
    }
  }

  await commitInChunks(ops);
  invalidateAllCaches();
  return { restoredCount: ops.length };
}

// ------------------------------------
// FINANCIAL MANAGEMENT (Empresa x Particular — cached + bounded + cursor pagination)
// ------------------------------------
async function getAllFromCollectionCached(colName, maxDocs = LIMIT_REFERENCE_DEFAULT, ttlMs = TTL_REFERENCE_MS) {
  return getCached(
    colName,
    async () => {
      const snapshot = await getDocs(query(collection(db, colName), limit(maxDocs)));
      const items = [];
      snapshot.forEach(docSnap => items.push(docSnap.data()));
      return items;
    },
    ttlMs
  );
}

async function addToCollection(colName, item) {
  const clean = removeUndefinedFields(item);
  await setDoc(doc(db, colName, String(clean.id)), clean);
  invalidateCache(colName);
  return clean;
}

async function updateInCollection(colName, id, data) {
  const ref = doc(db, colName, String(id));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const updated = removeUndefinedFields({ ...snap.data(), ...data });
  await setDoc(ref, updated);
  invalidateCache(colName);
  return updated;
}

async function removeFromCollection(colName, id) {
  await deleteDoc(doc(db, colName, String(id)));
  invalidateCache(colName);
}

export const getFinancialAccounts = () => getAllFromCollectionCached('financialAccounts', 200, TTL_REFERENCE_MS);
export const addFinancialAccount = item => addToCollection('financialAccounts', item);
export const updateFinancialAccount = (id, data) => updateInCollection('financialAccounts', id, data);
export const removeFinancialAccount = id => removeFromCollection('financialAccounts', id);

export const getFinancialOwners = () => getAllFromCollectionCached('financialOwners', 200, TTL_REFERENCE_MS);
export const addFinancialOwner = item => addToCollection('financialOwners', item);
export const updateFinancialOwner = (id, data) => updateInCollection('financialOwners', id, data);
export const removeFinancialOwner = id => removeFromCollection('financialOwners', id);

export const getFinancialEntries = () =>
  getCached(
    'financialEntries',
    async () => {
      const snapshot = await getDocs(
        query(collection(db, 'financialEntries'), orderBy('date', 'desc'), limit(LIMIT_HISTORY_DEFAULT))
      );
      const items = [];
      snapshot.forEach(docSnap => items.push(docSnap.data()));
      return items;
    },
    TTL_OPERATIONAL_MS
  );

export async function getFinancialEntriesPage({ pageSize = 50, cursorDate = null, cursorId = null } = {}) {
  const safeLimit = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
  const constraints = [orderBy('date', 'desc'), orderBy(documentId(), 'desc')];
  if (cursorDate !== null && cursorId) {
    constraints.push(startAfter(Number(cursorDate), String(cursorId)));
  }
  constraints.push(limit(safeLimit));

  const snap = await getDocs(query(collection(db, 'financialEntries'), ...constraints));
  const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const last = snap.docs[snap.docs.length - 1];
  return {
    items,
    nextCursor: last ? { date: last.data().date, id: last.id } : null,
    hasMore: snap.docs.length === safeLimit
  };
}

export const addFinancialEntry = item => addToCollection('financialEntries', item);
export const updateFinancialEntry = (id, data) => updateInCollection('financialEntries', id, data);
export const removeFinancialEntry = id => removeFromCollection('financialEntries', id);

export const getFinancialPayables = () => getAllFromCollectionCached('financialPayables', 1000, TTL_OPERATIONAL_MS);
export const addFinancialPayable = item => addToCollection('financialPayables', item);
export const updateFinancialPayable = (id, data) => updateInCollection('financialPayables', id, data);
export const removeFinancialPayable = id => removeFromCollection('financialPayables', id);

export const getFinancialCategories = () => getAllFromCollectionCached('financialCategories', 300, TTL_REFERENCE_MS);
export const addFinancialCategory = item => addToCollection('financialCategories', item);
export const updateFinancialCategory = async (id, data) => {
  const ref = doc(db, 'financialCategories', String(id));
  const snap = await getDoc(ref);
  const existing = snap.exists() ? snap.data() : { id: String(id), createdAt: Date.now() };
  const updated = removeUndefinedFields({ ...existing, ...data, id: String(id) });
  await setDoc(ref, updated);
  invalidateCache('financialCategories');
  return updated;
};
export const removeFinancialCategory = id => removeFromCollection('financialCategories', id);
