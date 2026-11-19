# 145. Every smell `broom` finds is cleared before the work goes on

Decided: 2026-11-19

## The problem

On 2026-11-12 the owner found that the code's design stood in the way of every fix, and a clean-up began ahead of the work of CP3: A good picture with nothing tuned. On 2026-11-19 `broom diagnose` found 906 smells in 322 files, 195 of them past a hard limit: `buildGrid` is 690 lines long with a complexity of 129, and folders of `src` import one another in 107 places. The bar of 2026-11-13 counted 86 alarms and let the rest stand. The owner judged that without a clean-up the work cannot go on.

## The choice

- The clean-up of CP3.3: Clean up comes before the rest of CP3: A good picture with nothing tuned.
- It clears every smell `broom` finds, in `src`, `bench` and `test` alike, to zero.
- A clean-up keeps behaviour: no picture changes, and `pnpm bench diff` shows it.
- A smell is cleared by changing the code, and never by raising a limit or by turning a smell off.

## Not chosen

- The clean-up after the features of CP3: A good picture with nothing tuned, as the roadmap had it: the features would be built on the code that slows them.
- Clearing only the smells past a hard limit: the owner asked to be strict, and a smell left under its limit grows past it.
- Exempting smells that look deliberate, such as the prints of the benchmark's command line: each is cleared in the code, such as by one function that writes the output.

## Consequences

The issues that clear one part stay their own, and I68: Every smell `broom` finds is cleared holds the rest. The files of `src/layout/` split by what they do take names that say it. Whether `broom`'s limits replace the bar of CONTRIBUTING is decided once both counts stand at zero.
