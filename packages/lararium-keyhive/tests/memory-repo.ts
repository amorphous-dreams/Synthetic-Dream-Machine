/** memory-repo — the Repo a ceremony suite stands on: its own memory backend, which answers every act. */
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

export const memoryRepo = (): Repo => openRepo({ backend: new MemoryBackend() });
