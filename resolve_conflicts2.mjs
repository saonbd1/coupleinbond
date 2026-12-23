import { readFileSync, writeFileSync } from 'fs';

function resolveConflict(content) {
  const lines = content.split('\n');
  const result = [];
  let i = 0;
  
  while (i < lines.length) {
    if (lines[i].trim().startsWith('<<<<<<<')) {
      // Collect upstream lines
      const upstreamLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('=======')) {
        upstreamLines.push(lines[i]);
        i++;
      }
      // Skip =======
      i++;
      // Collect stashed lines
      const stashedLines = [];
      while (i < lines.length && !lines[i].trim().startsWith('>>>>>>>')) {
        stashedLines.push(lines[i]);
        i++;
      }
      // Skip >>>>>>>
      i++;
      
      // Use stashed (newer) content if it's non-empty, otherwise upstream
      // But also check: if upstream is a fragment (starts mid-object) and stashed is complete, use stashed
      const upstreamNonEmpty = upstreamLines.some(l => l.trim().length > 0);
      const stashedNonEmpty = stashedLines.some(l => l.trim().length > 0);
      
      if (stashedNonEmpty && upstreamNonEmpty) {
        // Heuristic: if upstream looks like it's a partial/fragment (e.g., starts with spaces+related/options and no id/title), use stashed
        const upstreamFirstLine = upstreamLines.find(l => l.trim().length > 0);
        const stashedFirstLine = stashedLines.find(l => l.trim().length > 0);
        // If upstream starts with a property (indented) and stashed starts with { or a property, stashed is likely the full entry
        if (stashedFirstLine && stashedFirstLine.trim().startsWith('{')) {
          // Stashed has a complete object, use it
          result.push(...stashedLines);
        } else if (upstreamFirstLine && upstreamFirstLine.trim().startsWith('{')) {
          // Upstream has a complete object, use it
          result.push(...upstreamLines);
        } else {
          // Both are fragments or both complete — prefer stashed (newer)
          result.push(...stashedLines);
        }
      } else if (stashedNonEmpty) {
        result.push(...stashedLines);
      } else {
        result.push(...upstreamLines);
      }
    } else {
      result.push(lines[i]);
      i++;
    }
  }
  
  return result.join('\n');
}

const files = [
  'public/poll-data.js',
  'scripts/cover-generator.mjs',
  'scripts/poll_history.json',
  'package.json',
  '.github/workflows/daily-polls.yml',
];

for (const file of files) {
  try {
    let content = readFileSync(file, 'utf8');
    if (!content.includes('<<<<<<<')) continue;
    const resolved = resolveConflict(content);
    writeFileSync(file, resolved);
    console.log(`Resolved: ${file}`);
  } catch (e) {
    console.log(`Skip: ${file} (${e.message})`);
  }
}
