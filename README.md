# Companion Sync

A collaborative visiting prototype for the University of Nottingham Museum of Archaeology, built for my COMP3010 coursework.



## Features

- **Rooms and presence.** Visitors join a shared room with a code and a name, each one gets a colour, and a side panel shows who is in the group and which exhibit they are looking at.
- **STDP, live co-inspection** (same time, different place). A name-labelled pointer follows a partner's mouse, and a click drops a pulsing pin that fades after a few seconds. Pins and pointers sync live between separate screens.
- **STSP, in-gallery sync** (same time, same place). A separate gallery screen (`/screen.html`) acts as a shared display beside the case, and visitors' phones work as controllers, so their taps show up as named pins on that screen.
- **DTSP, Visitor Echoes** (different time, same place). Notes pinned to a spot on an object, unlocked by a QR scan at the case (a button for now), each with an author, a timestamp, and an "I noticed this too" tally. Notes are saved to `echoes.json`, so they survive a restart.

## Tech stack

Node.js, Express and Socket.io. It all runs in the browser, so a phone, a laptop and a wall screen can take part with nothing to install.

## Requirements

- Node.js v18 or newer

## Setup from scratch (no prior experience needed)

If you have never used Node before, follow these steps in order.

1. **Install Node.js.** Go to <https://nodejs.org> and download the **LTS** version for your operating system. Run the installer and accept the defaults. To check it worked, open a terminal (see step 3) and type `node -v`; it should print a version number like `v20.11.0`.
2. **Get the code.** Download this project as a ZIP (on GitHub: the green **Code** button, then **Download ZIP**) and unzip it, or clone it with `git clone <repo-url>`. You should end up with a folder called `museum-sync` containing `server.js`, `package.json` and a `public` folder.
3. **Open the folder in a terminal.**
   - *VS Code (recommended):* open VS Code, choose **File > Open Folder**, select the `museum-sync` folder, then open a terminal with **Terminal > New Terminal**. The terminal's path should end in `museum-sync`.
   - *Windows without VS Code:* open the `museum-sync` folder in File Explorer, click the address bar, type `cmd` and press Enter.
   - *Mac without VS Code:* open Terminal, type `cd ` (with a space), drag the `museum-sync` folder onto the window, and press Enter.
4. **Install the dependencies.** In that terminal, run:
   ```bash
   npm install
   ```
   This reads `package.json` and downloads Express and Socket.io into a `node_modules` folder. You only need to do this once.
5. **Start the server.**
   ```bash
   npm start
   ```
   You should see `Museum server is running at http://localhost:3000`.
6. **Open the app.** Go to <http://localhost:3000> in your browser.
7. **Stop the server** when you're done by pressing `Ctrl + C` in the terminal.

**Common issues**
- `'node' is not recognized` / `command not found: node` — Node isn't installed or the terminal was opened before installing it. Install Node (step 1) and open a new terminal.
- `Cannot find module 'express'` — `npm install` wasn't run in the right folder. Make sure the terminal path ends in `museum-sync`, then run `npm install` again.
- Broken artefact images — the image files must sit in `public/` with the exact filenames the app expects.

## Run it locally (quick version)

Once Node is installed and you're in the project folder:

```bash
npm install
npm start
```

Then open <http://localhost:3000>.

For development with auto-restart on file changes:

```bash
node --watch server.js
```

## How to try each mode

1. Open <http://localhost:3000> in **two** browser windows, enter different names, and join the **same** room code.
2. **STDP:** move the mouse over the artefact in one window and watch the labelled pointer in the other; click to drop a pin.
3. **STSP:** switch to the STSP tab, open the gallery screen from the sidebar (or go to `/screen.html?room=CODE`) in a third window, then tap the artefact in a visitor window to see a pin appear on the shared screen.
4. **DTSP:** switch to the DTSP tab, press "Scan QR", then read or add notes.

To try it from a phone on the same Wi-Fi, run the server, find your computer's local IP (e.g. `192.168.x.x`), and open `http://<that-ip>:3000` on the phone.

## Project structure

```
museum-sync/
  server.js          Express + Socket.io server (rooms, pins, echoes)
  package.json
  public/
    index.html       Visitor app
    app.js           Client logic
    screen.html      Shared gallery screen (STSP)
    exhibits.js      Exhibit data
    style.css        Styles
    <artefact images>
  echoes.json        Created at runtime to persist DTSP notes
```

