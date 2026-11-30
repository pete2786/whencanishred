// Fetch with backoff. The workflow shares its IP with everyone else's Actions
// runners: on 14 November every call came back 429, and on 29 and 30 November
// the first calls of a run failed outright with "fetch failed" before any
// response arrived. Both are retried; any other HTTP status is not.
export async function get(url, { tries = 4, wait = 15000, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    let res;
    try {
      res = await fetch(url);
    } catch (e) {
      last = `${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}`;
      await sleep(wait * (attempt + 1));
      continue;
    }
    if (res.ok) return res;
    if (res.status !== 429) throw new Error(`${res.status} ${res.statusText}`);
    last = "429 Too Many Requests";
    await sleep(wait * (attempt + 1));
  }
  throw new Error(`${last}, after ${tries} tries`);
}
