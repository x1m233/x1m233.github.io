/**
 * 剧本构建入口：npm run story:build
 * 读取 story/game.config.json 与 story/*.story，编译输出到 src/generated/story.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileStory } from './compiler';
import type { GameConfig } from '../shared/types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const storyDir = path.join(root, 'story');
const configPath = path.join(storyDir, 'game.config.json');
const outPath = path.join(root, 'src', 'generated', 'story.json');

function main(): void {
  if (!fs.existsSync(configPath)) {
    throw new Error(`找不到 ${configPath}`);
  }
  let config: GameConfig;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8')) as GameConfig;
  } catch (e) {
    throw new Error(`game.config.json 不是合法的 JSON：${(e as Error).message}`);
  }

  const files = fs
    .readdirSync(storyDir)
    .filter((f) => f.endsWith('.story'))
    .sort()
    .map((name) => ({ name, content: fs.readFileSync(path.join(storyDir, name), 'utf8') }));

  if (files.length === 0) throw new Error('story/ 下没有 .story 文件');

  const compiled = compileStory(files, config);

  // 素材存在性检查（只警告，不阻塞构建，方便先写剧情后补素材）
  const warnings: string[] = [];
  const srcs = new Set<string>();
  if (config.titleImage) srcs.add(config.titleImage);
  if (config.titleImageLandscape) srcs.add(config.titleImageLandscape);
  for (const ch of Object.values(config.characters)) {
    Object.values(ch.expressions ?? {}).forEach((s) => srcs.add(s));
  }
  Object.values(config.backgrounds ?? {}).forEach((b) => {
    srcs.add(b.src);
    if (b.landscapeSrc) srcs.add(b.landscapeSrc);
  });
  Object.values(config.bgm ?? {}).forEach((b) => srcs.add(b.src));
  Object.values(config.sfx ?? {}).forEach((s) => srcs.add(s.src));
  Object.values(config.cgs ?? {}).forEach((c) => {
    srcs.add(c.src);
    if (c.landscapeSrc) srcs.add(c.landscapeSrc);
  });
  for (const post of Object.values(config.phonePosts ?? {})) {
    if (post.image) srcs.add(post.image);
    for (const m of post.messages ?? []) {
      if (m.video) srcs.add(m.video);
    }
  }
  for (const src of srcs) {
    if (!src.startsWith('/')) continue;
    const file = path.join(root, 'public', decodeURI(src.slice(1)));
    if (!fs.existsSync(file)) warnings.push(`素材不存在：${src}`);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(compiled, null, 2) + '\n', 'utf8');

  const kb = (Buffer.byteLength(JSON.stringify(compiled)) / 1024).toFixed(1);
  console.log(
    `✓ 剧本编译完成：${files.length} 个文件，${compiled.code.length} 条指令，` +
      `${Object.keys(compiled.labels).length} 个标签，${kb} KB → src/generated/story.json`,
  );
  for (const w of warnings) console.warn(`  ! ${w}`);
}

try {
  main();
} catch (e) {
  console.error('✗ 剧本编译失败：');
  console.error((e as Error).message);
  process.exit(1);
}
