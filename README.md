<div align="center">

# Pick scenes. Get a Short.

**Make a tall, square or wide video in your browser. No JSON to write, and JSON when you want it. Zero npm dependencies.**

<img src="docs/demo.gif" width="300" alt="A vertical video made by kwikwise-kit: a title bursts out of particles, a counter rolls, code lights up and a card turns in 3D">

**[Open the playground](https://realsharadyadav.github.io/kwikwise-kit/)** · no install, runs in your browser

</div>

## Make one in a minute

1. Open the [playground](https://realsharadyadav.github.io/kwikwise-kit/) and tap a video to start from: a quiz, a tips list, a chat story and more. **Empty video** starts with one scene.
2. Put your words in place of the sample ones. **+ Add scene** adds more. The preview changes as you type.
3. Press **Record video**. The file lands in your downloads.

Each scene is a card. Open one to change its words, its caption line and its seconds, or to move, copy or delete it. A deleted scene comes back with **Undo**. Shape, look, colour and the name on top are above the cards.

**Your work is kept in your browser** if you reload or come back later. Nothing is uploaded. If the browser has no room for a big photo or clip, the page names the file it could not keep. **Templates** brings the first page back. When you open another video, the one you were working on stays behind **Bring back my last video**.

**Photos and sound:** a photo scene has its own **Choose photo** button. **Add sound** plays your music, or one long voice file, and records it into the video. **Fit video to sound** then stretches the scenes so both end together; the sound is not kept after a reload. An image address works only if its site allows other pages to use it.

**Your own voice:** press **Record my voice**. The page shows one scene's line in large letters; press **Record**, read it, and press **Next** for the following scene. **Again** starts a take over, and **Listen** plays it. Each scene becomes as long as your take, and added music gets quieter while you speak.

- The browser asks for the microphone only when you press **Record**. It is let go when you press **Done**.
- The captions follow your take, but the time of each word is an estimate: it comes from the length of the words and the pauses in your voice. No speech service listens to it.
- Your takes stay in this browser and are not sent anywhere. **Download JSON** puts them inside the file. **Copy share link** leaves them out.

**Your own clips:** add a **Video clip** scene and press **Choose clip**. The scene becomes as long as the clip, up to 60 seconds. Set **Start at second** to skip the beginning; when the clip ends before the scene does, its last picture stays. Its sound is off until you tick **Play the sound of the clip**. The file stays in your browser and is there again after a reload, but it is never put into the JSON or a share link: someone who opens your link sees "Add a clip" in its place. Which video files work depends on the browser; MP4 (H.264) and WebM are the safe choices.

**With AI:** open **Let an AI write it**, type a topic, and paste the prompt into any AI chat. Paste the reply in the **JSON** tab, then edit it as cards.

## It is all JSON underneath

The **JSON** tab shows the same video as text. Change either one and the other follows. The video above is [this JSON file](examples/launch.json). One of its scenes:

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

- **A small format.** Seventeen scene types, plain fields. A mistake comes back as a sentence such as `Scene 2 (number) needs "value"`, which you can paste straight back to the AI.
- **The same frame every time.** Each frame depends only on the script and the time, with no randomness. Changing one scene doesn't disturb the others.
- **Just canvas.** Use the pieces in your own page: `import { odometer, swarm, tilt } from './src/motion.js'`.

## Run it locally

```bash
git clone https://github.com/realsharadyadav/kwikwise-kit && cd kwikwise-kit
npm run dev
```

`npm test` checks the format, the examples, the prompt and the editing rules. To add a scene type, describe its fields in `src/script.js`, draw it in `src/player.js` and add its line to `PROMPT.md`. The playground builds its form from those fields; give it a plain name and a ready scene in `src/forms.js`. So far this has been tested only in Chrome on a Mac.

## Who made this

I'm Sharad. I make tech videos at [Kwikwise](https://www.youtube.com/@kwikwise), and this is the motion engine from my own workflow, rebuilt so anyone can use it. If you make something with it, open an issue and show me.

MIT licensed. `src/anim.js` is from LemoLab, also MIT: see [THIRD_PARTY.md](THIRD_PARTY.md).
