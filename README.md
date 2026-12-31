# H.A.N.D.S.

An aircraft engine made of light that you take apart with your bare hands, in front of a webcam.

**Try it: [handtracking.killianherzer.com](https://handtracking.killianherzer.com/)** (English and French, desktop or phone)

![A nine-cylinder radial engine drawn in blue light, opened piece by piece in front of a hand](apercu.jpg)

| Gesture | What the engine does |
| --- | --- |
| Open your hand | it opens into its 116 parts, as far as your hand is open |
| Close your fist | it goes back together |
| Point | the part under your finger lights up and tells its name |
| Pinch and move | it turns with your hand; pinch with both hands to zoom |
| Horns | you will see |

A short tutorial goes through the gestures one by one, and only moves on when the engine has really answered.

## How it works

- [MediaPipe Hands](https://github.com/google-ai-edge/mediapipe) finds 21 points on each hand, about 30 times per second. It is served with the site and runs entirely in your browser: **the camera image never leaves your computer.**
- `src/gestes.js` turns those points into gestures, measured against the size of the palm so that distance to the camera does not matter. It is plain JavaScript without any page or image, tested on 822 recorded frames of a real hand.
- The engine is drawn in code (`src/moteur.js`): no 3D model, every part follows a real nine-cylinder radial layout, and the pistons, cams and reduction gear move at their true ratios. Rendering is [three.js](https://threejs.org/) with custom shaders.
- The only outside request is an anonymous visit counter hosted on killianherzer.com.

## Build

```sh
npm install
npm run build   # writes the site at the root of the repository, ready to be served as is
npm test        # replays the recorded hand through the gesture code
```

Sources are in `src/`, static files in `src/public/`, tools in `outils/`. Everything else at the root is generated: edit `src/`, then build. To try it locally, serve the root with any static server on `localhost` (browsers only allow the camera on `localhost` or HTTPS).

`npm run test:main` builds a local version in `dist/` with a guided test that records your own hand on your own disk (`tests-main/`, ignored by git). It is never part of the published site.

## Credits and licences

| What | Where | Licence |
| --- | --- | --- |
| Hand model: `generic-hand`, [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) 1.0.20 | `main/right.glb` | MIT, © 2019 Amazon |
| [three.js](https://github.com/mrdoob/three.js) 0.188 | bundled | MIT |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) decoder | bundled | MIT |
| [MediaPipe Hands](https://github.com/google-ai-edge/mediapipe) 0.4, library and models | `mediapipe/` | Apache 2.0 |
| [Instrument Sans](https://github.com/Instrument/instrument-sans) | `polices/` | SIL OFL 1.1 |
| Hand points used by the test, measured in "Single hand gestures lesson in Bharatanatyam dance (2018)" by Antara Bhadra, [Wikimedia Commons](https://commons.wikimedia.org/) | `outils/points-mudras.json` | CC BY 3.0 |
| [esbuild](https://github.com/evanw/esbuild) | build tool | MIT |

Full texts: [LICENSES.txt](LICENSES.txt). Engine, interface and code by [Killian Herzer](https://killianherzer.com), under the [MIT license](LICENSE).
