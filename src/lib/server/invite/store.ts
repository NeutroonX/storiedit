import "server-only";
import { BlobError, BlobPreconditionFailedError, del, get, put } from "@vercel/blob";

/**
 * Small JSON records. A write never replaces something it has not seen: it either creates the record or
 * carries the tag of the version it read, so of two writes at the same moment only one gets through.
 */
export interface Store {
  read<T>(path: string): Promise<{ data: T; tag: string } | null>;
  /** The new tag, or null when another write came first. */
  write(path: string, data: unknown, tag?: string): Promise<string | null>;
  remove(path: string): Promise<void>;
}

const access = "private";

export const blobStore: Store = {
  async read<T>(path: string) {
    const found = await get(path, { access, useCache: false });
    if (found?.statusCode !== 200) return null;
    return { data: (await new Response(found.stream).json()) as T, tag: found.blob.etag };
  },
  async write(path, data, tag) {
    try {
      const saved = await put(path, JSON.stringify(data), { access, contentType: "application/json", ...(tag ? { ifMatch: tag } : { allowOverwrite: false }) });
      return saved.etag;
    } catch (error) {
      const beaten = error instanceof BlobPreconditionFailedError || (error instanceof BlobError && /already exists/i.test(error.message));
      if (beaten) return null;
      throw error;
    }
  },
  remove: (path) => del(path),
};
