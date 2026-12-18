import { useEffect, useRef, useState } from 'react';
import { get } from '@/lib/api';

export type Person = {
  id: string;
  name: string;
  description: string;
  bio?: string;
  details: Record<string, string>;
  article?: string;
  photo?: string | null;
  source?: string;
  credit?: string;
  license?: string;
  licenseUrl?: string;
  number?: string;
  country?: string;
};

type Hit = Pick<Person, 'id' | 'name' | 'description' | 'photo' | 'source' | 'license' | 'credit'>;
type Results = {items: Hit[]; cachedOnly?: boolean};

const featured: Hit[] = [
  {id:'messi', name:'Lionel Messi', description:'Argentine footballer', photo:'/Lionel_Messi_20180626.jpg', credit:'Кирилл Венедиктов', license:'CC BY-SA 3.0', source:'https://commons.wikimedia.org/wiki/File:Lionel_Messi_20180626.jpg'},
  {id:'ronaldo', name:'Cristiano Ronaldo', description:'Portuguese footballer', photo:'/Cristiano_Ronaldo_2018.jpg', credit:'Анна Нэсси', license:'CC BY-SA 3.0', source:'https://commons.wikimedia.org/wiki/File:Cristiano_Ronaldo_2018.jpg'},
  {id:'Q26876', name:'Taylor Swift', description:'American singer-songwriter'},
  {id:'Q937', name:'Albert Einstein', description:'Theoretical physicist'}
];

const famous: Hit[] = [
  featured[0], featured[2], {id:'Q213854', name:'Virat Kohli', description:'Cricketer'},
  {id:'Q36153', name:'Beyoncé', description:'Singer-songwriter'}, featured[1], featured[3],
  {id:'Q317521', name:'Elon Musk', description:'Entrepreneur'},
  {id:'Q1058', name:'Narendra Modi', description:'Politician'}
];

function usePortraits(items: Hit[], large = false) {
  const [images, setImages] = useState<Record<string, Partial<Hit>>>({});
  const ids = items.filter(item => !item.photo && item.id.startsWith('Q')).map(item => item.id).join(',');
  useEffect(() => {
    if (!ids) return;
    let active = true;
    get<Record<string, Partial<Hit>>>('/rating-humans/thumbnails?ids=' + ids + '&large=' + large)
      .then(data => { if (active) setImages(data); })
      .catch(() => { /* Keep initials when Wikimedia is unreachable. */ });
    return () => { active = false; };
  }, [ids, large]);
  return items.map(item => {
    const local = featured.find(person => person.id === item.id && person.photo);
    return {...item, ...(local || images[item.id])};
  });
}

function Thumbnail({item}: {item: Hit}) {
  const [broken, setBroken] = useState('');
  return item.photo && item.photo !== broken
    ? <img src={item.photo} alt="" title={[item.credit, item.license, item.source].filter(Boolean).join(' · ')}
        onError={() => setBroken(item.photo!)} />
    : <span aria-hidden="true">{item.name.split(' ').slice(0, 2).map(n => n[0]).join('')}</span>;
}

type Trends = {metric: 'views' | 'ratings'; items: (Hit & {count: number})[]};

export function Directory({onPick}: {onPick: (id: string) => void}) {
  const people = usePortraits(famous, true);
  const [trends, setTrends] = useState<Trends>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    get<Trends>('/rating-humans/trending').then(setTrends).catch(() => setFailed(true));
  }, []);
  return <div className="rh-directory">
    <h1>Discover <em>people</em></h1>
    <section>
      <h2>Trending people</h2>
      {trends && <p>{trends.metric === 'ratings' ? 'Most ratings added or updated in the last 7 days' : 'Most viewed on English Wikipedia among featured people · Last 7 days'}</p>}
      {!trends?.items.length && <p>{failed || trends ? 'Trends are unavailable right now.' : 'Loading trends…'}</p>}
      <div className="rh-trends">{trends?.items.map((entry, index) => {
        const person = people.find(item => item.id === entry.id) || entry;
        return <button key={entry.id} onClick={() => onPick(entry.id)}>
          <i>{index+1}</i><Thumbnail item={person} />
          <span><b>{person.name}</b><small>{entry.count.toLocaleString()} {trends.metric === 'views' ? 'views' : entry.count === 1 ? 'rating' : 'ratings'}</small></span>
        </button>;
      })}</div>
    </section>
    <section>
      <h2>Famous people</h2>
      <div className="rh-famous">{people.map(person => <div key={person.id}>
        <button onClick={() => onPick(person.id)}>
          <Thumbnail item={person} />
          <div><b>{person.name}</b><small>{person.description}</small></div>
        </button>
        {person.source && <a href={person.source}>{person.credit} · {person.license}</a>}
      </div>)}</div>
    </section>
  </div>;
}

export function PeopleSearch({label, onPick, exclude}: {
  label: string; onPick: (id: string) => void; exclude?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Results>();
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const term = query.trim();

  useEffect(() => {
    if (!open || !term) return;
    let current = true;
    const timer = setTimeout(() => {
      get<Results>('/rating-humans/search?q=' + encodeURIComponent(term))
        .then(value => { if (current) setResults(value); })
        .catch(e => { if (current) setError(e.message); });
    }, 450);
    return () => { current = false; clearTimeout(timer); };
  }, [open, term]);

  const items = usePortraits(open ? (term ? results?.items ?? [] : featured).filter(item => item.id !== exclude) : []);
  function select(id: string) {
    setOpen(false);
    setQuery('');
    setResults(undefined);
    setError('');
    onPick(id);
  }
  return <div className="rh-search" ref={box}
    onBlur={e => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const controls = Array.from(box.current!.querySelectorAll<HTMLElement>('input,button'));
        const next = controls.indexOf(e.target as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1);
        controls[(next + controls.length) % controls.length].focus();
      }
    }}>
    <span aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg></span>
    <input type="search" autoComplete="off" aria-label={label} placeholder={label} maxLength={100}
      value={query} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      onKeyDown={e => { if (e.key === 'Enter' && open && items.length) select(items[0].id); }}
      onChange={e => {
        if (e.target.value.trim() !== term) { setResults(undefined); setError(''); }
        setQuery(e.target.value);
        setOpen(true);
      }} />
    {open && <div className="rh-hits" aria-live="polite">
      {!term && <small>Explore profiles</small>}
      {term && !results && <small>{error || 'Searching Wikimedia…'}</small>}
      {term && results && !items.length && <small>No other matches. Try another name.</small>}
      {term && results?.cachedOnly && <small>Wikimedia unavailable · saved results only</small>}
      {items.map(item => <button key={item.id} onMouseDown={e => e.preventDefault()} onClick={() => select(item.id)}>
        <Thumbnail item={item} /><span><b>{item.name}</b><small>{item.description || item.id}</small></span>
      </button>)}
    </div>}
  </div>;
}

export function Portrait({person}: {person: Person}) {
  const [failed, setFailed] = useState(false);
  return <figure className="rh-portrait">
    {person.photo && !failed
      ? <img src={person.photo} alt={person.name} onError={() => setFailed(true)} />
      : <span aria-hidden="true">{person.name.split(' ').slice(0,2).map(n => n[0]).join('')}</span>}
    <figcaption>
      <div><span>{person.country || person.details.Citizenship}</span>{person.number && <b>#{person.number}</b>}</div>
      {person.photo && !failed && <small><a href={person.source}>{person.credit}</a> · <a href={person.licenseUrl}>{person.license}</a></small>}
    </figcaption>
  </figure>;
}
