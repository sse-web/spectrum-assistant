import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runCommand, freeGaps, matchScore, Ctx} from '../electron/core/commands.js';
import {parseCsv, parseIcs, parseVcf} from '../electron/core/import.js';
import {Store} from '../electron/core/store.js';
import {parseHeadlines} from '../electron/core/web.js';
import {parseWhen} from '../electron/core/time.js';

let fails = 0;
const check = (name: string, cond: boolean, extra = '') => {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`);
};
const store = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'spectrum-')));
const opened: string[] = [];
const NOW = new Date(2026, 11, 20, 10, 0, 0);
const ctx: Ctx = {
  store, now: () => NOW, openExternal: async u => {opened.push(u);},
  headlines: async () => ({topic: '', items: ['Rain in Punjab', 'GDP up']}), weather: async c => `Sunny in ${c}.`,
  wipe: () => ['reminders', 'tasks', 'clients', 'events', 'memory'].forEach(k => store.remove(k)), state: {pendingReset: false},
};
const say = async (s: string) => (await runCommand(s, ctx))?.text ?? null;

store.set('contacts', [{id: '1', name: 'Rohan Rai Allen', number: '+919876543210'}, {id: '2', name: 'Sita Verma', number: '+911234567890'}]);
check('call by name', (await say('call rohan rai allen'))?.includes('Rohan Rai Allen') === true && opened.at(-1) === 'tel:+919876543210');
check('call with a misspelt name', (await say('call Rohen Allen'))?.includes('Calling') === true, String(await say('call Rohen Allen')));
check('call by number', (await say('call 98765 43210')) === '✓ Calling 9876543210.' && opened.at(-1) === 'tel:9876543210');
check('unknown contact', (await say('call zebra'))?.includes("couldn't find") === true);
check('reminder in 2 minutes', (await say('remind me to drink water in 2 minutes'))?.startsWith('✓ Done. Drink water') === true);
check('daily reminder', (await say('remind me to exercise at 7 am every day'))?.includes('every day') === true);
check('reminder needs a time', (await say('remind me to study'))?.includes('include a time') === true);
const rs = store.get<any[]>('reminders', []);
check('reminders stored', rs.length === 2 && rs[0].at === NOW.getTime() + 120000 && rs[1].daily === true);
check('add task', (await say('add task finish homework')) === '✓ Added task: finish homework.');
check('list tasks', (await say('what are my tasks'))?.includes('finish homework') === true);
check('complete task', (await say('complete task homework'))?.startsWith('✓ Completed') === true);
check('add clients', (await say('add clients ravi, sita and arjun')) === '✓ Added Ravi, Sita, Arjun.');
check('client note', (await say('add note for ravi that he wants a website')) === '✓ Note saved.');
check('quiet clients', (await say('who has gone quiet'))?.includes('Nobody') === true);
check('schedule event', (await say('schedule physics revision tomorrow at 6 pm'))?.includes('Physics revision') === true, String(await say('x')));
check('busy slot refused', (await say('schedule chemistry tomorrow at 6 pm'))?.includes('not free') === true);
const gaps = freeGaps(store, NOW.getTime() + 86400000, NOW.getTime());
check('free gaps exclude the booked hour', gaps.length === 2 && gaps[0][1] === new Date(2026, 11, 21, 18, 0).getTime(), JSON.stringify(gaps));
check('free slots speech', (await say('free slots tomorrow'))?.includes('9 AM to 6 PM') === true, String(await say('free slots tomorrow')));
check('timetable', (await say("what's my timetable tomorrow"))?.includes('Physics revision at 6 PM') === true);
check('book client', (await say('book ravi tomorrow at 3 pm'))?.startsWith('✓ Booked Ravi') === true);
check('open app', (await say('open youtube')) === '✓ Opening youtube.' && opened.at(-1) === 'https://www.youtube.com');
check('news', (await say('news today'))?.includes('First, Rain in Punjab.') === true);
check('weather', (await say('weather in delhi')) === 'Sunny in delhi.');
check('weather needs a city', (await say('what is the weather'))?.includes('Tell me a city') === true);
check('remember', (await say('remember that my exam is on friday')) === '✓ I will remember that.');
check('what do you remember', (await say('what do you remember about me'))?.includes('exam is on friday') === true);
check('not a command', (await say('tell me a joke about cats')) === null);
check('reset needs confirm', (await say('reset everything'))?.includes('Say confirm') === true && (await say('confirm'))?.includes('brand new') === true);
check('data wiped', store.get<any[]>('clients', []).length === 0 && store.get<any[]>('reminders', []).length === 0);
check('parseWhen "at 6" picks the next 6', new Date(parseWhen('at 6', NOW)!.at).getHours() === 18);
check('match score tolerates one wrong letter', matchScore('rohen', 'Rohan Rai') >= 0.6);
check('vcf', parseVcf('BEGIN:VCARD\nFN:Ravi K\nTEL;CELL:+91 98765-43210\nEND:VCARD')[0]?.number === '+919876543210');
check('csv', parseCsv('First Name,Last Name,Mobile Phone\nSita,Verma,98765 11111')[0]?.name === 'Sita Verma');
const ev = parseIcs('BEGIN:VEVENT\nSUMMARY:Team sync\nDTSTART:20261221T093000\nDTEND:20261221T103000\nEND:VEVENT');
check('ics', ev.length === 1 && ev[0].title === 'Team sync' && new Date(ev[0].start).getHours() === 9);
check('headlines', parseHeadlines('<item><title>A &amp; B - Src</title></item><item><title>A &amp; B - Other</title></item>').length === 1);
console.log(fails ? `\n${fails} FAILED` : '\nAll tests passed');
process.exit(fails ? 1 : 0);
