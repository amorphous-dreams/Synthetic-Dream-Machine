/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/course-leaving
type: application/javascript
module-type: library
\*/
/**
 * course-leaving: TW5 library module, the course-leave act in the wiki VM. It carries the course-item selector and the one-change act
 * (`../course-leaving.ts`), so a VM caller (a command, an action, the glass's one button) cuts a course item by its title through a
 * `CourseGround` it seats over the working bag, the way the node's `course-leave` verb does.
 *
 */
export { COURSE, leaveCourse } from "../course-leaving.js";
export type { CourseGround, CourseLeaveAnswer, CourseLeaveAsk, CourseRecord } from "../course-leaving.js";
export { courseTitleOf, selectCourseItem } from "../course-item.js";
export type { CourseItemSelection } from "../course-item.js";
