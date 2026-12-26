/** What a document backend speaks, lent by the Repo library behind this one subpath: the records it takes and gives, and how it refuses. */
export { BackendError, copyRecord, isZeroSuffixed, sedimentreeId } from "@automerge/automerge-repo/sedimentree";
export type { BackendOperation, RecordBatch, SedimentreeBackend as DocumentBackend, SedimentreeEvent as DocumentEvent, SedimentreeId as DocumentAddress, SedimentreeRecord as DocumentRecord, SedimentreeSession as DocumentSession } from "@automerge/automerge-repo/sedimentree";
/** Reads which changes one folded record holds. */
export { readBundle } from "@automerge/automerge";
/** A backend that keeps its records in memory alone: a test's vessel, and an answer that rests nowhere. */
export { MemoryBackend } from "@automerge/automerge-repo";
