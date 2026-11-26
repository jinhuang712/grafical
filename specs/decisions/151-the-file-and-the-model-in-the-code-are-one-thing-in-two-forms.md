# 151. The file and the model in the code are one thing in two forms

Decided: 2026-11-26

## The problem

The work of "A sort's file reads no other sort, and what links two sorts lies with the whole diagram" came to three places where the code and the `.grafical` file say one thing in two ways, and each needed a choice.

- In memory an object holds another where the file holds a reference, and two answers print that nested shape: `show --json` prints the model as it lies in memory, and a refusal of a file names a field by its place in it, such as `layers[1].nodes[0].kind`.
- A built-in type and a type of the diagram's own are written alike since "The code is cut by five concepts: element, shape, class, theme and layout", and they are read in two ways: the built-in half of a type's chain when a stylesheet is read, the diagram's own half at layout, with a function of its own for a shape, a paint, a dash and a head.
- A built-in type states a radius, a dash and whether it has a head, and a type of the diagram's own cannot. So a type with the base `service` and the shape `round` had no radius to state, and the code took the one of the theme's round type.

The owner gave one answer to all three on 2026-11-26.

> 文件其实就是我们代码的外化，本质上我们的代码的面向对象就是来形容 .grafical 的。或者说反过来也成立。
>
> (The file is our code made visible: the objects of our code are there to describe a `.grafical` file. Or the other way round, which holds as well.)
>
> — the owner, 2026-11-26, translated

## The choice

- The file and the model in the code are one thing in two forms: each object of the code is a block of the file, with the block's attributes and its references, and nothing more.
- What `grafical` says of a diagram follows the file.
  - `show --json` prints the model in the shape of the file.
  - A refusal names an object by its sort and its ID and an attribute by its name in the file, such as `node db.type`, as a refusal of a stylesheet does.
  - The model names each attribute with the file's word, and nothing turns one word into the other, as the owner agreed on 2026-11-26: the code writes a word of two parts in camelCase, such as `borderWidth`, and every answer writes it as the file does, such as `border-width`.
- A type is one chain, read one way: a type of the diagram's own, the built-in type it starts from, and at its end a type the engine itself knows, such as `db` · `store` · `node`.
  - A value comes from the nearest type of the chain that states it.
  - A built-in type such as `store` stays ready-made: it is the result of what it inherits and what it changes, and no code knows it by name.
- A type of the diagram's own states every attribute a built-in type states: a radius, a dash and whether it has a head, beside its shape and its look.
  - `round` is no shape of its own: it is a box with a larger radius, so `state` is a node with a radius.

## Not chosen

- A translation kept for `show --json` and for the path of a field, so that both stay as they are.
  - It is the code this clean-up takes out, and no saved run of an agent used either.
- The radius of the theme's round type taken for a type that states none, as the code did since the built-in types of node became data.
  - It was a way round a missing attribute, and the owner asked for the attribute.
- A built-in type taken out of what an agent may name, since it is only the result of a chain.
  - A ready-made type saves an agent a definition, as "A simple diagram needs no setting" asks.

## Consequences

The model in memory turns flat as the file is, in the order nodes with their orders · labels · marks, and the tests that build a nested diagram change their input. A file that was read with a part dropped is refused, such as a `<label>` on a node, since each block is an object that must name what it is on. Then a type's chain is read by one function and a node holds one type, and `type --set` takes a radius, a dash and a head while `--shape round` goes. The folders of the families come last, as decided. The file itself keeps its form but for `shape: round` in a type of the diagram's own.
