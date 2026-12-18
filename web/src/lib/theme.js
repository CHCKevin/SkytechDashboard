import { getContext, setContext } from 'svelte';
import { writable, readable } from 'svelte/store';
import room from '../art/office.png';
import employee from '../art/employee.png';

const key = Symbol('office');
export const useOffice = () => getContext(key) ?? readable(false);
export const officeStatus = { working: '已填報', idle: '尚未填報', resting: '有請假紀錄' };

export function createTheme() {
  const office = writable(false);
  setContext(key, office);
  let storageKey;
  let revision = 0;
  async function switchTo(next, remember = true) {
    const current = ++revision;
    if (next && typeof Image.prototype.decode === 'function') {
      await Promise.all([room, employee].map(src => {
        const img = new Image();
        img.src = src;
        return img.decode();
      }));
    }
    if (current !== revision) return;
    office.set(next);
    if (remember && storageKey) {
      try { localStorage.setItem(storageKey, next ? 'office' : 'guild'); }
      catch { /* This session still supports switching. */ }
    }
  }
  function restore(id) {
    if (id == null) return;
    storageKey = 'dashboard-theme-' + id;
    if (revision) return;
    let saved;
    try { saved = localStorage.getItem(storageKey); } catch { return; }
    if (saved === 'office') return switchTo(true, false);
  }
  return { office, switchTo, restore };
}
