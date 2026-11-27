import type { Car } from './sim/car';

const $ = (id: string) => document.getElementById(id)!;

export class Hud {
  private spd = $('spd');
  private rpm = $('rpm').firstElementChild as HTMLElement;
  private gear = $('gear');
  private drift = $('drift');
  private track = $('track');
  private trackTimer = 0;

  showTrack(name: string, artist: string): void {
    this.track.innerHTML = '';
    const t = document.createElement('div');
    t.textContent = `♪ ${name}`;
    const a = document.createElement('small');
    a.textContent = artist;
    this.track.append(t, a);
    this.track.classList.add('show');
    clearTimeout(this.trackTimer);
    this.trackTimer = window.setTimeout(() => this.track.classList.remove('show'), 6000);
  }

  update(car: Car): void {
    this.spd.textContent = String(Math.round(car.speed * 3.6));
    this.rpm.style.width = `${(car.rpm / car.p.redline) * 100}%`;
    this.rpm.style.background = car.rpm > car.p.upshiftRpm - 300 ? '#ff3030' : '#ff8844';
    this.gear.textContent = `${car.transmission === 'auto' ? 'AT' : 'MT'}  ${car.reverse ? 'R' : car.gear}`;
    const deg = Math.abs(car.driftAngle) * 57.3;
    this.drift.textContent = deg > 12 && car.speed > 6 ? `DRIFT ${Math.round(deg)}°` : '';
  }
}
