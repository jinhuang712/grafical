# Philosophy

Words run in a line, one after another. Relationships do not: a system has parts that call, feed, contain and depend on each other all at once. A diagram puts those relationships on a plane, where the eye takes them in with one scan. That is why a good diagram explains a system faster than any paragraph, and why a bad one explains nothing.

> … sentential representations, in which the data structure is indexed by position in a list, with each element "adjacent" only to the next element in the list, and diagrammatic representations, in which information is indexed by location in a plane, many elements may share the same location, and each element may be "adjacent" to any number of other elements.
>
> — Jill H. Larkin and Herbert A. Simon, "Why a Diagram is (Sometimes) Worth Ten Thousand Words", 1987

> The world is complex, dynamic, multidimensional; the paper is static, flat. How are we to represent the rich visual world of experience and measurement on mere flatland?
>
> — Edward R. Tufte, *Envisioning Information*, 1990

These are the questions `grafical` takes a stance on, and its answers. Commands, formats and code will change. A change to an answer is a deliberate decision of the owner, recorded here.

## What is a diagram?

**A diagram is a selection of facts, arranged for the eye. It works by what it leaves out.**

### Which pictures are diagrams?

**Structure and workings, in any kind of diagram, and never a likeness.**

A dictionary gives a diagram three things to show, and sets it against its neighbour:

> **diagram:** a simplified drawing showing the appearance, structure, or workings of something; a schematic representation
>
> **technical drawing:** a precise and detailed drawing of an object, as employed in architecture or engineering
>
> — *New Oxford American Dictionary*

Of the three things a diagram may show, `grafical` takes two: structure and workings. How a thing looks is another craft, and so is the technical drawing, which is precise and detailed where a diagram is simplified. The test is whether facts about parts and their relations can say the picture.

### Why does a diagram leave things out?

**Choosing what to show is the work.**

A diagram that draws every part, every connection and every word becomes noise. One that abstracts, groups and cuts becomes the fastest way to explain a system. Software makes the cut unavoidable: a system is several graphs at once, and one picture can show only some of them. Brooks goes further: "Software is invisible and unvisualizable", and "The reality of software is not inherently embedded in space." So every architecture diagram is already a choice of which graph to show. `grafical` cannot make that choice, but it can make the chosen graph cheap to draw well. It never adds a fact the agent did not state, and never drops one to make a picture tidier.

> As soon as we attempt to diagram software structure, we find it to constitute not one, but several, general directed graphs, superimposed one upon another. The several graphs may represent the flow of control, the flow of data, patterns of dependency, time sequence, name-space relationships. … Indeed, one of the ways of establishing conceptual control over such structure is to enforce link cutting until one or more of the graphs becomes hierarchical.
>
> — Frederick P. Brooks, Jr., "No Silver Bullet", 1986

> Il semble que la perfection soit atteinte non quand il n'y a plus rien à ajouter, mais quand il n'y a plus rien à retrancher.
>
> (Perfection seems to be reached not when there is nothing left to add, but when there is nothing left to take away.)
>
> — Antoine de Saint-Exupéry, *Terre des hommes*, 1939

## Why are good diagrams rare?

**A diagram is read as a whole and made in parts. Make each part cheap, and keep the whole in sight.**

A reader takes a diagram in at once, and whoever draws it adds a node here and mends an edge there. Each step is small and sound, and whether the picture is good shows only in the whole. Four things follow, and `grafical` answers each.

### Why does a local fault turn out global?

**The fault sits in the whole, and a hand reaches only a part.**

A crowded corner is seldom mended in that corner. Its cause is where a busy node sits among all the others, and moving it shifts every edge that meets it. So `grafical` never asks for a mend in place: the agent states one fact, and the engine lays the whole picture out again and works out what that fact means everywhere. The engine holds the whole of the geometry. What the whole says stays the agent's to hold.

### Why does a diagram get worse as it grows?

**Each addition is small and sound, and the sum is a tangle.**

A system grows, and its diagram grows by one more node at a time. Adding is cheap and composing again is dear, so a diagram gets patched where it should be recomposed, and the day comes when nobody dares to touch it. So `grafical` makes composing again as cheap as adding: a whole part moves in one step, and no fact that was not named is lost on the way.

### Why does cutting take awareness?

**Whoever draws knows too much, and nothing says the picture is only middling.**

A wrong picture gets corrected. A middling one gets accepted, since no error marks it. To abstract, to group and to cut, someone has to keep the whole in mind and ask what a reader can do without, and that someone knows the system too well to let a part go easily. This awareness is the agent's, and `grafical` never cuts for it. What `grafical` gives is sight of the whole: after every change it states what it measures of the whole picture, and it judges none of it.

### Why do people settle?

**Drawing is tiring, so people settle for "all right".**

By hand, every improvement costs dragging, resizing and re-routing, and after a few rounds the person stops at a diagram that is good enough. Agents do not tire, but they settle too: they stop when the next fix costs too many turns, tokens or minutes. So `grafical` makes every change a small step that costs little, that is checked when it arrives, and that never asks for the picture to be drawn again. A diagram is built in steps, and nothing is regenerated to change one thing. A cheap step cuts both ways, though: one more node costs as little as one mend, so cheapness alone makes no picture better. For a simple diagram, quality depends less on how smart the drawer is than on what one more improvement costs.

> Organisms adapt well enough to "satisfice"; they do not, in general, "optimize".
>
> — Herbert A. Simon, "Rational Choice and the Structure of the Environment", 1956

## How does a reader see a diagram?

**The author speaks in facts, the reader sees in places, and the engine translates.**

The reader's eye finds relationships by where things sit. The agent that draws can look at a picture and can think about space, and a stronger one does both better. What it cannot do reliably is say a place as a coordinate: it gets the numbers wrong. Tools made for people's hands, such as a canvas, an SVG file or coordinates, ask the agent to speak in the reader's medium, which is where models fail. Tools that stay in text give the author too little say over what the reader sees. The agent that draws speaks in sentences and makes a diagrammatic thing, and this is the deepest reason coordinates are the wrong interface for it. `grafical` lets the agent state facts, and turns them into places. A diagram is not good because it is a diagram, so the thinking stays with whoever draws.

> Diagrams can group together all information that is used together, thus avoiding large amounts of search for the elements needed to make a problem-solving inference. … Diagrams automatically support a large number of perceptual inferences, which are extremely easy for humans.
>
> None of these points insure that an arbitrary diagram is worth 10,000 of any set of words. To be useful a diagram must be constructed to take advantage of these features.
>
> — Larkin and Simon, 1987

> When thought overwhelms the mind, the mind puts it into the world, notably in diagrams and gestures.
>
> — Barbara Tversky, "The Cognitive Design of Tools of Thought", 2015

## Who owns what?

**What a fact can say is the agent's. What only a coordinate can give is the engine's.**

The agent decides everything a fact can state: what to include and how much, what to merge, what each node and line is called, where a thing sits among the others, how big it is, how much room it gets and how it looks. Whether the facts are correct and whether the story reads well are the agent's too, so the taste and the truth are. The engine does the dirty work that takes a coordinate: it measures text, turns the facts into positions, routes lines, seats text and redraws the picture after every change, so that it is always aligned and tidy. `grafical` tells the agent facts and counts about what it drew, and never judges the diagram or advises in prose. A refusal states which input is wrong and what is allowed.

> `grafical` is not responsible for taste, graph correctness and clearness. `grafical` is a engine only to do the dirty work.
>
> — the owner, 2026-10-14

> All software construction involves essential tasks, the fashioning of the complex conceptual structures that compose the abstract software entity, and accidental tasks, the representation of these abstract entities … Most of the big past gains in software productivity have come from removing artificial barriers that have made the accidental tasks inordinately hard …
>
> — Brooks, "No Silver Bullet", 1986

A tool that lays a graph out for its author takes the structure and the room as well, and a canvas hands the author the coordinates. `grafical` draws the line between the two: everything up to the coordinate is the agent's to say.

> … every move that makes a picture look better is the agents' to make. That is our biggest difference from the diagrams of Mermaid.
>
> — the owner, 2026-11-12, translated

### Where does the engine stop?

**Nothing ever overlaps. Past that, the engine never improves on what a fact could say.**

The dirty work has edges. That nothing overlaps is the engine's basic craft. Past it, the engine makes no picture roomier than the facts and the defaults give, and it does not move what nobody named to make room. Where the agent says nothing, the engine picks no place for it, and everything else takes a plain default. Where a reader would lose something, the write is refused. Where the picture only costs, it is drawn and the agent is always told. Either way the agent decides what to change.

> Often the engine should not do a lot of needless work beyond its edges just to find a way to get the picture drawn. When a title collides with a line, the agent has to think about where it goes; when a line cannot bend into place, it cannot just be forced in either.
>
> — the owner, 2026-10-16, translated

### What does the engine owe?

**What the engine draws, it draws well and not only right.**

The engine searches every route, and it keeps an edge whole when the nodes around it move. Where the agent states nothing of an edge, its whole way is the engine's, so an edge the eye cannot follow is the engine's to mend, even when nothing overlaps. That is the floor of a line. Its ceiling is shared: the side an edge leaves by changes the whole picture, and a side is a fact the agent can state.

> A line that leaves a node by a different side gives a very different effect, and that is just what the agent can control. Searching the path is what the engine can do for the agent: the agent may move a few nodes and the line still holds. But a line that is drawn truly well cannot rest on the engine alone.
>
> — the owner, 2026-11-12, translated

## How does an agent learn `grafical`?

**An agent learns by drawing. The tool answers every step, and hands it the means to look for itself.**

A fish feeds an agent for one picture, and knowing how to fish serves it in every picture after. So `grafical` does not tell an agent how to draw before it draws. It answers while the agent works, and it never writes the answer for it.

### How does it learn the tool?

**By using it, not by reading rules.**

Rules in words are the part of a tool an agent forgets. A well-made tool leaves few ways to go wrong, and when one happens the mistake costs little and says enough for the agent to find the best answer itself.

> We should not describe the rules in words. We should design a command line good enough that the model rarely makes a mistake. Even when it does, the mistake should not be a serious one, and every mistake should get enough of a response that the model can find the best answer by itself.
>
> — the owner, 2026-10-18, translated

### How does it learn what a good picture is?

**From what the tool says of the picture it has drawn, and from looking.**

A middling picture is no mistake, so no refusal can teach it. What can is the picture itself: after every step the tool states what it measures of the whole, and the agent can inspect the picture, its facts and what a change would do before it makes it. What is told reaches every agent, and what can be inspected rewards the one that looks. So the first holds the floor, and the second lifts the ceiling.

> `--help` is useful of course, and so is `grafical guide`, but they are not the best measure. Better to teach someone to fish than to hand over a fish. While it runs, the tool keeps interacting through prompts, warnings and errors, with a command line designed well enough and tools rich enough for the agent to inspect and to look. That is the best way.
>
> — the owner, 2026-11-12, translated

### Where do the help and the guides stand?

**They are useful, and they are not the best way.**

The help gets an agent started, and a guide is there for the agent that wants one. Neither is pressed on an agent before it draws: guidance given to every agent ahead of time makes every diagram alike, and it holds a strong model down to the level of whoever wrote it. A guide guides and is no manual: general rules say what any reader looks for, and a guide for each kind of diagram says how it can be drawn, while the choice stays the agent's.

> I think a guide is guidance, not a manual the model follows.
>
> — the owner, 2026-11-13, translated

## What does a choice cost an agent?

**A choice with no difference behind it is a cost.**

Two ways to do one thing look generous, and they cost a choice with no difference behind it. An agent has to weigh them, a reader of its work has to know both, and a model that picks the wrong one learns nothing from it. So `grafical` offers one shortest way for each situation, and a form that only repeats another goes, however convenient it looks. The same holds past commands. A warning that sounds on a good picture asks the agent to choose where nothing differs, and an agent that learns to pass it by passes the next one by too.

## What may the agent set?

**Looks are free. Places are facts.**

How a thing looks is the agent's choice, in any value, since no look can break a place. Where a thing sits is different: coordinates are the work models fail at. So the agent states what is true of a place, and the engine turns it into positions. Nobody places anything by the pixel.

### What of a line may the agent set?

**Its look and every fact of its way, and never a coordinate.**

A line holds both halves of the answer. How it is drawn is a look. How it runs is a place, and the agent states it as it states any other, by facts such as the side it leaves a node by. The engine searches the path those facts allow.

> anything. dont constrain it. at the end its a svg/png/textBox or smth
>
> — the owner, on what a mark on a box may be, 2026-10-13

## What does a change do?

**Only the facts you name change, and the same file is the same picture.**

A reader who learned the structure of a diagram should never have to learn it again because of a change elsewhere. So a change touches the facts it names and no others, and a diagram is its facts, as Wittgenstein's world is, with one difference: it holds the chosen facts, not all of them. A picture that comes from facts alone can be read like code, compared like code and trusted to come back the same.

> The world is the totality of facts, not of things.
>
> — Ludwig Wittgenstein, *Tractatus Logico-Philosophicus*, 1.1, 1921

## Is `grafical` a new way to draw?

**No. Drawing has always been arranging elements, and `grafical` builds the best abstraction of it for agents.**

People have always drawn by placing things, grouping them, ordering them, connecting them and moving them. `grafical` turns those moves into operations an agent can call. A visual language has always been a small alphabet that writes many words, so `grafical` grows by adding operations, not by adding free positions. What is new is who draws: nobody had built this abstraction for agents before. Moody's principles pull against each other, since more symbols say more and are harder to tell apart. Bertin found that a picture has only a handful of visual variables, such as position, size, shape, value, hue, orientation and texture, and that their combinations carry everything. `grafical` answers both with many discrete operations over kinds of mark that each mean one thing, read apart at a glance and are made well. A kind that convention already gives a meaning costs the reader nothing to learn, and a kind that looks like another costs every reader a second look.

> Both use space and arrays of elements, depictive and nondepictive, to convey ideas, concrete and abstract, clear and sketchy. The arrays and the non-depictive elements like boxes and arrows serve to show relationships and organizations, thematic, categorical, and more.
>
> — Tversky, 2015

> Semiotic Clarity: There should be a 1:1 correspondence between semantic constructs and graphical symbols. … Graphic Economy: The number of different graphical symbols should be cognitively manageable.
>
> — Daniel L. Moody, "The 'Physics' of Notations", 2009

## What makes `grafical` good?

**`grafical` lifts the floor of diagrams a long way. A strong model lifts their ceiling a long way with it.**

Readers prefer different things, and so do the agents that draw: one draws every dependency as its own edge, another one edge to a group of them. No score settles that for everyone. So `grafical` is judged at two ends and not by one number: what the weakest drawer gets, and how far the strongest can go.

### What does a weak model get?

**A basic diagram that is right and looks good enough, with nothing tuned.**

Drawing by hand, even the strongest model does not get a good picture without a long fine tuning. The floor is the engine's to hold: the same facts give the same picture, a change keeps every fact it does not name, nothing overlaps and what the agent leaves unsaid takes a default. So a weak model that states only what a simple diagram holds gets a picture worth keeping.

### What does a strong model get?

**A higher ceiling, reached by understanding and not by pixels.**

A complex diagram takes a stronger model. Its strength is how well it understands space, the routes its places will give and what to abstract. `grafical` turns that understanding into facts, so the pictures drawn with it get better as the models do.

> … what is strong here is not whether I can draw an especially good diagram by writing code or by tuning an SVG by the pixel, but whether an understanding of spatial layout, of routing and of abstraction raises the ceiling of the diagrams drawn with our tool.
>
> — the owner, 2026-11-12, translated

### What does `grafical` owe the model?

**Whatever a model understands of a picture needs a fact to say it.**

`grafical` does not supply the taste. It owes the model the means to say what it wants, since the ceiling is the lower of what the model understands and what the facts can say. A strong model that cannot draw what it sees has met the tool's limit and not its own.

### What may a better picture cost?

**The picture comes first. Cost and time give way to it, up to a line.**

Cost and time matter, and they are measured and tuned for as long as `grafical` lives. They come second: a better floor or a higher ceiling may cost more. The line is the other ways to draw, since a tool that takes far more money or time than they do has lost its sense, however good its pictures.

> … if we needed a cost and a time far beyond the other ways, the ways of our competitors, we would look rather stupid.
>
> — the owner, 2026-11-12, translated

## Who draws?

**Agents draw. People say what they want, and read the result.**

With `grafical`, an agent draws a diagram worth keeping. A person who wants it changed says so in words, and the agent makes the change as operations. No person needs a canvas to drag nodes into place. What `grafical` lacks is not a second pair of hands but more ways to combine its operations, so that an agent can say more, in fewer steps.

When two answers collide, the facts the agent named win. `grafical` never changes what a diagram says to make it tidier, and never moves what nobody named to make it prettier.

## Sources

The quotes from Brooks, Larkin and Simon, and Tversky were checked against the works themselves. The others were checked against copies or works that quote them. `…` marks a cut.

- Frederick P. Brooks, Jr. *No Silver Bullet: Essence and Accident in Software Engineering*. 1986.
- Jill H. Larkin and Herbert A. Simon. *Why a Diagram is (Sometimes) Worth Ten Thousand Words*. *Cognitive Science* 11, 1987.
- Barbara Tversky. *The Cognitive Design of Tools of Thought*. *Review of Philosophy and Psychology* 6(1), 2015.
- Edward R. Tufte. *Envisioning Information*. 1990.
- Ludwig Wittgenstein. *Tractatus Logico-Philosophicus*. 1921. Translated by D. F. Pears and B. F. McGuinness.
- Antoine de Saint-Exupéry. *Terre des hommes*. 1939. The English line is our translation.
- Herbert A. Simon. *Rational Choice and the Structure of the Environment*. *Psychological Review* 63(2), 1956.
- Daniel L. Moody. *The "Physics" of Notations*. *IEEE Transactions on Software Engineering* 35(6), 2009.
- Jacques Bertin. *Sémiologie graphique*. 1967. English: *Semiology of Graphics*, 1983.
- *New Oxford American Dictionary*. Oxford University Press. The entries "diagram" and "technical drawing" as shipped with macOS, read on 2026-11-12.
