import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {bookTomorrowSlot, getFreeSlotHours, runAgentCommand} from '../electron/core/commands.js';
import {searchSecondBrain} from '../electron/core/memory.js';
import {buildSeedClients, buildSeedEvents, buildSeedMemories, buildSeedSkills} from '../electron/core/seed.js';
import {runSkillInSandbox} from '../electron/core/skills.js';
import {Store} from '../electron/core/store.js';

let fails = 0;
const check = (name: string, cond: boolean, extra = '') => {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`);
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'spectrum-agent-os-'));
const store = new Store(path.join(tmp, 'data'));
const NOW = new Date(2026, 11, 21, 9, 30, 0);

store.set('events', buildSeedEvents(NOW));
store.set('clients', buildSeedClients(NOW.getTime()));
store.set('skills', buildSeedSkills(NOW.getTime()));
store.set('memories', buildSeedMemories(NOW.getTime()));
store.set('activity', []);

const ctx = {store, prepDir: path.join(tmp, 'agendas'), now: () => NOW, launchApps: false};

// 1. Calendar free slots & booking
const freeBefore = getFreeSlotHours(store.get('events', []), NOW);
check('free slots include 1pm, 3pm, 5pm', freeBefore.includes(13) && freeBefore.includes(15) && freeBefore.includes(17));
const busyAttempt = bookTomorrowSlot(store, 14, 'Emma', 'Luna Bakery', 'Website', NOW);
check('busy slot 2pm refused', busyAttempt.ok === false);
const booked = await runAgentCommand("Great, let's do the 3pm slot for Emma", ctx);
check('3pm booked via command', booked?.switchTab === 'call' && booked.text.includes('3:00 PM'));
const freeAfter = getFreeSlotHours(store.get('events', []), NOW);
check('3pm removed from free slots', !freeAfter.includes(15));

// 2. Client City quiet scan & drafts
const cityRes = await runAgentCommand('show me Jarvis city and find quiet clients', ctx);
check('quiet clients scanned', cityRes?.switchTab === 'city' && cityRes.text.includes('Copper Kettle Cafe'));
const updatedClients = store.get<any[]>('clients', []);
check('top 3 quiet clients have draft follow-ups', updatedClients.filter(c => c.draftFollowUp).length === 3);

// 3. Local Second Brain semantic search
const hits = searchSecondBrain('roof leak ads marcus', store.get('memories', []), updatedClients);
check('second brain finds Peak Roofing', hits.length > 0 && hits[0].title.includes('Peak Roofing'));

// 4. Sandboxed self-writing skill
const skillRes = await runAgentCommand('give yourself a new skill that summarizes meeting notes', ctx);
check('self-writing skill created & passed sandbox', skillRes?.switchTab === 'skills' && skillRes.text.includes('Upgrade complete'));
const blocked = runSkillInSandbox('function run(){ return process.exit(1); }', 'hi');
check('sandbox blocks process access', blocked.ok === false);

// 5. Command center overview
const cmdCenter = await runAgentCommand('show me everything', ctx);
check('command center reports zero cloud bytes', cmdCenter?.switchTab === 'command' && cmdCenter.text.includes('zero bytes'));

// 6. PC Control call prep
const prep = await runAgentCommand('prep me for Peak Roofing call', ctx);
check('call prep writes agenda file', prep?.switchTab === 'control' && !!prep.prepResult && fs.existsSync(prep.prepResult.agendaPath));
check('call prep starts 30m focus timer', prep?.focusMinutes === 30);

console.log(fails ? `\n${fails} FAILED` : '\nAll Spectrum Agent OS tests passed');
process.exit(fails ? 1 : 0);
