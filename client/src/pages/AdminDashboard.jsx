import { useState } from 'react';
import { Link } from 'react-router-dom';
import useResource from '../hooks/useResource';
import {operation} from '../services/operation';
import {useAuth} from '../context/AuthContext';
import api,{parseError} from '../services/api';
import { useToast } from '../context/ToastContext';
import { Result, Clock, Stats, EventGrid, formatDate } from '../components/FestivalUI';
import Field from '../components/Field';
function FestivalSettings({festival:f,reload}){
  const [title,setTitle]=useState(f.title||''),[firstDate,setDate]=useState(f.firstDate||''),[initial,setInitial]=useState(f.clock||''),[next,setNext]=useState(f.clock||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const toast=useToast(),{user}=useAuth();
  async function submit(e,advance){e.preventDefault();setBusy(true);setError('');try{
    const r=advance?await operation('patch','/admin/festival/clock',{clock:next},user?.id):await api.put('/admin/festival',{title,firstDate,...(!f.configured&&{clock:initial})});
    toast.success(r.data.message);reload();
  }catch(err){setError(parseError(err).message);}finally{setBusy(false);}}
  return <>{error&&<p className="notice notice-error" role="alert">{error}</p>}
    <div className="two-col">
      <form className="panel form" onSubmit={e=>submit(e,false)}>
        <h2>Festival Configuration</h2><p className="hint">Profile ID: {f.profileId||'Not assigned'}</p>
        <Field label="Festival Title" id="festival-title"><input id="festival-title" required value={title} onChange={e=>setTitle(e.target.value)}/></Field>
        <Field label="First Festival Date" id="first-date" hint={f.datesLocked?'Dates are permanently locked after first publication.':'Three consecutive calendar days are calculated automatically.'}><input id="first-date" type="date" required value={firstDate} readOnly={f.datesLocked} onChange={e=>setDate(e.target.value)}/></Field>
        {f.configured&&<div className="hint">{f.dates.map(formatDate).join(' • ')}</div>}
        {!f.configured&&<Field label="Festival Clock (PKT)" id="initial-clock"><input id="initial-clock" type="datetime-local" step="60" required value={initial} onChange={e=>setInitial(e.target.value)}/></Field>}
        <button className="btn btn-primary" disabled={busy}>Save</button>
      </form>
      <form className="panel form" onSubmit={e=>submit(e,true)}><h2>Advance Clock</h2>
        <Clock festival={f}/><Field label="Festival Clock (PKT)" id="next-clock" hint="Select a strictly later minute. The clock never advances automatically."><input id="next-clock" type="datetime-local" step="60" required value={next} onChange={e=>setNext(e.target.value)} disabled={!f.configured}/></Field>
        <button className="btn btn-primary" disabled={busy||!f.configured}>Advance Clock</button>
      </form>
    </div>
  </>;
}
export default function AdminDashboard(){
  const r=useResource('/admin/dashboard');
  return <section className="wrap page"><div className="heading-row"><h1>Admin Dashboard</h1><div className="actions"><Link className="btn btn-secondary" to="/admin/users">Users</Link><Link className="btn btn-primary" to="/admin/operations">Festival Operations</Link></div></div><Result resource={r}>{d=><>
    <Clock festival={d.festival}/>
    <FestivalSettings key={JSON.stringify(d.festival)} festival={d.festival} reload={r.reload}/>
    <h2 className="section-heading">Accounts by role</h2><Stats values={d.users}/>
    <h2 className="section-heading">Festival-wide events</h2><Stats values={d.counts}/>
    <h2 className="section-heading">All event records</h2><EventGrid events={d.events} empty="No events have been created."/>
  </>}</Result></section>;
}
