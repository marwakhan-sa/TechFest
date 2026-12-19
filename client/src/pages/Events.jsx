import { useSearchParams } from 'react-router-dom';
import useResource from '../hooks/useResource';
import { Result, EventGrid } from '../components/FestivalUI';
import Field from '../components/Field';
export default function Events(){
  const [params,setParams]=useSearchParams();
  const change=(key,value)=>{const next=new URLSearchParams(params); if(value)next.set(key,value);else next.delete(key);next.delete('page');setParams(next,{replace:true});};
  const page=n=>{const next=new URLSearchParams(params);next.set('page',String(n));setParams(next);};
  const r=useResource('/events?'+params.toString());
  return <section className="wrap page"><h1>Events</h1>
    <div className="panel filters">
      <Field label="Search by title" id="search"><input id="search" type="search" value={params.get('search')||''} onChange={e=>change('search',e.target.value)} placeholder="Search events"/></Field>
      <Field label="Format" id="format"><select id="format" value={params.get('format')||''} onChange={e=>change('format',e.target.value)}><option value="">All formats</option><option>Workshop</option><option>Competition</option></select></Field>
      <Field label="State" id="state"><select id="state" value={params.get('state')||''} onChange={e=>change('state',e.target.value)}><option value="">All states</option>{['Upcoming','Open','Closed','Canceled'].map(s=><option key={s}>{s}</option>)}</select></Field>
      <Field label="Sort" id="sort"><select id="sort" value={params.get('sort')||''} onChange={e=>change('sort',e.target.value)}><option value="">Default</option><option value="feeAsc">Fee: low to high</option><option value="feeDesc">Fee: high to low</option><option value="closingAsc">Closing: earliest first</option><option value="closingDesc">Closing: latest first</option></select></Field>
      <button className="btn btn-secondary" onClick={()=>setParams({})}>Clear Filters</button>
    </div>
    <Result resource={r}>{d=><><p className="result-count" role="status">{d.total} matching {d.total===1?'event':'events'}</p><EventGrid events={d.events}/>{d.total>0&&<div className="pagination"><button className="btn btn-secondary" disabled={d.page===1} onClick={()=>page(d.page-1)}>Previous</button><span>Page {d.page} of {d.pages}</span><button className="btn btn-secondary" disabled={d.page===d.pages} onClick={()=>page(d.page+1)}>Next</button></div>}</>}</Result>
  </section>;
}
