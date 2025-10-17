export function parseSubtasksFromText(text) {
  // attempt JSON first
  try {
    const j = JSON.parse(text);
    if (Array.isArray(j)) return j.map(String);
    if (j?.subtasks && Array.isArray(j.subtasks)) return j.subtasks.map(String);
  } catch (e) {
    // not JSON - ignore
  }

  // otherwise split by new lines and clean bullets/numbering
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const subtasks = [];
  for (let line of lines) {
    // remove leading numbering or bullet
    line = line.replace(/^[\-\*\u2022]\s*/, "").replace(/^\d+[\.\)]\s*/, "");
    if (line) subtasks.push(line);
  }
  // if nothing parsed, return whole text as one subtask
  return subtasks.length ? subtasks : [text.trim()];
}
