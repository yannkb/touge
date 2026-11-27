/** Player-facing settings (Esc menu). Separate from the dev tuning panel. */
export interface Settings {
  handling: 'arcade' | 'sim';
  transmission: 'auto' | 'manual';
  music: boolean;
  musicVolume: number; // 0..100, Spotify app volume
}

const KEY = 'touge-settings';
const DEFAULTS: Settings = { handling: 'arcade', transmission: 'auto', music: true, musicVolume: 70 };

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export class SettingsMenu {
  readonly el = document.getElementById('menu')!;
  get open(): boolean {
    return !this.el.hidden;
  }

  constructor(private s: Settings, musicAvailable: boolean, private onChange: (s: Settings, key: keyof Settings) => void, onNextTrack: () => void) {
    this.el.innerHTML = `
      <h2>PARAMÈTRES</h2>
      <label>Conduite
        <select name="handling">
          <option value="arcade">Arcade (style borne Initial D)</option>
          <option value="sim">Simulation (modèle de pneus)</option>
        </select></label>
      <label>Boîte de vitesses
        <select name="transmission">
          <option value="auto">Automatique</option>
          <option value="manual">Manuelle séquentielle (E / Q · RB / LB)</option>
        </select></label>
      <label><input type="checkbox" name="music" /> Musique (Spotify · playlist Initial D)</label>
      <label>Volume musique <input type="range" name="musicVolume" min="0" max="100" step="5" /></label>
      <button type="button" name="next">Morceau suivant ⏭</button>
      <p class="hint">Échap pour reprendre</p>`;
    const f = (n: string) => this.el.querySelector(`[name=${n}]`) as HTMLInputElement & HTMLSelectElement;
    f('handling').value = s.handling;
    f('handling').onchange = () => {
      this.s.handling = f('handling').value as Settings['handling'];
      save('handling');
    };
    f('transmission').value = s.transmission;
    f('music').checked = s.music;
    f('musicVolume').value = String(s.musicVolume);
    const save = (key: keyof Settings) => {
      localStorage.setItem(KEY, JSON.stringify(this.s));
      this.onChange(this.s, key);
    };
    f('transmission').onchange = () => {
      this.s.transmission = f('transmission').value as Settings['transmission'];
      save('transmission');
    };
    f('music').onchange = () => {
      this.s.music = f('music').checked;
      save('music');
    };
    f('musicVolume').onchange = () => {
      this.s.musicVolume = Number(f('musicVolume').value);
      save('musicVolume');
    };
    f('next').onclick = onNextTrack;
    if (!musicAvailable) {
      for (const n of ['music', 'musicVolume', 'next']) f(n).disabled = true;
      const note = document.createElement('p');
      note.className = 'hint';
      note.textContent = 'Musique Spotify : uniquement en local sur le Mac (npm run dev).';
      this.el.insertBefore(note, this.el.querySelector('.hint'));
    }
  }

  toggle(): void {
    this.el.hidden = !this.el.hidden;
    (document.activeElement as HTMLElement | null)?.blur();
  }
}
