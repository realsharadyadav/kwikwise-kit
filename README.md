<div align="center">

# Give a topic. Get a Short.

**A web page that makes short videos from your words, photos and clips. Tall, square or wide. It runs in your browser: nothing to install, no account, and your files are not uploaded.**

**[Open the playground](https://realsharadyadav.github.io/kwikwise-kit/)**

<a href="https://realsharadyadav.github.io/kwikwise-kit/docs/launch.mp4"><img src="docs/launch.webp" width="720" alt="The launch film, in Hindi: a shopkeeper picks a video, writes the shop's name, presses the round button, and sends the finished video to everybody"></a>

**[▶ Watch the film with sound](https://realsharadyadav.github.io/kwikwise-kit/docs/launch.mp4)** (78 seconds, starts in Hindi)

<img src="docs/editor.webp" width="720" alt="The first page: Claude, Any AI and By hand on the left, a fan of videos on a dial in the middle, a topic box and an Open Claude button on the right">

</div>

## Three ways to start

1. **Claude.** Type your topic and press **Open Claude**. Claude reads this page, writes the video, and answers with a link that opens it here. If the message does not appear in Claude, press **Copy message** and paste it. Another AI that can read web pages can do the same: give it `https://realsharadyadav.github.io/kwikwise-kit/` and your topic.
2. **Any AI.** Type your topic, press **Copy prompt**, and paste the AI's whole answer back into the page.
3. **By hand.** Turn the dial, tap a video, and put in your own words. No AI.

Then press **Record video**. The file lands in your downloads.

The scenes stand in a strip under the video. Tap one to change its words, or to move, copy or delete it; **+** adds one. A deleted scene comes back with **Undo**. **More** has the caption line, the seconds and the rest. There are four drawers:

- **Scene**: the words of the open scene.
- **Style**: shape, look, colour and the name on top.
- **Media**: your voice, sound, photos and clips.
- **JSON**: the script as text, **Copy share link** and **Download JSON**.

The page is light or dark like your system. The button at the top right changes it, and your choice is remembered. This is only the page: the look of your video stays as it is.

**Your work is kept in your browser** if you reload or come back later. Nothing is uploaded. If the browser has no room for a big photo or clip, the page names the file it could not keep. **Templates**, the four squares at the top, brings the first page back. When you open another video, the one you were working on stays behind the arrow next to them (**Bring back my last video**).

**Photos and sound:** a photo scene has its own **Choose photo** button. **Add sound** plays your music, or one long voice file, and records it into the video. **Fit video to sound** then stretches the scenes so both end together; the sound is not kept after a reload. An image address works only if its site allows other pages to use it.

**Your own voice:** press **Record my voice** under **Media**. The page shows one scene's line in large letters; press **Record**, read it, and press **Next** for the following scene. **Again** starts a take over, and **Listen** plays it. Each scene becomes as long as your take, and added music gets quieter while you speak.

- The browser asks for the microphone only when you press **Record**. It is let go when you press **Done**.
- The captions follow your take, but the time of each word is an estimate: it comes from the length of the words and the pauses in your voice. No speech service listens to it.
- Your takes stay in this browser and are not sent anywhere. **Download JSON** puts them inside the file. **Copy share link** leaves them out.

**Your own clips:** add a **Video clip** scene and press **Choose clip**. The scene becomes as long as the clip, up to 60 seconds. Set **Start at second** to skip the beginning; when the clip ends before the scene does, its last picture stays. Its sound is off until you tick **Play the sound of the clip**. The file stays in your browser and is there again after a reload, but it is never put into the JSON or a share link: someone who opens your link sees "Add a clip" in its place. Which video files work depends on the browser; MP4 (H.264) and WebM are the safe choices.

## It is all JSON underneath

The **JSON** tab shows the same video as text. Change either one and the other follows. This video is [one JSON file](examples/launch.json):

<img src="docs/demo.gif" width="240" alt="A tall video: a title bursts out of particles, a counter rolls, code lights up and a card turns in 3D">

One of its scenes:

```json
{ "type": "title", "text": "This video is a JSON file", "say": "This whole video is one JSON file.", "shatter": true }
```

`say` is the spoken line. It becomes the word-by-word captions and sets how long the scene lasts. The camera, the motion and the cuts come from the engine.

## Render an MP4

You need Node 22+, Chrome and ffmpeg.

```bash
npx github:realsharadyadav/kwikwise-kit render my.json
```

The video gets the shape the script asks for. A clip or photo named in `src` is read from the folder of the script, and every frame waits for the right frame of the clip. Clips with `"sound": true` are mixed in.

A script from **Download JSON** has your recorded voice inside, and `render` puts it in the video. You can also name a sound file next to the script: `"voice": "line1.wav"` on a scene. It plays from the start of that scene and is cut where the scene ends, so set `sec` to its length.

Add music, or one long voice file, with `--audio music.mp3`. It gets quieter under scenes that have a `voice`. Without a recorded take, caption timing is estimated from the length of the words alone.

## Scenes

| Type | What it does |
|---|---|
| `title` | Words assemble from particles, and can shatter |
| `number` | Odometer digits roll and land with a shake |
| `card` | A card turns in 3D |
| `bars` | A bar race |
| `chart` | A line chart draws itself edge to edge |
| `list` | Points slide in and get ticked |
| `steps` | A hand taps through settings |
| `terminal` | Commands type themselves |
| `code` | Lines light up as you explain them |
| `swap` | A word changes in the script and the picture changes with it |
| `photo` | Your picture turns in as a card, fills the screen, or sits in a phone |
| `clip` | Your own short video, on a card, full screen or in a phone |
| `chat` | Message bubbles pop in, with a typing indicator |
| `quiz` | A countdown runs, then the answer lights up |
| `versus` | Two sides meet, and one can win |
| `quote` | A quote appears word by word |
| `countdown` | Counts down from 3 to 10 and lands on a word |
| `timeline` | Dated steps appear along a line |
| `table` | Two or three columns, with one column, row or cell lit up |
| `post` | A social post card in the kit's own design, for your own or made-up posts |
| `end` | The closing card |

Every field is listed in [PROMPT.md](PROMPT.md), the same text the AI gets. There are three looks: `dark`, `cream` and `light`, which gives every scene its own pastel. Any of them takes an `accent` colour.

**Shapes:** `"size"` is `"9:16"` (tall, 1080x1920, used when you leave it out), `"1:1"` (square, 1080x1080) or `"16:9"` (wide, 1920x1080). Every scene has its own layout for each shape.

**Photos and clips in a script:** put the file next to your script and name it in `src`.

## Why it works well with AI

- **A small format.** Twenty-one scene types, plain fields. A mistake comes back as a sentence such as `Scene 2 (number) needs "value"`, which you can paste straight back to the AI.
- **The same frame every time.** Each frame depends only on the script and the time, with no randomness. Changing one scene doesn't disturb the others.
- **Just canvas.** Use the pieces in your own page: `import { odometer, swarm, tilt } from './src/motion.js'`.

## Run it locally

```bash
git clone https://github.com/realsharadyadav/kwikwise-kit && cd kwikwise-kit
npm run dev
```

`npm test` checks the format, the examples, the prompt and the editing rules. It needs only Node. `npm run test:browser` does what a person does in a real Chrome, and `npm run test:render` renders a video; both need ffmpeg. Add `-- --browser firefox`, `edge` or `safari` for another browser.

## Add a scene type

1. Describe its fields in `SCENES` in `src/script.js`. The playground builds its form from them.
2. Draw it in `DRAW` in `src/player.js`, for the tall shape and for the flat ones.
3. Give it a plain name and a ready scene in `src/forms.js`.
4. Add its line to `PROMPT.md`, a row to the table above, and an example that uses it in `examples/`, with a button in `index.html`.
5. Run `npm test`. It names what is missing. Then run `node checks/same.mjs HEAD` to see that the old examples still draw the same pixels.

## Where it has been tested

These checks run on GitHub's own machines at every push: open the page, pick a template, edit, add a scene, a photo and an MP4 clip, record, and play the file. The results are from 1 January 2027.

| Browser | System | Page and editing | Recording gives | Sound and voice |
|---|---|---|---|---|
| Chrome 159 | macOS, Windows | works | MP4 (H.264) | works |
| Chrome 159 | Linux | works | MP4 with VP9 pictures, which some players do not open | works |
| Edge 159 | Windows | works | MP4 (H.264) | works |
| Firefox 162 | macOS | works | WebM | works |
| Firefox 162 | Windows, Linux | works | WebM | not tested: those machines have no sound device |
| Safari 27 | macOS | works | MP4 (H.264), but **a video clip inside can stand still** | works |

- The Safari problem was seen on GitHub's virtual Macs, which have no graphics card. A real Mac may do better; nobody has checked. The page asks you to look at the file.
- The voice test uses a made-up tone in place of a microphone.
- `render` runs there on Windows and Linux, with a photo, a clip and sound. On macOS it was run by hand on one Mac.
- The whole way from template to recording works by keyboard in all of these browsers; in Safari, use Option and Tab together. Control names were read from the accessibility tree of Chrome and Edge. No real screen reader was used.
- **Not tested:** real phones and tablets, a real microphone, older browser versions.

## Links and scripts from other people

A script is only text. The page never runs it or puts it into itself as HTML, and its content policy blocks any code that is not the kit's own. The checks try this with hostile text in every field, broken JSON and very large input. One thing to know: a script can name a photo or clip by its web address, and opening it then loads that file from that site, as any web page would.

## Who made this

I'm Sharad. I make tech videos at [Kwikwise](https://www.youtube.com/@kwikwise), and this is the motion engine from my own workflow, rebuilt so anyone can use it. If you make something with it, open an issue and show me.

MIT licensed. `src/anim.js` is from LemoLab, also MIT: see [THIRD_PARTY.md](THIRD_PARTY.md).
