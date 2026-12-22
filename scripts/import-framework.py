"""Refresh evidence metadata from a framework workbook without changing file URLs.

Usage: python scripts/import-framework.py "path/to/Framework Table.xlsx"
Requires openpyxl. The existing JSON snapshot is the published-file registry.
Review tables with Item ID, File name and File URL also support --standalone.
Larger group name owns graph membership; Item group name owns the catalogue label.
Informs, Supports and Evaluates contain stable target Evidence IDs. Older tables
with Supporting links and Direct links containing Excel row numbers also work.
"""
import argparse
from collections import defaultdict
from datetime import date, datetime
import json
from pathlib import Path
import re
import unicodedata

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'evidence.json'
ACTIVE_FRAMEWORK = ROOT / json.loads((ROOT / 'scripts/framework-source.json').read_text(encoding='utf-8'))['workbook']
FILE_BASE_URL = 'https://urban-evidence-hub-fhc-files.netlify.app/'
PROJECTS = {
    'Responsive Neighbourhood': {'Raneem', 'Anonymous student 1', 'Niels'},
    'Living Superblocks': {'Hilda', 'Tim', 'Daniel'},
    'Health Islands': {'Cas', 'Milana', 'Vera'},
}
BUCKETS = ['Methods', 'Research', 'Analysis', 'Conclusion', 'Simulation', 'Strategy', 'Design', 'Evaluation']
# Verified renamed attachments in the existing published collection.
FILE_ALIASES = {
    'Adaptive Street Transformation before render.png': 'Adaptive Street Transformation before render.jpg',
    'design_base_protection_cas.docx': 'pitch_individual_design_protection.pptx',
    'Individual Design Protection.pdf': 'pitch_individual_design_protection.pptx',
    'Waterfront current': 'Waterfront current.png',
    'Stakeholder diagram ecologial network.svg': 'Stakeholders ecological network.svg',
    'Stakeholder diagram health spine and islands.svg': 'Stakeholders health spine and islands.svg',
    'Stakeholder diagram WellWay.svg': 'Stakeholders WellWay.svg',
    'Events and volunteering.png': 'Events & volunteering.png',
    'Walk routines community faith.png': 'walk_community_faith.png',
    'Walk routines after school.png': 'walk_youth_after_school.png',
    'Marco Polopark impression.mp4': 'Marco Polopark impression.png',
}
# Framework group codes disambiguate files with identical names.
GROUP_ITEMS = {'D_ID_V': 'individual-design-vera-promotion', 'D_ID_C': 'individual-design-cas-protection'}


def text(value):
    if value is None or value == 0:
        return ''
    if isinstance(value, (date, datetime)):
        return value.isoformat()[:10]
    return str(value).strip()


def key(value):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', text(value)).encode('ascii', 'ignore').decode().lower())


def project_label(name, year):
    name = re.sub(r'^Group \d+:\s*', '', name)
    return f'{re.sub(r" — [0-9]{4}$", "", name)} — {year}'


def author_label(name):
    return 'Anonymous student 1' if name == 'Lara' else name


# Header labels and category spans survive inserted columns in the review table.
def header_sections(sheet, headers):
    spans = {merged.min_col: (merged.min_col - 1, merged.max_col) for merged in sheet.merged_cells.ranges if merged.min_row == merged.max_row == 1}
    tags, authors = [], []
    for cell in sheet[1]:
        label = text(cell.value)
        if '[0/1]' not in label or label.startswith('Buckets'):
            continue
        first, last = spans.get(cell.column, (cell.column - 1, cell.column))
        names = [name for name in headers[first:last] if name]
        tags.extend(names)
        if label.startswith('Author ('):
            authors.extend(names)
    if not tags:
        first = max((headers.index(name) for name in BUCKETS if name in headers), default=9) + 1
        last = headers.index('Description/caption') if 'Description/caption' in headers else len(headers)
        tags = [name for name in headers[first:last] if name]
    if not authors:
        shift = headers.index('Methods') - 2 if 'Methods' in headers else 0
        authors = [name for name in headers[38 + shift:47 + shift] if name]
    return tags, authors


# Studio sheet names own the year. Legacy single-sheet workbooks retain their 2026 identity.
def studio_rows(book):
    sheets = [sheet for sheet in book if re.fullmatch(r'(?:Studio\s+\d{4}|\d{4}\s+Studio)', sheet.title)] or [book.active]
    records, offset = [], 0
    for sheet in sheets:
        year = int(re.search(r'\d{4}', sheet.title)[0]) if re.search(r'\d{4}', sheet.title) else 2026
        values = list(sheet.values)
        headers = list(values[1])
        tags, authors = header_sections(sheet, headers)
        for number, values_row in enumerate(values[2:], 3):
            if not text(values_row[0]):
                continue
            row = dict(zip(headers, values_row))
            row.update(_sheet=sheet.title, _year=year, _row=number, _offset=offset, _headers=headers,
                       _tag_headers=tags, _author_headers=authors)
            records.append((offset + number, row))
        offset += sheet.max_row
    return records


def framework_links(rows, row_ids):
    """Resolve stable IDs before mapping file relationships to website records."""
    stable_rows = {}
    for number, row in rows:
        stable_id = text(row.get('Evidence ID'))
        if stable_id:
            if stable_id in stable_rows:
                raise ValueError(f'Duplicate Evidence ID: {stable_id}')
            stable_rows[stable_id] = number
    links, seen, invalid = [], set(), []
    for number, row in rows:
        modern = 'Evidence ID' in row
        columns = [('Informs', 'informs'), ('Supports', 'supports'), ('Evaluates', 'evaluates')] if modern else [('Supporting links', 'supports'), ('Direct links', 'links-to')]
        for column, kind in columns:
            targets = [part.strip() for part in text(row.get(column)).split(';') if part.strip()] if modern else re.findall(r'\d+', text(row.get(column)))
            for target in targets:
                target_row = stable_rows.get(target) if modern else int(target) + row.get('_offset', 0)
                if target_row not in row_ids:
                    invalid.append({'row': number, 'column': column, 'target': target})
                    continue
                edge = (row_ids[number], row_ids[target_row], kind)
                if edge[0] != edge[1] and edge not in seen:
                    links.append(dict(zip(['source', 'target', 'type'], edge)))
                    seen.add(edge)
    if invalid:
        raise ValueError(f'Invalid relationship references: {invalid}')
    return links


def knowledge_taxonomy(book, records):
    """The overview owns domain membership; studio rows assign files to its subdomains."""
    if not any('Knowledge subdomain' in row for _, row in records):
        return []
    if 'Knowledge domains' not in book.sheetnames:
        raise ValueError('Knowledge subdomains require the Knowledge domains overview sheet.')
    sheet = book['Knowledge domains']
    domains, parents = [], {}
    for column in range(2, sheet.max_column + 1):
        name = text(sheet.cell(5, column).value)
        if not name:
            continue
        subdomains = [text(sheet.cell(row, column).value) for row in range(6, sheet.max_row + 1)
                      if text(sheet.cell(row, column).value)]
        if not subdomains or any(subdomain in parents for subdomain in subdomains):
            raise ValueError(f'Empty or duplicate subdomains in {name}.')
        parents.update({subdomain: name for subdomain in subdomains})
        domains.append({'name': name, 'subdomains': subdomains})
    for _, row in records:
        subdomain = text(row.get('Knowledge subdomain'))
        if subdomain and subdomain not in parents:
            raise ValueError(f'Unknown knowledge subdomain: {subdomain}')
        if not subdomain and text(row.get('Knowledge domain')):
            raise ValueError(f'Missing knowledge subdomain for {row["Title"]}.')
        row['Knowledge domain'] = parents.get(subdomain, '')
    return domains


def refresh(workbook, output=None, previews=None, standalone=False):
    # 1. Read the current published files and the workbook without modifying it.
    previous = {'items': []} if standalone else json.loads(DATA.read_text(encoding='utf-8'))
    items = previous if isinstance(previous, list) else previous['items']
    for item in items:
        for file in item['files']:
            if file.get('fileUrl', '').startswith('evidence-files/'):
                file['fileUrl'] = FILE_BASE_URL + file['fileUrl']
    book = openpyxl.load_workbook(workbook, data_only=True)
    records = studio_rows(book)
    taxonomy = knowledge_taxonomy(book, records)
    headers = records[0][1]['_headers'] if records else list(book.active.values)[1]
    # Review tables include exact file locations and catalogue IDs, so they can build from scratch.
    registry = {item['id']: item for item in items}
    for _, row in records:
        url = text(row.get('File URL'))
        if standalone and not url:
            raise ValueError(f'Missing File URL for {text(row.get("Evidence ID"))}')
        if not url:
            continue
        if not re.match(r'^https?://', url):
            raise ValueError(f'Invalid File URL for {text(row.get("Evidence ID"))}')
        item_id, identity = text(row.get('Item ID')), text(row.get('Evidence ID'))
        if not item_id or not identity:
            raise ValueError('File URL rows require Item ID and Evidence ID.')
        item_name = text(row.get('Item group name')) or text(row['Title'])
        if item_id not in registry:
            registry[item_id] = {'id': item_id, 'title': item_name, 'group': item_name, 'bucket': 'Research',
                                 'tags': [], 'description': '', 'date': '', 'source': '', 'files': []}
            items.append(registry[item_id])
        item = registry[item_id]
        item['title'] = item['group'] = item_name
        file = next((file for file in item['files'] if file.get('framework', {}).get('id') == identity), None)
        if file is None:
            file = {'framework': {'id': identity}}
            item['files'].append(file)
        file.update(title=text(row['Title']), fileName=text(row.get('File name')) or text(row['Title']), fileUrl=url)
        if text(row.get('Preview URL')):
            file['previewUrl'] = text(row['Preview URL'])
            item.setdefault('thumbnail', file['previewUrl'])
    by_name, by_group = defaultdict(set), defaultdict(set)
    by_id = {item['id']: item for item in items}
    by_evidence_id = {identity: item['id'] for item in items for identity in item.get('frameworkEvidenceIds', [])}
    by_evidence_id.update({file['framework']['id']: item['id'] for item in items for file in item['files']
                           if file.get('framework', {}).get('id')})
    for item in items:
        by_group[key(item.get('group') or item['title'])].add(item['id'])
        by_name[key(item['title'])].add(item['id'])
        for file in item['files']:
            by_name[key(file.get('fileName') or file.get('title'))].add(item['id'])

    # 2. Resolve rows to published evidence. Ambiguities remain metadata-only.
    rows_by_id, row_ids, unresolved = defaultdict(list), {}, []
    for number, row in records:
        row_headers = row['_headers']
        tags = [author_label(header) for header in row['_tag_headers'] if row.get(header) == 1]
        row['_authors'] = {author_label(header) for header in row['_author_headers']} | set().union(*PROJECTS.values())
        group_column = next((name for name in ['Decision chain group', 'Larger group name'] if name in row), 'Item group name')
        row['_graph_group'] = text(row.get(group_column))
        project_names = [name.strip() for name in text(row.get('Project')).split(';') if name.strip()]
        if not project_names:
            project_names = [name for name, authors in PROJECTS.items() if authors.intersection(tags)]
        group_number = re.search(r'(?:^|_)G([123])(?:_|$)', text(row.get('Item group name')))
        if not project_names and group_number:
            project_names = [list(PROJECTS)[int(group_number[1]) - 1]]
        project_tags = [project_label(name, row['_year']) for name in project_names]
        row['_projects'] = project_tags
        tags += project_tags + [f'Studio {row["_year"]}']
        tags += [text(row.get(field)) for field in ['Knowledge domain', 'Knowledge subdomain'] if text(row.get(field))]
        title = text(row['Title'])
        fixed_id = text(row.get('Evidence ID'))
        candidates = {by_evidence_id[fixed_id]} if fixed_id in by_evidence_id else by_name[key(FILE_ALIASES.get(title, title))]
        group_id = GROUP_ITEMS.get(text(row.get('Item group name')))
        if len(candidates) != 1 and group_id in by_id:
            candidates = {group_id}
        elif len(candidates) > 1 and not row.get('Item group name'):
            ungrouped = {id for id in candidates if not by_id[id].get('group')}
            candidates = ungrouped or candidates
        group_matches = by_group[key(row.get('Item group name'))] if row.get('Item group name') else set()
        if len(candidates) != 1 and group_matches:
            candidates = candidates.intersection(group_matches) or group_matches
        if len(candidates) > 1 and project_tags:
            candidates = {id for id in candidates if set(project_tags).intersection(
                project_label(tag, row['_year']) for tag in by_id[id]['tags'] if tag.startswith('Group ') or re.search(r' — \d{4}$', tag))}
        if len(candidates) == 1:
            id = next(iter(candidates))
        else:
            group_key = key(row.get('Item group name') or row['Title'])
            id = f'framework-{group_key}-{key(" ".join(project_tags))}'
            if id not in by_id:
                buckets = [name for name in BUCKETS if row.get(name) == 1]
                by_id[id] = {'id': id, 'title': text(row.get('Item group name')) or text(row['Title']),
                    'bucket': buckets[0] if buckets else 'Research', 'tags': [], 'description': '',
                    'date': '', 'source': '', 'files': [], 'group': text(row.get('Item group name'))}
                items.append(by_id[id])
            unresolved.append({'row': number, 'title': text(row['Title']), 'reason': 'No unique published-file match'})
        row_ids[number] = id
        rows_by_id[id].append((number, row, tags))

    # 3. Apply updated metadata to each evidence group, retaining published files.
    for item in items:
        matched = rows_by_id.get(item['id'], [])
        if not matched:
            continue
        item['frameworkRows'] = [number for number, _, _ in matched]
        item['frameworkEvidenceIds'] = [text(row['Evidence ID']) for _, row, _ in matched if row.get('Evidence ID')]
        item['tags'] = list(dict.fromkeys(tag for _, _, tags in matched for tag in tags))
        for field, column in [('description', 'Description/caption'), ('date', 'Date'), ('source', 'Source')]:
            recorded = list(dict.fromkeys(text(row.get(column)) for _, row, _ in matched if text(row.get(column))))
            item[field] = '\n'.join(recorded) if recorded else item.get(field, '')
        bucket_names = BUCKETS
        marked = [bucket for bucket in bucket_names if any(row.get(bucket) == 1 for _, row, _ in matched)]
        if marked:
            item['bucket'] = marked[0]
            item['buckets'] = marked
        # Keep a usable source URL for metadata-only records when provided.
        if not item['files'] and re.match(r'^https?://', item.get('source', '')):
            item['files'] = [{'title': item['title'], 'fileName': item['title'], 'fileUrl': item['source']}]

    # 4. Preserve exact file identity/metadata alongside the grouped catalogue.
    # Preview excerpts are optional and read once from the completed prototype.
    preview_nodes = {}
    if previews:
        content = Path(previews).read_text(encoding='utf-8').strip()
        if content.startswith('window.HEALTH_ISLANDS_DATA = '):
            content = content.removeprefix('window.HEALTH_ISLANDS_DATA = ').removesuffix(';')
        preview_nodes = {node['id']: node for node in json.loads(content)['nodes']}
    file_ids, mapping_errors = {}, []
    for item in items:
        used = set()
        for number, row, tags in rows_by_id.get(item['id'], []):
            stable_id = text(row.get('Evidence ID'))
            if not stable_id:
                continue
            preview_node = preview_nodes.get(stable_id, {})
            names = {key(FILE_ALIASES.get(text(row['Title']), text(row['Title']))),
                     key(preview_node.get('preview', {}).get('filename')),
                     key(text(row.get('Source')).replace('\\', '/').split('/')[-1])} - {''}
            candidates = [index for index, file in enumerate(item['files'])
                          if index not in used and key(file.get('fileName')) in names]
            previous_match = [index for index, file in enumerate(item['files'])
                              if index not in used and file.get('framework', {}).get('id') == stable_id]
            if previous_match:
                candidates = previous_match
            if not candidates or len({item['files'][index]['fileUrl'] for index in candidates}) > 1:
                mapping_errors.append({'id': stable_id, 'title': row['Title'], 'item': item['id']})
                continue
            # Verified aliases can share an identical published file; retain each row.
            index = candidates[0]
            used.add(index)
            file = item['files'][index]
            marked = [bucket for bucket in BUCKETS if row.get(bucket) == 1]
            preview = preview_node.get('preview') or file.get('framework', {}).get('preview', {})
            file['framework'] = {
                'id': stable_id, 'row': row['_row'], 'studioYear': row['_year'], 'studioSheet': row['_sheet'],
                'title': text(row['Title']), 'group': row['_graph_group'],
                'itemGroup': text(row.get('Item group name')),
                **({'knowledgeDomain': text(row.get('Knowledge domain'))} if 'Knowledge domain' in row else {}),
                **({'knowledgeSubdomain': text(row.get('Knowledge subdomain'))} if 'Knowledge subdomain' in row else {}),
                'bucket': marked[0] if marked else item['bucket'], 'buckets': marked,
                'authors': [tag for tag in tags if tag in row['_authors']],
                'projects': row['_projects'],
                'tags': list(dict.fromkeys(marked + tags)),
                'description': text(row.get('Description/caption')), 'date': text(row.get('Date')), 'source': text(row.get('Source')),
                'preview': {name: value for name, value in preview.items() if name not in ['url', 'fileUrl', 'filename']},
            }
            file_ids[number] = stable_id
    if mapping_errors:
        raise ValueError(f'Files need exact attachment mapping: {mapping_errors}')
    if 'Evidence ID' in headers and len(file_ids) != len(row_ids):
        raise ValueError('Every framework file requires a fixed Evidence ID.')

    # 5. Keep file relationships intact; catalogue links aggregate the same rows.
    rows = [(number, row) for item_rows in rows_by_id.values() for number, row, _ in item_rows]
    links = framework_links(rows, row_ids)
    file_links = framework_links(rows, file_ids) if file_ids else []

    # 6. Validate before replacing the public snapshot; --output supports review.
    payload = {'source': Path(workbook).name, 'rowCount': len(row_ids), 'items': items, 'links': links, 'fileLinks': file_links}
    if taxonomy:
        payload['knowledgeDomains'] = taxonomy
    output = Path(output or DATA)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    unpublished = [{'item': item['id'], 'file': file['fileName']} for item in items for file in item['files'] if file.get('available') is False]
    report = {'source': Path(workbook).name, 'frameworkRows': len(row_ids), 'evidenceItems': len(items),
        'links': len(links), 'fileLinks': len(file_links), 'mappedFiles': len(file_ids), 'unresolvedFiles': unresolved, 'unpublishedFiles': unpublished}
    report_path = output.with_name('import-report.json')
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(f'Imported {len(row_ids)} rows into {len(items)} catalogue records; {len(file_links)} file relationships.')
    print(f'{len(unresolved)} rows need published-file matching. See {report_path}.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook', type=Path, nargs='?', default=ACTIVE_FRAMEWORK)
    parser.add_argument('--output', type=Path, help='Review snapshot before replacing data/evidence.json')
    parser.add_argument('--previews', type=Path, help='Optional completed prototype snapshot for text/table excerpts')
    parser.add_argument('--standalone', action='store_true', help='Build only from the table, using its Item ID, File name, File URL and optional Preview URL columns')
    args = parser.parse_args()
    refresh(args.workbook, args.output, args.previews, args.standalone)
