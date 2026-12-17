"""Inspect the actual dist, not another invocation of the renderer. No network."""

import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urljoin, urlsplit


class Document(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tree = ET.Element('document')
        self.stack = [self.tree]
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        element = ET.SubElement(self.stack[-1], tag, dict(attrs))
        if tag not in 'area base br col embed hr img input link meta param source track wbr'.split():
            self.stack.append(element)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        parent = self.stack[-1]
        if len(parent):
            parent[-1].tail = (parent[-1].tail or '') + data
        else:
            parent.text = (parent.text or '') + data


def visible(element):
    if (element.tag in ('script', 'style', 'template', 'noscript') or
            'hidden' in element.attrib or element.get('aria-hidden') == 'true' or element.get('id') == 'root'):
        return
    yield element.text or ''
    for child in element:
        yield from visible(child)
        yield child.tail or ''


def normalize(text):
    return ' '.join(text.split())


def text(element):
    return normalize(''.join(visible(element)))


def one(items, label):
    assert len(items) == 1, f'{label}: expected one, found {len(items)}'
    return items[0]


contract = json.load(sys.stdin)
origin = contract['origin']
pages = {p['path']: p for p in contract['pages']}
publisher = contract['identity']['publisher']
dist = Path('dist').resolve(strict=True)
files = {f for f in dist.rglob('*') if f.is_file()}
assert {f for f in files if f.suffix == '.html'} == {dist / path[1:] / 'index.html' for path in pages}
assert not any(f.suffix in ('.py', '.tsx', '.safetensors', '.pt') or
               f.name in ('production-baseline.json', 'examples.json', 'teacher.json', '.env') or
               {'tests', 'docs', '.git', '.e5-lab'} & set(f.relative_to(dist).parts) for f in files)

docs = {}
ids = {}
for path in pages:
    source = (dist / path[1:] / 'index.html').read_text(encoding='utf8')
    assert not re.search(r'\b(?:TODO|FIXME|TBD|lorem ipsum|example\.com)\b|\{\{[^{}]+\}\}', source, re.I), path
    docs[path] = Document(source).tree
    anchors = [node.get('id') for node in docs[path].iter() if 'id' in node.attrib]
    ids[path] = set(anchors)
    assert len(anchors) == len(ids[path]), f'{path} duplicate IDs'


def target(base, href, asset=False):
    assert href and href.strip(), f'{base}: empty link'
    url = urlsplit(urljoin(origin + base, href))
    if asset and url.scheme == 'data':
        return
    if url.hostname != urlsplit(origin).hostname:
        assert not asset and url.scheme in ('https', 'mailto') and not (url.hostname or '').endswith('.vercel.app'), href
        return
    assert f'{url.scheme}://{url.netloc}' == origin, href
    path = unquote(url.path)
    if not asset and path in pages:
        if url.fragment:
            assert unquote(url.fragment) in ids[path], f'{base}: missing anchor {href}'
        if url.query:
            params = parse_qsl(url.query, keep_blank_values=True)
            assert path == '/' and len(params) == 1 and params[0][0] == 'mode' and params[0][1] in (
                'pretrain', 'finetune', 'inference', 'full'), href
        return url.geturl()
    file = (dist / path[1:]).resolve()
    assert file in files and file.suffix != '.html' and file.stat().st_size, f'{base}: missing asset or unpublished URL {href}'


def check_graph(head, canonical, lang):
    block = one(head.findall('script[@type="application/ld+json"]'), 'JSON-LD')
    graph = json.loads(block.text)['@graph']
    by_id = {node['@id']: node for node in graph}
    assert len(graph) == len(by_id), 'duplicate graph ID'
    for node in graph:
        for prop in ('publisher', 'isPartOf', 'mainEntity', 'about'):
            values = node.get(prop, [])
            for ref in values if isinstance(values, list) else [values]:
                if isinstance(ref, dict) and set(ref) == {'@id'} and ref['@id'].startswith(origin + '/'):
                    assert ref['@id'] in by_id, f'unresolved graph reference: {ref}'
    org = by_id[publisher['id']]
    assert 'Organization' in org['@type'] and org['name'] == publisher['name'] and org['url'] == publisher['url']
    assert any('WebSite' in node['@type'] for node in graph)
    assert any(node.get('url') == canonical and node.get('inLanguage') == lang and
               any(t in node['@type'] for t in ('WebApplication', 'LearningResource', 'WebPage')) for node in graph)
    assert any(node.get('publisher') in ({'@id': publisher['id']}, publisher['id']) for node in graph)
    return len(graph)


titles, descriptions = set(), set()
for path, page in pages.items():
    tree = docs[path]
    head = tree.find('html/head')
    body = tree.find('html/body')
    canonical = origin + path
    assert tree.find('html').get('lang') == page['lang'], path
    assert head.find('base') is None
    expected = os.environ.get('GEO_EXPECT_BUILD')
    if expected:
        assert expected in ('local', 'preview', 'hosted'), expected
        directives = [m.get('content') for m in head.findall('meta[@name="robots"]')]
        assert directives == ([] if expected == 'hosted' else ['noindex']), (path, expected, directives)
    title = text(one(head.findall('title'), 'title'))
    assert title and title not in titles, path
    titles.add(title)
    assert one(head.findall('link[@rel="canonical"]'), 'canonical').get('href') == canonical
    for alt in head.findall('link[@hreflang]'):
        assert alt.get('hreflang') in ('en', 'x-default') and alt.get('href') == canonical

    def meta(name):
        item = one([m for m in head.iter('meta') if name in (m.get('name'), m.get('property'))], name)
        value = item.get('content', '').strip()
        assert value, f'{path} empty {name}'
        return value

    description = meta('description')
    assert description not in descriptions and description == page['description'], path
    descriptions.add(description)
    assert meta('og:url') == canonical and meta('og:locale').startswith('en')
    assert meta('twitter:card') == 'summary_large_image'
    for key in ('og:title', 'og:description', 'og:type', 'og:site_name', 'og:image:alt'):
        meta(key)
    assert int(meta('og:image:width')) > 0 and int(meta('og:image:height')) > 0
    for key in ('og:image', 'twitter:image'):
        image = meta(key)
        assert image.startswith(origin + '/social/')
        target(path, image, asset=True)
    nodes = check_graph(head, canonical, page['lang'])
    one(body.findall('.//main'), 'main')
    assert body.find('.//nav') is not None, path
    h1 = one(body.findall('.//h1'), 'H1')
    assert text(h1) == page['h1'] and next(e for e in body.iter() if re.fullmatch('h[1-6]', e.tag)) is h1
    copy = text(body)
    assert copy.count(normalize(page['summary'])) == 1 and publisher['name'] in copy, path
    assert page['sections'] and page['sources'], path
    headings = {text(h) for h in body.iter('h2')}
    for section in page['sections']:
        assert section['id'] in ids[path] and section['heading'] in headings, section['id']
        # Compare prose, allowing the renderer to insert wrappers and whitespace.
        prose = text(Document(section['html']).tree)
        assert prose and re.sub(r'\s+', '', prose) in re.sub(r'\s+', '', copy), section['id']
    links = {target(path, a.get('href')) for a in body.iter('a')}
    hrefs = {urljoin(canonical, a.get('href')) for a in body.iter('a')}
    assert {urljoin(canonical, item['url']) for item in page['sources']} <= hrefs
    if path == '/':
        assert {'root', 'content'} <= ids[path] and origin + '/#content' in links
        assert {origin + slug for slug in pages if slug != '/'} <= links
        example = json.loads(Path('examples.json').read_text(encoding='utf8'))['pretrain'][0]
        assert any(example['passage'][1].rstrip('.') in text(e) for e in body.findall('.//*[@lang="es"]'))
        assert all(term in copy for term in ('384', 'multilingual-e5-small', example['query'][1]))
    else:
        assert 'root' not in ids[path] and origin + '/' in links
        assert tree.find('.//script[@src]') is None and not tree.findall('.//script[@type="module"]')
        if path == '/methodology/':
            assert {origin + slug for slug in pages if slug != path} <= links
        else:
            modes = {'/training/': ('pretrain', 'finetune'), '/inference/': ('inference',), '/full-training/': ('full',)}
            assert any(f'{origin}/?mode={mode}#content' in links for mode in modes[path]), path
    assert head.find('link[@rel="stylesheet"]') is not None or head.find('style') is not None, path
    for el in tree.iter():
        if 'src' in el.attrib:
            target(path, el.get('src'), asset=True)
        if el.tag == 'link' and el.get('rel') not in ('alternate', 'canonical'):
            target(path, el.get('href'), asset=True)
    print(f'{path} {len(page["sections"])} sections, {len(hrefs)} link targets, {nodes} graph nodes')

for css in dist.rglob('*.css'):
    for url in re.findall(r'''url\(\s*['"]?([^'"\s)]+)''', css.read_text(encoding='utf8')):
        if not url.startswith('#'):
            target('/' + css.relative_to(dist).as_posix(), url, asset=True)

robots = (dist / 'robots.txt').read_text(encoding='utf8')
assert re.search(r'^User-agent:\s*\*\s*$', robots, re.I | re.M) and '<html' not in robots.lower()
assert re.findall(r'^Sitemap:\s*(\S+)', robots, re.I | re.M) == [origin + '/sitemap.xml']
ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
sitemap = ET.parse(dist / 'sitemap.xml').getroot()
assert sitemap.tag == ns + 'urlset'
assert sorted(loc.text for loc in sitemap.findall(f'{ns}url/{ns}loc')) == sorted(origin + path for path in pages)
llms = dist / 'llms.txt'
if llms.exists():
    listing = llms.read_text(encoding='utf8')
    assert listing.strip() and '<html' not in listing.lower()
    for link in re.findall(r'\]\(([^)]+)\)', listing):
        target('/llms.txt', link)
