import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Підставляє назву історії з story.json в <title> під час збірки (у коді її немає). */
function storyTitle(storyId: string): Plugin {
  return {
    name: 'story-title',
    transformIndexHtml(html) {
      const file = join(__dirname, 'content', 'stories', storyId, 'story.json');
      const { title } = JSON.parse(readFileSync(file, 'utf8')) as { title: string };
      return html.replace(
        '%STORY_TITLE%',
        title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`),
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [storyTitle(env.VITE_STORY_ID ?? 'obitel')],
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
