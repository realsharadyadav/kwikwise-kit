// The microphone, and playing takes back in step with the preview. Browser only; the arithmetic is in speech.js.
import { cutTake, toWav } from './speech.js';

const RATE = 48000;
const KINDS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'];
const INSTEAD = 'You can also record your voice in another app and use Add sound.';

/** What to tell someone when the microphone does not open. */
export function micProblem(e) {
  if (e?.name === 'NotAllowedError' && /system/i.test(e.message)) return 'Your computer does not let this browser use the microphone. Allow it in the computer’s privacy settings, then press Record.';
  if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') return 'The microphone is blocked for this page. Allow it next to the page’s address, then press Record.';
  if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') return `No microphone was found. Connect one, then press Record. ${INSTEAD}`;
  if (e?.name === 'NotReadableError' || e?.name === 'AbortError') return 'The microphone does not answer. Close other apps that use it, then press Record.';
  return e?.message || 'The microphone did not open. Press Record to try again.';
}

/** Ask for the microphone. Returns { take(), level(), close() }; `lost` runs when it is unplugged or switched off. */
export async function openMic(ac, lost) {
  const kind = globalThis.MediaRecorder && KINDS.find(k => MediaRecorder.isTypeSupported(k));
  if (!navigator.mediaDevices?.getUserMedia || !kind) throw new Error(`This browser cannot record a voice here. ${INSTEAD}`);
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  const [track] = stream.getAudioTracks(), from = ac.createMediaStreamSource(stream), ear = ac.createAnalyser(), heard = new Float32Array(1024);
  ear.fftSize = 1024; from.connect(ear);
  track.onended = lost;                                            // not called by our own close()
  return {
    /** Start a take. finish() gives the recording as a Blob, drop() throws it away. */
    take() {
      const rec = new MediaRecorder(stream, { mimeType: kind, audioBitsPerSecond: 128_000 }), parts = [];
      rec.ondataavailable = e => parts.push(e.data);
      const ended = new Promise(ok => { rec.onstop = ok; });
      rec.start();
      const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
      return { async finish() { stop(); await ended; return new Blob(parts, { type: kind }); }, drop: stop };
    },
    /** How loud it is now, 0 to 1. */
    level() { ear.getFloatTimeDomainData(heard); return Math.min(1, Math.sqrt(heard.reduce((n, v) => n + v * v, 0) / heard.length) * 5); },
    close() { track.onended = null; from.disconnect(); stream.getTracks().forEach(x => x.stop()); },
  };
}

/** Any sound file, read into memory. */
export const decode = async blob => new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());

/** A recording, cut to its talking: { file, speech, sec }, or null when nobody spoke. */
export async function makeTake(blob) {
  if (!blob.size) return null;
  const sound = await decode(blob), cut = cutTake(sound.getChannelData(0), RATE);
  return cut && { file: new Blob([toWav(cut.samples, RATE)], { type: 'audio/wav' }), speech: cut.speech, sec: cut.sec };
}

/** Plays one take at a time. `mixer()` gives { ac, voice }, the place its sound goes to. */
export function createVoices(mixer) {
  let on = null;                                                   // { buffer, from, gain, zero }: zero is when second 0 of the take was
  function stop() {
    if (!on) return;
    const { ac } = mixer(), { from, gain } = on;
    gain.gain.setTargetAtTime(0, ac.currentTime, 0.008); from.stop(ac.currentTime + 0.05); on = null;
  }
  return {
    stop,
    /** Make second `at` of this take be heard now. Call it every frame; null is silence. */
    sync(buffer, at) {
      if (!buffer || at < 0 || at >= buffer.duration - 0.02) { stop(); return; }
      const { ac, voice } = mixer();
      if (ac.state !== 'running') { on = null; return; }
      if (on?.buffer === buffer && Math.abs(ac.currentTime - on.zero - at) < 0.12) return;
      stop();
      const from = ac.createBufferSource(), gain = ac.createGain();
      from.buffer = buffer; from.connect(gain).connect(voice); from.start(0, at);
      on = { buffer, from, gain, zero: ac.currentTime - at };
    },
  };
}
