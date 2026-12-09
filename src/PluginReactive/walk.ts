import type {
  DirectiveDef,
} from '../reference.ts'
import type {
  Context,
  ContextableNode,
  BranchDirectiveHandler,
  DirectiveHandler,
  WalkableReturn,
} from './reference.ts'
import {
  isMetaElement,
  ObjectKeys,
} from '../common.ts'
import {
  getDirectives,
  pullDir,
} from '../directive.ts'
import {
  nextWalkable,
} from './utils.ts'

import { _if } from './directives_branch/_if.ts'
import { _each } from './directives_branch/_each.ts'
// import { _each } from './directives_branch/_each_experimental.ts'
import {
  _promise,
  OP_AWAIT, OP_GET, OP_QUERY, OP_POST, OP_PUT, OP_PATCH, OP_DELETE,
} from './directives_branch/_promise.ts'
import { _as } from './directives_branch/_as.ts'

import { _text } from './directives/_text.ts'
import { _html } from './directives/_html.ts'
import { _event } from './directives/_event.ts'
import { _attribute } from './directives/_attribute.ts'

import { _data } from './directives/_data.ts'
import { _cssprop } from './directives/_cssprop.ts'
import { _data_cssprop } from './directives/_data_cssprop.ts'
import { _data_text } from './directives/_data_text.ts'
import { _data_html } from './directives/_data_html.ts'
import { _effect } from './directives/_effect.ts'
import { _receiver, _receiverMeta } from './directives/_receiver.ts'
import { _pipe, OP_PIPE_TEXT, OP_PIPE_HTML } from './directives/_pipe.ts'

type HandlerMap = Record<string, DirectiveHandler>
type WalkDefinition = [RegExp, HandlerMap]

type RunDefinition = [DirectiveDef, DirectiveHandler]

export const walk = (ctx: Context, el: Element): WalkableReturn => {
  let def: DirectiveDef | undefined

  let walkPreDef: WalkDefinition, walkPostDef: WalkDefinition

  const isContainer = !isMetaElement(el)
  if (isContainer) {
    for (const [key, handler] of branchDirs) {
      if (def = pullDir(el, key)) {
        return handler(ctx, el, def)
      }
    }
    [walkPreDef, walkPostDef] = [containerPreWalk, containerPostWalk]
  } else {
    [walkPreDef, walkPostDef] = [voidPreWalk, voidPostWalk]
  }

  const [runPre, runPost] = [walkPreDef, walkPostDef].map(
    ([reFilter, map]: WalkDefinition) =>
    getDirectives(el, reFilter).
    map(def => map[def.op] ? [def, map[def.op]] as RunDefinition : null).
    filter(v => !!v)
  )

  if (isContainer && (runPre.length || runPost.length)) {
    ctx = ctx.scope(el)
  }

  // At this point nothing has been changed yet.
  const run = (runDefs: RunDefinition[]) => runDefs.forEach(([def, handler]) => handler(ctx, el, def))
  run(runPre)
  if (isContainer) {
    walkChildren(ctx, el)
  }
  run(runPost)

  if (!isContainer) {
    const next = nextWalkable(el)
    el.remove()
    return next
  }
}

export const walkChildren = (ctx: Context, node: ContextableNode = ctx.walkable) => {
  let child: WalkableReturn = node.firstElementChild
  while (child) {
    child = walk(ctx, child) ?? nextWalkable(child)
  }
}

const makeWalkDefinition = (map: HandlerMap): WalkDefinition => [
  new RegExp('^' + ObjectKeys(map).map(k => RegExp.escape(k)).join('|')),
  map,
]

// These directives must match exact string
const branchDirs: [string, BranchDirectiveHandler][] = [
  ['*if', _if],
  ['*each', _each],
  ['*as', _as],

  [OP_AWAIT, _promise],
  [OP_GET, _promise],
  [OP_QUERY, _promise],
  [OP_POST, _promise],
  [OP_PUT, _promise],
  [OP_PATCH, _promise],
  [OP_DELETE, _promise],
]

const containerPreWalk = makeWalkDefinition({
  '#': _receiver,
  '##': _receiver,

  $: _data,
  '$--': _data_cssprop,
  '$%%': _data_text,
  '$!!': _data_html,
})

const containerPostWalk = makeWalkDefinition({
  '()': _effect,
  '?': _attribute,
  '@': _event,
  '--': _cssprop,
  '%%': _text,
  '!!': _html,
  [OP_PIPE_TEXT]: _pipe,
  [OP_PIPE_HTML]: _pipe,
})

const voidPreWalk = makeWalkDefinition({
  '#': _receiverMeta,
  '##': _receiverMeta,

  $: _data,
  '$--': _data_cssprop,
  '$%%': _data_text,
  '$!!': _data_html,
})

const voidPostWalk = makeWalkDefinition({
  '()': _effect,
  '--': _cssprop,
  '%%': _text,
  '!!': _html,
  [OP_PIPE_TEXT]: _pipe,
  [OP_PIPE_HTML]: _pipe,
})
