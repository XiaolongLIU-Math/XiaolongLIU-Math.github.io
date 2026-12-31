#!/usr/bin/env python3
"""Build the static GitHub Pages site locally or via the original workflow."""
import argparse
import hashlib
import filecmp
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

sys.dont_write_bytecode = True
if sys.version_info < (3, 11):
    sys.exit("Use Python 3.11 or newer to read content/*.toml.")
from catalog import (ROOT, ASSETS, esc, fill, href, notes, paper_list, read,
                     render_math, resources, source, talk_list)

DEFAULT_URL = 'https://xiaolongliu-math.github.io'
PAGES = {
    '': ('Xiaolong Liu (刘晓龙) | Algebraic Geometry · AMSS',
         'Xiaolong Liu (刘晓龙), Ph.D. student in mathematics at AMSS, Chinese Academy of Sciences. Research in algebraic geometry, moduli spaces and Donaldson–Thomas theory.'),
    'notes': ('Notes & writings', 'Mathematical notes and writings by Xiaolong Liu.'),
    'links': ('Mathematical links', 'Mathematical resources, conference listings and personal links collected by Xiaolong Liu.'),
    'experts': ('Links for experts', 'Personal pages of researchers in algebraic geometry and related fields.'),
    'tools': ('Tools', 'Mathematical tools for Fano varieties, complete intersections and finite groups.'),
    'friends': ('Friends', 'Personal pages of friends of Xiaolong Liu.'),
    'credits': ('Colophon', 'Sources for the paintings, calligraphy, seal and typography on Xiaolong Liu’s website.'),
}


def metadata(base):
    person = json.loads((ROOT / 'content/profile.json').read_text('utf-8'))
    person.update({'@id': base + '/#person', 'url': base + '/', 'image': base + '/assets/xiaolong-liu.jpg'})
    profile = {'@type': 'ProfilePage', '@id': base + '/#webpage', 'name': PAGES[''][0],
               'url': base + '/', 'inLanguage': 'en', 'mainEntity': {'@id': person['@id']}}
    graph = [profile, person]
    for item in read('papers')['paper']:
        if not item.get('arxiv'):
            continue
        arxiv = item['arxiv']
        url = 'https://arxiv.org/abs/' + arxiv
        authors = [{'@id': person['@id']} if name == person['name'] else {'@type': 'Person', 'name': name}
                   for name in item['authors']]
        article = {'@type': 'ScholarlyArticle', '@id': url, 'url': url,
                   'name': item['title'].replace('$', '').replace(r'\(', '').replace(r'\)', ''),
                   'author': authors, 'identifier': 'arXiv:' + arxiv,
                   'datePublished': str(item['year']), 'abstract': item['abstract'].strip()}
        if item.get('pages'):
            article['pagination'] = str(item['pages']) + ' pages'
        graph.append(article)
    data = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False)
    return '<script type="application/ld+json">' + data.replace('</', r'<\/') + '</script>'


def navigation(page, root):
    selected = {'tools': 'links', 'experts': 'links', 'friends': 'links'}.get(page, page or 'about')
    links = []
    for label in ('About', 'Research', 'Talks', 'Notes', 'Links'):
        slug = label.lower()
        path = root + ('#' + slug if slug in ('about', 'research', 'talks') else slug + '/')
        mark = ''
        if slug == selected:
            mark = ' aria-current="page"' if page == selected else ' aria-current="location"'
        links.append(f'<a href="{path}" data-section="{slug}"{mark}>{label}</a>')
    return '\n'.join(links)


def render(page, base, revision):
    front = page == ''
    path = Path('credits.html') if page == 'credits' else Path(page) / 'index.html'
    root = '../' if path.parent != Path('.') else ''
    route = path.as_posix().removesuffix('index.html')
    title, desc = PAGES[page]
    if not front:
        title += ' | Xiaolong Liu'
    slots = {}
    extras = []
    if front:
        slots.update(papers=paper_list(), talks=talk_list())
        extras.append(metadata(base))
    elif page == 'notes':
        slots.update(notes=notes(), writings=href(read('notes')['writings']))
    elif page in ('links', 'experts', 'tools', 'friends'):
        slots.update(resources=resources(page))
    content = fill((ROOT / path).read_text('utf-8'), root=root, **slots)
    if '<!--formula-' in content:
        extras += [f'<link rel="stylesheet" href="{root}assets/math/katex.min.css">']
    html = fill(
        source('layout.html'), page='home' if front else 'interior ' + page,
        title=esc(title), type='profile' if front else 'website', description=esc(desc), root=root,
        home='#main' if front else root or './', site=esc(base), url=esc(base + '/' + route),
        nav=navigation(page, './' if page == 'credits' else root), content=content, extras='\n'.join(extras), revision=revision,
        icons=source('symbols.svg'),
    )
    return path, route, html


def copy_files(out):
    # The independent history project is always a byte-for-byte copy.
    shutil.copytree(ROOT / 'chunqiu-jingwei', out / 'chunqiu-jingwei')
    # Earlier GitHub uploads may still contain unused fonts and the former MathJax runtime.
    shutil.copytree(ASSETS, out / 'assets',
                    ignore=shutil.ignore_patterns('mathjax*.js', 'MATHJAX-LICENSE', '.DS_Store',
                                                  'source-sans-3-*.woff2', 'Source-Sans-3-OFL.txt'))
    for file in ROOT.iterdir():
        if file.is_file() and (file.name in ('CNAME', 'apple-touch-icon.png', 'favicon.ico')
                               or re.fullmatch(r'google[0-9a-zA-Z]+\.html', file.name)):
            shutil.copy2(file, out / file.name)
    (out / '.nojekyll').touch()


def sitemap(out, base, paths):
    ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
    root = ET.Element('urlset', xmlns=ns)
    for route in paths:
        ET.SubElement(ET.SubElement(root, 'url'), 'loc').text = base + '/' + route
    ET.indent(root)
    ET.ElementTree(root).write(out / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
    (out / 'robots.txt').write_text('User-agent: *\nAllow: /\n\nSitemap: ' + base + '/sitemap.xml\n', 'utf-8')


def build():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base-url', default=os.getenv('SITE_URL') or DEFAULT_URL)
    parser.add_argument('--output', default='_site')
    args = parser.parse_args()
    base = args.base_url.strip().rstrip('/')
    parsed = urlsplit(base)
    if parsed.scheme not in ('https', 'http') or not parsed.netloc or parsed.username or parsed.query or parsed.fragment:
        parser.error('Invalid public site URL.')
    out = (ROOT / args.output).resolve()
    marker = '.math-site-output'
    protected = ROOT / 'chunqiu-jingwei'
    if (out == ROOT or out in ROOT.parents or out.is_relative_to(protected)
            or out.is_relative_to(ASSETS)
            or out.exists() and not (out / marker).is_file()):
        parser.error('Choose a new output directory or one made by this script.')
    revision = hashlib.sha256((ASSETS / 'style.css').read_bytes() + (ASSETS / 'site.js').read_bytes()).hexdigest()[:10]
    pages = [render(name, base, revision) for name in PAGES]
    formulas = render_math()
    # Complete the new tree before replacing the last successful local preview.
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent, prefix='.math-build-') as temp:
        staging = Path(temp) / 'ready'
        staging.mkdir()
        (staging / marker).write_text('Generated site output\n', 'utf-8')
        copy_files(staging)
        for path, route, content in pages:
            final = re.sub(r'<!--formula-(\d+)-->', lambda m: formulas[int(m[1])], content)
            (staging / path).parent.mkdir(exist_ok=True, parents=True)
            (staging / path).write_text(final + '\n', 'utf-8')
        urls = [route for _, route, _ in pages if route != 'credits.html']
        sitemap(staging, base, urls + ['chunqiu-jingwei/'])
        # Keep a running preview's directory stable. A failed parse or TeX build
        # never reaches this point. Publish resources before their referring pages.
        out.mkdir(exist_ok=True)
        files = [p for p in staging.rglob('*') if p.is_file()]
        for entry in sorted(files, key=lambda p: p.suffix == '.html'):
            dest = out / entry.relative_to(staging)
            if dest.resolve() != dest:
                raise ValueError(f'Unexpected symlink in output: {dest}')
            if dest.is_file() and filecmp.cmp(entry, dest, shallow=False):
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(entry, dest)
    print(f'Ready in {out} — {len(pages)} math pages, {len(formulas)} distinct formulas, {base}/')


if __name__ == '__main__':
    build()
