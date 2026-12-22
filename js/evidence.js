// Evidence model: filtering and file helpers, independent of the page layout.
import { buckets, tagGroups } from './content.js';
import { normalizeTag } from './studios.js';

// Clean presentation labels without changing the stored filenames or links.
export const stripFileExtension = (title = '') => title.trim()
  .replace(/\.(?:pdf|png|jpe?g|xlsx?|pptx?|docx?|svg|webp|gif|mp4|webm|html?|csv|tsv|json|geojson|tiff?|zip|mov|txt|ipynb)$/i, '');
export const displayTitle = title => stripFileExtension(title)
  .replace(/_+/g, ' ').trim().replace(/\p{L}/u, first => first.toUpperCase());
export const titleOf = item => displayTitle(item.title);
export const bucketStyle = bucket => `--bucket:var(--${bucket.toLowerCase()})`;
export const extensionOf = file => (file?.fileName || file?.fileUrl || '').split(/[?#]/)[0].match(/\.([a-z0-9]{1,6})$/i)?.[1].toLowerCase() || 'link';
export const isImage = file => ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(extensionOf(file));
export const previewFile = item => item.files.find(isImage) || item.files.find(file => extensionOf(file) === 'pdf') || item.files[0];
export const tagGridUrl = tag => `#/hub/grid?${new URLSearchParams({ include: tag })}`;

// Project grid: retain every attachment and its original index for direct links.
export function projectAttachments(items, tag) {
  return items.filter(item => item.tags.map(value => normalizeTag(value)).includes(normalizeTag(tag)))
    .flatMap(item => item.files.map((file, fileIndex) => ({ item, file, fileIndex, bucket: file.framework?.bucket || item.bucket })))
    .sort((a, b) => buckets.indexOf(a.bucket) - buckets.indexOf(b.bucket)
      || displayTitle(a.file.fileName).localeCompare(displayTitle(b.file.fileName), undefined, { numeric: true }));
}

// Inclusive tags use OR within a category and AND between categories.
// Exclusions always remove matching items. Graph and Grid share these semantics.
export function filterEvidence(items, filters) {
  const terms = filters.q.toLocaleLowerCase().split(/[\s_]+/).filter(Boolean);
  const studios = [...new Set(items.flatMap(item => item.tags.filter(tag => /^Studio \d{4}$/.test(tag))))];
  const projects = [...new Set(items.flatMap(item => item.tags.map(tag => normalizeTag(tag)).filter(tag => / – \d{4}$/.test(tag))))];
  const domains = [...new Set([...tagGroups['Knowledge domains'], ...items.map(item => item.knowledgeDomain).filter(Boolean)])];
  const knownCategories = [...Object.values(tagGroups).filter(tags => ![tagGroups.Studio, tagGroups['Project group'], tagGroups['Knowledge domains']].includes(tags)), domains, studios, projects, buckets];
  const otherTags = filters.include.filter(tag => !knownCategories.some(tags => tags.includes(tag)));
  const categories = [...knownCategories, ...otherTags.map(tag => [tag])].map(tags => filters.include.filter(tag => tags.includes(tag)));
  const results = items.filter(item => {
    const text = [item.title, item.description, item.source, ...item.tags, ...item.files.map(file => file.fileName)].join(' ').replace(/_+/g, ' ').toLocaleLowerCase();
    const tags = new Set([...item.tags, ...(item.buckets || [item.bucket]), ...item.files.flatMap(file => file.framework?.tags || [])].map(tag => normalizeTag(tag)));
    return (!filters.buckets.length || (item.buckets || [item.bucket]).some(bucket => filters.buckets.includes(bucket)))
      && terms.every(term => text.includes(term))
      && categories.every(category => !category.length || category.some(tag => tags.has(tag)))
      && filters.exclude.every(tag => !tags.has(tag));
  });
  return results.sort((a, b) => {
    if (filters.sort === 'bucket') return buckets.indexOf(a.bucket) - buckets.indexOf(b.bucket) || titleOf(a).localeCompare(titleOf(b));
    if (filters.sort === 'newest') return (b.date || '').localeCompare(a.date || '') || titleOf(a).localeCompare(titleOf(b));
    return titleOf(a).localeCompare(titleOf(b), undefined, { numeric: true });
  });
}

export function readFilters(params) {
  return {
    q: params.get('q') || '', sort: params.get('sort') || 'title',
    buckets: params.getAll('bucket').filter(bucket => buckets.includes(bucket) || bucket === 'none'),
    include: [...new Set(params.getAll('include').map(tag => normalizeTag(tag.trim())).filter(Boolean))],
    exclude: [...new Set(params.getAll('exclude').map(tag => normalizeTag(tag.trim())).filter(Boolean))],
  };
}
