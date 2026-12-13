import './styles.css';
import { App, type CloudDeps } from './ui/app';
import { LocalStore } from './store/localStore';
import { loadBase } from './engine/loader';
import { createSupabase } from './auth/client';
import { SupabaseAuth } from './auth/auth';
import { SupabaseStore } from './store/supabaseStore';
import { supabaseSavesApi } from './store/supabaseApi';
import { supabaseProfileApi } from './settings/profileApi';
import { CHROME } from './ui/chrome';

function cloudDeps(): CloudDeps | null {
  const client = createSupabase();
  if (!client) return null;
  const api = supabaseSavesApi(client);
  return {
    auth: new SupabaseAuth(client),
    makeStore: (id) => new SupabaseStore(id, api),
    profiles: supabaseProfileApi(client),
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
