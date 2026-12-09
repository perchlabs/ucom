import type {
  DirectiveHandler,
} from '../reference.ts'
import {
  isObject,
  ObjectEntriesEach,
} from '../../common.ts'
import {
  STORE_MOD_VAR,
  storeMods,
} from '../reference.ts'

export const _data: DirectiveHandler = (
  ctx,
  _el,
  {
    camel,
    mods,
    exp,
  },
) => {
  const [mod = STORE_MOD_VAR] = storeMods.intersection(mods)
  const store = ctx[mod]

  try {
    const v = ctx.eval(exp)
    if (camel) {
      store([camel, v])
    } else if (isObject(v)) {
      ObjectEntriesEach(v, store)
    } else {
      throw ''
    }
  } catch (e) {
    console.warn(`[$${camel}]`, e)
  }
}

// Combine `$` with another directive: define the data first, then run the handler on the same
// definition.  Used for `$%%` and `$!!`.
export const withData = (handler: DirectiveHandler): DirectiveHandler => (ctx, el, def) => {
  _data(ctx, el, def)
  handler(ctx, el, def)
}
