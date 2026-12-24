// Lists every line the demo can speak. node lines.mjs <prototype copy with "type":"module"> > lines.json
import { pathToFileURL } from 'node:url';
const at = (f) => import(pathToFileURL(process.argv[2] + '/' + f));
const { SCENES, REACT, JOIN, CUT_IN } = await at('content.js'), { SIM } = await at('simulation.js');
const spoken = (t, topic) => t.replaceAll('{topic}', topic).replace(/[[\]]/g, '').replace(/[“”]/g, '"').replace(/’/g, "'");
const out = { common: { ask: [...JOIN, CUT_IN, ...Object.entries(REACT).flatMap(([k, v]) => k === 'word' ? v.map((x) => x[1]) : v)].map((t) => [t, t]), me: [] } };
for (const [id, s] of Object.entries(SCENES)) {
  const ask = new Set(), me = new Set([SIM[id].open]);
  for (const a of s.ask || []) for (const t of [a.text, ...a.follow]) ask.add(t);
  for (const m of (s.moments || []).flat()) if (m.shout) ask.add(m.shout);
  for (const [q, a] of SIM[id].turns) { ask.add(q); me.add(a); }
  out[id] = { ask: [...ask].map((t) => [t, spoken(t, s.topic)]), me: [...me].map((t) => [t, spoken(t, s.topic)]) };
}
console.log(JSON.stringify(out, null, 1));
