import { retainPlanning } from './preferences.ts';
import { appDataSchema, migrateDiaryState } from "./backup.ts";
import { emptyData, type AppData } from "./model.ts";

const STORE = "state";
const STATE_KEY = "current";
let connection: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("dezo-alimentacion", 4);
      request.onupgradeneeded = (event) => {
        if (event.oldVersion === 0) {
          request.result.createObjectStore(STORE);
          return;
        }

        const upgrade = request.transaction!;
        const store = upgrade.objectStore(STORE);
        const stored = store.get(STATE_KEY);
        stored.onsuccess = () => {
          if (stored.result === undefined) return;
          // Validate the complete snapshot before committing even the database version.
          const snapshot = appDataSchema.safeParse(migrateDiaryState(stored.result));
          if (!snapshot.success) {
            upgrade.abort();
            return;
          }
          store.put(snapshot.data, STATE_KEY);
        };
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onclose = () => {
          connection = undefined;
        };
        database.onversionchange = () => {
          database.close();
          connection = undefined;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

function decodeState(value: unknown): AppData {
  if (value === undefined) return emptyData();
  return retainPlanning(appDataSchema.parse(value));
}

export async function loadData(): Promise<AppData> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE, "readonly").objectStore(STORE).get(STATE_KEY);
    request.onsuccess = () => {
      try {
        resolve(decodeState(request.result));
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function saveData(change: (current: AppData) => AppData): Promise<AppData> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, "readwrite");
    const store = transaction.objectStore(STORE);
    const request = store.get(STATE_KEY);
    let result: AppData;
    let failure: unknown;

    request.onsuccess = () => {
      try {
        result = appDataSchema.parse(change(decodeState(request.result)));
        store.put(result, STATE_KEY);
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };

    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Se interrumpió el guardado."));
  });
}
