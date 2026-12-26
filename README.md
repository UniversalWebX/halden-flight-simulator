# Halden Flight Simulator

A flight simulator that runs in Chrome, Edge or Firefox. Nothing to install: open `index.html`.

Aircraft: Cessna 172S, Piper J-3 Cub, Cirrus SR22, Extra 300, Citation CJ1, Boeing 737-800 and 747-400, Airbus A320neo and A380.

## Yoke setup

1. Plug in the yoke (and throttle quadrant or rudder pedals) and open `index.html`.
2. Press a button on the yoke, then move every control once. Browsers hide controllers until you press something.
3. That is all: the controls learn their own range as you use them. **Controls**, then **Auto-calibrate**, does it in one go.
   **Step by step** lets you choose which lever does what.
4. Under **Buttons**, choose **Set** and press the yoke button you want for flaps, trim, brakes and so on.

The hat switch looks around. Without pedals, the yoke also steers on the ground and the simulator adds rudder for you.
Everything is saved in the browser.

## First flight

Throttle fully forward, ease the yoke back at 55 knots, climb at 75. For landing, fly about 65 knots over the
threshold with flaps, close the throttle and hold the nose up. `Esc` opens the menu, and **Controls** lists every key.

## Multiplayer

Open **Multiplayer** in the menu, pick a nickname and join the public room, or use a private code to share with friends.
Up to 16 pilots fit in a room. Everyone in a room shares its weather and time. Aircraft pass through each other.

**Copilot** next to a pilot asks to share their cockpit. Once they accept, press `T` to give or take the controls. Whoever has
the controls runs the flight on their own computer, so flying never feels delayed. The other pilot can still work the flaps,
lights and autopilot.

**Voice chat** is off until you turn it on in the Multiplayer tab. Hold `R` (or a yoke button) to talk, or choose an open mic.
Audio passes through the server and is never recorded, and pilots never see each other's internet address.

The relay in `server/` needs only Node: `node server/server.js` runs it on port 8173, which the game uses when opened from
`localhost`. It keeps no accounts and stores nothing.

## Radio, ground crew and walking

Press `Tab` for the radio and services: ask for taxi, takeoff, landing or weather, type a request in your own words, or call
for pushback, fuel and boarding. Press `F2` when stopped to get out and walk around. The same menu can fail an engine for practice.

## Files

- `js/planes.js`: the numbers that make each aircraft fly differently
- `js/physics.js`: flight model, engine, landing gear, stall and spin behaviour
- `js/systems.js`: ILS navigation and autopilot
- `js/world.js`: terrain, airports, towns, roads
- `js/shaders.js`, `js/render.js`, `js/models.js`: graphics
- `js/input.js`: yoke, pedals, keyboard, calibration
- `js/panel.js`, `js/audio.js`, `js/main.js`: instruments, sound, main loop

- `js/atc.js`, `js/radio.js`: air traffic control and its screen
- `js/people.js`: pilots, ground crew and ramp vehicles
- `js/deck.js`: Boeing and Airbus flight decks
- `js/fx.js`: explosions, fire, smoke, wreckage and splashes
- `js/net.js`, `js/voice.js`, `server/`: multiplayer, voice chat and relay

`node test/atc.test.js` checks the controllers. `node test/server.test.js` checks the multiplayer server. `node test/planes.test.js` checks every aircraft against published figures. `node test/physics.test.js` checks the flight model against Cessna 172S handbook figures.
