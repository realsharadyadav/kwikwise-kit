# The launch film

46 seconds, 1920x1080 or 1080x1920, 60 fps. Every video in it is drawn by the kit, and the page in it is photographed while it is used.

```bash
npm run dev                                  # leave it running
node launch/capture.cjs                      # photographs the page into launch/ui
node launch/render.cjs launch.mp4            # add `tall` for the vertical film
```

It needs Playwright, ffmpeg, and Python with numpy for the music (`music.py`, made from sums, so there is no licence to clear). `film.js` is the picture, `scenes.js` the scripts it shows.
