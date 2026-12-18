'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { get, put } from '@/lib/api';
import './profile.css';
import Compare from './Compare';
import { ensureViewer } from './viewer';

import { Directory, PeopleSearch, Portrait, type Person } from './People';

const players = {
  messi: {
    name: 'Lionel Messi', full: 'Lionel Andrés Messi', country: 'Argentina', number: '10',
    hometown: 'Rosario, Argentina', born: '24 June 1987', foot: 'Left', height: '1.70 m',
    clubs: 'Barcelona · Paris Saint-Germain · Inter Miami', photo: 'Lionel_Messi_20180626.jpg', credit: 'Кирилл Венедиктов',
    bio: 'A forward and playmaker known for close control, intricate passes and a low centre of gravity. Messi captained Argentina to the 2022 World Cup title.'
  },
  ronaldo: {
    name: 'Cristiano Ronaldo', full: 'Cristiano Ronaldo dos Santos Aveiro', country: 'Portugal', number: '7',
    hometown: 'Funchal, Portugal', born: '5 February 1985', foot: 'Right', height: '1.87 m',
    clubs: 'Sporting CP · Manchester United · Real Madrid · Juventus · Al Nassr', photo: 'Cristiano_Ronaldo_2018.jpg', credit: 'Анна Нэсси',
    bio: 'A forward known for explosive movement, aerial ability and precision finishing. Ronaldo captained Portugal to their first European Championship title in 2016.'
  }
};
const featured: Record<string, Person> = {};
for (const [id, item] of Object.entries(players)) {
  featured[id] = {
    id, name: item.name, description: 'Football / Forward', bio: item.bio,
    country: (id === 'messi' ? '🇦🇷 ' : '🇵🇹 ') + item.country, number: item.number,
    photo: '/' + item.photo, credit: item.credit + ' / soccer.ru',
    source: 'https://commons.wikimedia.org/wiki/File:' + item.photo,
    license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    details: {'Full name': item.full, Hometown: item.hometown, Born: item.born, Position: 'Forward',
      Height: item.height, 'Preferred foot': item.foot, Clubs: item.clubs}
  };
}

function resolvePerson(id: string) {
  if (id === 'Q615') id = 'messi';
  if (id === 'Q11571') id = 'ronaldo';
  return Object.hasOwn(featured, id) ? Promise.resolve(featured[id]) : get<Person>('/rating-humans/people/' + id);
}

type Review = { author: string | null; score: number; comment: string };
type Profile = { average: number | null; count: number; mine: Review | null; comments: Review[] };

export default function RatingHumans() {
  const [home, setHome] = useState(true);
  const [pair, setPair] = useState([featured.messi, featured.ronaldo]);
  const [compare, setCompare] = useState(false);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [left, right] = pair;

  function navigate(id: string, other?: string) {
    const params = new URLSearchParams({person: id});
    if (other) params.set('vs', other);
    window.history.pushState(null, '', '?' + params);
    setHome(false);
    window.scrollTo(0, 0);
    setPending(other ? [id, other] : [id]);
    setError('');
  }

  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      const ids = [params.get('person') || '', params.get('vs') || ''].filter(Boolean);
      setHome(!ids.length);
      setPending(ids.filter(id => /^(messi|ronaldo|Q[1-9][0-9]{0,18})$/.test(id)));
      setError('');
    }
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  useEffect(() => {
    if (!pending.length) return;
    let active = true;
    Promise.all(pending.map(resolvePerson)).then(([first, second]) => {
      if (!active) return;
      if (second?.id === first.id) throw new Error('Choose two different people.');
      setPair(previous => [first, second || (previous[1].id !== first.id ? previous[1] : previous[0])]);
      setCompare(!!second);
      setPending([]);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [pending]);

  return <div className="rh" data-view={home ? 'home' : compare ? 'compare' : left.id}>
    <header>
      <button aria-label="Rating Humans home" onClick={() => {
        window.history.pushState(null, '', location.pathname);
        setHome(true);
        setCompare(false);
        setPending([]);
        setError('');
        window.scrollTo(0, 0);
      }}><strong><span aria-hidden="true">✳</span> Rating Humans</strong></button>
      <PeopleSearch label="Search people worldwide" onPick={id => navigate(id)} />
      <button className="rh-mode" onClick={() => navigate(left.id, compare && !home ? undefined : right.id)}>
        {compare && !home ? '← Profile' : '⇄ Compare'}
      </button>
      <Link href="https://saedi.in/labs/rating-humans">Labs office</Link><Link href="https://saedi.in/">← SAEDI home</Link>
    </header>
    <main>
      {error ? <div role="alert">{error} <button className="underline" onClick={() => {setError(''); setPending([...pending]);}}>Retry</button></div>
        : pending.length ? <p role="status">Loading profile…</p>
        : home ? <Directory onPick={id => navigate(id)} />
        : compare ? <Compare key={left.id + right.id} left={left} right={right} navigate={navigate} />
        : <PlayerProfile key={left.id} player={left} />}
    </main>
  </div>;
}

function PlayerProfile({ player }: { player: Person }) {
  const id = player.id;
  const path = '/rating-humans/profiles/' + id;
  const [data, setData] = useState<Profile>();
  const [score, setScore] = useState(0);
  const [author, setAuthor] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    get<Profile>(path).then(result => {
      setData(result);
      setScore(result.mine?.score ?? 0);
      setAuthor(result.mine?.author ?? '');
      setComment(result.mine?.comment ?? '');
    }).catch(() => setMessage('Could not load ratings. Refresh to retry.'));
  }, [path]);

  async function submit() {
    if (comment.trim() && !author.trim()) return;
    setBusy(true);
    setMessage('');
    try {
      await ensureViewer();
      setData(await put<Profile>(path, {score, comment, author: comment.trim() ? author.trim() : ''}));
      setMessage('Rating saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Please try again.');
    } finally { setBusy(false); }
  }

  const details = Object.entries(player.details);
  if (!details.length) details.push(['Name', player.name]);
  const parts = player.name.split(' ');
  const last = parts.pop();
  const first = parts.join(' ');
  return <>
    <article>
      <Portrait person={player} />
      <div className="rh-intro">
        <div className="rh-meta">
          <span>{player.details.Occupation?.split(' · ')[0] || (player.number ? player.description : 'Public profile')}</span>
          <span className="rh-average">★ {data?.average?.toFixed(1) ?? '—'} <small>/ 10</small></span>
        </div>
        <h1 className={player.name.length > 17 ? 'rh-long' : ''}>{first} <em>{last}</em></h1>
        <p>{player.bio || player.description}</p>
        {id.startsWith('Q') && <div className="rh-sources">
          <a href={'https://www.wikidata.org/wiki/' + id}>Wikidata ↗</a>
          {player.article && <a href={player.article}>Wikipedia ↗</a>}
          {player.bio && <a href="https://creativecommons.org/licenses/by-sa/4.0/">Excerpt · CC BY-SA 4.0</a>}
        </div>}
        <section className="rh-rate">
          <div className="rh-meta">
            <h2>Your rating</h2>
            <small>{data && (data.count + (data.count === 1 ? ' rating' : ' ratings'))}</small>
          </div>
          <fieldset disabled={!data || busy}>
            <legend className="sr-only">Your rating out of ten</legend>
            <div className="rh-scale">{Array.from({length:10},(_,i) =>
              <button key={i} aria-pressed={score === i+1} onClick={() => {setScore(i+1); setMessage('');}}>{i+1}</button>)}</div>
            <textarea aria-label="Optional public comment" rows={2} placeholder="Add a public comment (optional)" maxLength={500} value={comment} onChange={e => {setComment(e.target.value); setMessage('');}} />
            {comment.trim() && <label className="rh-author">Your name (required, shown publicly)
              <input type="text" required maxLength={80} autoComplete="name" value={author}
                placeholder="Your name" onChange={e => {setAuthor(e.target.value); setMessage('');}} />
            </label>}
            <button disabled={!score || (!!comment.trim() && !author.trim())} className="rh-submit" onClick={submit}>{busy ? 'Saving…' : data?.mine ? 'Update rating' : 'Submit rating'} <span>↗</span></button>
          </fieldset>
          <p role="status">{message}</p>
        </section>
      </div>
    </article>
    <div className="rh-details">
      <section>
        <h2>Profile details</h2>
        <dl>{details.map(([label,value]) => <div key={label}>
          <dt>{label}</dt><dd>{value}</dd>
        </div>)}</dl>
      </section>
      <section>
        <h2>Recent comments</h2>
        {data?.comments.length === 0 && <p>Be the first to comment on {player.name}.</p>}
        {data?.comments.map((item,index) => <p key={index}><strong>{item.author || 'Anonymous'} · {item.score}/10</strong> {item.comment}</p>)}
      </section>
    </div>
  </>;
}
