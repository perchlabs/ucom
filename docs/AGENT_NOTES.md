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
