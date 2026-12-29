---
paths:
  - "src/data/**"
  - "src/features/**"
  - "src/anki/**"
---
# Concurrency

JavaScript has one thread, but every `await` lets other code run. Races come from there.

- **One writer.** All writes go through `db.transaction`, which queues them. Inside it use only the `tx` argument: calling `db` from a transaction deadlocks or escapes the rollback.
- **Reads** use the reader connection and never wait for an import.
- **Check then act** belongs in one transaction. A value read before an `await` may be stale after it.
- **Long jobs** take an `AbortSignal`, check it between batches, and leave nothing behind when cancelled.
- **Batches**: await between them so the UI can draw. Media is processed one file at a time to keep memory flat.
- **User actions are single-flight**: a second tap while the first is running does nothing (`useSingleFlight`).
- **Effects** that load data ignore a result that arrives after unmount or after a newer request.
- **No floating promises**: await it or handle its error.
- Use `Promise.all` only for independent work that is safe to run at once; never for writes.
