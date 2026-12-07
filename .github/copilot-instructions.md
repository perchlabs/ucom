# Copilot instructions

## Before making changes
- Read `README.md` and the relevant source files before proposing or editing code.
- Confirm the intended behavior and acceptance criteria with the user when they are not clear.
- Keep changes focused on the requested task; do not make unrelated refactors.

## Project conventions
- The project is primarily TypeScript and provides buildless declarative web components.
- Preserve the project's browser-facing and buildless usage unless a change explicitly targets it.
- Treat `src/` as the TypeScript source tree. Check `build.sh` before changing build behavior.
- Do not assume files in `dist/` are disposable build artifacts. Check how they are used before modifying or regenerating them.
- Follow the strict TypeScript settings in `tsconfig.json`.
- Avoid adding dependencies or introducing a build step without discussing the trade-offs.

## Validation
- Check the available build and development commands in `build.sh` and `README.md`.
- Run relevant validation when possible and report commands that could not be run.
- For behavior changes, describe how the change can be manually or automatically verified.

## Communication
- Summarize the intended change and affected files before implementation when the task is broad.
- Call out assumptions, compatibility considerations, and unresolved questions.
- Do not claim tests passed unless they were actually run.
