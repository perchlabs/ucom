import type {
  ComponentManager,
} from '../reference.ts'
import type {
  Context,
} from './reference.ts'
import {
  STORE_PIPE_INDEX,
} from './reference.ts'
import { signal } from './alien-signals/index.ts'

// A registry of named receiver elements which pipe directives (`|%%`, `|!!`) send content to.
//
// Each name is backed by a signal so that a sender's effect which reads a receiver before it exists
// will rerun once the receiver registers.  When more than one element registers under the same name
// the newest one wins.  The previous one is restored if the newest unregisters.
export interface Registry {
  register(name: string, el: Element): () => void
  get(name: string): Element | undefined
}

interface Slot {
  stack: Element[]
  $el: {
    (): Element | undefined
    (value: Element | undefined): void
  }
}

export const createRegistry = (label: string): Registry => {
  const slots = new Map<string, Slot>()

  const slot = (name: string): Slot => {
    let s = slots.get(name)
    if (!s) {
      s = {stack: [], $el: signal<Element>()}
      slots.set(name, s)
    }
    return s
  }

  return {
    register(name, el) {
      const s = slot(name)
      if (s.stack.length) {
        console.warn(`${label} receiver '${name}' is already registered.  The newest one will receive.`)
      }
      s.stack.push(el)
      s.$el(el)

      return () => {
        const i = s.stack.lastIndexOf(el)
        if (i !== -1) {
          s.stack.splice(i, 1)
          s.$el(s.stack.at(-1))
        }
      }
    },

    get(name) {
      return slot(name).$el()
    },
  }
}

// Local registry: one per component instance.  It is stored in the root context data under a symbol
// and found by nested scopes through the data fallback chain.
export const localRegistry = (ctx: Context) => ctx.data[STORE_PIPE_INDEX] as Registry

// Global registry: one per component manager.
const globalRegistries = new WeakMap<ComponentManager, Registry>()
export const globalRegistry = ({man}: Context): Registry => {
  let reg = globalRegistries.get(man)
  if (!reg) {
    reg = createRegistry('Global')
    globalRegistries.set(man, reg)
  }
  return reg
}

export const RECEIVER_LOCAL = '#'
export const RECEIVER_GLOBAL = '##'

const reTarget = /^(?<op>##?)(?<name>[a-z]+(-[a-z0-9]+)*)$/

// Resolve a pipe target such as `#name` or `##name` to its registry and name.
export const resolveTarget = (ctx: Context, target: string): [Registry, string] | undefined => {
  const match = target.match(reTarget)
  if (match) {
    const {op, name} = match.groups!
    return [
      op === RECEIVER_GLOBAL ? globalRegistry(ctx) : localRegistry(ctx),
      name,
    ]
  }
}
