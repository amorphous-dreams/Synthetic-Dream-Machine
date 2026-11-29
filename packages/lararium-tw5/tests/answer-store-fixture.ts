/** A memory answer store: the shape `answerStore` stands (one `ANSWER_HOME_ID` layer, verb answers alone, memory). */
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { answerStore } from "@lararium/mesh/answer-home";

export function memoryAnswerStore(): CompositeStore {
  return answerStore();
}
