export type SqlValue = string | number | null;
export type SqlParams = readonly SqlValue[];

/** Read access. Repositories depend on these ports, never on a concrete SQLite driver. */
export interface SqlReader {
  all<T>(sql: string, params?: SqlParams): Promise<T[]>;
  first<T>(sql: string, params?: SqlParams): Promise<T | null>;
}

export interface SqlWriter extends SqlReader {
  run(sql: string, params?: SqlParams): Promise<{ changes: number; lastInsertRowId: number }>;
  exec(sql: string): Promise<void>;
}

/**
 * Concurrency contract: writes are possible only inside `transaction`, and transactions run
 * strictly one at a time. Reads never wait for a running write and never see its partial results.
 */
export interface Database extends SqlReader {
  transaction<T>(task: (tx: SqlWriter) => Promise<T>): Promise<T>;
}

/** Serializes async tasks. A failed task does not block the ones behind it. */
export function createMutex(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return (task) => {
    const result = tail.then(task, task);
    tail = result.catch(() => undefined);
    return result;
  };
}

/** Builds the transactional `Database` port out of a reader and a dedicated writer connection. */
export function createDatabase(reader: SqlReader, writer: SqlWriter): Database {
  const exclusive = createMutex();
  return {
    all: reader.all,
    first: reader.first,
    transaction: (task) =>
      exclusive(async () => {
        await writer.exec('BEGIN IMMEDIATE');
        try {
          const result = await task(writer);
          await writer.exec('COMMIT');
          return result;
        } catch (error) {
          await writer.exec('ROLLBACK');
          throw error;
        }
      }),
  };
}

export const placeholders = (values: readonly unknown[]): string => values.map(() => '?').join(',');
