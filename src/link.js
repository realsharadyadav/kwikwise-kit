// A video inside a link. #s= is what Copy share link makes; #v= is the script as plain percent-encoded text, which an AI can write by hand.
const unpack = s => new TextDecoder().decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));

/** Does this address carry a video? */
export const hasLink = hash => /^#[sv]=/.test(hash);

/** The script in an address. Throws when it cannot be read. */
export function readLink(hash) {
  const [, kind, body] = hash.match(/^#([sv])=(.*)$/s);
  if (kind === 's') return JSON.parse(unpack(body));
  const plus = body.includes('+') && !/%20|\s/.test(body);          // some tools write a space as +
  return JSON.parse(decodeURIComponent((plus ? body.replaceAll('+', '%20') : body).replace(/%(?![\da-f]{2})/gi, '%25')));
}

/** The script in what an AI answered: a video link, or JSON with any words and code marks around it. */
export function readAnswer(text) {
  const link = text.match(/#[sv]=\S+/)?.[0];                        // with the marks after it, such as the ) of a Markdown link
  for (const hash of link ? [link, link.replace(/[^\w%]+$/, '')] : []) { try { return readLink(hash); } catch { /* the JSON may still be there */ } }
  const from = text.search(/\{\s*"/), to = text.lastIndexOf('}');
  return JSON.parse(text.slice(from, to + 1));
}
