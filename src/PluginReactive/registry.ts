import type {
  Context,
} from './reference.ts'
import { signal } from './alien-signals/index.ts'

// A registry of named receiver elements which pipe directives (`|%%`, `|!!`) send content to.
//
// Each name is backed by a signal holding a stack of elements, so that a sender's effect which reads
// a receiver before it exists will rerun once the receiver registers.  When more than one element
// registers under the same name the newest one wins.  The previous one is restored if the newest
// unregisters.
export interface Registry {
  register(name: string, el: Element): () => void
  get(name: string): Element | undefined
}

export const createRegistry = (label: string): Registry => {
  const slots = new Map<string, ReturnType<typeof signal<Element[]>>>()

  const slot = (name: string) => {
    let $stack = slots.get(name)
    if (!$stack) {
      slots.set(name, $stack = signal<Element[]>([]))
    }
    return $stack
  }

  return {
    register(name, el) {
      const $stack = slot(name)
      if ($stack().length) {
        console.warn(`${label} receiver '${name}' is already registered.  The newest one will receive.`)
      }
      $stack([...$stack(), el])

      return () => $stack($stack().filter(v => v !== el))
    },

    get(name) {
      return slot(name)().at(-1)
    },
  }
}

// The local registry is one per component instance: see `ctx.registry` and `createContext`.
// Global registry: one per page.  There is only ever one component manager.
const globalRegistry = createRegistry('Global')

export const RECEIVER_LOCAL = '#'
export const RECEIVER_GLOBAL = '##'

export const registryFor = (ctx: Context, op: string) =>
  op === RECEIVER_GLOBAL ? globalRegistry : ctx.registry
