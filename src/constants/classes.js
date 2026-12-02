export const CLASS_OPTIONS = ['8A', '8B', '8C', '9A', '9B', '9C', '10A', '10B', '10C'];

/**
 * Merge standard school classes (8A-10C) with any additional custom classes from records.
 */
export function mergeClassOptions(...extraLists) {
  const seen = new Set(CLASS_OPTIONS);
  const extras = [];

  for (const list of extraLists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      const value = String(raw || '').trim().toUpperCase();
      if (value && !seen.has(value)) {
        seen.add(value);
        extras.push(value);
      }
    }
  }

  extras.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return [...CLASS_OPTIONS, ...extras];
}
