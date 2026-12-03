/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/lane-founding
type: application/javascript
module-type: library
\*/
/**
 * lane-founding: TW5 library module, the founding act in the wiki VM. It carries the course-row selector and the one-change act
 * (`../lane-founding.ts`), so a VM caller (a command, an action, the glass's one button) founds a lane from its course item
 * through a `FoundingGround` it seats over the working bag, the way the node's `lane-found` verb does.
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/work/lane-found
 */
export { COURSE, SECTION, foundLane, workTitleOf } from "../lane-founding.js";
export type { FoundingAnswer, FoundingAsk, FoundingGround, FoundingRecord } from "../lane-founding.js";
export { selectCourseRow } from "../lane-course-row.js";
export type { CourseRowSelection } from "../lane-course-row.js";
