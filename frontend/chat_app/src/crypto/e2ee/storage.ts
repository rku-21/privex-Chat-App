
import {
  EncryptionError,
  EncryptionErrorCode,
} from "@open-e2ee/signal-protocol-sdk";

import { indexedDbStore } from "@open-e2ee/signal-protocol-sdk/local/store/web";
import { webSqliteStore } from "@open-e2ee/signal-protocol-sdk/local/store/web-sqlite";

export async function createE2EEStorage() {
  try {
    const storage = await webSqliteStore();
    console.log("E2EE: encrypted browser storage initialized");
    return storage;
  } catch (error) {
    if (
      error instanceof EncryptionError &&
      [
        EncryptionErrorCode.OPFS_UNAVAILABLE,
        EncryptionErrorCode.SQLITE_ENGINE_UNAVAILABLE,
      ].includes(error.code)
    ) {
      console.warn(
        `E2EE: Web SQLite unavailable (${error.code}), going to use IndexedDB storage`
      );

      const storage = await indexedDbStore();
      console.log("E2EE: IndexedDB storage initialized");
      return storage;
    }

    throw error;
  }
}
