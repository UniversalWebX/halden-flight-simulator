# Halden Flight Simulator

A Cessna 172S simulator that runs in Chrome or Edge. Nothing to install: open `index.html`.

## Yoke setup

1. Plug in the yoke (and throttle quadrant or rudder pedals) and open `index.html`.
2. Press a button on the yoke, then move every control once. Browsers hide controllers until you press something.
3. Open **Controls**, choose **Calibrate controls**, and follow the prompts.
4. Under **Buttons**, choose **Set** and press the yoke button you want for flaps, trim, brakes and so on.

The hat switch looks around. Without pedals, the yoke also steers on the ground and the simulator adds rudder for you.
Everything is saved in the browser.

## First flight

Throttle fully forward, ease the yoke back at 55 knots, climb at 75. For landing, fly about 65 knots over the
threshold with flaps, close the throttle and hold the nose up. `Esc` opens the menu, and **Controls** lists every key.

## Files

- `js/physics.js`: flight model, engine, landing gear, stall and spin behaviour
- `js/systems.js`: ILS navigation and autopilot
- `js/world.js`: terrain, airports, towns, roads
- `js/shaders.js`, `js/render.js`, `js/models.js`: graphics
- `js/input.js`: yoke, pedals, keyboard, calibration
- `js/panel.js`, `js/audio.js`, `js/main.js`: instruments, sound, main loop

`node test/physics.test.js` checks the flight model against Cessna 172S handbook figures.
