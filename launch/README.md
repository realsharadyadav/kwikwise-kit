# The launch film

74 seconds, 1920x1080 or 1080x1920, 60 fps. It opens with 28 seconds in Hindi, with a voice, for somebody who has never made a video: choose, write, press. Every video in it is drawn by the kit, and the page in it is photographed while it is used.

```bash
npm run dev                                  # leave it running
node launch/capture.cjs                      # photographs the page into launch/ui
python3 launch/voice.py MODEL_DIR             # makes the Hindi voice into launch/voice
node launch/render.cjs launch.mp4            # add `tall` for the vertical film
```

It needs Playwright, ffmpeg, and Python with numpy for the music (`music.py`, made from sums, so there is no licence to clear). `film.js` is the picture, `scenes.js` the scripts it shows.

The phone in the opening (`intro.js`) is a drawing of the page, with fewer controls and Hindi labels; the real page is in English. The videos in it are real kit videos.

The voice is the Piper voice `hi_IN-rohan-medium`, which `voice.py` runs on your computer (`pip install piper-tts soundfile`; get [the model](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-hi_IN-rohan-medium.tar.bz2) and unpack it). The voice files are not in this repo. To use your own voice, record the lines in `voice.py` as mono, 16-bit `launch/voice/NAME.wav`. Without voice files the film is made with music only.
