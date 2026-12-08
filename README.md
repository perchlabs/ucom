
# Starcom - Shadow Template Augmented Reactive Components

Starcom is a buildless declarative [custom element](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) framework.

- `21.2k` minified
- `9.3k` gzipped

**Notice** This technology is currently unversioned.

### Installation

```html
<script src="/js/starcom.js" type="module"></script>
```

### Declare Components

Create a template with a `*com` attribute. It will be registered as a custom element using shadow dom.  You can then use that element normally anywhere on your page.

```html
<template *com="my-component">
  This is a component.
</template>

<!-- Use the custom element normally anywhere, even from within another framework. -->
<my-component></my-component>
```

For the event lifecycle use the element callbacks `attributeChangedCallback`, `connectedCallback`, `disconnectedCallback`.

```html
<template *com="my-component">
  <script>
    // This function will be merged into the custom element prototype.
    export function connectedCallback() {
      console.log('Element has been added to the DOM.')
    }

    export default class extends HTMLElement {
      disconnectedCallback() {
        console.log('Element has been removed from the DOM.')
      }
    }
  </script>
</template>
```

### App

Create an immediately executed component app with an empty `*com` attribute.

```html
<template *com>
  <script>alert('popup component')</script>
</template>
```

### Theming

Element IDs are sandboxed via shadow dom.

```html
<template *com>
  <header id="header">Stylized Component</header>
  <main>Component Body</main>

  <style>
    #header {
      color: green;
    }
    main {
      color: blue;
    }
  </style>
</template>
```

## Normal Directives

| Symbol | Description |
| ------ | ----------- |
| [`$`](#reactive-data) | reactive data |
| [`@`](#event-handler) | event handler |
| [`%%`](#print-clean-text)<br>[`$%%`](#print-clean-text) | text (clean text) |
| [`!!`](#print-raw-html)<br>[`$!!`](#print-raw-html) | html (unescaped HTML) |
| [`--`](#css-custom-properties)<br>[`$--`](#css-custom-properties) | [CSS Custom Property](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties) |
| [`?`](#parameters) | parameter (offers special case ?class and ?style) |
| [`()`](#reactive-effect) | effect runner |
| [`#`](#piping)<br>[`##`](#piping) | receiver (local / global) |
| [`\|%%`](#piping)<br>[`\|!!`](#piping) | pipe text / html to a receiver |

### Essential Examples

```html
<!-- Declare count to zero, prints count, increments count on click -->
<div $count=0 %%count @click="count++"></div>
```

If normal directives are used on a `<meta>` [void element](https://developer.mozilla.org/en-US/docs/Glossary/Void_element) then its effect will be injected within the current scope.

```html
<!-- Use meta block to declare variable for entire scope -->
<meta $count=0>
<!-- Print count -->
<meta %%count>
<!-- Increment count -->
<div @click="count++">Increment</div>
```

### Event Handler

```html
<div @click="alert('here')">here</div>
<div @click="() => alert('there')">there</div>
```

### Reactive Data

```html
<meta
  $var1=5
  $var2=2
>

<!-- Print var1 -->
<meta %%var1><br>
<!-- Print var2 -->
<div %%var2></div>
<!-- Print dynamic expression -->
<div %%="var1 + var2"></div>

<div @click="var1++">Increment var1</div>
<div @click="() => var2++">Increment var2</div>
```

Use reactive data modifiers `save`, `sync`, `calc`.

```html
<meta
  $normal=0
  $persist.save=0
  $share.sync=0
  $total.calc="() => normal + persist + share"
>

<!-- Normal store counter -->
<button @click="normal++"><meta %%normal> times</button>

<!-- Changes will be synchronized across all elements of the same name. -->
<button @click="share++"><meta %%share> times</button>

<!-- Will be both synchronized and persisted across all instances of this web component. -->
<button @click="persist++" %%="`${persist} times`"></button>

<div>You have clicked a total of <meta %%total> times</div>
```

### Text Handling

#### Print clean text

```html
<div $val="'hello'" %%val></div>
```

```html
<!-- Declare and print in one directive -->
<div $%%count="0"></div>
<div @click="count++">Increment</div>
```

```html
<div %%="'hello1'"></div>
```

#### Print raw html

```html
<div $val="'<div>hello</div>'" !!val></div>
```

```html
<!-- Assign to default Symbol.  Print default Symbol -->
<div $="'<div>hello</div>'" !!></div>
```

```html
<div !!="'<div>hello</div>'"></div>
```

### Parameters

Add component object properties and html attributes with `<param>` [void element](https://developer.mozilla.org/en-US/docs/Glossary/Void_element) using the normal `$` operator.  Modifiers `int` and `bool` can be used to cast the incoming value.

```html
<template *com="my-counter">
  <param $count.int=0>
  <button @click="count++"><meta %%count> times</button>
</template>

<my-counter count="5"></my-counter>

<!-- Use '?' directive to pass reactive arguments (set properties) to elements -->
<my-counter $count=5 ?count="count"></my-counter>
<!-- If the property and variable have the same name then it can be shortened -->
<my-counter $count=5 ?count></my-counter>
```

### Reactive Effect

```html
<meta
  $count=0
  ()="console.log(`count from template: ${count}`)"
>
<div @click="count++">Increment</div>

<script>
  export function connectedCallback() {
    this.$effect(() => {
      console.log(`count from script: ${this.$data.count}`)
    })
  }
</script>
```

### CSS Custom Properties

It's possible to bridge the gap between JS and CSS using `--` and `$--` directives to pass reactive data to CSS using [CSS Custom Properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties).

```html
<my-color></my-color>
<my-color color="purple"></my-color>

<template *com="my-color">
  <!-- Create element attribute and property defaulting to green. -->
  <param $color="'green'">
  <!-- Have the CSS custom property track the element attribute -->
  <meta --color>

  <!-- Print the current color of the component -->
  <meta %%color> color component

  <!-- Define the Shadow Root Host color using the CSS custom property -->
  <style>
    :host {
      color: var(--color);
    }
  </style>
</template>
```

### Piping

**Experimental.** Pipe a value to a receiver element elsewhere, including inside other components.

Declare a receiver with `#name` (local to the component) or `##name` (global to the page).  The name also becomes the element `id`.  Send to it with `|%%` (text) or `|!!` (html), using `#name` or `##name` as the value.

```html
<meta $count=0>
<button @click="count++">Increment</button>

<!-- Pipe the text of count to the local receiver -->
<meta |%%count="#count-box">
<span #count-box></span>

<!-- Use .append or .prepend instead of replacing the content -->
<meta $line.calc="() => `<li>${count}</li>`" |!!line.append="#log">
<ul #log></ul>
```

Global receivers can be reached from any component.  An unnamed pipe sends the default store value, so a fetch result can be placed out-of-band.

```html
<div *get="/cart.html" |!!="##cart"></div>

<cart-panel></cart-panel>

<template *com="cart-panel">
  <div ##cart></div>
</template>
```

A receiver that appears later (or reappears with `*if`) receives the latest value.  If several receivers share a name, the newest one receives.

### Branch Directives

- [*if](#conditionals) and (`*else`, `*else-if`)
- [Promises and Fetch](#promises-and-fetch) (`*await`, `*get`, `*query`, `*post`, `*put`, `*patch`, `*delete`) and (`*then` `*catch`)
- [*each](#loop-iteration)
- [*as](#dynamic-element-creation)

### Conditionals

`*else-if` and `*else` elements must directly follow an `*if` or `*else-if` sibling.

```html
<meta $count=0>
<button @click="count++">Increment</button>

<div *if="count === 0">Zero</div>
<div *else-if="count < 5">Less than five</div>
<div *else>Five or more</div>
```

### Loop Iteration

```html
<div *each="n in 10" @click="alert(n)" %%n></div>

<meta $arr="['a', 'b', 'c']">
<div *each="c in arr" %%c></div>
```

### Promises and Fetch

`*await`, `*then`, `*catch` promise handling with [Svelte-like](https://svelte.dev/docs/svelte/await) syntax.

```html
<meta
  $set-promise="() => new Promise(resolve => setTimeout(resolve, 1000))"
  $p="setPromise()"
>

<button @click="p = setPromise()">Reset</button>

<div *await="p">
  pending
</div>
<div *then>
  resolved
</div>
```

`*get`, `*query`, `*post`, `*put`, `*patch`, `*delete` fetch directives can be used as the promise initiator.  The return value will be the unnamed default store value.  The `!!` raw html directive can be used to print it.

**Note**: More features such as OOB (out-of-band) html fragment placement, and event handling initiators will be coming later.  For the moment this is merely a proof of concept that Svelte-like and HTMX-like syntax can coexist by using unnamed default store values.

```html
<!-- *get creates and stores a fetch promise to the default store value -->
<!-- !! prints raw html from the default store value -->
<div *get="/content.html" !!></div>
```

#### Dynamic Element Creation

`*as` allows for a dynamic tag to be defined based upon a store value.

```html
<dyn-amic name="my-other-component"></dyn-amic>

<template *com="dyn-amic">
  <param $name>

  <template *as="name"></template>
</template>
```

### Importing

You can use the `source` tag inside of any component to declaratively import component dependencies.

```html
<template *com="my-component">
  <source src="/components/other-component.html">

  <header>Content</header>
  <other-component></other-component>
</template>
```

```html
<!-- /components/other-component.html -->

<div>This is another component.</div>
```

You may use an [importmap](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap) for component paths.  All paths are resolved with [import.meta.resolve](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import.meta/resolve).

Use a `base` element to reduce redundancy.  Settings on `base` are sticky until the next `base`.

```html
<script type="importmap">{
  "imports": {
    "@com/": "/components/"
  }
}</script>

<template *com>
  <source src="@com/widget-component-one.html">
  <base href="@com/">
  <source src="widget-component-two.html">
  <source src="widget-component-three.html">

  <widget-component-one></widget-component-one>
  <widget-component-two></widget-component-two>
  <widget-component-three></widget-component-three>
</template>
```

Components can be imported lazily by adding the `"lazy"` attribute to either a `source` or `base` element.

```html
<script type="importmap">{
  "imports": {
    "@com/": "/components/"
  }
}</script>

<template *com>
  <source src="widget-component-one.html" lazy>
  <base href="@com/" lazy>
  <source src="widget-component-two.html">
  <source src="widget-component-three.html">

  <widget-component-one></widget-component-one>
  <widget-component-two></widget-component-two>
  <widget-component-three></widget-component-three>
</template>
```

### Importing Components As Directory

Components can be specified as directory by using suffix `.starcom`.  This is useful for bundling libraries, themes and data files into an easily redistributable component.

```html
<template *com>
  <!-- To specify a component directory end with .starcom -->
  <source src="/components/complex-component.starcom">
</template>
```

The component will be a `.html` file with the same name as the `.starcom` directory.
```
@com/complex-component.starcom/
+-- complex-component.html
+-- important_library.js
+-- data_theme.css
+-- field_data.json
```

```html
<!-- /components/complex-component.starcom/complex-component.html -->

<header>This component does a lot of complicated things.</header>
<main></main>

<script>
  import lib from './important_library.js'
  import data from './field_data.json' with { type: 'json' }

  export function connectedCallback() {
    const main = this.$querySelector('main')
    lib.load(data)
    lib.bind(main)
  }
</script>

<style>
  /* This CSS will not escape the shadow dom */
  @import "./data_theme.css";
</style>
```

### Advanced Examples

```html
<template *com>
  <!-- Inline calculation -->
  Exponential:
  <div *each="n in 5">
    <meta %%n>, <meta %%="n**2">, <meta %%="n**3">
  </div>

  <!-- Precalculate (saved to the current sub-scope) -->
  Exponential:
  <div
    *each="n in 5"
    $n1="n**1"
    $n2="n**2"
    $n3="n**3"
  >
    <meta %%n1>, <meta %%n2>, <meta %%n3>
  </div>
</template>
```

### Advanced Theming

You can "pierce" the shadow dom of a component with themes by adding the `*com` attribute to the `style` or `link` element.  Starcom will add this styling to all custom elements by adding it to its `adoptedStyleSheets`.

You may also use a dynamic CSS `@import` within the `style` tag of each of your components.

```html
<!DOCTYPE html>
<html>
  <head>
    <!-- *com on a link or style will cause it to be attached to all components "piercing" it. -->
    <link *com rel="stylesheet" href="/style/bootstrap-5.3.2.min.css">
    <style *com>
      @import url("/style/test.css");
    </style>
  </head>
</html>
```
