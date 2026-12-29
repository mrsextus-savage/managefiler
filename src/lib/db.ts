import type { Album, MediaItem } from "../types/media";

const DB_NAME = "folio-workspace-v1";
const DB_VERSION = 1;

const STORE_ITEMS = "items";
const STORE_ALBUMS = "albums";
const STORE_BLOBS = "blobs";
const STORE_META = "meta";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_ALBUMS)) {
        db.createObjectStore(STORE_ALBUMS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

function runTx<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => IDBRequest<T> | void
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let reqResult: T | undefined;
        const maybeReq = executor(tx);
        if (maybeReq) {
          maybeReq.onsuccess = () => {
            reqResult = maybeReq.result;
          };
          maybeReq.onerror = () => reject(maybeReq.error ?? new Error("IndexedDB request failed."));
        }
        tx.oncomplete = () => {
          db.close();
          resolve(reqResult as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("IndexedDB transaction failed."));
        };
      })
  );
}

export async function getMetaFlag(key: string): Promise<boolean> {
  const val = await runTx<unknown>([STORE_META], "readonly", (tx) => tx.objectStore(STORE_META).get(key));
  return val === true;
}

export async function setMetaFlag(key: string, value: boolean): Promise<void> {
  await runTx([STORE_META], "readwrite", (tx) => {
    tx.objectStore(STORE_META).put(value, key);
  });
}

export async function loadAllAlbums(): Promise<Album[]> {
  const rows = await runTx<Album[]>([STORE_ALBUMS], "readonly", (tx) =>
    tx.objectStore(STORE_ALBUMS).getAll()
  );
  return (rows ?? []).sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
}

export async function saveAlbum(album: Album): Promise<void> {
  await runTx([STORE_ALBUMS], "readwrite", (tx) => {
    tx.objectStore(STORE_ALBUMS).put(album);
  });
}

export async function saveAlbumsBatch(albums: Album[]): Promise<void> {
  if (albums.length === 0) return;
  await runTx([STORE_ALBUMS], "readwrite", (tx) => {
    const store = tx.objectStore(STORE_ALBUMS);
    for (const album of albums) store.put(album);
  });
}

export async function deleteAlbumById(id: string): Promise<void> {
  await runTx([STORE_ALBUMS], "readwrite", (tx) => {
    tx.objectStore(STORE_ALBUMS).delete(id);
  });
}

export async function loadAllItems(): Promise<MediaItem[]> {
  const rows = await runTx<MediaItem[]>([STORE_ITEMS], "readonly", (tx) =>
    tx.objectStore(STORE_ITEMS).getAll()
  );
  return (rows ?? []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveItem(item: MediaItem): Promise<void> {
  await runTx([STORE_ITEMS], "readwrite", (tx) => {
    tx.objectStore(STORE_ITEMS).put(item);
  });
}

export async function saveItemsBatch(items: MediaItem[]): Promise<void> {
  if (items.length === 0) return;
  await runTx([STORE_ITEMS], "readwrite", (tx) => {
    const store = tx.objectStore(STORE_ITEMS);
    for (const item of items) store.put(item);
  });
}

export async function deleteItemRecordsOnly(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await runTx([STORE_ITEMS], "readwrite", (tx) => {
    const itemStore = tx.objectStore(STORE_ITEMS);
    for (const id of ids) {
      itemStore.delete(id);
    }
  });
}

export async function deleteItemsByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await runTx([STORE_ITEMS, STORE_BLOBS], "readwrite", (tx) => {
    const itemStore = tx.objectStore(STORE_ITEMS);
    const blobStore = tx.objectStore(STORE_BLOBS);
    for (const id of ids) {
      itemStore.delete(id);
      blobStore.delete(id);
      blobStore.delete(`thumb:${id}`);
    }
  });
}

export async function saveMediaBlobs(id: string, blob: Blob, thumbBlob: Blob): Promise<void> {
  await runTx([STORE_BLOBS], "readwrite", (tx) => {
    const store = tx.objectStore(STORE_BLOBS);
    store.put(blob, id);
    store.put(thumbBlob, `thumb:${id}`);
  });
}

export async function getBlob(key: string): Promise<Blob | null> {
  const blob = await runTx<Blob | undefined>([STORE_BLOBS], "readonly", (tx) =>
    tx.objectStore(STORE_BLOBS).get(key)
  );
  return blob ?? null;
}

export async function clearAllWorkspaceStores(): Promise<void> {
  await runTx([STORE_ITEMS, STORE_ALBUMS, STORE_BLOBS], "readwrite", (tx) => {
    tx.objectStore(STORE_ITEMS).clear();
    tx.objectStore(STORE_ALBUMS).clear();
    tx.objectStore(STORE_BLOBS).clear();
  });
}

export interface StorageBreakdown {
  photosBytes: number;
  videosBytes: number;
  thumbnailsBytes: number;
  metadataBytes: number;
  totalAppBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
  estimateSupported: boolean;
  persisted: boolean | null;
  persistSupported: boolean;
  blobCount: number;
  thumbCount: number;
}

export async function computeStorageBreakdown(): Promise<StorageBreakdown> {
  const estimateSupported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.storage && typeof navigator.storage.estimate === "function");
  const persistSupported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.storage && typeof navigator.storage.persist === "function");

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  let persisted: boolean | null = null;

  if (estimateSupported) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = typeof est.quota === "number" && Number.isFinite(est.quota) ? est.quota : null;
      usageBytes = typeof est.usage === "number" && Number.isFinite(est.usage) ? est.usage : null;
    } catch {
      // Ignore browser quota estimate errors
    }
  }

  if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persisted === "function") {
    try {
      persisted = await navigator.storage.persisted();
    } catch {
      persisted = null;
    }
  }

  let photosBytes = 0;
  let videosBytes = 0;
  let thumbnailsBytes = 0;
  let metadataBytes = 0;
  let blobCount = 0;
  let thumbCount = 0;

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_ITEMS, STORE_ALBUMS, STORE_BLOBS], "readonly");
      const itemTypeById = new Map<string, "image" | "video">();
      const encoder = new TextEncoder();

      const itemsReq = tx.objectStore(STORE_ITEMS).getAll();
      itemsReq.onsuccess = () => {
        const rows = (itemsReq.result ?? []) as MediaItem[];
        for (const item of rows) {
          itemTypeById.set(item.id, item.mediaType);
        }
        try {
          metadataBytes += encoder.encode(JSON.stringify(rows)).byteLength;
        } catch {
          // Ignore serialization edge cases
        }
      };

      const albumsReq = tx.objectStore(STORE_ALBUMS).getAll();
      albumsReq.onsuccess = () => {
        const rows = (albumsReq.result ?? []) as Album[];
        try {
          metadataBytes += encoder.encode(JSON.stringify(rows)).byteLength;
        } catch {
          // Ignore serialization edge cases
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error("Failed reading metadata sizes."));
      };
    });

    // Separate cursor pass so itemTypeById map is complete before classifying blobs
    const db2 = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db2.transaction([STORE_ITEMS, STORE_BLOBS], "readonly");
      const typeMap = new Map<string, "image" | "video">();
      const itemsReq = tx.objectStore(STORE_ITEMS).getAll();
      itemsReq.onsuccess = () => {
        const rows = (itemsReq.result ?? []) as MediaItem[];
        for (const item of rows) {
          typeMap.set(item.id, item.mediaType);
        }
        const blobCursorReq = tx.objectStore(STORE_BLOBS).openCursor();
        blobCursorReq.onsuccess = () => {
          const cursor = blobCursorReq.result;
          if (!cursor) return;
          const key = String(cursor.key);
          const val = cursor.value as Blob | undefined;
          const size = val && typeof val.size === "number" ? val.size : 0;
          if (key.startsWith("thumb:")) {
            thumbnailsBytes += size;
            thumbCount += 1;
          } else {
            blobCount += 1;
            const mediaType = typeMap.get(key);
            if (mediaType === "video") {
              videosBytes += size;
            } else {
              photosBytes += size;
            }
          }
          cursor.continue();
        };
      };

      tx.oncomplete = () => {
        db2.close();
        resolve();
      };
      tx.onerror = () => {
        db2.close();
        reject(tx.error ?? new Error("Failed reading blob sizes."));
      };
    });
  } catch {
    // Keep partial browser estimate numbers if IndexedDB inspection fails
  }

  const totalAppBytes = photosBytes + videosBytes + thumbnailsBytes + metadataBytes;

  return {
    photosBytes,
    videosBytes,
    thumbnailsBytes,
    metadataBytes,
    totalAppBytes,
    quotaBytes,
    usageBytes,
    estimateSupported,
    persisted,
    persistSupported,
    blobCount,
    thumbCount,
  };
}

export async function requestPersistentStorage(): Promise<boolean | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.persist !== "function"
  ) {
    return null;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
