/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/lane-founding
type: application/javascript
module-type: library
\*/
/**
 * lane-founding: TW5 library module, the founding act in the wiki VM. It carries the course-entry selector and the one-change act
 * (`../lane-founding.ts`), so a VM caller (a command, an action, the glass's one button) founds a lane from its course item
 * through a `FoundingGround` it seats over the working bag, the way the node's `lane-found` verb does.
 *
 */
export { COURSE, COURSE_STREAM, foundLane, streamTextWith } from "../lane-founding.js";
export type { FoundingAnswer, FoundingAsk, FoundingGround, FoundingRecord, FoundingShrine, FoundingStream } from "../lane-founding.js";
export { selectCourseEntry } from "../lane-course-entry.js";
export type { CourseEntrySelection } from "../lane-course-entry.js";
