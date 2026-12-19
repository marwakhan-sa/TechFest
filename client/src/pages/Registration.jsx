import {useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import useResource from '../hooks/useResource';
import {operation} from '../services/operation';
import api,{parseError} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {Clock,Result,Stats,formatTime,StateBadge} from '../components/FestivalUI';
import Field from '../components/Field';

const endpoint='/participant/registration';
const active=s=>['Confirmed','Waiting'].includes(s);
const linkEvent=code=>'/events/'+encodeURIComponent(code);
const displayTime=t=>t?formatTime(t):'—';
function useAction(reload){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const toast=useToast(),{user}=useAuth();
  async function run(method,url,body={}){
    if(busy)return false;
    setBusy(true);setError('');
    try{const r=await operation(method,url,body,user?.id);toast.success(r.data.message);reload();return true;}
    catch(e){setError(parseError(e).message);return false;}
    finally{setBusy(false);}
  }
  return {busy,error,run};
}
function ErrorLine({action}){return action.error?<p role="alert" className="notice notice-error">{action.error}</p>:null;}
function Status({status}){return <span className={'badge entry-'+String(status).toLowerCase().replaceAll(' ','-')}>{status}</span>}
export function RegistrationSummary(){
  const r=useResource(endpoint);
  return <Result resource={r}>{d=><><Stats values={{'Confirmed entries':d.confirmed,'Remaining allowance':d.remaining,'Waiting entries':d.entries.filter(e=>e.status==='Waiting').length,'Unread notices':d.unread}}/><div className="actions section-heading"><Link className="btn btn-primary" to="/participant/entries">My Entries</Link><Link className="btn btn-secondary" to="/participant/teams">My Teams</Link><Link className="btn btn-secondary" to="/participant/invitations">Invitations</Link><Link className="btn btn-secondary" to="/participant/notices">Notices ({d.unread})</Link><Link className="btn btn-secondary" to="/participant/schedule">My Schedule</Link><Link className="btn btn-secondary" to="/participant/statements">My Statements</Link><Link className="btn btn-secondary" to="/participant/results">My Results</Link></div></>}</Result>;
}
export function EventRegistration({event,reload}){
  const {user}=useAuth();
  if(user?.role!=='participant')return null;
  return <ParticipantEventRegistration event={event} reload={reload}/>;
}
function ParticipantEventRegistration({event:e,reload}){
  const r=useResource(endpoint);
  const action=useAction(()=>{r.reload();reload();});
  return <Result resource={r}>{d=>{
    const t=d.teams.find(t=>t.eventCode===e.code);
    const own=d.entries.find(x=>x.eventCode===e.code&&active(x.status));
    return <RegistrationActions e={e} d={d} team={t} own={own} action={action}/>;
  }}</Result>;
}
// Use the authenticated account ID for all captain controls (the API checks it again).
function RegistrationActions({e,d,team:t,own,action}){
  const {user}=useAuth();const me=user.id||user._id;
  const allowed=e.state==='Open'&&!own&&(e.format==='Workshop'||(t?.captain===me&&t.members.length>=2&&t.members.length<=4));
  return <div className="panel registration-panel"><h2>Registration</h2>
    <p><strong>Your status:</strong> <Status status={own?.status||e.myStatus||'Not entered'}/></p>
    <p>Confirmed: {d.confirmed}/5 · Remaining allowance: {d.remaining}</p>
    <ErrorLine action={action}/>
    {e.format==='Competition'&&<p>{t?<>Your team: <strong>{t.name}</strong> ({t.members.length}/4 members). <Link to="/participant/teams">Manage team</Link></>:<Link to={'/participant/teams?event='+encodeURIComponent(e.code)}>Form or manage a team</Link>}</p>}
    {e.state==='Open'&&e.format==='Competition'&&!own&&t&&t.captain!==me&&<p className="hint">Only your captain can submit the team.</p>}
    {e.state==='Open'&&e.format==='Competition'&&!own&&t?.captain===me&&t.members.length<2&&<p className="hint">At least two accepted members are required.</p>}
    {allowed&&<button className="btn btn-primary" disabled={action.busy} onClick={()=>action.run('post','/participant/events/'+e.code+'/entries',e.format==='Competition'?{teamId:t.id}:{})}>{e.vacancies>0?'Request Place':'Join Waiting List'}</button>}
    {own&&e.state==='Open'&&own.captain===me&&<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/entries/'+own.id+'/withdraw')}>Withdraw Entry</button>}
    {e.state!=='Open'&&<p className="hint">Requests are only accepted while registration is open.</p>}
    <p className="hint">Waiting uses no allowance. A team confirmation counts for every member.</p>
  </div>;
}
function Roster({members,captain}){
  return <ul className="plain-list roster">{members.map(m=><li key={m.userId}><strong>{m.name}</strong>{m.userId===captain&&<span className="badge">Captain</span>}<span>{m.email} · Division {m.division}</span></li>)}</ul>;
}
function EntryRecord({entry:e,action,organizer=false}){
  const {user}=useAuth();const [reason,setReason]=useState('');
  const me=user.id||user._id;
  const canWithdraw=active(e.status)&&e.eventState==='Open'&&(organizer||e.captain===me);
  return <article className="panel entry-record">
    <div className="card-top"><Link to={linkEvent(e.eventCode)}><strong>{e.eventCode}</strong></Link><Status status={e.status}/></div>
    <h3>{e.teamName||'Individual workshop entry'}</h3>
    <dl className="identity"><div><dt>Entry ID</dt><dd>{e.id}</dd></div><div><dt>Submitted</dt><dd>{displayTime(e.submittedAt)}</dd></div><div><dt>Confirmed</dt><dd>{displayTime(e.confirmedAt)}</dd></div><div><dt>Division</dt><dd>{e.division}</dd></div>{e.position!=null&&<div><dt>Queue position</dt><dd>{e.position}</dd></div>}{e.resolvedAt&&<div><dt>Ended</dt><dd>{displayTime(e.resolvedAt)}</dd></div>}{e.reason&&<div><dt>Reason</dt><dd>{e.reason}</dd></div>}</dl>
    <h4>Original roster</h4><Roster members={e.roster} captain={e.teamId?e.captain:null}/>
    {organizer&&e.status==='Waiting'&&<div className="blocking"><strong>Members blocking claim</strong>{e.blockingMembers.length?<ul>{e.blockingMembers.map(m=><li key={m.userId}>{m.name} ({m.email}) — {m.confirmed}/5 confirmed {m.limitReached&&'• allowance reached'} {m.conflictingEvents?.length>0&&'• schedule conflict: '+m.conflictingEvents.join(', ')}</li>)}</ul>:<p>None — eligible</p>}</div>}
    {canWithdraw&&(organizer?<form className="form compact" onSubmit={ev=>{ev.preventDefault();action.run('patch','/entries/'+e.id+'/withdraw',{reason});}}><Field label="Withdrawal reason" id={'reason-'+e.id}><input id={'reason-'+e.id} required maxLength={500} value={reason} onChange={ev=>setReason(ev.target.value)}/></Field><button className="btn btn-secondary" disabled={action.busy}>Withdraw Entry</button></form>:<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/entries/'+e.id+'/withdraw')}>Withdraw Entry</button>)}
  </article>;
}
export function MyEntries(){
  const r=useResource(endpoint);const action=useAction(r.reload);
  return <section className="wrap page"><h1>My Entries</h1><ErrorLine action={action}/><Result resource={r}>{d=><><Clock festival={d.festival}/><Stats values={{Confirmed:d.confirmed,'Remaining allowance':d.remaining,Waiting:d.entries.filter(e=>e.status==='Waiting').length}}/><h2 className="section-heading">Entry history</h2>{d.entries.length?<div className="registration-grid">{d.entries.map(e=><EntryRecord key={e.id} entry={e} action={action}/>)}</div>:<div className="panel empty">No entries yet. <Link to="/events">Browse Events</Link></div>}</>}</Result></section>;
}
function TeamCreate({competitions,action,teams}){
  const preferred=new URLSearchParams(location.search).get('event');
  const available=competitions.filter(e=>!teams.some(t=>t.eventCode===e.code));
  const [code,setCode]=useState(available.some(x=>x.code===preferred)?preferred:available[0]?.code||''),[name,setName]=useState('');
  return <form className="panel form" onSubmit={e=>{e.preventDefault();action.run('post','/participant/teams',{eventCode:code,name});}}><h2>Form a Team</h2>
    {available.length?<><Field label="Competition" id="team-event"><select id="team-event" required value={code} onChange={e=>setCode(e.target.value)}>{available.map(e=><option key={e.code} value={e.code}>{e.code} — {e.title}</option>)}</select></Field><Field label="Team Name" id="team-name"><input id="team-name" value={name} onChange={e=>setName(e.target.value)} maxLength={100} required/></Field><button className="btn btn-primary" disabled={action.busy}>Form Team</button></>:<p>No other open competitions available for forming a team.</p>}
  </form>;
}
function TeamCard({team:t,action}){
  const {user}=useAuth();const me=user.id||user._id,isCaptain=t.captain===me, editable=t.eventState==='Open'&&!t.activeEntry;
  const [email,setEmail]=useState(''),[target,setTarget]=useState('');
  return <article className="panel team-card"><div className="card-top"><Link to={linkEvent(t.eventCode)}>{t.eventCode}</Link><Status status={t.status}/></div>
    <h2>{t.name}</h2><p><StateBadge state={t.eventState}/> · {t.members.length}/4 accepted · {t.activeEntry?'Roster and captaincy locked':'Roster unlocked'}</p>
    <h3>Accepted roster</h3><Roster members={t.members} captain={t.captain}/>
    <h3>Outstanding invitations ({t.outstanding.length})</h3>
    {t.outstanding.length?<ul className="plain-list">{t.outstanding.map(i=><li key={i.id} className="invite-row"><span>{i.recipientName} ({i.recipientEmail})<small>Sent {displayTime(i.submittedAt)}</small></span>{isCaptain&&editable&&<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/participant/invitations/'+i.id+'/revoke')}>Revoke</button>}</li>)}</ul>:<p className="hint">None outstanding.</p>}
    {editable&&isCaptain&&<><form className="form compact" onSubmit={async e=>{e.preventDefault();if(await action.run('post','/participant/teams/'+t.id+'/invitations',{email}))setEmail('');}}><Field label="Invite participant by email" id={'invite-'+t.id}><input id={'invite-'+t.id} type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></Field><button className="btn btn-secondary" disabled={action.busy||t.members.length>=4}>Send Invitation</button></form>
    {t.members.length>1&&<form className="form compact" onSubmit={e=>{e.preventDefault();action.run('patch','/participant/teams/'+t.id+'/transfer',{memberId:target});}}><Field label="Transfer captaincy to" id={'lead-'+t.id}><select id={'lead-'+t.id} required value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select a member</option>{t.members.filter(m=>m.userId!==me).map(m=><option key={m.userId} value={m.userId}>{m.name}</option>)}</select></Field><button className="btn btn-secondary" disabled={action.busy}>Transfer Captaincy</button></form>}
    <div className="actions"><Link className="btn btn-primary" to={linkEvent(t.eventCode)}>Enter Competition</Link></div></>}
    {editable&&!isCaptain&&<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/participant/teams/'+t.id+'/leave')}>Leave Team</button>}
    {editable&&isCaptain&&<p className="hint">To leave, first transfer captaincy to another accepted member.</p>}
  </article>;
}
export function MyTeams(){
  const r=useResource(endpoint),action=useAction(r.reload);
  return <section className="wrap page"><h1>My Teams</h1><ErrorLine action={action}/><Result resource={r}>{d=><><Clock festival={d.festival}/><TeamCreate competitions={d.competitions} teams={d.teams} action={action}/><h2 className="section-heading">Your competition teams</h2>{d.teams.length?<div className="registration-grid">{d.teams.map(t=><TeamCard key={t.id} team={t} action={action}/>)}</div>:<div className="panel empty">You have not joined any teams yet.</div>}</>}</Result></section>;
}
function InviteRecord({invite:i,action,d}){
  const {user}=useAuth();const me=user.id||user._id;const captain=d.teams.some(t=>t.id===i.teamId&&t.captain===me);
  return <article className="panel entry-record"><div className="card-top"><Link to={linkEvent(i.eventCode)}>{i.eventCode}</Link><Status status={i.status}/></div><h3>{i.teamName}</h3>
    <dl className="identity"><div><dt>Sender</dt><dd>{i.senderName} ({i.senderEmail})</dd></div><div><dt>Recipient</dt><dd>{i.recipientName} ({i.recipientEmail})</dd></div><div><dt>Sent</dt><dd>{displayTime(i.submittedAt)}</dd></div><div><dt>Outcome time</dt><dd>{displayTime(i.resolvedAt)}</dd></div>{i.reason&&<div><dt>Reason</dt><dd>{i.reason}</dd></div>}</dl>
    {i.status==='Pending'&&<div className="actions">{i.direction==='Received'&&<><button className="btn btn-primary" disabled={action.busy} onClick={()=>action.run('patch','/participant/invitations/'+i.id+'/accept')}>Accept</button><button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/participant/invitations/'+i.id+'/decline')}>Decline</button></>}{captain&&<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/participant/invitations/'+i.id+'/revoke')}>Revoke</button>}</div>}
  </article>;
}
export function Invitations(){
  const r=useResource(endpoint),action=useAction(r.reload);
  return <section className="wrap page"><h1>Invitations</h1><ErrorLine action={action}/><Result resource={r}>{d=><><Clock festival={d.festival}/>{[['Received','Received invitations'],['Sent','Sent invitations'],['Team','Team invitations (as current captain)']].map(([type,title])=>{const items=d.invitations.filter(i=>i.direction===type);return <div key={type}><h2 className="section-heading">{title}</h2>{items.length?<div className="registration-grid">{items.map(i=><InviteRecord key={i.id} invite={i} action={action} d={d}/>)}</div>:<p className="panel empty">No {type.toLowerCase()} invitations.</p>}</div>})}</>}</Result></section>;
}
export function Notices(){
  const r=useResource(endpoint),action=useAction(r.reload);
  return <section className="wrap page narrow"><h1>Notices</h1><ErrorLine action={action}/><Result resource={r}>{d=><><Clock festival={d.festival}/><h2>{d.unread} unread</h2>{d.notices.length?d.notices.map(n=><article key={n.id} className={'panel notice-record '+(!n.readAt?'unread':'')}><div className="card-top"><Link to={linkEvent(n.eventCode)}>{n.eventCode}</Link><span className="badge">{n.readAt?'Read':'Unread'}</span></div><h3>{n.action}</h3><p>{n.message}</p><p className="hint">{displayTime(n.at)}</p>{n.entryId&&<p className="hint">Entry ID: {n.entryId}</p>}{!n.readAt&&<button className="btn btn-secondary" disabled={action.busy} onClick={()=>action.run('patch','/participant/notices/'+n.id+'/read')}>Mark as Read</button>}</article>):<p className="panel empty">No notices yet.</p>}</>}</Result></section>;
}
export function OrganizerEntries(){
  const {code}=useParams(),r=useResource('/organizer/events/'+encodeURIComponent(code)+'/entries'),action=useAction(r.reload);
  return <section className="wrap page"><Link to="/organizer/events">← Manage Events</Link><h1>Event Entries</h1><ErrorLine action={action}/><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="heading-row"><h2>{d.event.code} — {d.event.title}</h2><StateBadge state={d.event.state}/></div><Stats values={{Capacity:d.event.capacity,Occupancy:d.event.occupancy,Vacancies:d.event.vacancies,'Queue size':d.event.queueSize}}/>{[['Waiting','Ordered waiting claims'],['Confirmed','Confirmed entries'],['Withdrawn','Withdrawn entries'],['Expired','Expired entries']].map(([status,title])=>{const entries=d.entries.filter(e=>e.status===status);return <div key={status}><h2 className="section-heading">{title} ({entries.length})</h2>{entries.length?<div className="registration-grid">{entries.map(e=><EntryRecord key={e.id} entry={{...e,eventState:d.event.state}} action={action} organizer/>)}</div>:<p className="panel empty">No {status.toLowerCase()} entries.</p>}</div>})}</>}</Result></section>;
}
