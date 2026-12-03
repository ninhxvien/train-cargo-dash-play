/**
 * Portal-ready Platform SDK abstraction (Local / Poki / CrazyGames).
 * Keeps gameplay 100% decoupled from raw portal SDKs and iframe-safe.
 */
const STORAGE_PREFIX = 'train_cargo_dash_v1_';

class PlatformSDK {
  constructor() {
    this.portal = 'local';
    this.ready = false;
  }

  async init() {
    if (this.ready) return;
    if (typeof window !== 'undefined') {
      if (window.PokiSDK) {
        this.portal = 'poki';
        try { await window.PokiSDK.init(); } catch {}
      } else if (window.CrazyGames?.SDK) {
        this.portal = 'crazygames';
        try { await window.CrazyGames.SDK.init(); } catch {}
      }
    }
    this.ready = true;
  }

  gameplayStart() {
    try {
      if (this.portal === 'poki') window.PokiSDK.gameplayStart();
      else if (this.portal === 'crazygames') window.CrazyGames.SDK.game.gameplayStart();
    } catch {}
  }

  gameplayStop() {
    try {
      if (this.portal === 'poki') window.PokiSDK.gameplayStop();
      else if (this.portal === 'crazygames') window.CrazyGames.SDK.game.gameplayStop();
    } catch {}
  }

  happyMoment() {
    try {
      if (this.portal === 'poki') window.PokiSDK.happyTime(0.6);
      else if (this.portal === 'crazygames') window.CrazyGames.SDK.game.happytime();
    } catch {}
  }

  async showRewardedAd(onPause, onResume) {
    onPause?.();
    let rewarded = true;
    try {
      if (this.portal === 'poki') {
        rewarded = await window.PokiSDK.rewardedBreak();
      } else if (this.portal === 'crazygames') {
        await new Promise((resolve) => {
          window.CrazyGames.SDK.ad.requestAd('rewarded', {
            adFinished: () => { rewarded = true; resolve(); },
            adError: () => { rewarded = false; resolve(); }
          });
        });
      } else {
        // Local offline mode: instant simulated reward
        await new Promise(r => setTimeout(r, 150));
        rewarded = true;
      }
    } catch {
      rewarded = false;
    } finally {
      onResume?.();
    }
    return rewarded;
  }

  async showInterstitial(onPause, onResume) {
    if (this.portal === 'local') return;
    onPause?.();
    try {
      if (this.portal === 'poki') await window.PokiSDK.commercialBreak();
      else if (this.portal === 'crazygames') {
        await new Promise((resolve) => {
          window.CrazyGames.SDK.ad.requestAd('midgame', { adFinished: resolve, adError: resolve });
        });
      }
    } catch {} finally {
      onResume?.();
    }
  }

  loadData(key, fallback = null) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  saveData(key, value) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  removeData(key) {
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {}
  }
}

export const platform = new PlatformSDK();
