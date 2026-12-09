import type {
  DirectiveHandler,
} from '../reference.ts'
import {
  STORE_DEFAULT_INDEX,
  TEXT_MOD_APPEND,
  TEXT_MOD_PREPEND,
} from '../reference.ts'
import {
  createDocumentFragment,
  PromiseResolve,
} from '../../common.ts'
import {
  signal,
  trigger,
} from '../alien-signals/index.ts'
import { KEBAB } from '../../directive.ts'
import { registryFor } from '../registry.ts'

export const OP_PIPE_TEXT = '|%%'
export const OP_PIPE_HTML = '|!!'

// A pipe target is a receiver name: `#name` (local) or `##name` (global).
const reTarget = new RegExp(`^(?<op>##?)(?<name>${KEBAB})$`)

// Pipe directives `|%%name="#target"` (text) and `|!!name="##target"` (html).
//
// Sends the value of `name` (or the default store value when unnamed) to a receiver declared with
// `#target` (local) or `##target` (global).  Receiver content is replaced unless the `.append` or
// `.prepend` modifier is used.  Piped HTML is inserted as-is; its directives are not processed.
//
// The value handling is intentionally duplicated from `_text` while this feature is experimental.
export const _pipe: DirectiveHandler = (
  ctx,
  _el,
  {full, op, camel, exp, mods},
) => {
  const {op: targetOp, name} = exp.match(reTarget)?.groups ?? {}
  if (!name) {
    console.warn(`Pipe '${full}' target '${exp}' must be '#name' or '##name'`)
    return
  }
  const registry = registryFor(ctx, targetOp)

  const isHTML = op === OP_PIPE_HTML
  const insert: 'append' | 'prepend' | 'replaceChildren' =
    mods.has(TEXT_MOD_APPEND) ? 'append' :
    mods.has(TEXT_MOD_PREPEND) ? 'prepend' :
    'replaceChildren'

  const $text = signal<string[]>([])

  ctx.effect(async () => {
    const valRaw = ctx.eval(camel ?? STORE_DEFAULT_INDEX)
    const valResolved = await PromiseResolve(valRaw)
    const val = valResolved instanceof Response ? await valResolved.text() : valResolved

    $text().push(String(val))
    trigger($text)
  })

  // The latest value is kept so that a receiver which registers later (or replaces the previous one)
  // still receives it.  Each value is delivered at most once per receiver so that `.append` and
  // `.prepend` do not repeat content when the effect reruns.
  let latest: string | undefined
  let version = 0
  const delivered = new WeakMap<Element, number>()

  ctx.effect(() => {
    const text = $text().at(-1)
    if (text !== undefined) {
      $text([])
      latest = text
      version++
    }

    const receiver = registry.get(name)
    if (receiver && latest !== undefined && delivered.get(receiver) !== version) {
      delivered.set(receiver, version)
      receiver[insert](isHTML ? createDocumentFragment(latest) : latest)
    }
  })
}
