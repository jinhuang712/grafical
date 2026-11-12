# 104. A stylesheet is a .grafical file, and the built-in ones form a library

Decided: 2026-11-09

## The problem

A look must be shared by many diagrams and changed in one place. The look many diagrams share was a YAML stylesheet keyed by the engine's own structure, and the built-in themes were values written in the code. An agent had two file forms to learn, and a look had three homes: the code, the YAML file and the types and styles of the diagram.

## The choice

- A stylesheet is a `.grafical` file of `<type>`, `<style>` and `<weight>` blocks that says every value of a look.
- The built-in stylesheets `default` · `dark` · `print` are files of that form, and together they are the library `grafical` ships.
- A diagram names its stylesheet in its own file, and takes `default` when it names none.
  - Changing a stylesheet changes every diagram that names it, which is how a team keeps one look.
- A stylesheet of the user's own starts from a built-in one and says only what it changes.
  - Where it lives is the user's choice, and a diagram that names one that is missing is refused.
- No value of a look is written in the code.
- Layout reads the same values, so the same diagram file and the same stylesheet give the same picture.

## Not chosen

- A stylesheet found by folder, without the diagram naming it.
  - The diagram file would no longer say what decides its picture.
- A YAML stylesheet beside the types and styles of a diagram.
  - Two forms and two names for one look.
- One library file of types and styles, with the built-in themes left in the code.
  - Three looks could not be said there: the background · the frames · the type sizes.

## Consequences

Every value of a look has a block and an attribute, so the built-in stylesheets read as an agent's own would. A stylesheet with larger type changes the layout as well as the colors. The library ships with the package.
