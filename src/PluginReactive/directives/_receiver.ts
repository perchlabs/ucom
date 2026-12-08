import type {
  Context,
} from '../reference.ts'
import { getDirectives } from '../../directive.ts'
import {
  RECEIVER_GLOBAL,
  globalRegistry,
  localRegistry,
} from '../registry.ts'

const reReceiver = /^#/

// Receiver directives `#name` (local) and `##name` (global).
//
// The name becomes the element id and the registry name.  This must be called on the walked element
// (after branch directives) so that clones made by `*if`, `*each`, etc. are the elements registered.
export const _receiver = (ctx: Context, el: Element) => {
  for (const {full, op, kebab, exp} of getDirectives(el, reReceiver)) {
    el.removeAttribute(full)

    if (!kebab) {
      console.warn(`Receiver '${full}' requires a name`)
      continue
    }
    if (exp) {
      console.warn(`Receiver '${full}' value '${exp}' is ignored`)
    }
    if (el.id && el.id !== kebab) {
      console.warn(`Receiver '${full}' replaces id '${el.id}'`)
    }
    el.id = kebab

    const registry = op === RECEIVER_GLOBAL ? globalRegistry(ctx) : localRegistry(ctx)
    ctx.push(registry.register(kebab, el))
  }
}
