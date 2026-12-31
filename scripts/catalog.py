"""Render the three academic lists from easily edited UTF-8 TOML files."""
import datetime
import html
import json
import re
import subprocess
import tomllib
from functools import cache
from itertools import groupby
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
TEMPLATE = ROOT / 'templates'
SLOTS = re.compile(r'{{([a-z][a-z_-]*)}}')
SEP = ' <span class="divider" aria-hidden="true">·</span> '
ICONS = ('book', 'pin', 'document', 'mail', 'copy', 'check', 'plus', 'down', 'up', 'left', 'right')
SYMBOLS = {i: f'<svg class="icon i-{i}" aria-hidden="true" focusable="false"><use href="#{i}"></use></svg>' for i in ICONS}
# Match the actual delimiter pair. Contents such as \text{cost \$5} may include an escaped dollar.
MATH = re.compile(
    r'(?<!\\)(?:\$\$(.+?)(?<!\\)\$\$|\\\[(.+?)\\\]|\\\((.+?)\\\)|\$(.+?)(?<!\\)\$)', re.S
)
FORMULAS = {}
MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()


def esc(value):
    return html.escape(str(value), quote=True)


def fill(template, **values):
    """One pass only, so consecutive TeX braces in supplied data are safe."""
    fields = {**SYMBOLS, **values}
    return SLOTS.sub(lambda m: str(fields[m.group(1)]), template)


@cache
def source(name):
    return (TEMPLATE / name).read_text('utf-8').strip()


@cache
def read(name):
    path = ROOT / 'content' / (name + '.toml')
    try:
        return tomllib.loads(path.read_text('utf-8'))
    except tomllib.TOMLDecodeError as error:
        raise ValueError(f'{path.name} — {error}') from error


def href(url):
    if not re.match(r'^https?://[^/\s]+', url) or re.search(r'[\s\\]', url):
        raise ValueError(f'Check this URL — {url!r}')
    return esc(url)


def link(label, url=None):
    return f'<a href="{href(url)}">{esc(label)}</a>' if url else esc(label)


def rich(text, origin):
    """Escape prose and reserve slots for the TeX expressions. No raw HTML in catalog data."""
    result, pos = [], 0

    def prose(raw):
        if re.search(r'(?<!\\)(\$|\\[()\[\]])', raw):
            raise ValueError(f'Check TeX delimiters in {origin} — {raw}')
        return esc(raw.replace(r'\$', '$'))

    for match in MATH.finditer(text):
        result.append(prose(text[pos:match.start()]))
        display = match.lastindex <= 2
        code = match[match.lastindex].strip()
        key = (code, display)
        if key not in FORMULAS:
            FORMULAS[key] = {'code': code, 'display': display, 'source': origin, 'index': len(FORMULAS)}
        slot = FORMULAS[key]['index']
        result.append(f'<!--formula-{slot}-->')
        pos = match.end()
    result.append(prose(text[pos:]))
    return ''.join(result)


def render_math():
    if not FORMULAS:
        return []
    call = subprocess.run(
        ['node', str(ROOT / 'scripts/tex.cjs')], text=True, encoding='utf-8',
        input=json.dumps(list(FORMULAS.values())), capture_output=True,
    )
    if call.returncode:
        raise ValueError(call.stderr.strip())
    return json.loads(call.stdout)


def title(text, origin):
    # Keep compound names together in ordinary widths, without changing the data.
    text = text.replace('Donaldson-Thomas', 'Donaldson–Thomas').replace('Calabi-Yau', 'Calabi–Yau')
    result = rich(text, origin)
    return re.sub(r'(Donaldson–Thomas|Calabi–Yau|Behrend–Fantechi)', r'<span class="term">\1</span>', result)


def paper_list():
    by_year, used = {}, set()
    for n, paper in enumerate(read('papers')['paper'], 1):
        origin = f'papers.toml #{n}'
        arxiv = paper.get('arxiv', '')
        if arxiv and not re.fullmatch(r'\d{4}\.\d{4,5}(?:v\d+)?', arxiv):
            raise ValueError(f'{origin} — use the arXiv number without a URL, e.g. 2612.38950')
        if not paper['authors'] or not isinstance(paper['authors'], list):
            raise ValueError(f'{origin} — authors must be an array of names')
        uid = 'paper-' + (arxiv.replace('.', '-') or str(n))
        if uid in used:
            raise ValueError(f'{origin} — duplicate arXiv number {arxiv}')
        used.add(uid)
        byline = ['<span class="authors">' + esc(', '.join(paper['authors'])) + '</span>']
        if paper.get('pages'):
            byline.append(f'{int(paper["pages"])} pages')
        if paper.get('journal'):
            byline.append(link(paper['journal'], paper.get('journal_url')))
        if paper.get('status'):
            byline.append('<span class="status">' + esc(paper['status']) + '</span>')
        abstract = ''.join('<p>' + rich(p, origin) + '</p>' for p in re.split(r'\n\s*\n', paper['abstract'].strip()))
        pdf = paper.get('pdf') or ('https://arxiv.org/pdf/' + arxiv if arxiv else '')
        year = int(paper['year'])
        by_year.setdefault(year, []).append(fill(
            source('paper.html'), id=uid, title=title(paper['title'], origin),
            byline=SEP.join(byline), abstract=abstract,
            arxiv=(f'<a href="https://arxiv.org/abs/{arxiv}" aria-label="arXiv {arxiv} (preprint)">'
                   f'arXiv {arxiv}</a>') if arxiv else '',
            pdf=f'<a href="{href(pdf)}">{SYMBOLS["document"]} PDF</a>' if pdf else '',
        ))
    # One year heading for all papers of that year. Preserve the author's order within each group.
    groups = []
    for year in sorted(by_year, reverse=True):
        papers = '\n'.join(by_year[year])
        groups.append(
            f'<section class="paper-group" aria-labelledby="research-title papers-{year}">\n'
            f'  <h3 class="paper-year" id="papers-{year}"><time datetime="{year}">{year}</time></h3>\n'
            f'  <div class="year-papers">\n{papers}\n  </div>\n'
            f'</section>'
        )
    return '\n'.join(groups)


def talk_list():
    rows = read('talks')['talk']
    if any(type(t['date']) is not datetime.date for t in rows):
        raise ValueError('talks.toml — use an unquoted ISO date such as 2026-12-09')
    result = []
    for year, group in groupby(sorted(rows, key=lambda t: t['date'], reverse=True), key=lambda t: t['date'].year):
        result.append(f'<section class="year-set" aria-labelledby="talks-title year-{year}">'
                      f'<h3 id="year-{year}">{year}</h3><ol role="list">')
        for t in group:
            date = t['date']
            event = link(t['event'], t.get('event_url'))
            if t.get('kind'):
                event += ' <span class="place">' + SEP.strip() + ' ' + esc(t['kind']) + '</span>'
            location = link(t['venue'], t.get('venue_url'))
            if t.get('institution'):
                location += ', ' + esc(t['institution'])
            location += ' <span class="place">' + SEP.strip() + ' ' + esc(t['city']) + '</span>'
            slides = ''
            if t.get('slides'):
                slides = f'<p class="slides">{SYMBOLS["document"]} {link(t.get("slides_label","Slides"), t["slides"])}</p>'
            result.append(fill(
                source('talk.html'), date=date.isoformat(), year=year, short_date=f'{date.day:02} {MONTHS[date.month - 1]}',
                title=title(t['title'], 'talks.toml ' + str(date)), event=event, location=location, slides=slides,
            ))
        result.append('</ol></section>')
    return '\n'.join(result)


def notes():
    result = []
    for i, entry in enumerate(read('notes')['note'], 1):
        remark = '<span class="remark">' + esc(entry['remark']) + '</span>' if entry.get('remark') else ''
        result.append(
            f'<li><a class="note" href="{href(entry["pdf"])}">'
            f'<span class="year">{esc(entry["year"])}</span>'
            f'<span class="note-entry">{title(entry["title"], f"notes.toml #{i}")}{remark}</span>'
            f'<span class="format">{SYMBOLS["document"]} PDF</span></a></li>'
        )
    return '\n'.join(result)


def resources(key):
    rows = []
    for item in read('links')[key]:
        description = item.get('description', '')
        extra = f'<span class="remark">{esc(description)}</span>' if description else ''
        rows.append(f'<li><a href="{href(item["url"])}"><span>{esc(item["name"])}{extra}</span></a></li>')
    return '\n'.join(rows)

