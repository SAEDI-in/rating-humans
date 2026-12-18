"""Fetch public biographies using Wikimedia's Action APIs."""
import calendar
import html
import re
import time
from functools import lru_cache
from threading import BoundedSemaphore
from urllib.parse import quote

import httpx

from app.errors import ApiError
from app.ratelimit import limiter

_client = httpx.Client(headers={'User-Agent': 'RatingHumans/1.0 (https://saedi.in/)'}, timeout=8)
_slots = BoundedSemaphore(3)
_pause_until = 0.0
FIELDS = {'P106': 'Occupation', 'P19': 'Birthplace', 'P27': 'Citizenship', 'P69': 'Education',
          'P54': 'Teams', 'P108': 'Employers', 'P166': 'Awards'}


def request(host, **params):
    global _pause_until
    with _slots:
        if time.monotonic() < _pause_until:
            raise ApiError(503, 'wiki_busy', 'Wikimedia is busy. Please try again shortly.')
        limiter.check('rating-humans:wiki', 180, 60)
        limiter.hit('rating-humans:wiki', 60)
        try:
            response = _client.get(f'https://{host}/w/api.php', params={'format': 'json', **params})
            if response.status_code in (429, 503):
                delay = response.headers.get('Retry-After', '')
                _pause_until = time.monotonic() + (int(delay) if delay.isdigit() else 30)
            response.raise_for_status()
            data = response.json()
            if 'error' not in data:
                return data
        except (httpx.HTTPError, ValueError):
            pass
        raise ApiError(503, 'wiki_unavailable', 'Wikimedia is unavailable. Try again shortly.')


def entities(ids, props='labels'):
    if not ids:
        return {}
    return request('www.wikidata.org', action='wbgetentities', ids='|'.join(ids), props=props,
                   languages='en', languagefallback=1, sitefilter='enwiki').get('entities', {})


def label(item, key='labels'):
    return item.get(key, {}).get('en', {}).get('value', '')


@lru_cache(maxsize=1024)
def search(query, hour):
    results = request('www.wikidata.org', action='query', list='search', srprop='', srlimit=10,
                      srsearch=f'{query} haswbstatement:P31=Q5')['query']['search']
    ids = [row['title'] for row in results if re.fullmatch(r'Q[1-9][0-9]{0,18}', row['title'])]
    items = entities(ids, 'labels|descriptions')
    return [{'id': key, 'name': label(items[key]), 'description': label(items[key], 'descriptions')}
            for key in ids if key in items and label(items[key])]


def values(item, prop):
    for claim in item.get('claims', {}).get(prop, []):
        value = claim['mainsnak'].get('datavalue', {}).get('value')
        if claim.get('rank') != 'deprecated' and value is not None:
            yield value


@lru_cache(maxsize=512)
def thumbnails(ids, hour, width=96):
    pages = request('www.wikidata.org', action='query', titles='|'.join(ids), prop='pageimages',
                    piprop='name', pilicense='free')['query']['pages']
    files = {page['title']: page['pageimage'] for page in pages.values() if page.get('pageimage')}
    images = commons_images(files.values(), width)
    return {key: images[name] for key, name in files.items() if name in images}


def portrait(filenames):
    images = commons_images(filenames, 800)
    return next(iter(images.values()), {})


def commons_images(filenames, width):
    # Keep the input order and map each result back to its original filename.
    filenames = [name for name in filenames if name]
    titles = ['File:' + name.replace('_', ' ') for name in filenames]
    if not titles:
        return {}
    response = request('commons.wikimedia.org', action='query', titles='|'.join(dict.fromkeys(titles)),
                       prop='imageinfo', iiprop='url|extmetadata', iiurlwidth=width, redirects=1)
    query = response['query']
    aliases = {row['from']: row['to'] for field in ('normalized', 'redirects') for row in query.get(field, [])}
    pages = {page['title']: page for page in query['pages'].values()}
    images = {}
    for filename, title in zip(filenames, titles):
        for _ in range(3):
            title = aliases.get(title, title)
        for info in pages.get(title, {}).get('imageinfo', []):
            result = credited_image(info)
            if result:
                images[filename] = result
                break
    return images


def credited_image(info):
    meta = info.get('extmetadata', {})

    def field(key):
        return html.unescape(re.sub('<[^>]*>', '', meta.get(key, {}).get('value', ''))).strip()

    license_name, author = field('LicenseShortName'), field('Artist')
    url = info.get('thumburl', '')
    if not url.startswith(('https://upload.wikimedia.org/', 'https://thumb.wikimedia.org/')) or not author:
        return {}
    if license_name != 'GODL-India' and not license_name.startswith(('CC BY', 'CC0', 'Public domain')):
        return {}
    license_url = field('LicenseUrl').replace('http://', 'https://')
    source = info['descriptionurl']
    if license_name == 'GODL-India':
        license_url = 'https://commons.wikimedia.org/wiki/Template:GODL-India'
    elif not license_url.startswith('https://creativecommons.org/'):
        license_url = source
    return dict(photo=url, credit=author, source=source, license=license_name, licenseUrl=license_url)


def biography(title):
    response = request('en.wikipedia.org', action='query', titles=title, prop='extracts|pageimages',
                       piprop='name', pilicense='free',
                       exintro=1, explaintext=1, exchars=380, redirects=1)
    page = next(iter(response['query']['pages'].values()))
    return page.get('extract', '').strip(), page.get('pageimage')


def generate(key):
    item = entities([key], 'labels|descriptions|claims|sitelinks').get(key, {})
    if not label(item) or not any(v.get('id') == 'Q5' for v in values(item, 'P31')):
        raise ApiError(404, 'unknown_person', 'This person could not be found on Wikidata.')
    data = dict(id=key, name=label(item)[:300], description=label(item, 'descriptions'))
    details = {}
    for prop, title in [('P569', 'Born'), ('P570', 'Died')]:
        date = next(values(item, prop), None)
        if date and date['precision'] >= 9 and date['time'].startswith('+'):
            year, month, day = map(int, date['time'][1:].split('T')[0].split('-'))
            text = str(year)
            if date['precision'] >= 10 and 1 <= month <= 12:
                text = f'{calendar.month_name[month]} {text}'
                if date['precision'] >= 11 and day:
                    text = f'{day} {text}'
            details[title] = text
    groups = {name: list(dict.fromkeys(v['id'] for v in values(item, prop) if 'id' in v))[:5]
              for prop, name in FIELDS.items()}
    ids = sorted({q for group in groups.values() for q in group})
    try:
        labels = entities(ids)
        for name, group in groups.items():
            names = [label(labels.get(q, {})) for q in group]
            if any(names):
                details[name] = ' · '.join(filter(None, names))
    except ApiError:
        pass
    data['details'] = details
    title = item.get('sitelinks', {}).get('enwiki', {}).get('title')
    filenames = list(values(item, 'P18'))[:5]
    if title:
        data['article'] = 'https://en.wikipedia.org/wiki/' + quote(title.replace(' ', '_'))
        try:
            data['bio'], page_image = biography(title)
            if page_image:
                filenames.append(page_image)
        except ApiError:
            pass
    try:
        data.update(portrait(filenames))
    except ApiError:
        pass
    return data


@lru_cache(maxsize=2)
def weekly_views(hour):
    titles = {'Lionel Messi': 'messi', 'Cristiano Ronaldo': 'ronaldo', 'Taylor Swift': 'Q26876',
              'Albert Einstein': 'Q937', 'Virat Kohli': 'Q213854', 'Beyoncé': 'Q36153',
              'Narendra Modi': 'Q1058', 'Elon Musk': 'Q317521'}
    pages = request('en.wikipedia.org', action='query', titles='|'.join(titles),
                    prop='pageviews', pvipdays=8)['query']['pages']
    counts = []
    for page in pages.values():
        daily = sorted(page.get('pageviews', {}).items())
        views = sum([n for _, n in daily if n is not None][-7:])
        if views and page['title'] in titles:
            counts.append({'id': titles[page['title']], 'count': views})
    return sorted(counts, key=lambda item: item['count'], reverse=True)[:4]
