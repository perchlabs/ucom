import type {
  DirectiveHandler,
} from '../reference.ts'
import {
  isMetaElement,
  createDocumentFragment,
  PromiseResolve,
  deleteRange,
} from '../../common.ts'
import {
  STORE_DEFAULT_INDEX,
} from '../reference.ts'

// Shared by `%%` (text) and `!!` (html).  Whether content is HTML is fixed by the operator, never
// by a modifier.
const textHandler = (isHTML: boolean): DirectiveHandler => (
  ctx,
  elRoot,
  {camel, exp},
) => {
  const exprReal = camel ?? exp

  const [start, end] = [new Text, new Text]
  elRoot[isMetaElement(elRoot) ? 'before' : 'append'](start, end)

  // Each evaluation takes a ticket.  A result is only written if no newer evaluation has started
  // while it was awaiting, and teardown makes any pending result stale.
  let latestRun = 0
  ctx.onTeardown(() => latestRun++)

  ctx.effect(async () => {
    const run = ++latestRun
    const valResolved = await PromiseResolve(ctx.eval(exprReal || STORE_DEFAULT_INDEX))
    if (run === latestRun) {
      const val = valResolved instanceof Response ? await valResolved.text() : valResolved
      if (run === latestRun) {
        const text = String(val ?? '')
        if (isHTML) {
          deleteRange(start, end, false)
          end.before(createDocumentFragment(text))
        } else {
          start.nodeValue = text
        }
      }
    }
  })
}

export const _text = textHandler(false)
export const _html = textHandler(true)
