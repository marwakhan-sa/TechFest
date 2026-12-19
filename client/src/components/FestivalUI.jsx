import { Link } from 'react-router-dom';
import Spinner from './Spinner';
export const formatTime = t => t ? t.replace('T',' at ')+' PKT' : 'Not configured';
export const formatDate = s => s ? new Intl.DateTimeFormat('en-PK',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z')) : 'Not configured';
export const money = n => 'PKR '+Number(n).toLocaleString('en-PK');
export function StateBadge({state}) {return <span className={'badge state-'+state?.toLowerCase()}>{state}</span>;}
export function Clock({festival}) {return <div className="clock"><span>Festival clock</span><strong>{formatTime(festival?.clock)}</strong></div>;}
export function Result({resource,children}) {
  if(resource.loading)return <Spinner/>;
  if(resource.error)return <div className="notice notice-error" role="alert">{resource.error} <button className="btn btn-secondary" onClick={resource.reload}>Retry</button></div>;
  return children(resource.data);
}
export function EventCard({event:e,children}) {
  return <article className="event-card">
    <div className="card-top"><span className="event-code">{e.code}</span><StateBadge state={e.state}/></div>
    <Link className="event-title" to={'/events/'+e.code}>{e.title}</Link>
    <div className="event-meta"><span>{e.format}</span><strong>{money(e.fee)}</strong></div>
    {e.vacancies!==undefined&&<div className="availability"><span><strong>{e.vacancies}</strong> vacancies</span><span><strong>{e.queueSize}</strong> waiting</span>{e.myStatus&&<span>Your status: <strong>{e.myStatus}</strong></span>}</div>}
    {e.isPublished&&<div className="session-info">{e.state==='Canceled'?'Canceled':e.session?formatDate(e.session.day)+' • '+e.session.start+'–'+e.session.end+' PKT • '+e.session.venueName:'Unscheduled'}</div>}
    <div className="deadline"><span>Registration closes</span><strong>{formatTime(e.closingTime)}</strong></div>
    {children}
  </article>;
}
export function EventGrid({events,empty='No events found.'}) {return events.length?<div className="event-grid">{events.map(e=><EventCard key={e.code} event={e}/>)}</div>:<div className="panel empty">{empty}</div>;}
export function Stats({values}) {return <div className="stats-grid">{Object.entries(values).map(([key,value])=><div className="stat" key={key}><span>{key}</span><strong>{value}</strong></div>)}</div>;}
export function Identity({user,profile=false}) {return <dl className="identity">
  <div><dt>Name</dt><dd>{user.name}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div>
  <div><dt>Role</dt><dd><span className={'badge badge-'+user.role}>{user.role}</span></dd></div>
  {profile&&<><div><dt>University</dt><dd>{user.university}</dd></div><div><dt>Academic Division</dt><dd>{user.academicDivision}</dd></div></>}
</dl>;}
