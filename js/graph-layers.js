import graphModel from './graph-model.js';

// Small topics retain their exact files, nested within the workbook's decision-chain groups.
export function itemUnits(cluster) {
  const units = new Map();
  for (const entry of cluster.members) {
    const key = entry.itemGroup ? `item:${cluster.key}:${entry.itemGroup}` : entry.id;
    if (!units.has(key)) units.set(key, { key, kind: 'item', id: entry.id,
      title: entry.itemGroup || entry.title, members: [], cluster, radius: 12 });
    units.get(key).members.push(entry);
  }
  return [...units.values()];
}

// The importer resolves this hierarchy from the workbook's Knowledge domains tab.
export function knowledgeLayer(nodes) {
  const domains = new Map();
  const subdomains = new Map();
  const edges = [];
  for (const node of nodes) {
    for (const name of new Set(node.members.map(entry => entry.knowledgeDomain).filter(Boolean))) {
      if (!domains.has(name)) domains.set(name, { key: `domain:${name}`, kind: 'domain', name,
        bucket: 'Knowledge domain', members: [], topics: [], radius: 110 });
      const domain = domains.get(name);
      const members = node.members.filter(entry => entry.knowledgeDomain === name);
      domain.members.push(...members);
      for (const topic of new Set(members.map(entry => entry.knowledgeSubdomain || ''))) {
        let parent = domain;
        if (topic) {
          const key = `subdomain:${name}:${topic}`;
          if (!subdomains.has(key)) {
            const subdomain = { key, kind: 'subdomain', name: topic, title: topic,
              bucket: 'Knowledge domain', parent: domain, members: [], topics: [], radius: 86 };
            subdomains.set(key, subdomain);
            domain.topics.push(subdomain);
            edges.push({ sourceGroup: domain, targetGroup: subdomain });
          }
          parent = subdomains.get(key);
          parent.members.push(...members.filter(entry => entry.knowledgeSubdomain === topic));
        }
        parent.topics.push(node);
        edges.push({ sourceGroup: parent, targetGroup: node });
      }
    }
  }
  return { domains: [...domains.values(), ...subdomains.values()], edges };
}

// Domain focus is one hop. Decision focus follows the selected direct/full-chain scope.
export function layerHighlight(focus, nodes, arrows, domainEdges, layers, wholeChain) {
  if (!focus) return null;
  const groups = new Set();
  const items = new Set();
  const domains = new Set();
  const decisions = new Set();
  const knowledge = new Set();
  if (focus.kind === 'domain' || focus.kind === 'subdomain') {
    domains.add(focus.key);
    for (const edge of domainEdges) if ((edge.sourceGroup === focus || edge.targetGroup === focus)
      && edge.sourceGroup.visible && edge.targetGroup.visible) {
      knowledge.add(edge);
      const other = edge.sourceGroup === focus ? edge.targetGroup : edge.sourceGroup;
      if (other.kind === 'item') {
        items.add(other.key);
        groups.add(other.cluster.key);
      } else domains.add(other.key);
    }
  } else {
    const parent = focus.cluster || focus;
    const trace = wholeChain ? graphModel.decisionChain : graphModel.directConnections;
    const chain = layers.decision ? trace(arrows, parent.key) : { groups: new Set([parent.key]), arrows: new Set() };
    chain.groups.forEach(key => groups.add(key));
    chain.arrows.forEach(arrow => decisions.add(arrow));
    if (focus.kind === 'item' && !layers.decision) items.add(focus.key);
    else nodes.filter(node => groups.has(node.cluster.key)).forEach(node => items.add(node.key));
    if (layers.knowledge) for (const edge of domainEdges) {
      if (focus.kind === 'item' ? edge.targetGroup === focus : edge.targetGroup.cluster === parent) {
        knowledge.add(edge);
        domains.add(edge.sourceGroup.key);
        const parent = edge.sourceGroup.parent;
        if (parent) {
          domains.add(parent.key);
          domainEdges.filter(link => link.sourceGroup === parent && link.targetGroup === edge.sourceGroup).forEach(link => knowledge.add(link));
        }
      }
    }
  }
  return { groups, items, domains, decisions, knowledge };
}
