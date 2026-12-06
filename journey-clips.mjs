let database;

function openClips() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('learning-journey.clips', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('clips');
    request.onsuccess = () => {
      const connection = request.result;
      connection.onversionchange = () => {
        connection.close();
        database = undefined;
      };
      resolve(connection);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function clipTransaction(mode, action) {
  const connection = await openClips();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction('clips', mode);
    const request = action(transaction.objectStore('clips'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || request.error);
  });
}

export const readClip = id => clipTransaction('readonly', store => store.get(id));
export const writeClip = (id, file) => clipTransaction('readwrite', store => store.add(file, id));
export const deleteClip = id => clipTransaction('readwrite', store => store.delete(id));
