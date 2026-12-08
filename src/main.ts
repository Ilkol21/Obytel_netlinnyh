import './styles.css';
import { App } from './ui/app';
import { LocalStore } from './store/localStore';
import { loadBase } from './engine/loader';

async function main(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  try {
    const content = await loadBase();
    await new App(root, content, new LocalStore()).boot();
  } catch (err) {
    console.error(err);
    root.textContent = 'Не вдалося завантажити гру. Оновіть сторінку.';
  }
}

void main();
