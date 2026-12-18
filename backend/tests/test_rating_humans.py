from tests.test_ideas import guest


def test_profile_rating_edits_and_comparison_are_independent(make_client):
    client, _ = guest(make_client)
    public = make_client()
    path = '/api/v1/rating-humans/profiles/messi'
    assert client.put(path, json={'score': 11}).status_code == 422
    review = {'score': 7, 'comment': 'Great passing'}
    assert client.put(path, json=review).status_code == 422
    assert client.put(path, json={**review, 'author': '   '}).status_code == 422
    assert client.put(path, json={**review, 'author': '  Sam  '}).status_code == 200
    assert public.get(path).json()['comments'] == [{**review, 'author': 'Sam'}]
    client.put(path, json={'score': 9})
    client.put('/api/v1/rating-humans/votes', json={'category': 'football', 'choice': 'ronaldo'})
    assert public.get(path).json() == {'average': 9, 'count': 1, 'mine': None, 'comments': []}
    assert client.get(path).json()['mine']['score'] == 9
    assert public.get('/api/v1/rating-humans/profiles/ronaldo').json()['count'] == 0


def test_cached_person_and_pair_isolation(make_client, monkeypatch):
    from app.services import wikimedia
    client, _ = guest(make_client)
    base = '/api/v1/rating-humans'
    person = dict(id='Q937', name='Albert Einstein', description='physicist')
    monkeypatch.setattr(wikimedia, 'generate', lambda key: person)
    assert client.get(base + '/people/Q937').json() == person
    monkeypatch.setattr(wikimedia, 'generate', lambda key: None)
    assert client.get(base + '/people/Q937').json() == person
    assert client.put(base + '/profiles/Q937', json={'score': 8}).json()['average'] == 8
    path = base + '/votes?left=Q937&right=messi'
    vote = {'category': 'culture', 'choice': 'Q937'}
    assert client.put(path, json=vote).status_code == 200
    reverse = base + '/votes?left=Q615&right=Q937'
    assert client.get(reverse).json()['mine'] == {'culture': 'Q937'}
    assert client.put(reverse, json={**vote, 'choice': 'ronaldo'}).status_code == 422
    assert client.get(base + '/votes').json()['totals'] == []
    assert client.get(base + '/votes?left=Q615&right=messi').status_code == 422


def test_portrait_falls_back_to_credited_commons_file(monkeypatch):
    from app.services import wikimedia

    def image(license_name):
        return {'thumburl': 'https://upload.wikimedia.org/photo.jpg',
                'descriptionurl': 'https://commons.wikimedia.org/wiki/File:Photo.jpg',
                'extmetadata': {'Artist': {'value': '<b>Prime Minister’s Office</b>'},
                                'LicenseShortName': {'value': license_name}}}

    pages = {'1': {'title': 'File:First.jpg', 'imageinfo': [image('Unknown')]},
             '2': {'title': 'File:Photo.jpg', 'imageinfo': [image('GODL-India')]}}
    monkeypatch.setattr(wikimedia, 'request', lambda *args, **kwargs: {'query': {'pages': pages}})
    assert not wikimedia.portrait(['First.jpg'])
    result = wikimedia.portrait(['First.jpg', 'Photo.jpg'])
    assert result['credit'] == 'Prime Minister’s Office'
    assert result['license'] == 'GODL-India'
    assert result['source'].endswith('Photo.jpg')


def test_thumbnail_mapping_uses_person_ids_not_response_order(monkeypatch):
    from app.services import wikimedia

    def lookup(host, **params):
        return {'query': {'pages': {'3': {'title': 'Q3', 'pageimage': 'Three.jpg'},
                                    '2': {'title': 'Q2'}, '1': {'title': 'Q1', 'pageimage': 'One.jpg'}}}}

    monkeypatch.setattr(wikimedia, 'request', lookup)
    monkeypatch.setattr(wikimedia, 'commons_images', lambda files, width: {'One.jpg': {'photo': 'one'}})
    assert wikimedia.thumbnails(('Q1', 'Q2', 'Q3'), 0) == {'Q1': {'photo': 'one'}}


def test_trending_switches_from_views_to_recent_ratings(make_client, monkeypatch):
    from app.services import wikimedia
    client, _ = guest(make_client)
    base = '/api/v1/rating-humans'
    monkeypatch.setattr(wikimedia, 'weekly_views', lambda hour: [{'id': 'Q937', 'count': 12}])
    assert client.get(base + '/trending').json()['metric'] == 'views'
    for score in (7, 9):
        client.put(base + '/profiles/messi', json={'score': score})
    result = client.get(base + '/trending').json()
    assert result['metric'] == 'ratings'
    assert [(row['id'], row['count']) for row in result['items']] == [('messi', 1)]
