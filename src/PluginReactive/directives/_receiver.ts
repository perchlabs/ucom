import type {
  DirectiveHandler,
} from '../reference.ts'
import {
  RECEIVER_GLOBAL,
  globalRegistry,
  localRegistry,
} from '../registry.ts'

// Receiver directives `#name` (local) and `##name` (global).
//
// The name becomes the element id and the registry name.  This must be called on the walked element
// (after branch directives) so that clones made by `*if`, `*each`, etc. are the elements registered.
export const _receiver: DirectiveHandler = (
  ctx,
  el,
  {
    kebab,
    full,
    op,
    exp,
  },
) => {
  if (!kebab) {
    console.warn(`Receiver '${full}' requires a name`)
    return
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

// Receivers are not allowed on `<meta>` elements because they are removed after being walked.
export const _receiverMeta: DirectiveHandler = (_ctx, _el, {full}) => {
  console.warn(`Receiver '${full}' is ignored on <meta>`)
}
