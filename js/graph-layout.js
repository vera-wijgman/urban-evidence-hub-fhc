import graphModel from './graph-model.js';

const padding = 20;
const gap = 80;
function bounds(groups) {
  const left = Math.min(...groups.map(group => group.x - group.radius));
  const top = Math.min(...groups.map(group => group.y - group.radius));
  return { x: left, y: top, width: Math.max(...groups.map(group => group.x + group.radius)) - left,
    height: Math.max(...groups.map(group => group.y + group.radius)) - top };
}

// Reuse the established circle/arrow layout, considering only the visible project groups.
// Invisible bounds pack separate project clouds without drawing boards or labels.
export function layoutProjects(clusters, arrows, aspect, preferredProjects = [], membersByGroup = null) {
  const visible = clusters.filter(group => group.visible);
  if (!visible.length) return [];
  const projects = new Map();
  for (const group of visible) {
    const names = group.members[0].projects;
    const name = names.find(name => preferredProjects.includes(name)) || names[0] || `Studio ${group.members[0].studioYear || 2026}`;
    if (!projects.has(name)) projects.set(name, []);
    projects.get(name).push(group);
  }
  const regions = [];
  for (const [name, groups] of projects) {
    const keys = new Set(groups.map(group => group.key));
    const edges = arrows.filter(arrow => keys.has(arrow.source) && keys.has(arrow.target));
    const membersOf = group => membersByGroup?.get(group.key) || group.members;
    const model = graphModel.buildGraph({ nodes: groups.flatMap(membersOf),
      itemGroups: groups.some(group => Object.hasOwn(group.members[0], 'knowledgeDomain')),
      links: edges.map(arrow => ({ source: membersOf(arrow.sourceGroup)[0].id, target: membersOf(arrow.targetGroup)[0].id, type: arrow.type })) });
    let box = bounds(model.clusters);
    // Rotation preserves every circle and arrow clearance while fitting the available rectangle.
    if (Math.max(box.height / aspect, box.width) < Math.max(box.width / aspect, box.height)) {
      model.clusters.forEach(group => {
        const previousX = group.x;
        group.x = -group.y;
        group.y = previousX;
      });
      box = bounds(model.clusters);
    }
    const positions = new Map(model.clusters.map(group => [group.key, group]));
    groups.forEach(group => {
      const position = positions.get(group.key);
      group.x = position.x - box.x + padding;
      group.y = position.y - box.y + padding;
      if (membersByGroup) {
        group.radius = position.radius;
        group.orbit = position.orbit;
      }
    });
    regions.push({ name, groups, width: box.width + padding * 2, height: box.height + padding * 2 });
  }
  return packRegions(regions, aspect).map(({ region, x, y }) => {
    region.groups.forEach(group => {
      group.x += x;
      group.y += y;
    });
    return { name: region.name, x, y, width: region.width, height: region.height };
  });
}

// Pack project or domain clouds into the available rectangle without drawing boards.
export function packRegions(regions, aspect) {
  if (!regions.length) return [];
  const totalArea = regions.reduce((sum, region) => sum + region.width * region.height, 0);
  const widest = Math.max(...regions.map(region => region.width));
  const candidates = [widest, Math.sqrt(totalArea * aspect), regions.reduce((sum, region) => sum + region.width + gap, 0)];
  let best;
  for (const width of candidates) {
    let x = 0;
    let y = 0;
    let rowHeight = 0;
    let usedWidth = 0;
    const positions = [];
    for (const region of [...regions].sort((a, b) => b.height - a.height || a.name.localeCompare(b.name))) {
      if (x && x + region.width > width) {
        x = 0;
        y += rowHeight + gap;
        rowHeight = 0;
      }
      positions.push({ region, x, y });
      usedWidth = Math.max(usedWidth, x + region.width);
      rowHeight = Math.max(rowHeight, region.height);
      x += region.width + gap;
    }
    const score = Math.max(usedWidth / aspect, y + rowHeight);
    if (!best || score < best.score) best = { positions, score };
  }
  return best.positions;
}
