// Studio labels and legacy aliases stay shared by filters, cards and evidence tags.
export const projectLabel = (name, year) => `${name.replace(/^Group \d+:\s*/, '').replace(/ [—–] \d{4}$/, '')} – ${year}`;
export const authorLabel = name => name === 'Lara' ? 'Anonymous student 1' : name;
export const normalizeTag = (tag, year = 2026) => /^Group \d+:\s*/.test(tag) ? projectLabel(tag, year) : authorLabel(tag).replace(/ — (\d{4})$/, ' – $1');
export const studentName = name => name.startsWith('Anonymous student ') ? name : name.split(' ')[0];
export const comparePeople = (a, b) => Number(/^Anonymous student/i.test(a)) - Number(/^Anonymous student/i.test(b)) || a.localeCompare(b, undefined, { numeric: true });

// Old saved snapshots remain usable while newly imported files carry their sheet year.
export function prepareEvidence(items) {
  for (const item of items) {
    for (const file of item.files) {
      const entry = file.framework;
      if (!entry) continue;
      entry.studioYear ??= 2026;
      entry.studioSheet ??= `Studio ${entry.studioYear}`;
      entry.projects = entry.projects.map(tag => normalizeTag(tag, entry.studioYear));
      entry.authors = entry.authors.map(authorLabel);
      for (const field of ['title', 'description']) if (entry[field]) entry[field] = entry[field].replace(/\bLara\b/gi, 'Anonymous student 1');
      entry.tags = [...new Set([...entry.tags.map(tag => normalizeTag(tag, entry.studioYear)), `Studio ${entry.studioYear}`])];
      entry.tags = [...new Set([...entry.tags, entry.knowledgeDomain, entry.knowledgeSubdomain].filter(Boolean))];
      if (entry.preview?.text) entry.preview.text = entry.preview.text.replace(/\bLara\b/g, 'Anonymous student 1');
    }
    const years = [...new Set(item.files.flatMap(file => file.framework ? [file.framework.studioYear] : []))];
    item.tags = [...new Set([...item.tags.map(tag => normalizeTag(tag, years[0] || 2026)), ...years.map(year => `Studio ${year}`)])];
    for (const field of ['title', 'description']) if (item[field]) item[field] = item[field].replace(/\bLara\b/gi, 'Anonymous student 1');
  }
  return items;
}
