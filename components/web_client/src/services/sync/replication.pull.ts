interface ServerRow {
  id: string;
  server_updated_at: string;
}

/** Where the last pull stopped: the server's own clock, with the id breaking ties. */
interface Checkpoint {
  id: string;
  server_updated_at: string;
}

interface PullResult<T> {
  checkpoint: Checkpoint | undefined;
  documents: (T & { _deleted: false })[];
}

function compare(a: Checkpoint, b: Checkpoint): number {
  if (a.server_updated_at !== b.server_updated_at) {
    return a.server_updated_at < b.server_updated_at ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Pulls with today's full-list endpoints and filters to what is past the
 * checkpoint on the client (Spec 7, ruling S7-5). A soft delete is data
 * (`deleted_at`), never RxDB's `_deleted`, so Recently Deleted can read it.
 */
function createPullHandler<T extends ServerRow>(listAll: () => Promise<T[]>) {
  return async (checkpoint: Checkpoint | undefined, batchSize: number): Promise<PullResult<T>> => {
    const rows = (await listAll())
      .filter((row) => checkpoint === undefined || compare(row, checkpoint) > 0)
      .sort(compare)
      .slice(0, batchSize);
    const last = rows.at(-1);
    return {
      checkpoint: last ? { id: last.id, server_updated_at: last.server_updated_at } : checkpoint,
      documents: rows.map((row) => ({ ...row, _deleted: false as const })),
    };
  };
}

export { createPullHandler };
export type { Checkpoint, ServerRow };
