import type { HubConfig } from '../types/hub';

const STORAGE_KEY = 'agent_hub_config_v1';

export function loadHubConfig(): HubConfig | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HubConfig>;
    if (!parsed.owner || !parsed.coreRepo || !parsed.pat) return null;
    return {
      owner: parsed.owner.trim(),
      coreRepo: parsed.coreRepo.trim(),
      pagesRepo: (parsed.pagesRepo || 'agent-hub-pages').trim(),
      pat: parsed.pat.trim(),
    };
  } catch {
    return null;
  }
}

export function saveHubConfig(config: HubConfig): void {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      owner: config.owner.trim(),
      coreRepo: config.coreRepo.trim(),
      pagesRepo: (config.pagesRepo || 'agent-hub-pages').trim(),
      pat: config.pat.trim(),
    }),
  );
}

export function clearHubConfig(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}
