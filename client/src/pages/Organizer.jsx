import { useState } from 'react';
import { Link } from 'react-router-dom';
import useResource from '../hooks/useResource';
import api,{parseError} from '../services/api';
import { useToast } from '../context/ToastContext';
import { Result,Clock,Stats,EventCard } from '../components/FestivalUI';
import Field from '../components/Field';
const empty={code:'',title:'',description:'',format:'Workshop',capacity:'',fee:'0',openingTime:'',closingTime:''};
export function OrganizerDashboard(){
  const r=useResource('/organizer/dashboard');
  return <section className="wrap page"><h1>Organizer Dashboard</h1><Result resource={r}>{d=><><Clock festival={d.festival}/><h2 className="section-heading">Your events</h2><Stats values={d.counts}/><div className="actions section-heading"><Link className="btn btn-primary" to="/organizer/events">Manage Events</Link></div></>}</Result></section>;
}
function Editor({event,festival,onDone,onCancel}){
  const [f,setF]=useState(event?Object.fromEntries(Object.keys(empty).map(k=>[k,event[k]])):empty);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const toast=useToast();const locked=event?.isPublished&&event.state!=='Upcoming';
  const set=k=>e=>setF(s=>({...s,[k]:e.target.value}));
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{
    const payload={...f,capacity:Number(f.capacity),fee:Number(f.fee)};
    const r=event?await api.put('/organizer/events/'+event.code,payload):await api.post('/organizer/events',payload);
    toast.success(r.data.message);onDone();
  }catch(err){setError(parseError(err).message);}finally{setBusy(false);}}
  return <form className="panel form editor" onSubmit={submit}>
    <h2>{event?'Edit '+event.code:'Create Event'}</h2>
    {locked&&<p className="hint">Registration has opened. Only Title and Description can be changed.</p>}
    {error&&<p role="alert" className="notice notice-error">{error}</p>}
    <div className="form-grid">
      <Field label="Event Code" id="code" hint="Uppercase letters and digits only. Cannot be changed."><input id="code" required pattern="[A-Z0-9]+" value={f.code} onChange={set('code')} readOnly={!!event}/></Field>
      <Field label="Title" id="title"><input id="title" value={f.title} onChange={set('title')} required/></Field>
    </div>
    <Field label="Description" id="description"><textarea id="description" rows="4" value={f.description} onChange={set('description')} required/></Field>
    <div className="form-grid">
      <Field label="Format" id="format"><select id="format" value={f.format} onChange={set('format')} disabled={locked}><option>Workshop</option><option>Competition</option></select></Field>
      <Field label="Capacity" id="capacity" hint={f.format==='Workshop'?'One entry per attendee':'One entry per team'}><input id="capacity" type="number" min="1" max="24" step="1" required value={f.capacity} onChange={set('capacity')} readOnly={locked}/></Field>
      <Field label="Entry Fee (PKR)" id="fee"><input id="fee" type="number" min="0" max="4000" step="1" required value={f.fee} onChange={set('fee')} readOnly={locked}/></Field>
      <div/>
      <Field label="Opening Time (PKT)" id="openingTime"><input id="openingTime" type="datetime-local" step="60" required value={f.openingTime} onChange={set('openingTime')} readOnly={locked}/></Field>
      <Field label="Closing Time (PKT)" id="closingTime" hint={festival.firstDate?'Must be before '+festival.firstDate+' at 00:00 PKT.':''}><input id="closingTime" type="datetime-local" step="60" required value={f.closingTime} onChange={set('closingTime')} readOnly={locked}/></Field>
    </div>
    <div className="actions"><button className="btn btn-primary" disabled={busy}>{event?'Save':'Create Event'}</button><button type="button" className="btn btn-secondary" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </form>;
}
export function ManageEvents(){
  const [search,setSearch]=useState(''),[editing,setEditing]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState('');
  const r=useResource('/organizer/events?search='+encodeURIComponent(search)), toast=useToast();
  async function action(e){const verb=e.isPublished?'unpublish':'publish';setBusy(e.code);setError('');try{const response=await api.patch('/organizer/events/'+e.code+'/'+verb);toast.success(response.data.message);setEditing(null);r.reload();}catch(err){setError(parseError(err).message);}finally{setBusy('');}}
  return <section className="wrap page"><h1>Manage Events</h1>
    <div className="heading-row"><Field label="Search by title or code" id="owned-search"><input id="owned-search" type="search" value={search} onChange={e=>setSearch(e.target.value)}/></Field><button className="btn btn-primary" disabled={!r.data?.festival.configured} onClick={()=>{setEditing('new');setError('');}}>Create Event</button></div>
    {error&&<p className="notice notice-error" role="alert">{error}</p>}
    {editing&&r.data&&<Editor key={editing==='new'?'new':editing.code} event={editing==='new'?null:editing} festival={r.data.festival} onDone={()=>{setEditing(null);r.reload();}} onCancel={()=>setEditing(null)}/>}
    <Result resource={r}>{d=><><Clock festival={d.festival}/>{!d.festival.configured&&<p className="notice notice-error">Ask the administrator to configure the festival before creating events.</p>}
    <p className="result-count">{d.events.length} owned events</p><div className="event-grid">{d.events.map(e=><EventCard key={e.code} event={e}><Link className="btn btn-secondary" to={'/organizer/events/'+e.code+'/entries'}>View Entries</Link>{e.isPublished&&e.state!=='Canceled'&&<Link className="btn btn-primary" to={'/organizer/events/'+e.code+'/program'}>Program & Attendance</Link>}<p className="hint">Opens: {e.openingTime.replace('T',' ')} PKT</p><div className="actions"><button className="btn btn-secondary" disabled={!!busy||e.state==='Canceled'} onClick={()=>{setEditing(e);setError(''); window.scrollTo({top:0,behavior:'smooth'});}}>Edit</button><button className="btn btn-primary" disabled={!!busy||!!e.session||e.state==='Canceled'||d.festival.clock>=e.openingTime} onClick={()=>action(e)}>{e.isPublished?'Unpublish':'Publish'}</button></div>{d.festival.clock>=e.openingTime&&<p className="hint">Publication changes are locked from opening.</p>}</EventCard>)}</div>{!d.events.length&&<div className="panel empty">No owned events found.</div>}</>}</Result>
  </section>;
}
