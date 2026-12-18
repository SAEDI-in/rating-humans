'use client';

import { ensureViewer } from './viewer';
import { useEffect, useState } from 'react';
import { get, put } from '@/lib/api';

import { PeopleSearch, Portrait, type Person } from './People';

function categories(football: boolean) {
  return [
  football ?
  { id: 'football', title: 'Football', description: 'Who has contributed more to the game?' } : { id: 'achievement', title: 'Achievements', description: 'Who has contributed more to their field?' },
  { id: 'influence', title: 'Influence', description: 'Who has made the greater global impact?' },
  { id: 'culture', title: 'Cultural impact', description: 'Who has shaped culture beyond their field?' },
] as const;
}
type Choice = string;
type Results = { totals: { category: string; choice: Choice; count: number }[]; mine: Record<string, Choice> };

export default function Compare({left, right, navigate}: {
  left: Person; right: Person; navigate: (id: string, other?: string) => void;
}) {
  const pair = [left, right];
  const football = pair.every(person => person.id === 'messi' || person.id === 'ronaldo');
  const path = '/rating-humans/votes?left=' + left.id + '&right=' + right.id;
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = () => get<Results>(path).then(setResults).catch((e: Error) => setError(e.message));
  useEffect(() => { void load(); }, []);
  async function vote(category: string, choice: Choice) {
    setBusy(category); setError('');
    try { await ensureViewer(); setResults(await put<Results>(path, { category, choice })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save your vote.'); }
    finally { setBusy(''); }
  }
  return <div className="rh-compare">
    <h1 className="sr-only">{left.name} versus {right.name}</h1>
    <div className="rh-versus">
      {pair.map((person, index) => <div key={person.id}>
        <PeopleSearch label={index ? 'Change second person' : 'Change first person'}
          exclude={pair[1-index].id} onPick={id => index ? navigate(left.id, id) : navigate(id, right.id)} />
        <Portrait person={person} />
        <button className="rh-name" onClick={() => navigate(person.id)}>{person.name}<span className="rh-arrow" aria-hidden="true"> ↗</span></button>
        <p>{person.description}</p>
      </div>)}
    </div>
    <p>Pick your favourite in each category. Change your vote anytime.</p>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-red-700">{error} <button onClick={() => { setError(''); void load(); }} className="underline">Try again</button></p>}
    {!results && !error && <p className="mt-8">Loading votes…</p>}
    {results && <div className="mt-6 grid gap-4">{categories(football).map((category) => {
      const count = (choice: Choice) => results.totals.find((v) => v.category === category.id && v.choice === choice)?.count ?? 0;
      const total = count(left.id) + count(right.id);
      return <section key={category.id} className="rh-rate">
        <h3 className="text-xl font-bold">{category.title}</h3><p className="mt-1 text-sm text-zinc-400">{category.description}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">{pair.map(({id: choice, name}) => <button key={choice} disabled={!!busy} onClick={() => void vote(category.id, choice)} aria-pressed={results.mine[category.id] === choice} className="rh-choice">
          <span className="block font-bold">{name}</span><span className="mt-2 block text-sm text-zinc-400">{count(choice)} {count(choice) === 1 ? 'vote' : 'votes'} · {total ? Math.round(count(choice) / total * 100) : 0}% {results.mine[category.id] === choice && '· Your vote'}</span>
        </button>)}</div>
      </section>;
    })}</div>}
  </div>;
}
