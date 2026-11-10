# F8: Diagram types

```
F8: Diagram types
├── F8.1: Sequence diagrams — messages in time order
├── F8.2: Pyramids — layers of a whole
└── F8.3: Entity-relationship and class diagrams — tables and classes
```

Diagrams that do not fit layers. Each is a type that sets a diagram's space and the operations that apply ([049. An optional type sets the diagram's space](../specs/decisions/049-an-optional-type-sets-the-diagram-s-space.md)).

## F8.1: Sequence diagrams

Messages between parties in time order.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws a sequence diagram, to show who calls whom and when.

## F8.2: Pyramids

Layers stacked as a pyramid.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws a pyramid, to show what rests on what.

## F8.3: Entity-relationship and class diagrams

Tables or classes and how they relate. These may be a diagram type or a node type.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws tables and their relations, to explain a data model.
