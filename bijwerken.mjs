// Haalt de 8 openbare agenda's op en schrijft data.js. Mislukt er één, dan blijft de oude lijst staan.
import { writeFileSync, readFileSync } from 'node:fs';
const html = readFileSync('index.html', 'utf8');
const cals = [...html.matchAll(/(\w+):\['[^']+','#\w+','([0-9a-f]{64})'/g)].map(m => [m[1], m[2]]);
const basis = process.env.ICS_BASIS || 'https://calendar.google.com/calendar/ical/';
const ams = d => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const n = ams(new Date()), vandaag = `${n.year}-${n.month}-${n.day}`;
const uit = [];
if (cals.length !== 8) throw new Error('Verwacht 8 agenda\'s, vond ' + cals.length);
for (const [k, id] of cals) {
  const r = await fetch(`${basis}${id}%40group.calendar.google.com/public/basic.ics`);
  const tekst = await r.text();
  if (!r.ok || !tekst.includes('BEGIN:VCALENDAR') || !tekst.includes('END:VCALENDAR')) throw new Error(`${k}: ophalen mislukt (${r.status})`);
  for (const blok of tekst.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
    const ev = blok.split('END:VEVENT')[0];
    if (/^STATUS:CANCELLED/m.test(ev)) continue;
    const s = ev.match(/^DTSTART[^:\r\n]*:(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?/m), t = ev.match(/^SUMMARY[^:\r\n]*:(.*)$/m);
    if (!s || !t) continue;
    let d = `${s[1]}-${s[2]}-${s[3]}`, u = s[4] ? `${s[4]}:${s[5]}` : '';
    if (s[7]) { const p = ams(new Date(Date.UTC(+s[1], s[2] - 1, +s[3], +s[4], +s[5]))); d = `${p.year}-${p.month}-${p.day}`; u = `${p.hour}:${p.minute}`; }
    if (d < vandaag) continue;
    const naam = t[1].trim().replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/^(?:(?:Pre-r|R)elease: (?:One Piece|DBZ Masters|DBZ Fusion World|Naruto) – |[^:]{2,20}: )/, '');
    const pre = /^Pre-release: /.test(t[1]) ? ' (pre-release)' : ''; // de pagina herkent dit en zet 'Pre-release:' ervoor
    uit.push({ k, d, t: u, n: naam[0].toUpperCase() + naam.slice(1) + pre });
  }
}
if (!uit.length) throw new Error('Geen events gevonden, lijst niet aangepast');
uit.sort((a, b) => (a.d + a.t + a.k + a.n < b.d + b.t + b.k + b.n ? -1 : 1));
writeFileSync('data.js', 'var EV=[\n' + uit.map(e => JSON.stringify(e)).join(',\n') + '\n];\n');
console.log(uit.length + ' events');
