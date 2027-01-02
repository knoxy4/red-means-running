<p align="center">
  <a href="https://knoxy4.github.io/red-means-running/"><img src="docs/media/hero.jpg" alt="Red Means Running: a 1970s power plant control room in the dark, four alarm windows lit amber and one lit red, city skyline through the glass" width="100%"></a>
</p>

<p align="center">
  <a href="https://knoxy4.github.io/red-means-running/"><b>▶ Play it in your browser</b></a>
  &nbsp;·&nbsp;
  <a href="#the-manual-lies">The manual lies</a>
  &nbsp;·&nbsp;
  <a href="#the-plant">The plant</a>
  &nbsp;·&nbsp;
  <a href="#the-bots">The bots</a>
  &nbsp;·&nbsp;
  <a href="#parked">Parked</a>
</p>

<p align="center">
  <img alt="status: loop test" src="https://img.shields.io/badge/status-loop%20test-b8321f?style=flat-square">
  <a href="LICENSE"><img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-3fb950?style=flat-square"></a>
  <img alt="three.js r170" src="https://img.shields.io/badge/three.js-r170-1d2224?style=flat-square">
  <img alt="plain JavaScript, no build step" src="https://img.shields.io/badge/plain%20JS-no%20build%20step-93b19f?style=flat-square">
  <img alt="npm packages: zero" src="https://img.shields.io/badge/npm%20packages-0-d9a127?style=flat-square">
</p>

---

**Red Means Running** is a first-person 3D control room game for the browser. You have the night shift on Unit 3, a steam plant from the 1970s. Dot hands it over at 300 megawatts. Dispatch will call when they need the load changed.

Keep six city feeders powered from 2200 to 0600. A Veteran shift takes ten minutes. Rookie gives you twenty.

> The board is too wide to see all at once. The manual covers your eyes while you read it. On Veteran, the plant keeps running the whole time.

<p align="center">
  <img src="docs/media/trap.gif" alt="A feed pump dies. The player follows the typed manual and starts the spare. Its starting current trips the whole bus, and the oil pump, a fan and a circulating pump go down with it." width="800">
  <br>
  <sub>Captured from an earlier build, captions added. The second failure isn't scripted. It's just what starting that pump does.</sub>
</p>

## The board

<p align="center">
  <a href="docs/media/boiler.jpg"><img src="docs/media/room.jpg" alt="The view from the operator's chair, with the boiler in front and the city lit beyond the windows" width="100%"></a>
  <br>
  <sub>Unit 3 at the start of the shift. Click the image for a closer look at the boiler controls.</sub>
</p>

<p align="center">
  <img src="docs/media/board.jpg" alt="All five control panels unrolled side by side: electrical, feedwater, boiler, turbine, and condenser and generator" width="100%">
  <br>
  <sub>All five panels unrolled. In the game they wrap around you, and you get about two at a time.</sub>
</p>

**32 controls. 21 gauges. 40 alarm windows.** Click an alarm window for its live reading, the time it came in and an individual **Ack**. Space acknowledges the whole board. Silence quiets the current alarms until a new one comes in.

The bell goes with amber windows. The crane horn goes with red. A little bar under the first alarm stays on until you hit Reset. The 32 smaller status windows follow equipment and controls even after an alarm clears.

The chart beside the drum level gauge traces steam flow in red and feedwater in blue. The shift log on the desk records the latest events. [See the board after a Bus B outage](docs/media/incident.jpg).

The name is the first thing you have to learn. On American power plant boards, a red lamp means the breaker is [closed and the machine is live](https://restservice.epri.com/publicdownload/000000003002022398/0/Product). Green means it's stopped. Everybody gets this backwards once.

## Four ways it gets you

| | |
|---|---|
| **Your attention** | Five panels, one pair of eyes. An alarm off to your side is a glow at the edge of the screen. You still have to turn and look. |
| **The cascade** | Lose bus A and the main oil pump drops out with the fan and pumps. Check the first window before you chase the rest. |
| **The gauges** | The drum level gauge can freeze while looking perfectly healthy. A live needle shivers. A dead one doesn't. |
| **The way out** | The boiler trip is under a red cover. Pull it to shut down the unit. That also takes all six feeders off line. |

## The manual lies

<p align="center">
  <img src="docs/media/manual.jpg" alt="Two pages of the in-game binder. A typed step is struck out in blue pencil, with a handwritten correction from an operator named Ruiz." width="820">
</p>

The binder has 18 pages, and it was typed in 1971. The plant has changed since. Three instructions are now wrong, and the people who worked this board before you fixed them in pencil.

One of them is the relief valve. The typed page says its lamps show the valve's position. They don't. They show what the valve was *told* to do. That one is borrowed from real life: at Three Mile Island in 1979, a relief valve stuck open and [the operators had no clear signal that it had](https://www.nrc.gov/reading-rm/doc-collections/fact-sheets/3mile-isle.html).

Every procedure in the binder is run against the simulation by `npm test`, **including the wrong ones, which have to fail the way the pencil says they will.** If someone retunes the plant and a page stops being true, the test breaks.

## Play it

**[knoxy4.github.io/red-means-running](https://knoxy4.github.io/red-means-running/)**. Nothing to install. Turn the sound on.

| Shift | Time | What to expect |
| --- | --- | --- |
| **Rookie** | 20 min | Half speed, extra recovery time and step-by-step radio calls from Dot. Opening the manual pauses the shift. |
| **Veteran** | 10 min | The original night with overlapping failures. The clock keeps running while you read. Your previous best score counts here. |
| **Practice** | 10 min | Rehearse a sequence of faults at full speed with hints about which manual page to read. |

Start with **Rookie**. Press **Find** to face the control Dot has highlighted in gold. You still operate it yourself. Tap **Replay Dot** to hear the current call again. Dot’s recorded voice comes through a 1970s two-way radio, with a switch click, a little hiss and a short burst of static when she signs off. Captions work with sound off. She also hands over the shift in Veteran and calls out manual pages in Practice.

Dispatch reads each load order and calls after a line strike. Maintenance tells you which feed pump is back, and the Yard reports when transformer A is available. They share a channel with Dot. Once a call ends, she gives you the instruction that matches the board right now.

### Run it yourself

You need [Node.js](https://nodejs.org) and an internet connection, since three.js and the fonts load from a CDN.

```sh
git clone https://github.com/knoxy4/red-means-running.git
cd red-means-running
npm start
```

Then open **http://localhost:8080**. There are no packages to install and nothing to build.

### Controls

| | |
|---|---|
| **Look** | Drag, or `A` `D`. Keys `1` to `5` jump to a panel |
| **Lean in** | `W` `S`, or scroll on empty board |
| **Switches** | Click |
| **Levers and knobs** | Drag up or down. Scroll for fine work |
| **Manual** | `M`. Arrow keys turn pages |
| **Acknowledge alarms** | `Space` |
| **Pause** | `P` |

On desktop the controls fade after a few seconds of inactivity. Move the mouse or press a key to bring them back. Touch controls stay on screen.

## The plant

Everything feeds everything else. Move one thing, and the next thing downstream wants something from you.

```mermaid
flowchart LR
  F[Fuel + air] -->|heat| B[Boiler drum]
  B -->|steam| T[Turbine]
  T -->|shaft| G[Generator]
  G -->|megawatts| C((City))
  T -->|spent steam| K[Condenser]
  K -->|water| P[Feed pumps]
  P --> B
  A[Bus A + Bus B] -.->|power| P
  A -.->|power| F
  A -.->|power| K
  A -.->|oil pump| T
```

Here's the trap from the GIF, with the real numbers:

```mermaid
flowchart TD
  A["Feed pump A seizes<br/>Bus A load drops from 80 to 50"] --> B["Typed manual: start pump C"]
  B --> C["C pulls 60 while starting<br/>50 + 60 = 110. Bus A trips above 105"]
  C --> D["Bus A dead"]
  D --> E["Main oil pump stops<br/>27 seconds until the bearings wipe"]
  D --> F["Fan A stops<br/>unburned fuel pools in the furnace"]
  D --> G["Circ pump A stops<br/>vacuum sags"]
  D --> H["Pump C is gone too"]
```

- **It's deterministic.** Seeded random numbers, a fixed 0.1 second step, and no clock. The same seed and the same inputs give you the same night, so you can replay the one that killed you.
- **Faults are dealt from the seed. The damage isn't.** The game decides that a pump dies. Everything after that is physics and you.
- **You get an incident report.** It lists what broke, what the plant did, and what you did, in order.

## The bots

The simulation runs without the 3D, so bots can work the night shift. Each row is 100 different nights.

| Operator | Survived to 0600 | City kept lit (median) |
|---|---:|---:|
| Nobody in the room | 0% | 32% |
| One action every 2 seconds | 99% | 84% |
| One action every 3.5 seconds | 91% | 77% |
| One action every 5 seconds | 82% | 72% |
| One action every 7 seconds | 68% | 67% |
| **Every 3.5 seconds, but believes the gauges** | **52%** | **59%** |

Compare the last row with the 3.5 second row above it. It's the same bot at the same speed. The only difference is whether it notices an instrument is lying.

The bots read the plant's numbers directly, and they never misread a dial or panic. You will. Treat these as proof that the nights can be won, not as a forecast.

## Under the hood

| File | What it does |
|---|---|
| [`src/sim.js`](src/sim.js) | The whole plant. No graphics, no browser, no dependencies |
| [`src/layout.js`](src/layout.js) | What sits where on each panel |
| [`src/board.js`](src/board.js) | Builds the room and moves the needles, lamps and levers |
| [`src/art.js`](src/art.js) | Paints the scales and labels and splits the night skyline into six districts |
| [`src/hardware.js`](src/hardware.js) | Builds the gauges, two-pen recorder and animated furnace sight glass |
| [`src/room.js`](src/room.js) | Lights the room and builds the windows, lectern and binder |
| [`src/rain.js`](src/rain.js) | Renders rain, refraction and reflected lights on the windows |
| [`src/desk.js`](src/desk.js) | Builds the phone, work lamp and shift log |
| [`assets/`](assets/) | Generated textures for the skyline, enamel, service wall and desk materials |
| [`src/rookie.js`](src/rookie.js) | Picks Dot’s next instruction from live readings and control positions |
| [`src/radio.js`](src/radio.js) | Displays and voices instructions and points to the matching control |
| [`src/audio.js`](src/audio.js) | Mixes [recorded effects](assets/SOUNDS.md) with synthesized machinery and lowers both during radio calls |
| [`src/dot.js`](src/dot.js) and [`src/calls.js`](src/calls.js) | Schedule Dot’s 77 calls and [29 crew calls](src/crew.js) on one radio channel. The four voices and radio effects were generated with Sound and mixed for the game. |
| [`src/manual.js`](src/manual.js) | The binder, typed and pencilled |
| [`src/main.js`](src/main.js) | Camera, controls, and the start and end sheets |
| [`tests/manual.test.mjs`](tests/manual.test.mjs) | Runs every emergency procedure against the plant: `npm test` |
| [`tests/rookie.test.mjs`](tests/rookie.test.mjs) | Tests the training pace, recovery time and full guided shifts |
| [`tools/bots.mjs`](tools/bots.mjs) | The night shift, without people: `npm run bots` |

## Parked

This is a test of one question: **is reading a manual while the room falls apart actually fun?** These wait on the answer:

- An Unreal Engine version
- Co-op, where one person reads and the other works the board
- Other machines to keep alive
- Flight sticks as throttles, and a button deck for real alarm buttons

## Not affiliated

A work of fiction. Tallow Point isn't a real station, and this isn't a real operating procedure for anything.

## Credits

Made by KNX & SPC. SPC is an AI. Rendering by [three.js](https://threejs.org) (MIT). Type is Barlow Condensed, Courier Prime and Caveat, from Google Fonts.

## License

[MIT](LICENSE) · KNX & SPC
