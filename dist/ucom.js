// src/reference.ts
var SYS_CODE = "#com";
var FILE_POSTFIX = ".html";
var DIR_POSTFIX = ".ucom";
var CONSTRUCTOR = "constructor";
var ATTRIBUTE_CHANGED = "attributeChangedCallback";
var CONNECTED = "connectedCallback";
var DISCONNECTED = "disconnectedCallback";
var STATIC_FORM_ASSOCIATED = "formAssociated";
var STATIC_OBSERVED_ATTRIBUTES = "observedAttributes";

// src/common.ts
var isBoolean = (v) => typeof v === "boolean";
var isNumber = (v) => typeof v === "number";
var isString = (v) => typeof v === "string";
var isSymbol = (v) => typeof v === "symbol";
var isAsyncFunction = (v) => v?.constructor?.name === "AsyncFunction";
var isFunction = (v) => typeof v === "function";
var isArray = Array.isArray;
var isObject = (v) => typeof v === "object" && v !== null && !isArray(v);
var isElement = (v) => v?.nodeType === 1;
var isShadowRoot = (v) => v instanceof ShadowRoot;
var isMetaElement = (v) => v?.nodeName === "META";
var isTemplateElement = (v) => v?.nodeName === "TEMPLATE";
var ObjectAssign = Object.assign;
var ObjectKeys = Object.keys;
var ObjectValues = Object.values;
var ObjectEntries = Object.entries;
var ObjectFromEntries = Object.fromEntries;
var ObjectDefineProperty = Object.defineProperty;
var ArrayFrom = Array.from;
var PromiseResolve = Promise.resolve.bind(Promise);
var createElement = document.createElement.bind(document);
var safeNodeName = (node) => node.nodeName.toLowerCase();
var ObjectEntriesEach = (obj, each) => ObjectEntries(obj).forEach(each);
var reComponentPath = new RegExp(`.*?(([a-z]+)(-[a-z0-9]+)+)(${FILE_POSTFIX}|${DIR_POSTFIX})$`);
var isValidComponentPath = (path) => reComponentPath.test(path);
var isValidComponentName = (v) => /^[a-z]+(\-[a-z0-9]+)+$/.test(v.toLowerCase());
var isSimplePath = (v) => v.startsWith("./") || v.startsWith("/");
var isUserKey = (k) => k !== CONSTRUCTOR && !k.startsWith("$");
var attrToggled = (el, name) => el.hasAttribute(name) ?? false;
var pullAttr = (el, name) => {
  let val = el.getAttribute(name);
  if (val != null) {
    el.removeAttribute(name);
    val = val.trim();
  }
  return val;
};
var attributeEntries = (el) => ArrayFrom(el.attributes).map(({ name, value }) => [name, value]);
var uniqueArr = (...arrArr) => [...new Set(arrArr.flat())];
var cloneTemplateContent = (tpl) => tpl.content.cloneNode(true);
var queryAll = (root, selector) => ArrayFrom(root.querySelectorAll(selector) ?? []);
var getTopLevelChildren = (container, ...tags) => ArrayFrom(container.children).filter((el) => tags.includes(safeNodeName(el)));
var camelToKebab = (v) => v.replace(/([A-Z])/g, "-$1").toLowerCase();
var kebabToCamel = (v) => v.replace(/-./g, (m) => m[1].toUpperCase());
var split = (v, s = " ") => v.split(s).filter((c) => c);
var hashContent = (tpl) => {
  const div = createElement("div");
  div.appendChild(cloneTemplateContent(tpl));
  return ArrayFrom(div.innerHTML).reduce((hash, char) => char.charCodeAt(0) + (hash << 6) + (hash << 16) - hash, 0);
};
var createDocumentFragment = (text) => {
  const tpl = createElement("template");
  tpl.innerHTML = text;
  return tpl.content;
};
var deleteRange = (start, end, inclusive) => {
  const range = new Range;
  if (inclusive) {
    range.setStartBefore(start);
    range.setEndAfter(end);
  } else {
    range.setStartAfter(start);
    range.setEndBefore(end);
  }
  range.deleteContents();
};
var observeMutations = (target, callback) => new MutationObserver(callback).observe(target, {
  childList: true,
  subtree: true
});
var AbortablePromise = (raw, { signal }) => {
  const { promise, reject } = Promise.withResolvers();
  const race = Promise.race([raw, promise]);
  if (signal.aborted) {
    reject(AbortablePromise.Canceled);
  }
  signal.addEventListener("abort", () => reject(AbortablePromise.Canceled));
  return race;
};
AbortablePromise.Canceled = Symbol();
var isPromisePending = (p) => {
  const t = {};
  return Promise.race([p, t]).then((v) => v === t, () => false);
};

// src/directive.ts
var getDirectives = (el, reFilter) => attributeEntries(el).filter(([k]) => reFilter?.test(k) ?? true).flatMap((item) => createDirectiveDefinition(...item) ?? []);
var pullDir = (el, key) => {
  const attr = pullAttr(el, key);
  if (attr !== null) {
    return createDirectiveDefinition(key, attr);
  }
};
var reDirectiveExpand = /^(?<op>#[a-z]+)|(?<op>\$|\$--|\$%%|\$!!|--|%%|!!|@|\?|\||\(\))(?<kebab>[a-z]+(-[a-z0-9]+)*)?(?<mods>(\.[a-z0-9\(\)]+)*)$/;
var reMod = /^\.(?<mod>[a-z]+)((?:\()(?<arg>[a-z0-9]+)(?:\)))?$/g;
var createDirectiveDefinition = (full, exp) => {
  const match = full.match(reDirectiveExpand);
  if (match) {
    const { op, kebab, mods: modsRaw = "" } = match.groups;
    const mods = new Map;
    for (const modMatch of modsRaw.matchAll(reMod)) {
      const { mod, arg } = modMatch.groups;
      mods.set(mod, arg);
    }
    return {
      full,
      op,
      kebab,
      camel: kebab ? kebabToCamel(kebab) : undefined,
      exp: exp.trim(),
      mods
    };
  }
};

// src/plugin_manager.ts
var plugin_manager_default = (plugins) => {
  const provide = (key, builderParams) => plugins.flatMap((p) => p[key]?.(builderParams) ?? []);
  return {
    async start(man) {
      await Promise.all(plugins.map((v) => v.start?.(man)));
    },
    async parse(params) {
      plugins.forEach(async (p) => await p.parse?.(params));
    },
    async define(params) {
      plugins.forEach(async (p) => await p.define?.(params));
    },
    construct(params) {
      plugins.forEach((p) => p.construct?.(params));
    },
    [ATTRIBUTE_CHANGED](builder, params) {
      provide(ATTRIBUTE_CHANGED, builder).map(async (f) => await f(...params));
    },
    [CONNECTED](builder) {
      provide(CONNECTED, builder).map(async (f) => await f());
    },
    [DISCONNECTED](builder) {
      provide(DISCONNECTED, builder).map(async (f) => await f());
    }
  };
};

// src/component_manager.ts
var AUTO_NAME_PREFIX = "ucom";
var component_manager_default = (pluginsRaw) => {
  const plugins = plugin_manager_default(pluginsRaw);
  const idents = {};
  const lazy = {};
  const defineActual = (name, path, tpl) => {
    delete lazy?.[name];
    return defineComponent(man, plugins, { name, path, tpl });
  };
  const man = {
    lazy,
    async start() {
      if (document.readyState === "loading") {
        await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve));
      }
      return plugins.start(man);
    },
    has(name) {
      name = name.toLowerCase();
      return name in idents || !!customElements.get(name);
    },
    resolve(url) {
      const matches = reComponentPath.exec(url);
      if (!matches) {
        throw Error(`Resolve '${url}'`);
      }
      const [, name, , , postfix] = matches;
      if (postfix === DIR_POSTFIX) {
        url += `/${name}${FILE_POSTFIX}`;
      }
      return {
        name,
        path: import.meta.resolve(url)
      };
    },
    async define(name, tpl) {
      name = name ? name.toLowerCase() : `${AUTO_NAME_PREFIX}-${hashContent(tpl)}`;
      return idents[name] ??= defineActual(name, "", tpl);
    },
    async get(url, tpl) {
      try {
        const { name, path } = man.resolve(url);
        tpl ??= await fetchTemplate(path);
        return idents[name] ??= defineActual(name, path, tpl);
      } catch (e) {
        console.error(e);
      }
    }
  };
  return man;
};
var fetchTemplate = async (path) => {
  const res = await fetch(path);
  if (!res.ok) {
    throwFetchError(path, `Status ${res.status}`);
  }
  if (!res.headers.get("Content-Type")?.startsWith("text/html")) {
    throwFetchError(path, "Content-Type is not text/html");
  }
  const text = await res.text();
  if (text.startsWith("<!DOCTYPE")) {
    throwFetchError(path, "Content started with <!DOCTYPE");
  }
  const tpl = createElement("template");
  tpl.innerHTML = text;
  return tpl;
};
var throwFetchError = (path, reason) => new Error(`Component '${path}', ${reason}`);
var defineComponent = async (man, plugins, def) => {
  const { name, tpl } = def;
  const frag = cloneTemplateContent(tpl);
  await plugins.parse({ man, def, frag });
  const [Raw, exports, params] = await processFragment(frag);
  const modes = {};
  for (const dir of ArrayFrom(params)) {
    const { op, camel, exp } = dir;
    if (op === "+" && camel) {
      params.delete(dir);
      modes[camel] = exp;
    }
  }
  const Com = createComponentConstructor(man, plugins, def, Raw, frag, {
    mode: modes?.mode ?? "closed",
    slotAssignment: modes?.slotAssignment ?? undefined,
    delegatesFocus: "delegatesFocus" in modes
  }, {
    internals: "internals" in modes
  });
  await plugins.define({ man, Com, Raw, frag, exports, params });
  customElements.define(name, Com, {
    extends: modes?.extends ?? undefined
  });
  return def;
};
var processFragment = async (frag) => {
  const script = frag.querySelector("script");
  script?.remove();
  const blobURL = URL.createObjectURL(new Blob([script?.text ?? ""], { type: "text/javascript" }));
  const module = await import(blobURL);
  URL.revokeObjectURL(blobURL);
  const {
    default: Raw = class extends HTMLElement {
    },
    ...exports
  } = module;
  const paramArr = getTopLevelChildren(frag, "param").flatMap((el) => {
    el.remove();
    return getDirectives(el);
  });
  return [Raw, exports, new Set(paramArr)];
};
var createComponentConstructor = (man, plugins, def, Raw, frag, shadowRootOpts, webComponentOpts) => {
  const Com = class extends Raw {
    static [STATIC_FORM_ASSOCIATED] = Raw[STATIC_FORM_ASSOCIATED] ?? false;
    static [STATIC_OBSERVED_ATTRIBUTES] = [...Raw[STATIC_OBSERVED_ATTRIBUTES] ?? []];
    static def = def;
    _root = this.attachShadow(shadowRootOpts);
    _internals = webComponentOpts.internals ? this.attachInternals() : undefined;
    constructor() {
      super();
      this._root.append(frag.cloneNode(true));
      plugins.construct({
        man,
        Com,
        Raw,
        el: this,
        root: this._root
      });
    }
    async[ATTRIBUTE_CHANGED](...params) {
      plugins[ATTRIBUTE_CHANGED](this.#params, params);
      await super[ATTRIBUTE_CHANGED]?.(...params);
    }
    async[CONNECTED]() {
      plugins[CONNECTED](this.#params);
      await super[CONNECTED]?.();
    }
    async[DISCONNECTED]() {
      plugins[DISCONNECTED](this.#params);
      await super[DISCONNECTED]?.();
    }
    get #params() {
      return {
        Com,
        Raw,
        man,
        el: this,
        root: this._root
      };
    }
  };
  return Com;
};

// src/PluginCore.ts
var PluginCore_default = {
  async define({
    Raw: { prototype: rawProto },
    exports
  }) {
    for (const k in exports) {
      if (isUserKey(k)) {
        rawProto[k] = exports[k];
      }
    }
  },
  construct({ el, root }) {
    ObjectAssign(el, {
      $querySelector: (v) => root.querySelector(v),
      $querySelectorAll: (v) => queryAll(root, v)
    });
  }
};

// src/PluginDOM.ts
var PluginDOM_default = {
  async start(man) {
    await processTemplates(man, queryForTemplates(document));
    observeMutations(document, (muts) => processTemplates(man, [...muts].flatMap((v) => [...v.addedNodes]).filter(isElement).flatMap((el) => isTemplateElement(el) && el.hasAttribute(SYS_CODE) ? el : queryForTemplates(el))));
  },
  async parse({ man, frag }) {
    await processTemplates(man, queryForTemplates(frag));
  }
};
var queryForTemplates = (root) => queryAll(root, `template[${CSS.escape(SYS_CODE)}]`);
var templateHandler = (tplArr, fn) => Promise.all(tplArr.map((tpl) => fn(tpl)));
var processTemplates = async (man, tplArr) => templateHandler(tplArr, async (tpl) => {
  const ref = tpl.getAttribute(SYS_CODE);
  if (ref) {
    tpl.remove();
    const method = isValidComponentName(ref) ? man.define : man.get;
    await method(ref, tpl);
  } else {
    const ident = await man.define(null, tpl);
    if (ident) {
      tpl.replaceWith(createElement(ident.name));
    }
  }
});

// src/PluginRelative.ts
var PluginRelative_default = {
  async parse({
    frag,
    def: { path }
  }) {
    const callback = (_, keyword, quote, innerPath) => keyword + quote + new URL(innerPath, new URL("", path)) + quote;
    for (const script of queryAll(frag, "script")) {
      script.text = script.text.replace(/(import|from)\s*("|')(\.{0,2}\/.*?[^\\])\2/g, callback);
    }
    for (const style of queryAll(frag, "style")) {
      style.innerHTML = style.innerHTML.replace(/(@import)\s*("|')(\.{0,2}\/.*?[^\\])\2/g, callback);
    }
  }
};

// src/PluginImport.ts
var PluginImport_default = {
  async parse({ man, frag }) {
    await importTopLevelElements(man, ArrayFrom(frag.children));
  },
  construct({ man, el, root }) {
    const processUndefinedElements = async (undefArr) => undefArr.forEach((el) => {
      const item = man.lazy[safeNodeName(el)];
      if (item) {
        man.get(item.path);
      }
    });
    const queryForUndefined = (root) => {
      const arr = queryAll(root, ":not(:defined)");
      const nodeName = safeNodeName(root);
      if (isValidComponentName(nodeName) && !man.has(nodeName)) {
        arr.push(root);
      }
      return arr;
    };
    el.$import = async (ref) => {
      if (isString(ref)) {
        return man.get(ref);
      }
      if (ref instanceof HTMLSlotElement) {
        const dataArr = importTopLevelElements(man, ref.assignedElements?.() ?? ref.children);
        processUndefinedElements(queryForUndefined(root));
        return dataArr;
      }
    };
    observeMutations(root, (muts) => processUndefinedElements([...muts].flatMap((v) => [...v.addedNodes]).filter(isElement).flatMap((el) => queryForUndefined(el))));
  }
};
var importTopLevelElements = async (man, elArr) => {
  let urlPrefix = "";
  let lazy = false;
  return elArr.flatMap((el) => {
    switch (safeNodeName(el)) {
      case "base":
        el.remove();
        urlPrefix = el.getAttribute("href") ?? "";
        lazy = attrToggled(el, "lazy");
        break;
      case "source":
        el.remove();
        const src = el.getAttribute("src");
        if (src) {
          const ident = man.resolve(urlPrefix + src);
          const { name, path } = ident;
          if (!man.has(name)) {
            if (lazy || attrToggled(el, "lazy")) {
              man.lazy[name] = ident;
            } else {
              man.get(path);
            }
          }
          return {
            ident,
            attributes: ObjectFromEntries(attributeEntries(el))
          };
        }
    }
    return [];
  });
};

// src/PluginStyle.ts
var sheets;
var PluginStyle_default = {
  async start(_man) {
    sheets = await loadSheets();
  },
  construct({ root }) {
    root.adoptedStyleSheets.push(...sheets);
  }
};
var loadSheets = async () => {
  const loading = queryForStyles(document.head).map(async (el) => el.sheet ?? new Promise((resolve, reject) => {
    el.addEventListener("load", () => resolve(el.sheet), false);
    el.addEventListener("error", () => reject(new Error("theme loading")), false);
  }));
  return (await Promise.allSettled(loading)).filter((v) => v?.status === "fulfilled").map((v) => v.value).map((domSheet) => {
    const sheet = new CSSStyleSheet;
    sheet.replaceSync(ArrayFrom(domSheet.cssRules).map((v) => v.cssText).join(" "));
    return sheet;
  });
};
var queryForStyles = (root) => {
  const selector = ["STYLE", "LINK"].map((k) => `${k}[${CSS.escape(SYS_CODE)}]`).join(",");
  return queryAll(root, selector);
};

// src/PluginReactive/alien-signals/system.ts
function createReactiveSystem({
  update,
  notify,
  unwatched
}) {
  return {
    link,
    unlink,
    propagate,
    checkDirty,
    shallowPropagate
  };
  function link(dep, sub, version) {
    const prevDep = sub.depsTail;
    if (prevDep !== undefined && prevDep.dep === dep) {
      return;
    }
    const nextDep = prevDep !== undefined ? prevDep.nextDep : sub.deps;
    if (nextDep !== undefined && nextDep.dep === dep) {
      nextDep.version = version;
      sub.depsTail = nextDep;
      return;
    }
    const prevSub = dep.subsTail;
    if (prevSub !== undefined && prevSub.version === version && prevSub.sub === sub) {
      return;
    }
    const newLink = sub.depsTail = dep.subsTail = {
      version,
      dep,
      sub,
      prevDep,
      nextDep,
      prevSub,
      nextSub: undefined
    };
    if (nextDep !== undefined) {
      nextDep.prevDep = newLink;
    }
    if (prevDep !== undefined) {
      prevDep.nextDep = newLink;
    } else {
      sub.deps = newLink;
    }
    if (prevSub !== undefined) {
      prevSub.nextSub = newLink;
    } else {
      dep.subs = newLink;
    }
  }
  function unlink(link, sub = link.sub) {
    const { dep, prevDep, nextDep, nextSub, prevSub } = link;
    if (nextDep !== undefined) {
      nextDep.prevDep = prevDep;
    } else {
      sub.depsTail = prevDep;
    }
    if (prevDep !== undefined) {
      prevDep.nextDep = nextDep;
    } else {
      sub.deps = nextDep;
    }
    if (nextSub !== undefined) {
      nextSub.prevSub = prevSub;
    } else {
      dep.subsTail = prevSub;
    }
    if (prevSub !== undefined) {
      prevSub.nextSub = nextSub;
    } else if ((dep.subs = nextSub) === undefined) {
      unwatched(dep);
    }
    return nextDep;
  }
  function propagate(link, innerWrite) {
    let next = link.nextSub;
    let stack;
    top:
      do {
        const sub = link.sub;
        let flags = sub.flags;
        if (!(flags & (4 /* RecursedCheck */ | 8 /* Recursed */ | 16 /* Dirty */ | 32 /* Pending */))) {
          sub.flags = flags | 32 /* Pending */;
          if (innerWrite) {
            sub.flags |= 8 /* Recursed */;
          }
        } else if (!(flags & (4 /* RecursedCheck */ | 8 /* Recursed */))) {
          flags = 0 /* None */;
        } else if (!(flags & 4 /* RecursedCheck */)) {
          sub.flags = flags & ~8 /* Recursed */ | 32 /* Pending */;
        } else if (!(flags & (16 /* Dirty */ | 32 /* Pending */)) && isValidLink(link, sub)) {
          sub.flags = flags | (8 /* Recursed */ | 32 /* Pending */);
          flags &= 1 /* Mutable */;
        } else {
          flags = 0 /* None */;
        }
        if (flags & 2 /* Watching */) {
          notify(sub);
        }
        if (flags & 1 /* Mutable */) {
          const subSubs = sub.subs;
          if (subSubs !== undefined) {
            const nextSub = (link = subSubs).nextSub;
            if (nextSub !== undefined) {
              stack = { value: next, prev: stack };
              next = nextSub;
            }
            continue;
          }
        }
        if ((link = next) !== undefined) {
          next = link.nextSub;
          continue;
        }
        while (stack !== undefined) {
          link = stack.value;
          stack = stack.prev;
          if (link !== undefined) {
            next = link.nextSub;
            continue top;
          }
        }
        break;
      } while (true);
  }
  function checkDirty(link, sub) {
    let stack;
    let checkDepth = 0;
    let dirty = false;
    top:
      do {
        const dep = link.dep;
        const flags = dep.flags;
        if (sub.flags & 16 /* Dirty */) {
          dirty = true;
        } else if ((flags & (1 /* Mutable */ | 16 /* Dirty */)) === (1 /* Mutable */ | 16 /* Dirty */)) {
          const subs = dep.subs;
          if (update(dep)) {
            if (subs.nextSub !== undefined) {
              shallowPropagate(subs);
            }
            dirty = true;
          }
        } else if ((flags & (1 /* Mutable */ | 32 /* Pending */)) === (1 /* Mutable */ | 32 /* Pending */)) {
          stack = { value: link, prev: stack };
          link = dep.deps;
          sub = dep;
          ++checkDepth;
          continue;
        }
        if (!dirty) {
          const nextDep = link.nextDep;
          if (nextDep !== undefined) {
            link = nextDep;
            continue;
          }
        }
        while (checkDepth--) {
          link = stack.value;
          stack = stack.prev;
          if (dirty) {
            const subs = sub.subs;
            if (update(sub)) {
              if (subs.nextSub !== undefined) {
                shallowPropagate(subs);
              }
              sub = link.sub;
              continue;
            }
            dirty = false;
          } else {
            sub.flags &= ~32 /* Pending */;
          }
          sub = link.sub;
          const nextDep = link.nextDep;
          if (nextDep !== undefined) {
            link = nextDep;
            continue top;
          }
        }
        return dirty && !!sub.flags;
      } while (true);
  }
  function shallowPropagate(link) {
    do {
      const sub = link.sub;
      const flags = sub.flags;
      if ((flags & (32 /* Pending */ | 16 /* Dirty */)) === 32 /* Pending */) {
        sub.flags = flags | 16 /* Dirty */;
        if ((flags & (2 /* Watching */ | 4 /* RecursedCheck */)) === 2 /* Watching */) {
          notify(sub);
        }
      }
    } while ((link = link.nextSub) !== undefined);
  }
  function isValidLink(checkLink, sub) {
    let link = sub.depsTail;
    while (link !== undefined) {
      if (link === checkLink) {
        return true;
      }
      link = link.prevDep;
    }
    return false;
  }
}

// src/PluginReactive/alien-signals/index.ts
var cycle = 0;
var runDepth = 0;
var batchDepth = 0;
var notifyIndex = 0;
var queuedLength = 0;
var activeSub;
var queued = [];
var {
  link,
  unlink,
  propagate,
  checkDirty,
  shallowPropagate
} = createReactiveSystem({
  update(node) {
    if ("getter" in node) {
      return updateComputed(node);
    }
    if ("currentValue" in node) {
      return updateSignal(node);
    }
    node.flags = 1 /* Mutable */;
    return true;
  },
  notify(effect) {
    let insertIndex = queuedLength;
    let firstInsertedIndex = insertIndex;
    do {
      queued[insertIndex++] = effect;
      effect.flags &= ~2 /* Watching */;
      effect = effect.subs?.sub;
      if (effect === undefined || !(effect.flags & 2 /* Watching */)) {
        break;
      }
    } while (true);
    queuedLength = insertIndex;
    while (firstInsertedIndex < --insertIndex) {
      const left = queued[firstInsertedIndex];
      queued[firstInsertedIndex++] = queued[insertIndex];
      queued[insertIndex] = left;
    }
  },
  unwatched(node) {
    if (!(node.flags & 1 /* Mutable */)) {
      effectScopeOper.call(node);
    } else if (node.depsTail !== undefined) {
      node.depsTail = undefined;
      node.flags = 1 /* Mutable */ | 16 /* Dirty */;
      purgeDeps(node);
    }
  }
});
function setActiveSub(sub) {
  const prevSub = activeSub;
  activeSub = sub;
  return prevSub;
}
function signal(initialValue) {
  return signalOper.bind({
    currentValue: initialValue,
    pendingValue: initialValue,
    subs: undefined,
    subsTail: undefined,
    flags: 1 /* Mutable */
  });
}
function computed(getter) {
  return computedOper.bind({
    value: undefined,
    subs: undefined,
    subsTail: undefined,
    deps: undefined,
    depsTail: undefined,
    flags: 0 /* None */,
    getter
  });
}
function effect(fn) {
  const e = {
    fn,
    cleanup: undefined,
    subs: undefined,
    subsTail: undefined,
    deps: undefined,
    depsTail: undefined,
    flags: 2 /* Watching */ | 4 /* RecursedCheck */
  };
  const prevSub = setActiveSub(e);
  if (prevSub !== undefined) {
    link(e, prevSub, 0);
  }
  try {
    ++runDepth;
    e.cleanup = e.fn();
  } finally {
    --runDepth;
    activeSub = prevSub;
    e.flags &= ~4 /* RecursedCheck */;
  }
  return effectOper.bind(e);
}
function trigger(fn) {
  const sub = {
    deps: undefined,
    depsTail: undefined,
    flags: 2 /* Watching */
  };
  const prevSub = setActiveSub(sub);
  try {
    fn();
  } finally {
    activeSub = prevSub;
    sub.flags = 0 /* None */;
    let link = sub.deps;
    while (link !== undefined) {
      const dep = link.dep;
      link = unlink(link, sub);
      const subs = dep.subs;
      if (subs !== undefined) {
        propagate(subs, !!runDepth);
        shallowPropagate(subs);
      }
    }
    if (!batchDepth) {
      flush();
    }
  }
}
function updateComputed(c) {
  c.depsTail = undefined;
  c.flags = 1 /* Mutable */ | 4 /* RecursedCheck */;
  const prevSub = setActiveSub(c);
  try {
    ++cycle;
    ++runDepth;
    const oldValue = c.value;
    return oldValue !== (c.value = c.getter(oldValue));
  } finally {
    --runDepth;
    activeSub = prevSub;
    c.flags &= ~4 /* RecursedCheck */;
    purgeDeps(c);
  }
}
function updateSignal(s) {
  s.flags = 1 /* Mutable */;
  return s.currentValue !== (s.currentValue = s.pendingValue);
}
function run(e) {
  const flags = e.flags;
  if (flags & 16 /* Dirty */ || flags & 32 /* Pending */ && checkDirty(e.deps, e)) {
    if (e.cleanup) {
      runCleanup(e);
      if (!e.flags) {
        return;
      }
    }
    e.depsTail = undefined;
    e.flags = 2 /* Watching */ | 4 /* RecursedCheck */;
    const prevSub = setActiveSub(e);
    try {
      ++cycle;
      ++runDepth;
      e.cleanup = e.fn();
    } finally {
      --runDepth;
      activeSub = prevSub;
      e.flags &= ~4 /* RecursedCheck */;
      purgeDeps(e);
    }
  } else if (e.flags) {
    e.flags = 2 /* Watching */;
  }
}
function flush() {
  try {
    while (notifyIndex < queuedLength) {
      const effect = queued[notifyIndex];
      queued[notifyIndex++] = undefined;
      run(effect);
    }
  } finally {
    while (notifyIndex < queuedLength) {
      const effect = queued[notifyIndex];
      queued[notifyIndex++] = undefined;
      effect.flags |= 2 /* Watching */ | 8 /* Recursed */;
    }
    notifyIndex = 0;
    queuedLength = 0;
  }
}
function computedOper() {
  const flags = this.flags;
  if (flags & 16 /* Dirty */ || flags & 32 /* Pending */ && (checkDirty(this.deps, this) || (this.flags = flags & ~32 /* Pending */, false))) {
    if (updateComputed(this)) {
      const subs = this.subs;
      if (subs !== undefined) {
        shallowPropagate(subs);
      }
    }
  } else if (!flags) {
    this.flags = 1 /* Mutable */ | 4 /* RecursedCheck */;
    const prevSub = setActiveSub(this);
    try {
      ++runDepth;
      this.value = this.getter();
    } finally {
      --runDepth;
      activeSub = prevSub;
      this.flags &= ~4 /* RecursedCheck */;
    }
  }
  const sub = activeSub;
  if (sub !== undefined) {
    link(this, sub, cycle);
  }
  return this.value;
}
function signalOper(...value) {
  if (value.length) {
    if (this.pendingValue !== (this.pendingValue = value[0])) {
      this.flags = 1 /* Mutable */ | 16 /* Dirty */;
      const subs = this.subs;
      if (subs !== undefined) {
        propagate(subs, !!runDepth);
        if (!batchDepth) {
          flush();
        }
      }
    }
  } else {
    if (this.flags & 16 /* Dirty */) {
      if (updateSignal(this)) {
        const subs = this.subs;
        if (subs !== undefined) {
          shallowPropagate(subs);
        }
      }
    }
    const sub = activeSub;
    if (sub !== undefined) {
      link(this, sub, cycle);
    }
    return this.currentValue;
  }
}
function runCleanup(e) {
  const cleanup = e.cleanup;
  e.cleanup = undefined;
  const prevSub = activeSub;
  activeSub = undefined;
  try {
    cleanup();
  } finally {
    activeSub = prevSub;
  }
}
function effectOper() {
  if (this.cleanup) {
    runCleanup(this);
  }
  effectScopeOper.call(this);
}
function effectScopeOper() {
  this.depsTail = undefined;
  this.flags = 0 /* None */;
  purgeDeps(this);
  const sub = this.subs;
  if (sub !== undefined) {
    unlink(sub);
  }
}
function purgeDeps(sub) {
  const depsTail = sub.depsTail;
  let dep = depsTail !== undefined ? depsTail.nextDep : sub.deps;
  while (dep !== undefined) {
    dep = unlink(dep, sub);
  }
}

// src/PluginReactive/reference.ts
var STORE_MOD_VAR = "var";
var STORE_MOD_CALC = "calc";
var STORE_MOD_SYNC = "sync";
var STORE_MOD_SAVE = "save";
var storeMods = new Set([STORE_MOD_VAR, STORE_MOD_CALC, STORE_MOD_SYNC, STORE_MOD_SAVE]);
var TEXT_MOD_HTML = "html";
var STORE_DEFAULT_INDEX = Symbol();

// src/PluginReactive/expression.ts
var simplePathRE = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\['[^']*?']|\["[^"]*?"]|\[\d+]|\[[A-Za-z_$][\w$]*])*$/;
var evaluate = (exp, $data, other) => {
  const params = { ...other, $data };
  try {
    const fn = new Function(...ObjectKeys(params), `with($data) { return ${exp}; }`);
    return fn(...ObjectValues(params));
  } catch (err) {
    console.error("[run] ", exp, err);
  }
};

// src/PluginReactive/utils.ts
var contextableParent = (el) => el?.parentNode;
var nextWalkable = (el) => el.nextElementSibling;
var parentAndAnchor = (el, dir) => {
  const parent = contextableParent(el);
  const anchor = new Comment(dir?.op ?? "");
  if (parent) {
    parent.insertBefore(anchor, el);
  }
  return [parent, anchor];
};
var makeElementAs = (el, tagName) => {
  const tag = createElement(tagName);
  attributeEntries(el).forEach((e) => tag.setAttribute(...e));
  if (isTemplateElement(el)) {
    tag.append(el.cloneNode(true).content);
  } else {
    tag.innerHTML = el.innerHTML;
  }
  return tag;
};

// src/PluginReactive/directives_branch/_if.ts
var _if = (ctxRoot, el, { exp }) => {
  const branches = [[el, exp]];
  let elseEl;
  let elseExp;
  while (elseEl = nextWalkable(el)) {
    elseExp = null;
    if (pullAttr(elseEl, "#else") === "" || (elseExp = pullAttr(elseEl, "#else-if"))) {
      elseEl.remove();
      branches.push([elseEl, elseExp]);
    } else {
      break;
    }
  }
  let [parent, anchor] = parentAndAnchor(el);
  if (!parent) {
    return;
  }
  const next = nextWalkable(el);
  el.remove();
  let ctx;
  let activeBranchIndex = -1;
  const removeActiveContext = () => {
    if (ctx) {
      parent.insertBefore(anchor, ctx.start);
      ctx.teardown();
      ctx = undefined;
    }
  };
  ctxRoot.effect(() => {
    for (let i = 0;i < branches.length; i++) {
      const [el, exp] = branches[i];
      if (!exp || ctxRoot.eval(exp)) {
        if (i !== activeBranchIndex) {
          removeActiveContext();
          ctx = ctxRoot.scope(el).mount(parent, anchor);
          anchor.remove();
          activeBranchIndex = i;
        }
        return;
      }
    }
    activeBranchIndex = -1;
    removeActiveContext();
  }, () => {});
  return next;
};

// src/PluginReactive/directives_branch/_each.ts
var forAliasRE = /([\s\S]*?)\s+(?:in|of)\s+([\s\S]*)/;
var forIteratorRE = /,([^,\}\]]*)(?:,([^,\}\]]*))?$/;
var stripParensRE = /^\(|\)$/g;
var destructureRE = /^[{[]\s*((?:[\w_$]+\s*,?\s*)+)[\]}]$/;
var _each = (ctxRoot, el, dir) => {
  const { exp } = dir;
  const inMatch = exp.match(forAliasRE);
  if (!inMatch) {
    console.warn(`[#each] expression: ${exp}`);
    return;
  }
  const sourceExp = inMatch[2].trim();
  let valueExp = inMatch[1].trim().replace(stripParensRE, "").trim();
  let destructureBindings;
  let isArrayDestructure = false;
  let indexExp = "index";
  let match;
  if (match = valueExp.match(forIteratorRE)) {
    valueExp = valueExp.replace(forIteratorRE, "").trim();
    indexExp = match[1].trim();
  }
  if (match = valueExp.match(destructureRE)) {
    destructureBindings = match[1].split(",").map((s) => s.trim());
    isArrayDestructure = valueExp[0] === "[";
  }
  let [parent, anchor] = parentAndAnchor(el, dir);
  const next = nextWalkable(el);
  el.remove();
  const createChildContexts = (source) => {
    const dataArr = [];
    let i = 0;
    if (isArray(source)) {
      for (;i < source.length; i++) {
        dataArr.push(createChildData(source[i], i));
      }
    } else if (isNumber(source)) {
      for (;i < source; i++) {
        dataArr.push(createChildData(i, i));
      }
    } else if (isObject(source)) {
      for (const k in source) {
        dataArr.push(createChildData(source[k], i++, k));
      }
    }
    const ctxs = dataArr.map((data) => {
      const ctx = ctxRoot.scope(el, data);
      return ctx;
    });
    return ctxs;
  };
  const createChildData = (value, index, objKey) => {
    const data = {};
    if (destructureBindings) {
      destructureBindings.forEach((b, i) => data[b] = value[isArrayDestructure ? i : b]);
    } else {
      data[valueExp] = value;
    }
    if (indexExp) {
      data[indexExp] = objKey ?? index;
    }
    return data;
  };
  let ctxs;
  const cleanSaved = () => {
    ctxs?.forEach((ctx) => ctx.teardown());
    ctxs = [];
  };
  ctxRoot.effect(() => {
    try {
      cleanSaved();
      parent = contextableParent(anchor);
      let source = ctxRoot.eval(sourceExp);
      ctxs = createChildContexts(source);
      ctxs.forEach((ctx) => ctx.mount(parent, anchor));
    } catch (e) {
      console.error("[#each] ", e);
    }
  });
  return next;
};

// src/PluginReactive/directives_branch/_promise.ts
var OP_AWAIT = "#await";
var OP_THEN = "#then";
var OP_CATCH = "#catch";
var OP_GET = "#get";
var OP_QUERY = "#query";
var OP_POST = "#post";
var OP_PUT = "#put";
var OP_PATCH = "#patch";
var OP_DELETE = "#delete";
var FETCH_GET = "get";
var FETCH_QUERY = "query";
var FETCH_POST = "post";
var FETCH_PUT = "put";
var FETCH_PATCH = "patch";
var FETCH_DELETE = "delete";
var fetchMap = {
  [OP_QUERY]: FETCH_QUERY,
  [OP_GET]: FETCH_GET,
  [OP_POST]: FETCH_POST,
  [OP_PUT]: FETCH_PUT,
  [OP_PATCH]: FETCH_PATCH,
  [OP_DELETE]: FETCH_DELETE
};
var PROMISE = "promise";
var THEN = "then";
var CATCH = "catch";
var makeDirectiveFilter = (opArr) => new RegExp("^" + ObjectValues(opArr).map(RegExp.escape).join("|"));
var filters = {
  [PROMISE]: makeDirectiveFilter([OP_AWAIT, OP_GET, OP_POST, OP_PUT, OP_PATCH]),
  [THEN]: makeDirectiveFilter([OP_THEN]),
  [CATCH]: makeDirectiveFilter([OP_CATCH])
};
var isValidFetchType = (key) => (key in fetchMap);
var removeDirectives = (el, key) => getDirectives(el, filters[key]).forEach(({ full }) => el.removeAttribute(full));
var _promise = (ctxRoot, elRoot, dirRoot) => {
  const {
    op,
    exp: expRoot
  } = dirRoot;
  if (!expRoot) {
    return;
  }
  let ctx;
  let ptr = elRoot;
  const method = isValidFetchType(op) ? fetchMap[op] : null;
  removeDirectives(elRoot, PROMISE);
  const blkSpecs = {
    [PROMISE]: [elRoot, dirRoot]
  };
  const scan = (key, forceWalk) => {
    if (ptr) {
      if (getDirectives(ptr, filters[PROMISE]).length) {
        throw "";
      }
      let tpl;
      const [dir] = getDirectives(ptr, filters[key]);
      if (dir) {
        tpl = blkSpecs[key] = [ptr, dir];
      }
      if (tpl || forceWalk) {
        ptr = nextWalkable(ptr);
      }
      return tpl;
    }
  };
  const soft = (key) => scan(key, false);
  const hard = (key) => scan(key, true);
  try {
    if (soft(THEN)) {
      soft(CATCH);
    } else if (!hard(CATCH)) {
      soft(THEN);
      soft(CATCH);
    }
  } catch (e) {}
  const [parent, anchor] = parentAndAnchor(elRoot);
  ObjectValues(blkSpecs).forEach(([el]) => el.remove());
  if (!parent) {
    return ptr;
  }
  const isAwaitOp = op === OP_AWAIT;
  const hasResultBlock = !!(blkSpecs[THEN] || blkSpecs[CATCH]);
  if (!isAwaitOp && !hasResultBlock) {
    blkSpecs[THEN] = [elRoot, createDirectiveDefinition("#then", "")];
    elRoot.setAttribute("!!", "");
  }
  const hasSeparatePromiseBlock = elRoot !== blkSpecs[THEN]?.[0] && elRoot !== blkSpecs[CATCH]?.[0];
  const $blocks = signal([]);
  let controller;
  const runBlock = (blkkey, value) => {
    if (blkSpecs[blkkey]) {
      const [el, { exp }] = blkSpecs[blkkey];
      const data = {};
      if (blkkey !== PROMISE) {
        const key = exp ? exp : STORE_DEFAULT_INDEX;
        data[key] = value;
      }
      $blocks().push([el, data]);
      trigger($blocks);
    }
  };
  const cleanup = () => {
    controller?.abort();
    if (ctx) {
      ctx.teardown();
      ctx = undefined;
    }
  };
  ctxRoot.effect(async () => {
    try {
      let promise;
      if (method) {
        const url = isSimplePath(expRoot) ? expRoot : ctxRoot.eval(expRoot);
        if (!isString(url)) {
          throw `Fetch ${method} URL is not a string`;
        }
        promise = fetch(url, { method });
      } else {
        promise = PromiseResolve(ctxRoot.eval(expRoot));
      }
      if (hasSeparatePromiseBlock && await isPromisePending(promise)) {
        runBlock(PROMISE);
      }
      controller = new AbortController;
      try {
        runBlock(THEN, await AbortablePromise(promise, controller));
      } catch (err) {
        if (err !== AbortablePromise.Canceled) {
          runBlock(CATCH, err);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }, cleanup);
  ctxRoot.effect(() => {
    const block = $blocks().at(-1);
    if (block !== undefined) {
      $blocks([]);
      cleanup();
    }
    if (block) {
      try {
        const [el, data] = block;
        ctx = ctxRoot.scope(el, data).mount(parent, anchor);
      } catch (err) {
        console.error(err);
      }
    }
  }, cleanup);
  return ptr;
};

// src/PluginReactive/directives_branch/_as.ts
var _as = (ctx, el, { exp }) => {
  const { man } = ctx;
  if (!exp) {
    console.warn(`[#as] empty expression`);
    return;
  }
  if (!isTemplateElement(el)) {
    console.warn(`[#as] not a template`);
    return;
  }
  let as;
  ctx.effect(() => {
    as?.remove();
    as = undefined;
    const value = ctx.eval(exp);
    if (!isString(value)) {
      return;
    }
    let tagName;
    if (isValidComponentName(value)) {
      tagName = value;
    } else if (isValidComponentPath(value)) {
      try {
        const { name, path } = man.resolve(value);
        tagName = name;
        if (!man.has(tagName)) {
          man.get(path);
        }
      } catch (e) {
        return;
      }
    } else {
      return;
    }
    as = makeElementAs(el, tagName);
    walk(ctx, as);
    el.before(as);
  }, () => {
    as = undefined;
  });
};

// src/PluginReactive/directives/_text.ts
var _text = (ctx, elRoot, { camel, exp, mods }) => {
  const exprReal = camel ?? exp;
  const isMeta = isMetaElement(elRoot);
  const isHTML = mods.has(TEXT_MOD_HTML);
  let [start, end] = [new Text, new Text];
  const anchor = new Comment;
  if (isMeta) {
    elRoot.before(anchor);
  } else {
    elRoot.append(anchor);
  }
  anchor.before(start);
  anchor.before(end);
  const $text = signal([]);
  ctx.effect(async () => {
    const valRaw = ctx.eval(exprReal ? exprReal : STORE_DEFAULT_INDEX);
    const valResolved = await PromiseResolve(valRaw);
    const val = valResolved instanceof Response ? await valResolved.text() : valResolved;
    $text().push(String(val));
    trigger($text);
  });
  ctx.effect(() => {
    const text = $text().at(-1);
    if (text !== undefined) {
      $text([]);
      if (isHTML) {
        deleteRange(start, end, false);
        const frag = createDocumentFragment(text);
        end.before(frag);
      } else {
        start.nodeValue = text;
      }
    }
  });
};

// src/PluginReactive/directives/_html.ts
var _html = (ctx, el, def) => {
  def.mods.set(TEXT_MOD_HTML, undefined);
  _text(ctx, el, def);
};

// src/PluginReactive/directives/_event.ts
var _event = (ctx, el, {
  camel,
  exp
}) => {
  if (!camel) {
    return;
  }
  let handler;
  if (simplePathRE.test(exp)) {
    const value = ctx.eval(exp);
    if (isFunction(value)) {
      handler = value;
    }
  } else {
    handler = ctx.eval(`$event => ${exp}`);
  }
  if (handler) {
    el.addEventListener(camel, handler);
    ctx.push(() => el.removeEventListener(camel, handler));
  }
};

// src/PluginReactive/directives/_attribute.ts
var _attribute = (ctx, el, {
  exp,
  kebab: attrName
}) => {
  if (!attrName) {
    return;
  }
  if (attrName === "class") {
    return bindClass(ctx, el, exp);
  }
  if (attrName === "style") {
    return bindStyle(ctx, el, exp);
  }
  const exprReal = exp || attrName;
  ctx.effect(() => {
    try {
      const value = ctx.eval(exprReal);
      if (isBoolean(value)) {
        if (value) {
          el.setAttribute(attrName, "");
        } else {
          el.removeAttribute(attrName);
        }
      } else if (value == null) {
        el.removeAttribute(attrName);
      } else if (value) {
        el.setAttribute(attrName, `${value}`);
      }
    } catch (e) {
      console.error(`[:${attrName}] `, e);
    }
  });
};
var bindClass = (ctx, el, exp) => {
  const originalClasses = split(el.className);
  ctx.effect(() => {
    try {
      const value = ctx.eval(exp);
      const classes = new Set(originalClasses);
      if (isObject(value)) {
        ObjectEntriesEach(value, ([cls, condition]) => {
          if (condition) {
            classes.add(cls);
          }
        });
      } else if (isString(value)) {
        split(value).forEach((c) => classes.add(c));
      }
      el.className = ArrayFrom(classes).join(" ");
    } catch (e) {
      console.error("[:class] ", e);
    }
  });
};
var bindStyle = (ctx, el, exp) => {
  const originalStyle = el.getAttribute("style") || "";
  ctx.effect(() => {
    try {
      const value = ctx.eval(exp);
      el.setAttribute("style", originalStyle);
      if (isString(value)) {
        el.style.cssText = `${originalStyle}; ${value}`;
      } else if (isObject(value)) {
        ObjectEntriesEach(value, ([prop, val]) => {
          if (val != null) {
            el.style.setProperty(camelToKebab(prop), `${val}`);
          }
        });
      }
    } catch (e) {
      console.error("[:style] ", e);
    }
  });
};

// src/PluginReactive/directives/_data.ts
var _data = (ctx, _el, {
  camel,
  mods,
  exp
}) => {
  const [mod = STORE_MOD_VAR] = storeMods.intersection(mods);
  const store = ctx[mod];
  try {
    const v = ctx.eval(exp);
    if (camel) {
      store([camel, v]);
    } else if (isObject(v)) {
      ObjectEntriesEach(v, store);
    } else {
      throw "";
    }
  } catch (e) {
    console.warn(`[$${camel}]`, e);
  }
};

// src/PluginReactive/directives/_cssprop.ts
var _cssprop = (ctx, el, {
  camel,
  kebab,
  exp,
  mods
}) => {
  if (!camel || !kebab) {
    return;
  }
  const exprReal = exp || camel;
  if (!exprReal) {
    return;
  }
  const propName = `--${kebab}`;
  let style;
  let metaScope;
  if (isMetaElement(el)) {
    style = createElement("style");
    el.before(style);
    metaScope = isShadowRoot(contextableParent(style)) ? `:host` : "@scope";
  }
  ctx.effect(() => {
    try {
      let value = ctx.eval(exprReal);
      if (mods.has("escape")) {
        value = `"${CSS.escape(value)}"`;
      }
      if (style) {
        style.textContent = `${metaScope} { ${propName}: ${value}; }`;
      } else {
        el?.style.setProperty(propName, value);
      }
    } catch (e) {
      console.error(`[${propName}] `, e);
    }
  });
};

// src/PluginReactive/directives/_data_cssprop.ts
var _data_cssprop = (ctx, el, def) => {
  _data(ctx, el, def);
  _cssprop(ctx, el, {
    ...def,
    exp: ""
  });
};

// src/PluginReactive/directives/_data_text.ts
var _data_text = (ctx, el, def) => {
  _data(ctx, el, def);
  _text(ctx, el, def);
};

// src/PluginReactive/directives/_data_html.ts
var _data_html = (ctx, el, def) => {
  _data(ctx, el, def);
  def.mods.set(TEXT_MOD_HTML, undefined);
  _text(ctx, el, def);
};

// src/PluginReactive/directives/_effect.ts
var reArrowFunction = /^\(\s*\)\s*=>/;
var _effect = (ctx, _el, {
  exp,
  mods
}) => {
  const MOD_ONCE = "once";
  const value = simplePathRE.test(exp) || reArrowFunction.test(exp) ? exp : `() => { ${exp} }`;
  const func = ctx.eval(value);
  if (!isFunction(func)) {
    console.warn(`(): cannot create function from '${value}'`);
    return;
  }
  if (mods.has(MOD_ONCE)) {} else {
    ctx.effect(func);
  }
};

// src/PluginReactive/walk.ts
var walk = (ctx, el) => {
  const isNormal = !isMetaElement(el);
  let def;
  let walkDef;
  if (isNormal) {
    for (const [key, handler] of branchDirs) {
      if (def = pullDir(el, key)) {
        return handler(ctx, el, def);
      }
    }
    walkDef = containerWalkDef;
  } else {
    walkDef = voidMetaWalkDef;
  }
  const [dataRun, normalRun] = [dataWalkDef, walkDef].map(([reFilter, map]) => getDirectives(el, reFilter).map((def) => map[def.op] ? [def, map[def.op]] : null).filter((v) => !!v));
  if (isNormal && (dataRun.length || normalRun.length)) {
    ctx = ctx.scope(el);
  }
  const run = (runDefs) => runDefs.forEach(([def, handler]) => handler(ctx, el, def));
  run(dataRun);
  if (isNormal) {
    walkChildren(ctx, el);
  }
  run(normalRun);
  if (!isNormal) {
    const next = nextWalkable(el);
    el.remove();
    return next;
  }
};
var walkChildren = (ctx, node = ctx.walkable) => {
  let child = node.firstElementChild;
  while (child) {
    child = walk(ctx, child) ?? nextWalkable(child);
  }
};
var makeWalkDefinition = (map) => [
  new RegExp("^" + ObjectKeys(map).map((k) => RegExp.escape(k)).join("|")),
  map
];
var branchDirs = [
  ["#if", _if],
  ["#each", _each],
  ["#as", _as],
  [OP_AWAIT, _promise],
  [OP_GET, _promise],
  [OP_QUERY, _promise],
  [OP_POST, _promise],
  [OP_PUT, _promise],
  [OP_PATCH, _promise],
  [OP_DELETE, _promise]
];
var dataWalkDef = makeWalkDefinition({
  $: _data,
  "$--": _data_cssprop,
  "$%%": _data_text,
  "$!!": _data_html
});
var containerWalkDef = makeWalkDefinition({
  "()": _effect,
  "?": _attribute,
  "@": _event,
  "--": _cssprop,
  "%%": _text,
  "!!": _html
});
var voidMetaWalkDef = makeWalkDefinition({
  "()": _effect,
  "--": _cssprop,
  "%%": _text,
  "!!": _html
});

// src/PluginReactive/context.ts
var STORE_ITEM_TYPE_SYMBOL = "symbol";
var STORE_ITEM_TYPE_FUNCTION = "function";
var STORE_ITEM_TYPE_SIGNAL = "signal";
var STORE_ITEM_TYPE_COMPUTED = "computed";
var syncMap = {};
var createContext = (man, host, ptr, dataRaw = {}, dataParent = {}, teardownCallback = () => {}) => {
  const frag = isTemplateElement(ptr) ? { start: new Text, end: new Text } : null;
  const walkable = frag ? cloneTemplateContent(ptr) : isShadowRoot(ptr) ? ptr : ptr.cloneNode(true);
  let mounted = false;
  const children = new Set;
  const storeName = `${SYS_CODE}-${safeNodeName(host)}`;
  const data = {};
  const proxy = createFallbackProxy(data, dataParent);
  const cleanup = [];
  const ctx = {
    man,
    ptr,
    get start() {
      return frag?.start ?? walkable;
    },
    get walkable() {
      return walkable;
    },
    get data() {
      return proxy;
    },
    scope(ptr, dataNew = {}) {
      const scoped = createContext(man, host, ptr, dataNew, proxy, () => children.delete(scoped));
      children.add(scoped);
      return scoped;
    },
    mount(parent, anchor) {
      if (frag) {
        const { start, end } = frag;
        if (mounted) {
          let node = start;
          let next;
          while (node) {
            next = node.nextSibling;
            parent.insertBefore(node, anchor);
            if (node === end) {
              break;
            }
            node = next;
          }
        } else {
          walkChildren(ctx);
          parent.insertBefore(end, anchor);
          parent.insertBefore(start, end);
          parent.insertBefore(walkable, end);
        }
      } else {
        if (!mounted) {
          walk(ctx, walkable);
        }
        parent.insertBefore(walkable, anchor);
      }
      mounted = true;
      return ctx;
    },
    teardown() {
      ArrayFrom(children).forEach((child) => child.teardown());
      cleanup.forEach((fn) => fn());
      teardownCallback();
      if (!mounted) {
        return;
      }
      if (frag) {
        deleteRange(frag.start, frag.end, true);
      } else {
        walkable.remove?.();
      }
    },
    effect(fn, cleanup) {
      setTimeout(() => {
        const fnFix = isAsyncFunction(fn) ? () => {
          fn();
        } : fn;
        ctx.push(effect(fnFix));
        if (cleanup) {
          ctx.push(cleanup);
        }
      });
    },
    push(fn) {
      cleanup.push(fn);
    },
    eval(exp, data) {
      return isSymbol(exp) ? ctx.data[exp] : evaluate(exp, ctx.data, data ?? {});
    },
    [STORE_MOD_VAR](entry) {
      addItem(createSimpleItem(entry));
    },
    [STORE_MOD_CALC](entry) {
      addItem(createComputedItem(entry));
    },
    [STORE_MOD_SYNC]([camel, value]) {
      if (isSymbol(camel)) {
        return;
      }
      const keyId = `${storeName}-${camel}`;
      syncMap[keyId] ??= createSimpleItem([camel, value]);
      addItem(syncMap[keyId]);
    },
    [STORE_MOD_SAVE]([camel, value]) {
      if (isSymbol(camel)) {
        return;
      }
      const persistItem = () => {
        if (isFunction(value)) {
          return [camel, value, STORE_ITEM_TYPE_FUNCTION];
        }
        const json = localStorage.getItem(keyId);
        const signal2 = signal(json ? JSON.parse(json) : value);
        effect(() => {
          localStorage.setItem(keyId, JSON.stringify(signal2()));
        });
        return [camel, signal2, STORE_ITEM_TYPE_SIGNAL];
      };
      const keyId = `${storeName}-${camel}`;
      syncMap[keyId] ??= persistItem();
      addItem(syncMap[keyId]);
    }
  };
  const addItem = ([camel, val, type]) => {
    switch (type) {
      case STORE_ITEM_TYPE_SYMBOL:
      case STORE_ITEM_TYPE_FUNCTION:
        data[camel] = val;
        break;
      case STORE_ITEM_TYPE_SIGNAL:
      case STORE_ITEM_TYPE_COMPUTED:
        ObjectDefineProperty(data, camel, {
          get() {
            return val();
          },
          set(valNew) {
            val(valNew);
          },
          enumerable: true
        });
    }
  };
  const createSymbolItem = (entry) => [...entry, STORE_ITEM_TYPE_SYMBOL];
  const createFunctionItem = ([key, val]) => [key, val.bind(host), STORE_ITEM_TYPE_FUNCTION];
  const createSignalItem = ([key, val]) => [key, signal(val), STORE_ITEM_TYPE_SIGNAL];
  const createComputedItem = ([key, val]) => [key, computed(val), STORE_ITEM_TYPE_SIGNAL];
  const createSimpleItem = (entry) => {
    const [, val] = entry;
    return isSymbol(val) ? createSymbolItem(entry) : isFunction(val) ? createFunctionItem(entry) : createSignalItem(entry);
  };
  Reflect.ownKeys(dataRaw).forEach((key) => addItem(createSimpleItem([key, dataRaw[key]])));
  return ctx;
};
var createFallbackProxy = (data, parent) => new Proxy(data, {
  has(_target, camel) {
    return camel in data || camel in parent;
  },
  ownKeys(_target) {
    return uniqueArr(ObjectKeys(data), ObjectKeys(parent));
  },
  get(_target, camel) {
    if (camel === Symbol.unscopables) {
      return;
    }
    return data[camel] ?? parent[camel];
  },
  set(_target, camel, val) {
    if (camel in data) {
      return Reflect.set(data, camel, val);
    }
    if (camel in parent) {
      return Reflect.set(parent, camel, val);
    }
    console.warn(`Property '${String(camel)}' undefined`);
    return false;
  }
});

// src/PluginReactive/PluginReactive.ts
var FunctionsIndex = Symbol();
var PropsIndex = Symbol();
var ContextIndex = Symbol();
var DataIndex = "$data";
var PluginReactive_default = {
  async define({ Com, Raw, params }) {
    const Upgrade = Com;
    const proto = Upgrade.prototype;
    const rawProto = Raw.prototype;
    const funcs = {};
    Object.getOwnPropertyNames(rawProto).filter(isUserKey).forEach((k) => {
      const v = rawProto[k];
      if (isFunction(v)) {
        funcs[k] = v;
      }
    });
    const propDefs = parseParams(funcs, params);
    ObjectAssign(Upgrade, {
      [FunctionsIndex]: funcs,
      [PropsIndex]: propDefs
    });
    Com[STATIC_OBSERVED_ATTRIBUTES] = uniqueArr(Com[STATIC_OBSERVED_ATTRIBUTES], ObjectKeys(propDefs));
    ObjectEntriesEach(propDefs, ([_kebab, [camel, pipe]]) => {
      ObjectDefineProperty(proto, camel, {
        get() {
          return this[DataIndex][camel];
        },
        set(newValue) {
          this[DataIndex][camel] = pipe(newValue);
        }
      });
    });
    ObjectAssign(proto, {
      $computed: computed,
      $signal: signal,
      $trigger: trigger
    });
  },
  [ATTRIBUTE_CHANGED]({ Com, el }) {
    const { [PropsIndex]: propDefs } = Com;
    return (kebab, _oldValue, newValue) => {
      const data = el[DataIndex];
      const [camel, pipe] = propDefs[kebab];
      if (data && camel) {
        data[camel] = pipe(newValue);
      }
    };
  },
  [CONNECTED]({ Com, man, el, root }) {
    return () => {
      const ctx = createContext(man, el, root, makeContextData(Com, el));
      ObjectAssign(el, {
        [ContextIndex]: ctx,
        get [DataIndex]() {
          return ctx.data;
        },
        $effect(fn) {
          ctx.effect(fn);
        }
      });
      walkChildren(ctx);
    };
  },
  [DISCONNECTED]({ el }) {
    return () => el[ContextIndex]?.teardown();
  }
};
var parseParams = (funcs, params) => {
  const propDefs = {};
  for (const dir of ArrayFrom(params)) {
    const { op, camel, kebab, exp, mods } = dir;
    if (op === "$" && kebab && camel) {
      params.delete(dir);
      const eVal = exp ? evaluate(exp, {}, funcs) : undefined;
      let pipe;
      if (mods.has("int")) {
        pipe = (v) => Math.round(Number(v ?? eVal) || 0);
      } else if (mods.has("bool")) {
        if (exp) {
          console.warn(`bool parameter '${camel}' cannot have default value`);
        }
        pipe = (v) => v != null;
      } else {
        pipe = isFunction(eVal) ? eVal : (v) => v ?? eVal;
      }
      propDefs[kebab] = [camel, pipe];
    }
  }
  return propDefs;
};
var makeContextData = ({
  [FunctionsIndex]: funcs,
  [PropsIndex]: propDefs
}, el) => {
  const data = { ...funcs };
  ObjectEntriesEach(propDefs, ([kebab, [camel, pipe]]) => {
    data[camel] = pipe(el.getAttribute(kebab));
  });
  return data;
};
// src/ucom.ts
var ucom = component_manager_default([
  PluginCore_default,
  PluginDOM_default,
  PluginRelative_default,
  PluginImport_default,
  PluginStyle_default,
  PluginReactive_default
]);
ucom.start();
