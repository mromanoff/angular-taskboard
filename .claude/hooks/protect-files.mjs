// PreToolUse: stop Claude from hand-editing the lock file and build output.
import { relative } from 'node:path';

const { tool_input } = JSON.parse(await new Response(process.stdin).text());
const file = relative(process.env.CLAUDE_PROJECT_DIR, tool_input.file_path);

if (/^(package-lock\.json$|(dist|coverage|\.angular)\/)/.test(file)) {
  console.error(`${file} is generated. Change it by running npm or the build, not by hand.`);
  process.exit(2); // 2 blocks the edit and shows Claude the message
}
