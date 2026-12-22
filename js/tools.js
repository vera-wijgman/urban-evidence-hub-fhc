import { projectTools, projects } from './content.js';

// Tools share one catalogue across the Tools page and their originating project.
// Hosted applications load in an iframe only after a visitor chooses a tool.
const contributed = [
  { id: 'health-island-planner', evidenceTitle: 'Health island planner', url: 'tools/health-island-planner/index.html', orientation: 'landscape', description: 'Explore locations and interventions for a health island in Kanaleneiland.' },
  { id: 'daily-routine-simulator', evidenceTitle: 'Daily routine simulator', url: 'tools/daily-routine-simulator/index.html', orientation: 'landscape', description: 'Explore walking and cycling routines and how everyday destinations connect.' },
  { id: 'intervention-prioritizer', evidenceTitle: 'Intervention prioritizer tool', url: 'tools/intervention-prioritizer/index.html', orientation: 'landscape', description: 'Compare possible intervention locations using the project’s spatial indicators.' },
  { id: 'wellway', evidenceTitle: 'WellWay health interface app', orientation: 'portrait', viewport: { width: 457, height: 916 }, description: 'Explore WellWay’s health insights, routes, activities and opportunities to meet.' },
  { id: 'health-simulation', evidenceTitle: 'Health simulation tool final', title: 'Health simulation tool', orientation: 'landscape', notebook: true,
    description: 'Explore the relationship between green space, streets, third places and health through the Health Islands simulation notebook.' },
];
export function toolCatalogue(entries) {
  const internal = Object.entries(projectTools).flatMap(([projectId, tools]) => tools.map(tool => ({ ...tool,
    project: projects.find(project => project.id === projectId), orientation: 'landscape',
    tags: ['Simulation', projectId === 'responsive-neighbourhood' ? 'Responsive Neighbourhood – 2026' : projectId] })));
  const external = contributed.flatMap(tool => {
    const entry = entries.find(entry => entry.title === tool.evidenceTitle);
    if (!entry) return [];
    return [{ ...tool, title: tool.title || entry.title, url: tool.url || entry.file.fileUrl,
      project: projects.find(project => entry.projects.includes(project.tag)),
      image: entry.file.previewUrl || entry.item.thumbnail, tags: [entry.knowledgeDomain, entry.bucket].filter(Boolean), evidenceId: entry.id }];
  });
  return [...internal, ...external].map(tool => ({ ...tool, image: tool.image || tool.project?.image,
    tags: [...new Set([...tool.tags, tool.project?.tag].filter(Boolean))] }));
}

export function youtubeEmbed(id) {
  return /^[\w-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0` : '';
}
