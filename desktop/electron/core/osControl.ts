import {execFile, spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {CalEvent, Client, MemoryNote, PrepResult, SystemMetrics} from '../../shared/types.js';
import {formatHour} from './time.js';

let prevCpu = os.cpus();

export function readSystemMetrics(): SystemMetrics {
  const curr = os.cpus();
  let idleDelta = 0;
  let totalDelta = 0;
  for (let i = 0; i < curr.length; i++) {
    const p = prevCpu[i]?.times ?? curr[i].times;
    const c = curr[i].times;
    const pTotal = p.user + p.nice + p.sys + p.idle + p.irq;
    const cTotal = c.user + c.nice + c.sys + c.idle + c.irq;
    idleDelta += Math.max(0, c.idle - p.idle);
    totalDelta += Math.max(0, cTotal - pTotal);
  }
  prevCpu = curr;
  const cpuPct = totalDelta > 0 ? Math.min(100, Math.round(((totalDelta - idleDelta) / totalDelta) * 100)) : 8;
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  return {
    cpuPct,
    memUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
    memTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
    memPct: Math.round((usedMem / Math.max(1, totalMem)) * 100),
    cloudCalls: 0,
    cloudBytes: 0,
    platform: process.platform,
  };
}

export function buildCallPrepAgenda(client: Client, events: CalEvent[], memories: MemoryNote[]): string {
  const relatedMem = memories.filter(
    m =>
      m.title.toLowerCase().includes(client.company.toLowerCase()) ||
      m.content.toLowerCase().includes(client.company.toLowerCase()) ||
      m.content.toLowerCase().includes(client.name.toLowerCase()),
  );
  const upcoming = events.filter(
    e =>
      (e.clientName && e.clientName.toLowerCase().includes(client.company.toLowerCase())) ||
      e.title.toLowerCase().includes(client.company.toLowerCase()),
  );

  return [
    `SPECTRUM AGENT OS — CALL PREP AGENDA`,
    `====================================`,
    `Client:   ${client.company} (${client.name})`,
    `Service:  ${client.service}`,
    `Prepared: ${new Date().toLocaleString()}`,
    ``,
    `1. SCHEDULED SLOT`,
    ...(upcoming.length
      ? upcoming.map(e => `   - ${e.title} at ${formatHour(new Date(e.start).getHours())}`)
      : ['   - Ad-hoc prep session (no calendar slot locked yet)']),
    ``,
    `2. SECOND BRAIN NOTES`,
    ...client.notes.map(n => `   - ${n}`),
    ...relatedMem.map(m => `   - [${m.title}] ${m.content}`),
    ``,
    `3. SUGGESTED TALKING POINTS`,
    `   - Quick win recap & current metrics for ${client.service}`,
    `   - Review open blockers and next 30-day deliverables`,
    `   - Lock next milestone date before ending the call`,
    ``,
    `Focus Timer: 30 minutes started automatically.`,
  ].join('\n');
}

export function runCallPrepOnDesktop(
  outDir: string,
  client: Client,
  events: CalEvent[],
  memories: MemoryNote[],
  launchApps = true,
): PrepResult {
  fs.mkdirSync(outDir, {recursive: true});
  const slug = client.company.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const agendaPath = path.join(outDir, `agenda-${slug}.txt`);
  const agendaText = buildCallPrepAgenda(client, events, memories);
  fs.writeFileSync(agendaPath, agendaText, 'utf8');

  const launchedApps: string[] = [];
  if (launchApps) {
    if (process.platform === 'win32') {
      try {
        spawn('notepad.exe', [agendaPath], {detached: true, stdio: 'ignore'}).unref();
        launchedApps.push('Notepad (Agenda)');
      } catch {
        // ignore if unavailable
      }
    } else if (process.platform === 'darwin') {
      try {
        spawn('open', ['-a', 'TextEdit', agendaPath], {detached: true, stdio: 'ignore'}).unref();
        launchedApps.push('TextEdit (Agenda)');
      } catch {
        // ignore
      }
    } else {
      launchedApps.push(`Agenda saved (${path.basename(agendaPath)})`);
    }
  }

  return {
    clientName: client.company,
    agendaPath,
    agendaText,
    launchedApps,
    focusMinutes: 30,
  };
}

export function runQuickOsAction(
  action: 'notepad' | 'calculator' | 'minimize-others' | 'open-folder',
  dataDir: string,
): string {
  if (process.platform === 'win32') {
    if (action === 'notepad') {
      spawn('notepad.exe', [], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened Windows Notepad.';
    }
    if (action === 'calculator') {
      spawn('calc.exe', [], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened Windows Calculator.';
    }
    if (action === 'minimize-others') {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-Command', '(New-Object -ComObject Shell.Application).MinimizeAll()'],
        () => {},
      );
      return 'Minimized background windows on Windows.';
    }
    if (action === 'open-folder') {
      spawn('explorer.exe', [dataDir], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened Spectrum local data folder in File Explorer.';
    }
  }

  if (process.platform === 'darwin') {
    if (action === 'notepad') {
      spawn('open', ['-a', 'TextEdit'], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened macOS TextEdit.';
    }
    if (action === 'calculator') {
      spawn('open', ['-a', 'Calculator'], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened macOS Calculator.';
    }
    if (action === 'minimize-others') {
      execFile(
        'osascript',
        ['-e', 'tell application "System Events" to set visible of every process whose frontmost is false to false'],
        () => {},
      );
      return 'Hid background apps on macOS.';
    }
    if (action === 'open-folder') {
      spawn('open', [dataDir], {detached: true, stdio: 'ignore'}).unref();
      return 'Opened Spectrum local data folder in Finder.';
    }
  }

  return `Desktop action "${action}" is ready for Windows and macOS (current OS: ${process.platform}).`;
}
