# Input lag from phone to TV

Measured on 15 December 2026 for [#208](https://github.com/abdurryy/pushpull/issues/208). One TV and four phone-sized Chromium sessions ran on the same computer with the local Firebase emulators, so these numbers leave out real Wi-Fi and mobile data.

## Results

Two runs with 12 single presses and 5 matching turns each. Presses were spread out so they landed at different points between two game ticks.

| Part of the path | Typical | Worst |
| --- | --- | --- |
| Phone to TV | 18–20 ms | 32 ms |
| TV to the next game tick | 175–228 ms | 345 ms |
| Press to the first board frame | 209–258 ms | 379 ms |
| First of two matching presses (80 ms apart) to the turn | 318–366 ms | 515 ms |

Most of the delay is the wait for the next tick. A Double Snake tick is 350 ms, so teammates have time to agree on a turn.

## Presses at nearly the same time

A tick fell between the two presses in 4 of the 10 matching turns. The snake then waited one tick and turned on the next. It never moved on a tick where the teammates' directions differed, including the opposite presses. That follows the rule that both players must agree, so the rule and the tick length are unchanged.

## A phone that goes silent

Firebase removes a phone's input when it notices that the connection is gone. If the network freezes without closing the connection, that can take a long time. In our test the TV still steered with the old direction after 90 seconds.

The fix has two parts:

1. While a direction is held, the phone writes `heldAt` once a second.
2. If a phone that has sent `heldAt` is silent for three seconds, the TV treats its stick as idle. It steers again only after a new direction, so late signals cannot bring the old one back.

In the test the TV let go about two seconds after the freeze. The limit is three seconds from the last signal, checked every half second.

`heldAt` needs the updated [database rules](../database.rules.json). Until they are published, Firebase refuses the signal and steering works as before, without this protection.

## Repeat the measurements

Start the emulators as described in [CONTRIBUTING.md](../CONTRIBUTING.md#four-player-room-smoke-test), then run:

```sh
npm run test:room -- --input-timing
npm run test:room:rules
```

## Not measured yet

Four physical phones on shared Wi-Fi, and the same test with one phone on mobile data.
