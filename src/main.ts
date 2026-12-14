import './styles.css';
import { App, type CloudDeps } from './ui/app';
import { LocalStore } from './store/localStore';
import { loadBase } from './engine/loader';
import { createNeon } from './auth/client';
import { NeonAuth } from './auth/auth';
import { NeonStore } from './store/neonStore';
import { neonSavesApi } from './store/neonApi';
import { neonProfileApi } from './settings/profileApi';
import { CHROME } from './ui/chrome';

function cloudDeps(): CloudDeps | null {
  const client = createNeon();
  if (!client) return null;
  const api = neonSavesApi(client);
  return {
    auth: new NeonAuth(client),
    makeStore: (id) => new NeonStore(id, api),
    profiles: neonProfileApi(client),
  };
}

async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  try {
    const content = await loadBase();
    await new App(root, content, new LocalStore(), cloudDeps()).boot();
  } catch (err) {
    console.error(err);
    root.textContent = CHROME.loadError;
  }
}

void main();
