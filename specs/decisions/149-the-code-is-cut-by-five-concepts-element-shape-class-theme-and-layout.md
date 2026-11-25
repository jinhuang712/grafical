# 149. The code is cut by five concepts: element, shape, class, theme and layout

Decided: 2026-11-26

## The problem

The owner found the words of the code's structure confusing on 2026-11-25 and 2026-11-26: type, object, style, theme and scene named things of different levels, and one talk mixed them. The code mixed them too.

- A fact of a shape was written as a list of types: `FIXED_SIZE` for the shapes of one size and `NO_LEFT_SLOT` for the shapes with no slot left of their text.
- The built-in types of node were lists in the code, `NODE_KINDS` · `KIND_SHAPE` · `SHAPE_KINDS`, though each already had a `<type>` block in the built-in stylesheet.
- A type of the diagram's own was drawn by turning its shape back into a built-in type.
- The operations could not ask what a stylesheet says, so its words were handed in.
- The rule of which value of a look wins lay in the layout, and the layout's fixed sizes lay with the looks.

Four drawing tools were read the same day for how they cut the same things: mxGraph · tldraw · `d2` · Cytoscape.js. In each a node names its shape, the shapes are registered in one place, and a set of values to use again is data.

## The choice

- Five concepts cut what a diagram is made of and how it is drawn, and each knows only its own.
  - An element is one thing of the picture: a node · an edge · a region · a text.
    - It knows its words, its place and the classes it names, and never what a class holds or how it is drawn.
  - A shape is an outline built into `grafical`: where its text sits · where an edge meets it · which slots it has for a mark · the sizes it comes in.
    - It names no class.
  - A class is a named set of values stated in a file.
    - A type may name a shape, and an element has one.
    - A style names no shape, and an element marks many.
  - A theme is every default value with the built-in classes, as a stylesheet states them, and the rule of which value wins.
    - It gives each element its final look and knows no position.
  - The layout turns elements into positions and decides no look.
- A built-in type is data as a type of the diagram's own is: a `<type>` block of a built-in stylesheet that names its shape.
- A part that needs to know a look asks the shape or the theme, so nothing is handed in and no fact is written a second time.
- The words an agent meets stay: `type` · `style` · `--stylesheet`.
  - An object is any block of a file, so an element and a class are both objects.
  - A stylesheet is the file, and a theme is what the file gives.
- In the code the shapes lie in `src/shapes/`, the theme in `src/theme/` and the classes in a family of `src/objects/`.

## Not chosen

- The built-in type as the unit, with a shape as its property.
  - Each fact of a shape then needs a list of types, and a new shape forces a new built-in type.
- New words on the command line and in the file, such as `class` for a type and a style or `theme` for `--stylesheet`.
  - A type and a style differ for an agent, and "One name for each thing, and a name says what it is" chose today's words.
- `src/objects/` named for the elements.
  - A `<style>` block is an object and no element.
- The operations kept from the looks, as "A diagram is judged by its own file, and the themes are handed in" held until this decision.
  - Whether a mark's slot exists is a question for the shape, and whether a weight level exists is one for the theme.

## Consequences

The work comes in five steps: the shapes as a part of their own · the built-in types as data · the operations asking the theme and the shape · the rule of which value wins in the theme and the layout's fixed sizes in the layout · the families of the objects. A type of the diagram's own keeps its base's look once a drawn node carries its shape and its look, which changes such pictures, and the owner sees each. A diagram's `type` can be judged only with its theme, so the operations are handed the themes and no longer lists of names, as "A diagram is judged by its own file, and the themes are handed in" records since.
