// PostToolUse: run Prettier on the source file Claude just changed.
import { spawnSync } from 'node:child_process';

const { tool_input } = JSON.parse(await new Response(process.stdin).text());

if (/\.(ts|html|scss)$/.test(tool_input.file_path)) {
  const { status, stderr } = spawnSync(
    'npx',
    ['--no-install', 'prettier', '--write', tool_input.file_path],
    { cwd: process.env.CLAUDE_PROJECT_DIR, encoding: 'utf8' },
  );
  if (status !== 0) {
    console.error(`Prettier failed: ${stderr}`);
    process.exit(2); // The edit stays; Claude sees the error and can fix it
  }
}
