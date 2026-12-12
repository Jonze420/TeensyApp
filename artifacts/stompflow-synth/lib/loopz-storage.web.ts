const DATABASE = 'stompflow-loopz-audio-v1';
const STORE = 'layers';

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Offline layer storage is unavailable in this browser.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error ?? new Error('Could not open offline layer storage.'));
    request.onsuccess = () => resolve(request.result);
  });
}

export async function writeLoopAudio(id: string, bytes: Uint8Array) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), id);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not save the offline layer.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the offline layer.'));
  }).finally(() => db.close());
}

export async function readLoopAudio(id: string): Promise<Uint8Array | null> {
  const db = await openDatabase();
  return await new Promise<Uint8Array | null>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result ? new Uint8Array(request.result as ArrayBuffer) : null);
    request.onerror = () => reject(request.error ?? new Error('Could not read an offline layer.'));
  }).finally(() => db.close());
}

export async function deleteLoopAudio(id: string) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).delete(id);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not remove the offline layer.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove the offline layer.'));
  }).finally(() => db.close());
}
