/** A fresh Automerge LarDoc, seeded with the empty document's maps. */
import { change, init, type Doc } from "@automerge/automerge";

import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";

export const freshLarDoc = (): Doc<LarDoc> => change(init<LarDoc>(), (d) => { Object.assign(d, emptyLarDoc()); });
