# Round modes

The host runs the game clock. Keyboard and room input enter the same model. Each round starts with an explicit mode ID.

## Best-of matches

The room host currently starts a best-of-three. The model accepts best-of 1, 3, 5 and 7, with targets of 1, 2, 3 and 4 wins respectively. The host settings in #121 can choose the format through `setMatchLength(bestOf)` before starting a fresh match.

- A decisive round awards one win to that team. The round ID is recorded once, so another delivery of the same result cannot award a second point. The series stops as soon as a team reaches its target. The host can then start a fresh match at 0–0.
- A completed draw, including one accepted after the fallback in #97, gives neither team a win. The round counts in the results and the next round gets a new number. Extra rounds can be needed to reach the wins target.
- An interruption gives neither team a win. It leaves the round number available for replay, with a new round ID. The host's existing room recovery saves the series and rebuilds it from the stored results after a reload. Rooms saved before the series format was added can continue from their old score.

The keyboard playground keeps its open-ended replay. Run `node --test test/matchRules.test.mjs test/demoModel.test.mjs` to check the match rules and host recovery.

## Add a mode

Add the definition to the list in [roundModes.js](../src/model/roundModes.js). Double Snake is the example.

| Property | What the mode supplies |
| --- | --- |
| `id`, `columns`, `rows`, `seconds`, `tickMs` | Stable ID, board size and clock settings. |
| `weather`, `combineSticks(first, second, heading)` | Which weather effects the mode supports and how two directions combine. Use an empty weather list for a calm board. |
| `setup(score, random)` | Create the first board with the match score. The random function is optional in live play. |
| `step(round, { inputs, weather, tick, random, actions })` | Advance the board once using four stick directions, optional weather and the accepted team actions. Use the supplied random function in deterministic tests. |
| `timeout(round)` | Return the finished board when the clock runs out. |
| `actions` | A list in display order. Each action needs an ID, label, icon and short spoken call. The default is one charge and a two-tick request window. Where applicable, set `charges`, `cooldown` or `windowTicks`. |

Return a board with `a` and `b` snakes, `score`, `outcome` and `stepEvents`. The round can also have an `apple` and a `box`. Set `outcome` to `a`, `b` or `tie` to finish.

An action's `confirm({ team, round, inputs, seats, presses, tick })` returns the event details when the team's input meets the condition, or returns nothing while it waits. Both teams check the starting board for that tick. A mode can return `actionGrants` from its step to refill a spent slot. Each grant gives a `team`, a zero-based `slot`, and an optional `replacement` action. A ready slot keeps its original action and charge.

## From phone to TV

The phone writes a press to its own input record. A press carries an action ID, slot, round ID, mode ID, current host input epoch and unique press ID. The host checks both teammates' requests in the game tick and publishes the slots and the numbered action events. The board and sound use the same event list. The controller reads the current slot state and only receives new confirmations as feedback after reconnecting.

The Firebase rules allow only the host to publish the round state. They check a new press against the player's seat, team, active round, epoch and action slot. The existing Double Snake button fields are kept for older room checks.

For the keyboard playground, the first two action rows are keys `1 2 3 4` and `5 6 7 8`, in player order with Team A first. Slots three and four use `Z X C V` and `B N M ,`. The shared fixture exercises keyboard calls in [demoModel.test.mjs](../test/demoModel.test.mjs) and four Firebase clients in [roomSync.emulator.mjs](../test/roomSync.emulator.mjs).
