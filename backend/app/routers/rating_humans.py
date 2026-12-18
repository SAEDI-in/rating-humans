import time
from datetime import timedelta
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import Principal, current_principal, optional_principal
from app.models.rating_humans import HumanVote, HumanRating, Personality
from app.services import wikimedia
from app.errors import ApiError
from app.models.identity import utcnow
from app.services.identity import canonical_identity

router = APIRouter(prefix='/api/v1/rating-humans', tags=['rating humans'])


Person = Annotated[str, Field(pattern=r'^(messi|ronaldo|Q[1-9][0-9]{0,18})$')]
ALIASES = {'Q615': 'messi', 'Q11571': 'ronaldo'}
FEATURED = {'messi': ('Lionel Messi', 'Argentine footballer'), 'ronaldo': ('Cristiano Ronaldo', 'Portuguese footballer')}


@router.get('/search')
def search(q: str = Query(min_length=1, max_length=100), db: Session = Depends(get_db)):
    term = ' '.join(q.split())
    if not term:
        return {'items': []}
    found = {key: dict(id=key, name=name, description=desc)
             for key, (name, desc) in FEATURED.items() if term.casefold() in name.casefold()}
    rows = db.scalars(select(Personality).where(Personality.name.icontains(term, autoescape=True))
                      .order_by(func.length(Personality.name)).limit(5))
    for row in rows:
        found[row.id] = dict(id=row.id, name=row.name, description=row.data['description'],
                             **{field: row.data.get(field) for field in ('photo', 'source', 'credit', 'license')})
    db.rollback()  # Release the connection before contacting Wikimedia.
    try:
        results = wikimedia.search(term, int(time.time() // 3600))
    except ApiError:
        if not found:
            raise
        return {'items': list(found.values()), 'cachedOnly': True}
    for item in results:
        key = ALIASES.get(item['id'], item['id'])
        found.setdefault(key, {**item, 'id': key})
    return {'items': list(found.values())[:10]}


@router.get('/thumbnails')
def thumbnails(large: bool = False, ids: str = Query(pattern=r'^Q[1-9][0-9]{0,18}(,Q[1-9][0-9]{0,18}){0,9}$')):
    return wikimedia.thumbnails(tuple(sorted(set(ids.split(',')))), int(time.time() // 3600), 400 if large else 96)


@router.get('/trending')
def trending(db: Session = Depends(get_db)):
    rows = db.execute(select(HumanRating.player, func.count())
                      .where(HumanRating.updated_at >= utcnow() - timedelta(days=7))
                      .group_by(HumanRating.player)
                      .order_by(func.count().desc(), func.max(HumanRating.updated_at).desc()).limit(4)).all()
    if not rows:
        db.rollback()
        return {'metric': 'views', 'items': wikimedia.weekly_views(int(time.time() // 3600))}
    items = []
    for key, count in rows:
        if key in FEATURED:
            name, description = FEATURED[key]
            items.append(dict(id=key, name=name, description=description, count=count))
        else:
            person = db.get(Personality, key)
            if person:
                items.append({**person.data, 'count': count})
    return {'metric': 'ratings', 'items': items}


@router.get('/people/{key}')
def person(key: Person, db: Session = Depends(get_db)):
    key = ALIASES.get(key, key)
    if key in FEATURED:
        return {'id': key, 'name': FEATURED[key][0]}
    cached = db.get(Personality, key)
    old = cached.data if cached else None
    # Older imports omitted the photo key when only the first candidate failed.
    if cached and 'photo' in old and cached.updated_at > utcnow() - timedelta(days=7 if old['photo'] else 1):
        return old
    db.rollback()
    try:
        data = wikimedia.generate(key)
    except ApiError as error:
        if old and error.status in (429, 503):
            return old
        raise
    data.setdefault('photo', None)
    values = dict(name=data['name'], data=data, updated_at=utcnow())
    stmt = insert(Personality).values(id=key, **values)
    db.execute(stmt.on_conflict_do_update(index_elements=['id'], set_=values))
    db.commit()
    return data


def known(db, key):
    key = ALIASES.get(key, key)
    if key not in FEATURED and db.get(Personality, key) is None:
        raise ApiError(404, 'unknown_person', 'Open this profile before rating it.')
    return key


def matchup(db, left, right):
    a, b = sorted([known(db, left), known(db, right)])
    if a == b:
        raise ApiError(422, 'same_person', 'Choose two different people.')
    return f'{a}:{b}'


class VoteInput(BaseModel):
    category: Literal['football', 'achievement', 'influence', 'culture']
    choice: Person


def results(db, p, pair):
    identity_id = canonical_identity(db, p.identity).id if p else None
    match = HumanVote.pair == pair
    totals = db.execute(select(HumanVote.category, HumanVote.choice, func.count())
                        .where(match).group_by(HumanVote.category, HumanVote.choice))
    mine = db.execute(select(HumanVote.category, HumanVote.choice)
                      .where(match, HumanVote.identity_id == identity_id))
    return {'totals': [{'category': c, 'choice': v, 'count': n} for c, v, n in totals], 'mine': dict(mine.all())}


@router.get('/votes')
def votes(left: Person = 'messi', right: Person = 'ronaldo',
          p: Principal | None = Depends(optional_principal), db: Session = Depends(get_db)):
    return results(db, p, matchup(db, left, right))


@router.put('/votes')
def vote(body: VoteInput, left: Person = 'messi', right: Person = 'ronaldo',
         p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    pair = matchup(db, left, right)
    choice = ALIASES.get(body.choice, body.choice)
    valid = 'football' if pair == 'messi:ronaldo' else 'achievement'
    if choice not in pair.split(':') or body.category not in (valid, 'influence', 'culture'):
        raise ApiError(422, 'invalid_vote', 'Choose a person and category in this comparison.')
    identity_id = canonical_identity(db, p.identity).id
    stmt = insert(HumanVote).values(id=uuid.uuid4(), identity_id=identity_id, pair=pair,
                                    category=body.category, choice=choice)
    db.execute(stmt.on_conflict_do_update(constraint='uq_human_vote_pair', set_={'choice': choice}))
    db.commit()
    return results(db, p, pair)


class RatingInput(BaseModel):
    score: int = Field(strict=True, ge=1, le=10)
    author: str = Field(default='', max_length=80)
    comment: str = Field(default='', max_length=500)


@router.get('/profiles/{player}')
def profile(player: Person, p: Principal | None = Depends(optional_principal), db: Session = Depends(get_db)):
    player = known(db, player)
    match = HumanRating.player == player
    avg, count = db.execute(select(func.avg(HumanRating.score), func.count()).where(match)).one()
    mine = db.get(HumanRating, (canonical_identity(db, p.identity).id, player)) if p else None
    comments = db.scalars(select(HumanRating).where(match, HumanRating.comment != '')
                          .order_by(HumanRating.updated_at.desc()).limit(30))
    return {'average': round(float(avg), 1) if count else None, 'count': count,
            'mine': {'score': mine.score, 'comment': mine.comment, 'author': mine.author} if mine else None,
            'comments': [{'score': row.score, 'comment': row.comment, 'author': row.author} for row in comments]}


@router.put('/profiles/{player}')
def rate(player: Person, body: RatingInput, p: Principal = Depends(current_principal), db: Session = Depends(get_db)):
    player = known(db, player)
    comment = body.comment.strip()
    author = ' '.join(body.author.split()) if comment else None
    if comment and not author:
        raise ApiError(422, 'missing_author', 'Enter your name to post a comment.')
    values = dict(score=body.score, comment=comment, author=author, updated_at=utcnow())
    stmt = insert(HumanRating).values(identity_id=canonical_identity(db, p.identity).id, player=player, **values)
    db.execute(stmt.on_conflict_do_update(index_elements=['identity_id', 'player'], set_=values))
    db.commit()
    return profile(player, p, db)
