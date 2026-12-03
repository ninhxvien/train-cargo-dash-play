import { adapt } from './model.mjs';

export class LevelStore {
  constructor(baseUrl = './data/levels/') {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
    this.manifest = null;
    this.rawById = new Map();
    this.adaptedById = new Map();
    this.metaById = new Map();
    this.loadedChunks = new Set();
    this.pendingChunks = new Map();
  }

  async init(onProgress) {
    if (this.manifest) return this.manifest;
    onProgress?.(0.15, 'Loading rail network…');
    const res = await fetch(this.baseUrl + 'manifest.json');
    if (!res.ok) throw new Error('Failed to load level manifest');
    this.manifest = await res.json();
    for (const r of this.manifest.records) this.metaById.set(r.id, r);
    onProgress?.(0.55, 'Loading first rail sector…');
    await this.loadChunk(0);
    onProgress?.(1.0, 'Ready to roll!');
    return this.manifest;
  }

  async loadChunk(idx) {
    if (this.loadedChunks.has(idx)) return;
    if (this.pendingChunks.has(idx)) return this.pendingChunks.get(idx);
    const info = this.manifest.chunks[idx];
    if (!info) throw new Error('Invalid chunk index ' + idx);
    const p = fetch(this.baseUrl + info.file)
      .then(r => { if (!r.ok) throw new Error('Failed to load ' + info.file); return r.json(); })
      .then(data => {
        for (const lvl of data.levels) this.rawById.set(+lvl.id, lvl);
        this.loadedChunks.add(idx);
        this.pendingChunks.delete(idx);
      });
    this.pendingChunks.set(idx, p);
    return p;
  }

  getRegularCohort() {
    return this.manifest.cohorts.find(c => c.name === this.manifest.defaultRegular) || this.manifest.cohorts[0];
  }

  getLoopCohort() {
    return this.manifest.cohorts.find(c => c.name === this.manifest.defaultLoop) || this.manifest.cohorts.find(c => c.role === 'loop');
  }

  /** Resolve a player campaign level number (1..350 regular, 351+ seamless loop). */
  resolveCampaignLevel(levelNum) {
    const reg = this.getRegularCohort();
    const loop = this.getLoopCohort();
    const n = Math.max(1, Math.floor(levelNum));
    if (n <= reg.ids.length) {
      const id = reg.ids[n - 1];
      return { levelNum: n, id, cohort: reg.name, slot: n, isLoop: false, meta: this.metaById.get(id) };
    }
    const loopIds = loop?.ids?.length ? loop.ids : reg.ids;
    const loopIdx = (n - reg.ids.length - 1) % loopIds.length;
    const id = loopIds[loopIdx];
    return { levelNum: n, id, cohort: loop?.name || reg.name, slot: loopIdx + 1, isLoop: true, meta: this.metaById.get(id) };
  }

  resolveByCohort(cohortName, slot) {
    const c = this.manifest.cohorts.find(x => x.name === cohortName);
    if (!c) return null;
    const s = Math.max(1, Math.min(c.ids.length, Math.floor(slot)));
    const id = c.ids[s - 1];
    return { levelNum: s, id, cohort: c.name, slot: s, isLoop: c.role === 'loop', meta: this.metaById.get(id) };
  }

  resolveById(id) {
    const meta = this.metaById.get(+id);
    if (!meta) return null;
    return { levelNum: null, id: +id, cohort: null, slot: null, isLoop: false, meta };
  }

  async getRuntimeLevel(id) {
    id = +id;
    if (this.adaptedById.has(id)) return this.adaptedById.get(id);
    const chunkIdx = this.manifest.chunkOf[String(id)];
    if (chunkIdx === undefined) throw new Error('Unknown level asset #' + id);
    await this.loadChunk(chunkIdx);
    const raw = this.rawById.get(id);
    const adapted = adapt(raw, this.manifest.kinds);
    this.adaptedById.set(id, adapted);
    // Preload next chunk quietly in background
    if (chunkIdx + 1 < this.manifest.chunks.length && !this.loadedChunks.has(chunkIdx + 1)) {
      this.loadChunk(chunkIdx + 1).catch(() => {});
    }
    return adapted;
  }

  browse(cohortName = 'all', query = '') {
    const q = query.trim().toLowerCase();
    let entries;
    if (cohortName === 'all') {
      entries = this.manifest.records.map(r => ({ id: r.id, cohort: null, slot: null, meta: r }));
    } else {
      const c = this.manifest.cohorts.find(x => x.name === cohortName);
      entries = c ? c.ids.map((id, i) => ({ id, cohort: c.name, slot: i + 1, meta: this.metaById.get(id) })) : [];
    }
    if (!q) return entries;
    return entries.filter(e => {
      const m = e.meta;
      if (!m) return false;
      const hay = `${e.slot || ''} lv${e.slot || ''} level ${e.slot || ''} ${m.id} ${m.name} ${m.difficulty} ${m.features.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }
}
