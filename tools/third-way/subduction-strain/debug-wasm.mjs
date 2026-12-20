// Preload (node --import) that swaps Subduction's slim build for its debug build, assertions on.
import { registerHooks } from "node:module"
registerHooks({ resolve: (s, c, next) => next(s === "@automerge/subduction/slim" ? "@automerge/subduction/debug/slim" : s, c) })
