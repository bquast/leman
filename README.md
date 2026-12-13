# Léman 1.0 · Geneva in WebXR

## Fly on Quest 3

Upload the ZIP directly as a Cloudflare Pages static deployment, or extract it and upload the folder containing index.html to an HTTPS host. No build step, keys, tracker or CDN. The headset downloads the scene at launch. Sit down with space for both arms. Open the HTTPS address in Quest Browser with both Touch controllers awake. Choose Short final and Enter Quest VR. Face forward as the session starts. Press A to fly.

A file opened directly from disk will not work. Desktop preview from the extracted folder works with `python3 -m http.server 8080` at http://localhost:8080 on that computer. A headset connecting to a Mac's plain HTTP network address needs HTTPS for immersive VR.

## Touch controls

- Reach about 44 cm forward and 27 cm down from eye level. The small hand markers brighten near a control. Hold the side grip beside either upright of the yoke. Pull towards your chest for nose up, push away for nose down. Full travel is about 11.5 cm each way. Start with small movements.
- With one hand, twist like turning a wheel or move the held side up or down. With two hands, turn the wheel by lowering one hand and raising the other. Fore-and-aft motion is averaged. Releasing centres the input. The aeroplane keeps its attitude and responds to trim.
- Grab the orange lever to your right. Push forward for power, pull back for idle. It stays where you leave it. You can keep both hands on the yoke and use the right thumbstick vertically for power. Right stick sideways also rolls when the yoke is free.
- Left stick sideways gives rudder and ground steering. Pull it back to trim nose up, forward for nose down. X adds 10° of flaps, Y removes 10°. Either index trigger brakes on the ground.
- A pauses or resumes. B resets the current flight and leaves it paused. During flight click the left stick to recentre and the right stick to hide or show the dials. While paused or after stopping, left click cycles flights and right click toggles crosswind. Changing either restarts the flight.

## First few circuits

Try Short final in calm air. It starts at 65 indicated knots, flaps 30°, trimmed near the simulated 3° path. Leave the wheel alone for a moment to get your bearings. The four lights on the left show two red and two white near the intended path. More red means low. More white means high. The lights are only for runway 22.

Try reducing power over the strip and gently raising the nose to slow the descent. Watch the far end and use the movement of the edges in your peripheral vision. Reduce power to idle and brake to a stop. Compare the sink rate, lateral offset, bank and distance past the threshold on successive attempts. Positive offset is right of centre when facing 22. The game also reports off-runway and hard contacts. B returns you to the same starting conditions.

Long final gives more time to try trim and crosswind. For the runway start, advance power and try easing back around 55 indicated knots. For sightseeing choose Lakeside. The lake narrows toward the city, with the fountain near the left bank as you fly south. The heading in the attitude dial is true. The altimeter needle sweeps once per thousand feet, with total altitude shown numerically. AGL is tyre height over terrain. The trim readout is the model's neutral angle of attack.

## Desktop

Enter pauses or resumes. Arrows fly, down pulls back. W/S change power, Q/E rudder, F/V flaps down/up, [ and ] trim down/up, Space brakes. Drag to look, double click to centre. H hides dials, M mutes, C toggles wind, R retries, 1–4 select flights and Escape returns to the menu.

## Scope

A recreational simulation for experimenting with sight picture and energy management. No real-world training or navigation use. The 120 Hz model uses a 1,060 kg aeroplane with 16.2 m² wing area, density-dependent indicated airspeed, an angle-of-attack lift curve, flap lift and drag, induced drag, ground effect, power lag, pitch stability, roll inertia and an approximate coordinated turn and sideslip model. The stall is simplified. There is no spin, force feedback, fuel or systems model. Touchdown uses one terrain contact point. Wind is steady and drops out during ground roll. Buildings and trees are visual scenery. The runway profile, approach lighting, taxiways and tower are approximations. This is a local 32 km square flying area with distant relief. Flight resets are offered at the scenery boundary.

## Source and data

- main.js handles the session, timing and sound. controls.js sets grab distances. flight.js contains the flight model. panel.js draws the instruments. world.js builds the scene. Three.js r160 is included under the MIT licence in LICENSE-three.txt.
- Roads, water, land use and building footprints © OpenStreetMap contributors, under ODbL 1.0, via OpenFreeMap and OpenMapTiles. https://www.openstreetmap.org/copyright and https://openfreemap.org/ and https://openmaptiles.org/ . The derived building data is included under ODbL 1.0 at town.bin. Each little-endian signed 16-bit record contains east, south, width, depth and height in metres, then rotation in milliradians. Origin 46.250401 N, 6.12699 E. Footprints are simplified into oriented boxes. Many heights, roof colours, field patterns and tree positions are generated.
- Mapzen Terrain Tiles via https://registry.opendata.aws/terrain-tiles/ . Europe terrain data produced using Copernicus data and information funded by the European Union — EU-DEM layers. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Additional credits at https://github.com/tilezen/joerd/blob/master/docs/attribution.md . Terrain is resampled and locally adjusted around the lake and runway.
- Runway reference from OurAirports public-domain runways.csv at https://ourairports.com/data/ . Aircraft reference for approach speeds and flaps https://befa.org/wp-content/uploads/2019/12/POH-Cessna-172S.pdf . Model coefficients are estimates.
- Optional scenery rebuild only. On a working copy enter scenery/ and run python3 get.py then python3 bake.py with curl, NumPy, Pillow and mapbox-vector-tile installed. The scripts fetch a current set of public tiles, cache them under data/ and write the generated scene files to the parent. Only rebuild after downloads finish without failures. Tile revisions can change the result. Do not include the downloaded cache in deployments.
