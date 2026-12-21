# Spectrum for Windows

A private voice assistant that runs entirely on your PC. No accounts, no API keys, nothing leaves the computer except
live news and weather when you ask for them.

## Three panels

1. **Calls**: contacts (import .vcf or .csv), keypad and recent calls. A call opens in Phone Link or your default calling app.
2. **Chat**: talk or type. Replies stream in as Qwen writes them, and Kokoro starts speaking after the first few words.
   Start talking while it speaks and it stops and listens.
3. **Planner**: today's briefing (weather and headlines), calendar (import .ics), reminders with Windows notifications, tasks and clients.

Press **Ctrl + Shift + Space** anywhere to talk. Closing the window keeps Spectrum in the tray.

## Run it

```
cd desktop
npm install
npm test        # checks the command logic
npm start       # builds and opens the app
npm run dist    # makes the Windows installer in desktop/release
```

On first launch Spectrum asks to download its models: a Qwen3.5 brain (0.5 to 2.7 GB), the Kokoro voice (about 90 MB)
and a Whisper model (40 to 250 MB). After that it works offline. GitHub Actions also builds the installer: run
**Build Windows app** and download the `spectrum-windows` artifact.

## Voice commands

"Call Rohan", "Remind me to study at 6 pm every day", "Schedule physics tomorrow at 6 pm", "Free slots tomorrow",
"What's on my calendar?", "Add task finish homework", "Add clients Ravi and Sita", "Open YouTube", "News today",
"Weather in Delhi", "Remember that my exam is on Friday", "Reset everything" then "confirm".

## Limits

Spectrum can't answer or record phone calls on Windows. There is no always-listening wake word on the desktop yet: use the
hotkey or the orb. Voice replies are English. Large brains are slower on a CPU, so start with the 2B model.
