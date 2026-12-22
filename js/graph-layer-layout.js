import { layoutProjects, packRegions } from './graph-layout.js';

// All distances are in graph coordinates; the view scales the finished layout to fit.
const gap = 18;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function bounds(nodes) {
  const x = Math.min(...nodes.map(node => node.x - node.radius));
  const y = Math.min(...nodes.map(node => node.y - node.radius));
  return { x, y, width: Math.max(...nodes.map(node => node.x + node.radius)) - x,
    height: Math.max(...nodes.map(node => node.y + node.radius)) - y };
}
function ring(anchor, members, orbit) {
  members.forEach((node, index) => {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / members.length;
    node.layoutAnchor = anchor;
    node.offsetX = Math.cos(angle) * orbit;
    node.offsetY = Math.sin(angle) * orbit;
    node.x = anchor.x + node.offsetX;
    node.y = anchor.y + node.offsetY;
  });
}

// The geometric median minimizes total straight-line distance to a hub's topics.
// A small offset avoids landing exactly on a topic, where its derivative is undefined.
function median(nodes) {
  let x = nodes.reduce((sum, node) => sum + node.x, 0) / nodes.length + .01;
  let y = nodes.reduce((sum, node) => sum + node.y, 0) / nodes.length + .01;
  for (let step = 0; step < 32; step++) {
    let total = 0;
    let nextX = 0;
    let nextY = 0;
    for (const node of nodes) {
      const weight = 1 / Math.max(.1, Math.hypot(x - node.x, y - node.y));
      nextX += node.x * weight;
      nextY += node.y * weight;
      total += weight;
    }
    x = nextX / total;
    y = nextY / total;
  }
  return { x, y };
}

// Choose nearby free space, minimizing line length while respecting bubble/ring clearance.
function placeHub(hub, targets, obstacles) {
  const center = median(targets);
  const box = bounds([...targets, ...obstacles]);
  let best;
  for (let index = 0; index < 1400; index++) {
    const radius = Math.sqrt(index) * 32;
    const candidate = { x: center.x + Math.cos(index * goldenAngle) * radius,
      y: center.y + Math.sin(index * goldenAngle) * radius };
    if (obstacles.some(node => distance(candidate, node) < hub.radius + node.radius + gap)) continue;
    const excess = Math.max(0, box.x - candidate.x + hub.radius, candidate.x + hub.radius - box.x - box.width)
      + Math.max(0, box.y - candidate.y + hub.radius, candidate.y + hub.radius - box.y - box.height);
    const score = targets.reduce((sum, node) => sum + distance(candidate, node), 0) / targets.length + excess * .15;
    if (!best || score < best.score) best = { ...candidate, score };
  }
  // The unbounded fallback guarantees a free location even for unusually large future studios.
  if (!best) {
    best = { x: box.x + box.width + hub.radius + gap, y: center.y };
  }
  hub.x = best.x;
  hub.y = best.y;
}

// A compact circle packing is sufficient for topic rings: no live physics or new dependency.
function packCircles(nodes) {
  const placed = [];
  for (const node of [...nodes].sort((a, b) => b.radius - a.radius || a.key.localeCompare(b.key))) {
    if (!placed.length) { node.x = 0; node.y = 0; placed.push(node); continue; }
    let best;
    for (const other of placed) for (let step = 0; step < 36; step++) {
      const angle = step * Math.PI * 2 / 36;
      const radius = node.radius + other.radius + gap;
      const candidate = { x: other.x + Math.cos(angle) * radius, y: other.y + Math.sin(angle) * radius, radius: node.radius };
      if (placed.some(item => distance(candidate, item) + .01 < candidate.radius + item.radius + gap)) continue;
      const box = bounds([...placed, candidate]);
      const score = Math.max(box.width, box.height) + (box.width + box.height) * .1;
      if (!best || score < best.score) best = { ...candidate, score };
    }
    Object.assign(node, best || { x: bounds(placed).x + bounds(placed).width + node.radius + gap, y: 0 });
    placed.push(node);
  }
}

// Recalculate every visible ring and hub whenever layers, filters or viewport change.
export function layoutLayers(clusters, nodes, domains, arrows, layers, aspect, preferredProjects = []) {
  const shown = nodes.filter(node => node.visible);
  if (!shown.length) return;
  if (layers.decision) {
    const members = new Map(clusters.map(group => [group.key, shown.filter(node => node.cluster === group).flatMap(node => node.members)]));
    layoutProjects(clusters, arrows, aspect, preferredProjects, members);
    clusters.filter(group => group.visible).forEach(group => ring(group, shown.filter(node => node.cluster === group), group.orbit));
    if (layers.knowledge) {
      const hubs = domains.filter(domain => domain.visible).sort((a, b) => (a.kind === 'domain') - (b.kind === 'domain') || a.key.localeCompare(b.key));
      const placed = clusters.filter(group => group.visible);
      for (const hub of hubs) {
        placeHub(hub, hub.topics.filter(topic => topic.visible), placed);
        placed.push(hub);
      }
      // Revisit hubs after all positions exist, shortening their connections without collisions.
      for (const hub of hubs) placeHub(hub, hub.topics.filter(topic => topic.visible), placed.filter(other => other !== hub));
    }
  } else if (layers.knowledge) {
    const assigned = new Set();
    const regions = [];
    for (const domain of domains.filter(domain => domain.kind === 'domain' && domain.visible)) {
      const children = domain.topics.filter(topic => topic.visible && topic.kind !== 'item');
      // Legacy layer snapshots can link items straight to a domain.
      const anchors = children.length ? children : [domain];
      const rings = anchors.map(anchor => {
        const topics = anchor.topics.filter(topic => topic.visible && topic.kind === 'item' && !assigned.has(topic));
        topics.forEach(topic => assigned.add(topic));
        const orbit = Math.max(anchor.radius + 25, topics.length * 30 / (2 * Math.PI));
        return { key: anchor.key, anchor, topics, orbit, radius: orbit + 16 };
      });
      packCircles(rings);
      const parts = [];
      for (const item of rings) {
        Object.assign(item.anchor, { x: item.x, y: item.y });
        ring(item.anchor, item.topics, item.orbit);
        parts.push(item.anchor, ...item.topics);
      }
      if (children.length) {
        placeHub(domain, children, rings);
        parts.push(domain);
      }
      const box = bounds(parts);
      parts.forEach(part => { part.x -= box.x; part.y -= box.y; });
      regions.push({ name: domain.key, parts, width: box.width, height: box.height });
    }
    const unassigned = shown.filter(node => !assigned.has(node));
    if (unassigned.length) {
      packCircles(unassigned);
      const box = bounds(unassigned);
      unassigned.forEach(node => { node.x -= box.x; node.y -= box.y; node.layoutAnchor = null; });
      regions.push({ name: 'Unassigned', parts: unassigned, width: box.width, height: box.height });
    }
    for (const { region, x, y } of packRegions(regions, aspect)) region.parts.forEach(part => { part.x += x; part.y += y; });
  } else {
    // Both layers off: keep the evidence in a compact, predictable grid.
    const columns = Math.ceil(Math.sqrt(shown.length * aspect));
    shown.forEach((node, index) => { node.x = index % columns * 42; node.y = Math.floor(index / columns) * 42; node.layoutAnchor = null; });
  }
  // Refresh offsets after packing whole clouds so dragging remains attached to the right hub.
  shown.forEach(node => {
    if (!node.layoutAnchor) return;
    node.offsetX = node.x - node.layoutAnchor.x;
    node.offsetY = node.y - node.layoutAnchor.y;
  });
}
