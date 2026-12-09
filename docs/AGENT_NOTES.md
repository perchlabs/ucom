# Notes for AI agents

## Build and type-check tools
AI agents working on this project are expected and permitted to use `esbuild` and `typescript` (`tsc`) as globally installed tools.

- If either tool is missing, install it globally: `npm install -g esbuild typescript`.
- This does not break the "no NPM dependencies / no `package.json`" rule in `.github/copilot-instructions.md`. That rule covers project dependencies; global developer tools are allowed.
- Use these tools to validate changes:
  - Type-check: `tsc -p .` (`tsconfig.json` sets `noEmit`)
  - Build `dist/starcom.js`: `./build.sh`
- After changing anything in `src/`, rebuild `dist/starcom.js` to see that the build succeeds.
- Do not commit `dist/starcom.js` after every small change.  A human will do this manually, or an Agent can do it upon special request.

## Code style: avoid early-return guards
Prefer nesting code inside a positive condition over the "happy path" guard pattern.  Early returns tend to add to the size of the minified `dist/starcom.js`, and keeping the build artifact small is a project goal.

- Write `if (ok) { ... }` rather than `if (!ok) { return }` followed by the main code.
- This applies after `await`s too, such as stale-result checks in async effects.
- Guards are still allowed when nesting would make the code clearly harder to read, or when the guard produces a warning, such as a directive handler that warns about invalid input and stops.
- Do not rewrite existing guards unless asked.
