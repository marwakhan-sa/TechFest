import { useState } from 'react';
import { Link } from 'react-router-dom';
import useResource from '../hooks/useResource';
import api,{parseError} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Result, Clock, Identity, EventGrid } from '../components/FestivalUI';
import Field from '../components/Field';
import {RegistrationSummary} from './Registration';
export function ParticipantDashboard(){
  const r=useResource('/participant/dashboard');
  return <section className="wrap page"><h1>Participant Dashboard</h1><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="panel"><h2>Welcome, {d.user.name}</h2><Identity user={d.user} profile/><Link className="btn btn-secondary" to="/participant/profile">My Profile</Link></div><RegistrationSummary/><div className="heading-row section-heading"><h2>Open Events</h2><Link to="/events">Browse Events</Link></div><EventGrid events={d.events} empty="There are no open events at the current festival clock."/></>}</Result></section>;
}
function ProfileForm({user}){
  const [name,setName]=useState(user.name),[university,setUniversity]=useState(user.university),[busy,setBusy]=useState(false),[error,setError]=useState(null);
  const toast=useToast(), {updateUser}=useAuth();
  async function submit(e){e.preventDefault();setBusy(true);setError(null);try{const r=await api.put('/participant/profile',{name,university});updateUser(r.data.user);setName(r.data.user.name);setUniversity(r.data.user.university);toast.success(r.data.message);}catch(err){setError(parseError(err));}finally{setBusy(false);}}
  return <form className="panel form" onSubmit={submit}>{error&&<p role="alert" className="notice notice-error">{error.message}</p>}
    <Field label="Name" id="name" error={error?.fields.name}><input id="name" value={name} onChange={e=>setName(e.target.value)} required/></Field>
    <Field label="Email" id="email"><input id="email" value={user.email} readOnly/></Field>
    <Field label="University" id="university" error={error?.fields.university}><input id="university" value={university} onChange={e=>setUniversity(e.target.value)} required/></Field>
    <Field label="Academic Division" id="division"><input id="division" value={user.academicDivision} readOnly/></Field>
    <button className="btn btn-primary" disabled={busy}>Save</button>
  </form>;
}
export function MyProfile(){const r=useResource('/participant/profile');return <section className="wrap page narrow"><h1>My Profile</h1><Result resource={r}>{d=><ProfileForm user={d.user}/>}</Result></section>;}
