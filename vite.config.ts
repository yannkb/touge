import { defineConfig, type Plugin } from 'vite';
import { execFile } from 'node:child_process';

// Initial D playlist in the user's Spotify library ("Initial D", 188 Eurobeat tracks).
const PLAYLIST = 'spotify:playlist:7p1LpBuLf9PmgSBUETVVp3';

function osa(script: string): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile('osascript', ['-e', script], { timeout: 8000 }, (err, out) => (err ? reject(err) : resolve(out.trim()))),
  );
}

const NOW = `tell application "Spotify" to return (name of current track) & "\t" & (artist of current track) & "\t" & (player state as string)`;

/**
 * Local music bridge: drives the Spotify desktop app over AppleScript (macOS).
 * No Spotify developer app / OAuth needed — audio plays from the user's own Premium app.
 * Dev-server only; the game talks to it via /api/music/*.
 */
function spotifyBridge(): Plugin {
  let started = false;
  const actions: Record<string, (q: URLSearchParams) => string> = {
    // first race of the session: shuffle the playlist; later races: next random track
    race: () =>
      started
        ? 'tell application "Spotify" to next track'
        : `tell application "Spotify"
             set shuffling to true
             play track "${PLAYLIST}"
             delay 0.4
             next track
           end tell`,
    next: () => 'tell application "Spotify" to next track',
    pause: () => 'tell application "Spotify" to pause',
    resume: () => 'tell application "Spotify" to play',
    volume: (q) => `tell application "Spotify" to set sound volume to ${Math.max(0, Math.min(100, Number(q.get('v')) | 0))}`,
    now: () => 'return ""',
  };
  return {
    name: 'spotify-bridge',
    configureServer(server) {
      server.middlewares.use('/api/music/', async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://x');
        const action = actions[url.pathname.replace(/^\//, '')];
        res.setHeader('Content-Type', 'application/json');
        if (!action) {
          res.statusCode = 404;
          res.end('{"error":"unknown action"}');
          return;
        }
        try {
          await osa(action(url.searchParams));
          if (url.pathname === '/race') started = true;
          if (url.pathname === '/race' || url.pathname === '/next') await new Promise((r) => setTimeout(r, 600));
          const [name = '', artist = '', state = ''] = (await osa(NOW)).split('\t');
          res.end(JSON.stringify({ ok: true, name, artist, state }));
        } catch (e) {
          res.statusCode = 502;
          res.end(JSON.stringify({ ok: false, error: String(e) }));
        }
      });
    },
  };
}

// GitHub Pages serves a project site under /<repo>/ — CI sets BASE_PATH.
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [spotifyBridge()] });
