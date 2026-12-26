import { describe, expect, test } from "vitest";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { daemonSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { browserDeviceFiling } from "../src/browser-device-filing.js";

describe("browser device filing", () => {
  test("files a face's daemon slot from the state document", () => {
    const { deviceDocs } = browserDeviceFiling();
    const doc = emptyLarDoc();
    const title = daemonSlotTitle("working", "group-one");
    doc.tiddlers[title] = storedLarRecord(title, { text: "automerge:2hFqT5KD6XqE9ad9CAeJFCN9BDc" }, "test");
    deviceDocs.readState(doc);
    expect(deviceDocs.docsOf(wikiSlotUri("daemon", "working"), [{ group: "group-one", relation: null }])).toHaveLength(1);
    expect(deviceDocs.docsOf(wikiSlotUri("daemon", "working"), [{ group: "group-two", relation: null }])).toHaveLength(0);
  });
});
