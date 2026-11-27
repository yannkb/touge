/** Client for the dev-server Spotify bridge (vite.config.ts). Fire-and-forget; never blocks the game. */
export interface NowPlaying {
  name: string;
  artist: string;
  state: string;
}

export class Music {
  /** The Spotify bridge only exists on the local dev server (macOS). Hosted builds stay silent. */
  readonly available = import.meta.env.DEV;
  enabled = true;
  onTrack: (t: NowPlaying) => void = () => {};
  private playing = false;

  private async call(action: string, q = ''): Promise<void> {
    if (!this.available) return;
    try {
      const r = await fetch(`/api/music/${action}${q}`);
      const j = await r.json();
      if (j.ok && j.name && (action === 'race' || action === 'next')) this.onTrack(j);
    } catch {
      /* no bridge (static build / not macOS): play silently */
    }
  }

  /** "GO": a new random Eurobeat track for this run. */
  race(): void {
    if (!this.enabled) return;
    this.playing = true;
    void this.call('race');
  }
  next(): void {
    if (this.enabled && this.playing) void this.call('next');
  }
  pause(): void {
    if (this.playing) void this.call('pause');
  }
  resume(): void {
    if (this.enabled && this.playing) void this.call('resume');
  }
  stop(): void {
    this.pause();
    this.playing = false;
  }
  volume(v: number): void {
    void this.call('volume', `?v=${Math.round(v)}`);
  }
}
