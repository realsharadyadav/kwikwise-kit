// The scripts shown in the film. Every one is a normal kit script, and the kit draws it while the film renders.
const one = (look, accent, scene, from = 0.5, rate = 1.6, size = '9:16') => ({ doc: { size, look, ...(accent && { accent }), scenes: [{ sec: 8, ...scene }] }, from, rate });

/** All 21 scene types, in the order the film shows them. `from` and `rate`: where its playback starts and how fast it runs. */
export const TYPES = [
  one('dark', '#FF5A2E', { type: 'title', text: 'This is a video.', sec: 2.6 }, 0, 0.95),
  one('light', null, { type: 'quiz', question: 'Which planet is the hottest?', options: ['Mercury', 'Venus', 'Mars'], answer: 2, sec: 4 }, 0.5, 3.1),
  one('dark', '#38BDF8', { type: 'chat', name: 'Editor', messages: [{ from: 'them', text: 'Video kab milega?' }, { from: 'me', text: 'Ho gaya.' }, { from: 'them', text: '5 minute mein?!' }, { from: 'me', text: 'JSON, bhai.' }], sec: 4.6 }, 0.6, 3.6),
  one('cream', null, { type: 'bars', title: 'Years to double', items: [{ name: '4% a year', value: 18 }, { name: '8% a year', value: 9 }, { name: '12% a year', value: 6 }], unit: ' yrs', source: 'Rule of 72', sec: 4 }, 0.15, 1.8),
  one('dark', '#A78BFA', { type: 'code', file: 'after.js', code: ['// no duplicates', 'const out = [', '  ...new Set(list)', '];'], from: 2, to: 4, sec: 4 }, 0.2, 2, '1:1'),
  one('dark', '#FB7185', { type: 'versus', title: 'Pick one', left: { name: 'Tea', points: ['Slow', 'Warm'] }, right: { name: 'Coffee', points: ['Fast', 'Loud'] }, winner: 'left', sec: 4 }, 0.5, 4),
  one('dark', '#F472B6', { type: 'countdown', from: 3, title: 'We start in', text: 'Go!', sec: 4 }, 0.45, 1.2),
  one('dark', '#34D399', { type: 'chart', data: [1, 2, 4, 8, 16, 32, 64, 128, 256], label: 'First 8 folds', source: '256 times thicker', sec: 3 }, 0.5, 3, '1:1'),
  one('dark', '#FF5A2E', { type: 'photo', src: 'sea.svg', title: 'Day one', frame: 'full', sec: 4 }, 0.4, 1.6),
  one('light', null, { type: 'timeline', title: 'How it went', events: [{ date: 'Mon', text: 'An idea' }, { date: 'Tue', text: 'Three scenes' }, { date: 'Wed', text: 'Posted' }], sec: 4 }, 0.6, 4),
  one('cream', null, { type: 'swap', title: 'Made for', swaps: ['Students', 'Teams', 'You'], sec: 4.8 }, 0.5, 2.6),
  one('dark', '#22D3EE', { type: 'post', name: 'Your name', handle: '@you', text: 'I made this without a video editor.', sub: 'Today', sec: 4 }, 0.5, 2.4),
  one('light', null, { type: 'table', title: 'Side by side', columns: ['What', 'Tea', 'Coffee'], rows: [['Speed', 'Slow', 'Fast'], ['Mood', 'Calm', 'Loud'], ['Best at', 'Night', 'Dawn']], column: 2, sec: 4 }, 0.6, 3.6, '1:1'),
  one('light', null, { type: 'number', kicker: 'folds you need', value: 42, label: 'to reach the moon', sec: 4 }),
  one('dark', '#FF5A2E', { type: 'card', title: 'Each fold doubles it', sub: 'starting from 0.1 mm', tags: ['0.1', '0.2', '0.4'], sec: 4 }),
  one('cream', null, { type: 'list', title: 'The catch', items: ['The math is right', 'Real paper gives up', 'Doubling is wild'], sec: 4 }),
  one('light', null, { type: 'steps', title: 'How it works', rows: [{ label: 'Sign up', sub: 'one tap' }, { label: 'Add your stuff' }, { label: 'Reminders on', toggle: true }], sec: 4 }),
  one('dark', '#34D399', { type: 'terminal', title: 'render', lines: ['$ kwikwise-kit render my.json', '1080x1920, 30 fps', '✓ my.mp4'], sec: 4 }),
  one('dark', '#A78BFA', { type: 'quote', text: 'Small things double.', sec: 4 }),
  one('dark', '#38BDF8', { type: 'clip', src: 'clip', frame: 'phone', title: 'Your own clip', sec: 4 }),
  one('cream', null, { type: 'end', text: 'Make yours', sub: 'send this to a friend', sec: 4 }),
];
/** Where the film cuts to each of the first 13 types, in beats. */
export const CUTS = [8, 12, 14, 16, 18, 20, 21, 22, 23, 24, 25, 26, 27];
