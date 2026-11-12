# F8: Diagram types

```
F8: Diagram types
├── F8.1: Sequence diagrams — messages in time order
├── F8.2: Pyramids — layers of a whole
├── F8.3: Entity-relationship and class diagrams — tables and classes
├── F8.4: Gantt charts — items placed and sized by their dates
├── F8.5: Mind maps — ideas that branch from a centre
└── F8.6: Overlapping sets — sets drawn with what they share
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

## F8.4: Gantt charts

Items on one axis of time, each placed and sized by its dates.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws a plan's items on a time scale, to show what runs when and what waits for what.

## F8.5: Mind maps

Ideas that branch from a centre, with depth as the distance from it.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws a topic and what branches from it, to lay out a field at a glance.

## F8.6: Overlapping sets

Sets drawn so that what two of them share lies where they overlap.

- **Design:** [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)

**Stories:**

- An agent draws two teams' duties as overlapping sets, to show what both own.
