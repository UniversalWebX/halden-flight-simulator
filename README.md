# Halden Flight Simulator

A flight simulator for Windows and Android (see `apps/`). `index.html` is the shop page shown on the website, with its pictures in `shop/`.
To run the game while working on it, open `game.html` in Chrome, Edge or Firefox. On the website that page sends people to the shop.

## Maps

The whole planet: real terrain, lakes, forests, towns and roads, with 36,000 airports, airstrips and seaplane bases in 237 countries and
territories (`js/earth.js`, built by `tools/build-earth.js`).
  840 of the Canadian ones have their real taxiways and aprons, and larger ones have real gates and terminals. Search by name, town or code.
  Terrain loads around you as you fly, so this map needs an internet connection.

**Real time** keeps the clock in step with Pacific time. The sun is where it really is at your
location, and the season follows today's date unless you choose summer or winter.

There are 231 aircraft. Twelve have a hand-made model: Cessna 172S, Piper J-3 Cub, Cirrus SR22, Extra 300, Citation CJ1, Boeing 737-800 and 747-400, Airbus A320neo and A380, and three seaplanes. The other 219 are built from their published size, weight, power and speeds:

- **Boeing**: 717, 727, 737-200, 737 MAX, 737-900, 757, 767, 777-200, 777-300, 777X, 787-8, 787-9, 787-10, 747-8, 707, 737-700, 737 MAX 10, 757-300, 767-200, 767-400, 747-200, 747SP
- **Airbus**: A220, A300, A310, A319, A321, A330, A330neo, A340-300, A340-600, A350, A350-1000, Beluga, A220-100, A318, A320-200, A330-200
- **Other airliners**: MD-11, DC-10, TriStar, MD-80, E175, E190, CRJ900, BAe 146, Tu-154, F100, Concorde, E195-E2, ERJ-145, CRJ200, CRJ700, DC-9, DC-8, BAC 1-11, VC10, Superjet, C919, Il-62, Il-96, Tu-134, Tu-204
- **Transports and bombers**: C-17, C-5, An-124, KC-135, KC-46, P-8, E-3, B-52, Tu-160, B-1, B-2, KC-10, C-141, Il-76, Y-20, Tu-22M
- **Fighters and jets**: F-16, F-15, F-15EX, F/A-18, F-22, F-35, F-14, F-4, F-5, F-104, F-86, F-117, F-106, A-10, Harrier, A-4, A-6, Typhoon, Rafale, Gripen, Mirage, Tornado, MiG-15, MiG-21, MiG-29, MiG-31, Su-27, Su-57, Su-25, J-20, SR-71, U-2, T-38, Hawk, L-39, T-33, Me 262, F-100, F-105, F-111, F-8, A-7, F-2, KF-21, J-10, Tejas, Mirage III, Mirage F1, Viggen, Draken, Jaguar, MiG-17, MiG-19, MiG-23, MiG-25, Su-24, Su-34, Su-35
- **Business jets**: G650, Global, Learjet, Phenom, Citation X, Falcon, HondaJet, G450, G280, Challenger, Falcon 7X, PC-24, CJ4, Latitude, Hawker
- **Propeller aircraft**: C152, C182, PA-28, DA40, Bonanza, Caravan, PC-12, TBM, Baron, DA42, King Air, DC-3, ATR 72, Dash 8, C-130, A400M, P-3, Tu-95, E-2, C210, Mooney, Meridian, Porter, Seneca, C310, DA62, 1900D, Saab 340, ATR 42, Q400, C295, An-12, DC-6
- **Warbirds**: P-51, P-47, P-38, P-40, Corsair, Hellcat, Spitfire, Hurricane, Bf 109, Fw 190, Zero, Yak-3, Mosquito, B-17, B-24, B-25, B-29, Lancaster, Texan, Texan II, Tucano, Wildcat, Bearcat, P-39, Typhoon IB, La-7, Hayate, Stuka, Dauntless, Avenger, Bf 110, He 111, B-26, A-26

They fly to those figures and have working cockpits, but no walkable cabin yet. There are no helicopters.

## Yoke setup

1. Plug in the yoke (and throttle quadrant or rudder pedals) and start the game.
2. Press a button on the yoke, then move every control once. Browsers hide controllers until you press something.
3. That is all: the controls learn their own range as you use them. **Controls**, then **Auto-calibrate**, does it in one go.
   **Step by step** lets you choose which lever does what.
4. Under **Buttons**, choose **Set** and press the yoke button you want for flaps, trim, brakes and so on.

The hat switch looks around. Without pedals, the yoke also steers on the ground and the simulator adds rudder for you.
Everything is saved in the browser.

## First flight

Throttle fully forward, ease the yoke back at 55 knots, climb at 75. For landing, fly about 65 knots over the
threshold with flaps, close the throttle and hold the nose up. `Esc` opens the menu, and **Controls** lists every key.

## Flight plans and the flight computer

Every flight starts with a filed plan. Press Fly and pick a destination: click an airport on the map, type a name, or take one of
the ideas. The rest (airline, tower, distance, passengers, crew, fuel, departure and arrival times) is worked out, the route is
drawn on the map, and "All the details" shows the paperwork. The server works out the course around restricted
airspace and the aircraft it knows about; if it does not answer, your own computer does the same sums. Choosing another
destination on the map files a new course from where you are. F4 shows the plan.

Press 0, or "Fly my plan", when lined up on the runway or at any time in the air. The computer takes off, follows the course,
turns away from other aircraft, lands and stops. Move the yoke, or press 0 again, to take over.

## Multiplayer

Open **Multiplayer** in the menu, pick a nickname and join the public room, or use a private code to share with friends.
Up to 16 pilots fit in a room. Everyone in a room shares its weather and time. Aircraft can collide (see Crashes).

**Copilot** next to a pilot asks to share their cockpit. Once they accept, press `T` to give or take the controls. Whoever has
the controls runs the flight on their own computer, so flying never feels delayed. The other pilot can still work the flaps,
lights and autopilot.

**Voice chat** is off until you turn it on in the Multiplayer tab. Hold `R` (or a yoke button) to talk, or choose an open mic.
Audio passes through the server and is never recorded, and pilots never see each other's internet address.

The relay in `server/` needs only Node: `node server/server.js` runs it on port 8173, which the game uses when opened from
`localhost`. It keeps no accounts and stores nothing.

## Radio and ground crew

Press `Tab` for the radio and services: ask for taxi, takeoff, landing or weather, type a request in your own words, or call
for pushback, fuel and boarding. The same menu can fail an engine for practice.

## Career and airspace

A flight from the ground opens with your aircraft coming out of its hangar; any key skips it, and Settings can turn it off.
**Start** offers cold and dark, the runway, the air and final approach.

Jobs pay cash and experience, more for a smooth and early landing. Larger aircraft need a type rating for paid work, but any
aircraft can be flown without a job. The **Career** tab holds your passport, ratings, achievements and logbook, all kept in
the browser.

On the map of North America, airports have class B, C and D zones: call the tower before you enter and get a clearance before
taking off or landing. There are also speed limits and restricted areas. You get a warning, then a fine. An emergency excuses
you. Turn this off with **Airspace rules and fines** in Settings. These rules are simplified and not for real navigation.

## Files

- `js/career.js`, `js/desk.js`: jobs, pay, passport and their pages
- `js/intro.js`: the hangar opening before a flight
- `js/airspace.js`: zones, restricted areas and rules
- `js/planes.js`: the numbers that make each aircraft fly differently
- `js/types.js`: one line per generated aircraft, and the code that turns it into a flight model
- `js/airframes.js`: builds the 3D models of those aircraft
- `js/shapes.js`: traced outlines (fuselage, wing, tail, canopy, engines, markings) for about 80 of them, which `airframes.js` builds from
- `js/trims.js`: their throttle and trim settings, made by `node tools/trim.js`. Run it after changing `types.js` or the physics
- `js/physics.js`: flight model, engine, landing gear, stall and spin behaviour
- `js/flightplan.js`: flight plans, courses and the flight computer; `js/dispatch.js`: the page that files them
- `js/systems.js`: ILS navigation and autopilot
- `js/world.js`: shared ground code, and the small test island that some tests fly over
- `js/geo.js`, `js/stream.js`, `js/mvt.js`: the real world: loading, elevation and map tiles
- `js/canada.js`, `data/apt/`: every Canadian airport, and taxiways, gates and terminals. Generated by `tools/`, not edited by hand
- `js/layout.js`, `js/apron.js`: stands, taxi routes, pavement and terminal buildings
- `js/bigmap.js`: the map screen
- `js/showroom.js`: the 3D models in the aircraft picker
- `js/clock.js`: Pacific time and seasons
- `js/shaders.js`, `js/render.js`, `js/models.js`: graphics
- `js/input.js`: yoke, pedals, keyboard, calibration
- `js/touch.js`: phones and tablets: stick, throttle, rudder and buttons on the screen, and their layout. Settings, **Touch controls** turns them on or off
- `js/panel.js`, `js/audio.js`, `js/main.js`: instruments, sound, main loop

- `js/atc.js`, `js/radio.js`: air traffic control and its screen
- `js/autoatc.js`: Auto ATC, the copilot who makes the radio calls and reads clearances back
- `js/near.js`, `data/near/`: the airport list cut into 5 degree squares, so the game starts with the airports nearby. Run `node tools/build-near.js` after changing `js/usmx.js` or `js/earth.js`
- `js/people.js`: pilots, ground crew and ramp vehicles
- `js/deck.js`: Boeing and Airbus flight decks
- `js/fx.js`: explosions, fire, smoke, wreckage and splashes
- `js/net.js`, `js/voice.js`, `server/`: multiplayer, voice chat and relay

`node test/atc.test.js` checks the controllers. `node test/server.test.js` checks the multiplayer server. `node test/planes.test.js` checks the hand-made aircraft against published figures and `node test/types.test.js` the generated ones. `node test/physics.test.js` checks the flight model against Cessna 172S handbook figures.

## Rebuilding the airport data

Put the OurAirports files `airports.csv`, `runways.csv`, `airport-frequencies.csv` and `navaids.csv` in a folder, then run
`node tools/fetch-canada.js <csv folder> <cache folder>` followed by `node tools/build-canada.js <csv folder> <cache folder>`.

## Aircraft pictures

The aircraft picker shows the game's own 3D models: drag one to turn it. `img/planes` holds the still pictures shown until a model is ready, or when 3D is not available. They are taken in the game by `tools/photos.js`; run it again after changing a model.

## Data credits

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the Open Database License (ODbL).
  `js/canada.js` and `data/apt/` contain data derived from it. Tiles by [OpenFreeMap](https://openfreemap.org), schema by [OpenMapTiles](https://openmaptiles.org).
- Elevation from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/).
- Live aircraft from [adsb.lol](https://adsb.lol) (ODbL).
- Weather reports from [aviationweather.gov](https://aviationweather.gov), public domain.
- Archivo typeface by Omnibus-Type, SIL Open Font License (`fonts/OFL.txt`).
- Airports from [OurAirports](https://ourairports.com/data/), public domain.

## Radio and air traffic control

**Auto ATC** (button at the bottom right in flight, or in the settings): in the air, the copilot asks for the landing, gets you cleared through controlled airspace before you enter it, warns of restricted airspace ahead and reads clearances back. On the ground the radio is yours: ask for pushback (Tab, or by voice) and the tug comes once the controller approves. You still fly.

- Hold ` (above Tab) or the on-screen button and speak, or press Tab for a menu. A program works out what you asked for; the controllers answer by voice.
- Controllers and airline traffic are shared: in a room they run on the server, so everybody hears the same calls and is sequenced together. Alone, the same code runs in your browser.
- COM 1 tunes each airport's own frequencies (ATIS, Ground, Tower, Arrival). COM 2 is for other pilots: one shared channel, plus a private one for every player's plane.
- Cockpit controls work with the mouse: point to see a name, then click, scroll or drag. Shift-click or right-click goes the other way.
- Optional: set `GROQ_API_KEY` on the server to add speech recognition in browsers without it (such as Firefox) and more human controller voices. The key stays on the server.

## Graphics settings

Medium and above add soft shade in corners, sun rays through cloud, and close-up detail on tarmac and grass. High and Ultra add blades of grass around you and a sharper picture. Ultra also draws trees farther out. If the frame rate drops and you have not chosen a level yourself, the game lowers it.

## Inside the aircraft and on the water

- Airliners have full cabins: seats, bins, galleys, lavatories, and stairs on the 747 and A380. Press F2 to get up and walk around, even in flight with the autopilot on. E uses what you look at.
- Passengers board at the gate, and flight attendants do the safety demo, checks and trolley service.
- Seaplanes: Beaver, Twin Otter and Cessna 172 on floats, with 451 water bases, docks, mooring, spray and wakes.
- Real city buildings from OpenStreetMap near the aircraft.

## Mayday and coming down on water

F9 twice, or the red Mayday button in the cockpit, calls for rescue. In the air an A380 comes up on your left, joins a gangway to
your emergency exit and takes everybody across while the autopilot holds the aircraft steady; then the empty aircraft blows up.
Nobody can cross while it is being thrown about, and below 300 ft the A380 has to break away. On the ground everybody runs clear.

A land aircraft that meets the water slowly, level and with its wheels up floats for about a minute, fills and goes down nose
first. Too hard, too fast, a wing low or wheels down and it breaks up. `js/rescue.js` and the ditching part of `js/physics.js`.

## Missiles, missions and fighters

Military aircraft have missions on the Career page and in the radio menu (Tab): patrol, unknown aircraft, target practice, ground
strike, air combat and protecting a tanker. F6 picks a target, F7 fires, F8 drops flares; stop on the ground to load more.
Missiles steer by proportional navigation. They only lock on to mission targets, never on other players or civil traffic.

Every airspace violation adds up and slowly fades. Too many, or one flight through restricted airspace, brings two fighters from
the nearest air base. They name a field: turn towards it and land, or take over with 0 and the computer does it. Keep flying away
and you get one last warning, then a missile. `js/combat.js` holds the rules, `test/combat.test.js` checks them.

## Live air traffic

The aircraft around you are the real ones flying there now, from volunteer ADS-B receivers (`server/live.js`, `js/live.js`). The
server asks for each area at most every nine seconds and shares the answer. Courses and the flight computer keep clear of them.
Where nobody receives anything, or if the feed is down, airports fill with simulated traffic as before. `LIVE=0` turns it off.

## Saved flights

The career, settings and the flight you are in the middle of are saved in the browser. After a reload the menu offers to continue:
the aircraft is put back in the air, paused, and the server works out a new course from there. There are no accounts.

## Weather

"Real weather" comes from the latest reports of almost 5,000 airports around the world (METAR), published by the US National Weather Service, [public domain and free for any lawful use](https://www.weather.gov/disclaimer). Our server downloads them in [one file](https://aviationweather.gov/data/api/) at most every five minutes (`server/metar.js`) and players ask our server. The sky comes from the nearest airport; wind, pressure and temperature are blended from the closest few. Pilots and controllers use the same reading. Far out at sea, or if nothing answers, the game uses a few clouds and the wind from the menu.

## Crashes

Every aircraft is its own model cut into 20 to 60 parts and sewn back together at joints. Each part has a `physvalue`: the energy in kilojoules its joints take before they tear (`js/crash.js`). Buildings have one too. When an aircraft hits the ground, a building or another aircraft, the server works out which joints fail, how the pieces fly, and whether the fuel burns, then sends the result to everyone in the room. The game only plays it back. It does the sums itself only when the server is short of memory (`CRASH_MB`, 420 by default) or does not answer within two seconds.

Aircraft collide with each other: pilots with pilots, and pilots with AI traffic. Turn it off under Settings, "Collide with other aircraft and buildings". Aircraft that appear on top of each other are left alone until they have been apart.
