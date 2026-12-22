"""Stable relationships survive sorting; legacy row-based imports still work."""
import importlib.util
import pathlib
import unittest
import json
import tempfile
import openpyxl

spec = importlib.util.spec_from_file_location('framework_import', pathlib.Path(__file__).parents[1] / 'scripts/import-framework.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class FrameworkLinksTest(unittest.TestCase):
    def test_domain_overview_owns_parent_names_and_checks_assignments(self):
        book = openpyxl.Workbook()
        sheet = book.active
        sheet.title = 'Knowledge domains'
        sheet['B5'], sheet['B6'], sheet['B7'] = 'Urban form', 'Housing', 'Public space'
        row = {'Title': 'A file', 'Knowledge subdomain': 'Housing', 'Knowledge domain': 'Old heading'}
        self.assertEqual(module.knowledge_taxonomy(book, [(3, row)]),
                         [{'name': 'Urban form', 'subdomains': ['Housing', 'Public space']}])
        self.assertEqual(row['Knowledge domain'], 'Urban form')
        sheet['B5'] = 'Urban Form and Housing'
        module.knowledge_taxonomy(book, [(3, row)])
        self.assertEqual(row['Knowledge domain'], 'Urban Form and Housing')
        row['Knowledge subdomain'] = 'Not in the overview'
        with self.assertRaisesRegex(ValueError, 'Unknown knowledge subdomain'):
            module.knowledge_taxonomy(book, [(3, row)])

    def test_stable_ids_and_three_types_survive_reordering(self):
        rows = [(3, {'Evidence ID': 'UEH-0009', 'Supports': 'UEH-0004', 'Evaluates': 'UEH-0004'}),
                (9, {'Evidence ID': 'UEH-0004', 'Informs': 'UEH-0009; UEH-0009'})]
        self.assertEqual(module.framework_links(rows, {3: 'website-b', 9: 'website-a'}), [
            {'source': 'website-b', 'target': 'website-a', 'type': 'supports'},
            {'source': 'website-b', 'target': 'website-a', 'type': 'evaluates'},
            {'source': 'website-a', 'target': 'website-b', 'type': 'informs'}])

    def test_invalid_and_duplicate_ids_are_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate Evidence ID'):
            module.framework_links([(3, {'Evidence ID': 'A'}), (4, {'Evidence ID': 'A'})], {3: 'a', 4: 'b'})
        with self.assertRaisesRegex(ValueError, 'Invalid relationship'):
            module.framework_links([(3, {'Evidence ID': 'A', 'Informs': 'UEH-9999'})], {3: 'a'})

    def test_legacy_row_references_still_work(self):
        rows = [(3, {'Supporting links': '4', 'Direct links': '4'}), (4, {})]
        self.assertEqual(module.framework_links(rows, {3: 'a', 4: 'b'}), [
            {'source': 'a', 'target': 'b', 'type': 'supports'},
            {'source': 'a', 'target': 'b', 'type': 'links-to'}])

    def test_exact_file_metadata_and_intra_group_links_survive_reordering(self):
        with tempfile.TemporaryDirectory() as directory:
            directory = pathlib.Path(directory)
            registry = directory / 'evidence.json'
            registry.write_text(json.dumps({'items': [{'id': 'group', 'title': 'Group', 'group': 'Group',
                'bucket': 'Research', 'tags': [], 'files': [
                    {'fileName': 'one.png', 'fileUrl': 'https://example.org/one.png'},
                    {'fileName': 'two.docx', 'fileUrl': 'https://example.org/two.docx'}]}]}))
            headers = ['Title', 'Item group name', 'Methods', 'Research', 'Analysis', 'Conclusion',
                       'Simulation', 'Strategy', 'Design', 'Evaluation'] + [''] * 45
            headers[10], headers[11], headers[12] = 'Vera', 'Image', 'Description'
            headers += ['Description/caption', 'Date', 'Source', 'Evidence ID', 'Informs', 'Supports', 'Evaluates']
            first, second = [None] * len(headers), [None] * len(headers)
            for row, title, identity, bucket, tag in [(first, 'one.png', 'UEH-A', 3, 11), (second, 'two.docx', 'UEH-B', 4, 12)]:
                row[0], row[1], row[10], row[bucket], row[tag], row[58] = title, 'Group', 1, 1, 1, identity
            first[59] = 'UEH-B'
            book = openpyxl.Workbook()
            sheet = book.active
            sheet.title = 'Studio 2026'
            sheet.append(['Framework'])
            sheet.append(headers)
            sheet.append(first)
            sheet.append(second)
            workbook = directory / 'framework.xlsx'
            original = module.DATA
            try:
                module.DATA = registry
                for rows in [(first, second), (second, first)]:
                    for number, row in enumerate(rows, 3):
                        for column, value in enumerate(row, 1):
                            sheet.cell(number, column).value = value
                    book.save(workbook)
                    module.refresh(workbook)
                    payload = json.loads(registry.read_text(encoding='utf-8'))
                    files = payload['items'][0]['files']
                    self.assertEqual([file['framework']['id'] for file in files], ['UEH-A', 'UEH-B'])
                    self.assertIn('Image', files[0]['framework']['tags'])
                    self.assertNotIn('Image', files[1]['framework']['tags'])
                    self.assertEqual(payload['links'], [])
                    self.assertEqual(payload['fileLinks'], [{'source': 'UEH-A', 'target': 'UEH-B', 'type': 'informs'}])
                sheet.cell(4, 1).value = 'Updated title for the same file'
                book.save(workbook)
                module.refresh(workbook)
                files = json.loads(registry.read_text(encoding='utf-8'))['items'][0]['files']
                self.assertEqual(files[0]['framework']['id'], 'UEH-A')
                self.assertEqual(files[0]['fileUrl'], 'https://example.org/one.png')
                saved = registry.read_bytes()
                sheet.cell(4, 1).value = 'unmatched-file.png'
                sheet.cell(4, 59).value = 'UEH-new'
                book.save(workbook)
                with self.assertRaisesRegex(ValueError, 'exact attachment mapping'):
                    module.refresh(workbook)
                self.assertEqual(registry.read_bytes(), saved, 'Failed imports must leave the public snapshot intact')
            finally:
                module.DATA = original

    def test_multiple_studio_sheets_own_years_projects_and_cross_sheet_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            directory = pathlib.Path(directory)
            registry = directory / 'evidence.json'
            registry.write_text(json.dumps({'items': [
                {'id': name, 'title': name, 'bucket': 'Research', 'tags': [],
                 'files': [{'fileName': name + '.png', 'fileUrl': 'https://example.org/' + name + '.png'}]}
                for name in ['first', 'second']]}))
            headers = ['Title', 'Item group name', 'Methods', 'Research', 'Analysis', 'Conclusion',
                       'Simulation', 'Strategy', 'Design', 'Evaluation'] + [''] * 56
            headers[39], headers[60], headers[62], headers[63], headers[64], headers[65] = 'Lara', 'Evidence ID', 'Informs', 'Supports', 'Evaluates', 'Project'
            book = openpyxl.Workbook()
            book.remove(book.active)
            for sheet_name, name, identity, project in [('Studio 2026', 'first', 'A', 'First project'), ('2027 Studio', 'second', 'B', 'Second project')]:
                sheet = book.create_sheet(sheet_name)
                sheet.append(['Framework'])
                sheet_headers = list(headers)
                if identity == 'B':
                    sheet_headers[39] = 'Alex'
                sheet.append(sheet_headers)
                row = [None] * 66
                row[0], row[1], row[3], row[39], row[60], row[65] = name + '.png', 'Same bubble', 1, 1, identity, project
                if identity == 'A':
                    row[62] = 'B'
                sheet.append(row)
            path = directory / 'years.xlsx'
            book.save(path)
            original = module.DATA
            try:
                module.DATA = registry
                module.refresh(path)
                payload = json.loads(registry.read_text(encoding='utf-8'))
                first, second = [item['files'][0]['framework'] for item in payload['items']]
                self.assertEqual((first['studioYear'], second['studioYear']), (2026, 2027))
                self.assertEqual(first['projects'], ['First project — 2026'])
                self.assertEqual(second['projects'], ['Second project — 2027'])
                self.assertEqual(first['authors'], ['Anonymous student 1'])
                self.assertEqual(second['authors'], ['Alex'])
                self.assertIn('Studio 2027', second['tags'])
                self.assertEqual(payload['fileLinks'], [{'source': 'A', 'target': 'B', 'type': 'informs'}])
            finally:
                module.DATA = original

    def test_review_table_generates_without_registry_and_uses_larger_groups(self):
        with tempfile.TemporaryDirectory() as directory:
            directory = pathlib.Path(directory)
            headers = ['Title', 'Item group name', 'Larger group name', *module.BUCKETS,
                       'Map', 'Vera', 'Description/caption', 'Evidence ID', 'Informs', 'Project',
                       'File name', 'File URL', 'Preview URL', 'Item ID']
            book = openpyxl.Workbook()
            sheet = book.active
            sheet.title = 'Studio 2026'
            sheet.append(['Name', None, None, 'Buckets [0/1]'] + [None] * 7 + ['Content type [0/1]', 'Author (sub-category) [0/1]'])
            sheet.merge_cells('D1:K1')
            sheet.append(headers)
            for identity, item, larger in [('A', 'Concept drawing', 'Final design'),
                                           ('B', 'Parking drawing', 'Final design'),
                                           ('C', 'Same item collection', ''), ('D', 'Same item collection', '')]:
                row = dict(zip(headers, [None] * len(headers)))
                row.update(Title=f'File {identity}', **{'Item group name': item, 'Larger group name': larger,
                           'Analysis': 1, 'Map': 1, 'Vera': 1, 'Evidence ID': identity,
                           'Informs': 'C' if identity == 'A' else None, 'Project': 'Example project',
                           'File name': f'{identity}.png', 'File URL': f'https://example.org/{identity}.png',
                           'Item ID': item.lower().replace(' ', '-')})
                sheet.append([row[header] for header in headers])
            path, output = directory / 'review.xlsx', directory / 'snapshot.json'
            book.save(path)
            original = module.DATA
            try:
                module.DATA = directory / 'registry-does-not-exist.json'
                module.refresh(path, output, standalone=True)
                payload = json.loads(output.read_text(encoding='utf-8'))
                entries = {file['framework']['id']: file for item in payload['items'] for file in item['files']}
                self.assertEqual(len(entries), 4)
                self.assertEqual(entries['A']['framework']['group'], 'Final design')
                self.assertEqual(entries['B']['framework']['group'], 'Final design')
                self.assertEqual(entries['C']['framework']['group'], '')
                self.assertEqual(entries['D']['framework']['group'], '')
                self.assertEqual(entries['A']['framework']['itemGroup'], 'Concept drawing')
                self.assertEqual(entries['A']['framework']['buckets'], ['Analysis'])
                self.assertEqual(entries['A']['framework']['authors'], ['Vera'])
                self.assertIn('Map', entries['A']['framework']['tags'])
                self.assertEqual(entries['A']['fileName'], 'A.png')
                self.assertEqual(payload['fileLinks'], [{'source': 'A', 'target': 'C', 'type': 'informs'}])
                # The proposal inserts a domain column and explicitly names its process grouping.
                sheet.cell(2, 3).value = 'Decision chain group'
                sheet.cell(2, 22).value = 'Knowledge domain'
                sheet.cell(3, 22).value = 'Health and Identity'
                book.save(path)
                module.refresh(path, output, standalone=True)
                files = {file['framework']['id']: file['framework'] for item in json.loads(output.read_text(encoding='utf-8'))['items'] for file in item['files']}
                self.assertEqual(files['A']['group'], 'Final design')
                self.assertEqual(files['A']['knowledgeDomain'], 'Health and Identity')
                self.assertEqual(files['B']['knowledgeDomain'], '')
            finally:
                module.DATA = original


if __name__ == '__main__':
    unittest.main()
