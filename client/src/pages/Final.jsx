import {useState,useId} from 'react';
import {Link,useParams,useSearchParams} from 'react-router-dom';
import useResource from '../hooks/useResource';
import {operation} from '../services/operation';
import {parseError} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {Clock,Result,Stats,Identity,EventCard,StateBadge,formatDate,formatTime,money} from '../components/FestivalUI';
import Field from '../components/Field';

const criteria=['Design','Execution','Impact'];
const sessionText=s=>s?formatDate(s.day)+' • '+s.start+'–'+s.end+' PKT • '+s.venueName:'Unscheduled';
const dt=t=>t?formatTime(t):'—';
const path=code=>'/organizer/events/'+code;
const empty=(t)=> <div className="panel empty">{t}</div>;
function useAction(reload){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const toast=useToast(),{user}=useAuth();
 async function run(method,url,body={}){
  if(busy)return false;setBusy(true);setError('');
  try{const r=await operation(method,url,body,user?.id);toast.success(r.data.message||'Saved.');reload?.();return true;}
  catch(e){setError(parseError(e).message);return false;}finally{setBusy(false);}
 }
 return {busy,error,run};
}
const ErrorLine=({action})=>action.error?<p role="alert" className="notice notice-error">{action.error}</p>:null;
const Btn=({children,action,onClick,disabled=false,type='button',secondary=false})=><button type={type} className={'btn '+(secondary?'btn-secondary':'btn-primary')} onClick={onClick} disabled={disabled||action?.busy}>{children}</button>;
function TextField({label,value,onChange,type='text',required=true,min,max,step,placeholder,readOnly=false}){
 const id=useId();return <Field label={label} id={id}><input id={id} type={type} value={value} onChange={e=>onChange(e.target.value)} required={required} min={min} max={max} step={step} placeholder={placeholder} readOnly={readOnly}/></Field>;
}
function Select({label,value,onChange,options,disabled=false,required=false}){
 const id=useId();return <Field label={label} id={id}><select id={id} value={value} onChange={e=>onChange(e.target.value)} disabled={disabled} required={required}>{options.map(x=>{const v=typeof x==='string'?x:x.value;return <option key={v} value={v}>{typeof x==='string'?x:x.label}</option>})}</select></Field>;
}
function Area({label,value,onChange,required=true}){const id=useId();return <Field label={label} id={id}><textarea id={id} required={required} value={value} onChange={e=>onChange(e.target.value)} rows="3" maxLength={2000}/></Field>;}
function Details({rows}){return <dl className="identity">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v??'—'}</dd></div>)}</dl>;}
function Page({title,children,back}){return <section className="wrap page">{back&&<Link to={back.to}>← {back.label}</Link>}<h1>{title}</h1>{children}</section>}
function useFilters(){const [params,setParams]=useSearchParams();return [params,(k,v)=>{const next=new URLSearchParams(params);if(v)next.set(k,v);else next.delete(k);if(k!=='page')next.delete('page');if(k==='event')next.delete('version');setParams(next,{replace:true});},()=>setParams({})];}

export function Program(){
 const [params,change,clear]=useFilters(),r=useResource('/program?'+params.toString());
 return <Page title="Festival Program"><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="panel form-grid">
  <Select label="Festival day" value={params.get('day')||''} onChange={v=>change('day',v)} options={[{value:'',label:'All three days'},...d.festival.dates.map(day=>({value:day,label:formatDate(day)}))]}/>
  <Select label="Venue" value={params.get('venue')||''} onChange={v=>change('venue',v)} options={[{value:'',label:'All venues'},...d.venues.map(v=>({value:v.code,label:v.code+' — '+v.name}))]}/>
  <Btn onClick={clear} secondary>Clear Filters</Btn></div>
  {d.festival.dates.filter(day=>!params.get('day')||params.get('day')===day).map(day=><div key={day}><h2 className="section-heading">{formatDate(day)}</h2><div className="event-grid">{d.scheduled.filter(e=>e.session.day===day).map(e=><EventCard key={e.code} event={e}/>)}</div>{!d.scheduled.some(e=>e.session.day===day)&&empty('No scheduled sessions for this day and venue.')}</div>)}
  <h2 className="section-heading">Unscheduled events ({d.unscheduled.length})</h2><p className="hint">Registration remains available when these events are open.</p><div className="event-grid">{d.unscheduled.map(e=><EventCard key={e.code} event={e}/>)}</div>{!d.unscheduled.length&&empty('No unscheduled events.')}
  <h2 className="section-heading">Canceled events ({d.canceled.length})</h2><div className="event-grid">{d.canceled.map(e=><EventCard key={e.code} event={e}><p>{e.cancelReason}</p></EventCard>)}</div>{!d.canceled.length&&empty('No canceled events.')}
 </>}</Result></Page>;
}
function ScheduleList({title,rows}){return <><h2 className="section-heading">{title} ({rows.length})</h2>{rows.length?<div className="event-grid">{rows.map(e=><article className="event-card" key={e.id}><div className="card-top"><Link to={'/events/'+e.eventCode}>{e.eventCode}</Link><StateBadge state={e.status}/></div><h3>{e.title}</h3>{e.teamName&&<p>{e.teamName}</p>}<p className="session-info">{sessionText(e.session)}</p><p className="hint">Entry: {e.id}</p></article>)}</div>:empty('None.')}</>}
export function MySchedule(){const r=useResource('/participant/schedule');return <Page title="My Schedule"><Result resource={r}>{d=><><Clock festival={d.festival}/><ScheduleList title="Confirmed sessions" rows={d.confirmed}/><ScheduleList title="Waiting entries" rows={d.waiting}/><ScheduleList title="Unscheduled commitments" rows={d.unscheduled}/><ScheduleList title="Past and withdrawn entries" rows={d.history}/></>}</Result></Page>}

function PaymentForm({s,reload}){
 const [ref,setRef]=useState(''),action=useAction(reload);
 return <form className="form compact" onSubmit={e=>{e.preventDefault();action.run('post','/participant/statements/'+s.entryId+'/pay',{reference:ref,amount:s.balance});}}><p className="hint">Simulation only. No bank or card details. Pay the entire balance: {money(s.balance)}.</p><TextField label="Payment reference" value={ref} onChange={setRef}/><ErrorLine action={action}/><Btn action={action} type="submit">Submit Simulated Payment</Btn></form>
}
function PaymentDecision({payment,reload}){
 const [reason,setReason]=useState(''),[decision,setDecision]=useState('Verified'),action=useAction(reload);
 return <form className="form compact" onSubmit={e=>{e.preventDefault();action.run('patch','/admin/payments/'+payment.id,{decision,reason});}}><Select label="Payment decision" value={decision} onChange={setDecision} options={['Verified','Rejected']}/>{decision==='Rejected'&&<TextField label="Rejection reason" value={reason} onChange={setReason}/>}<ErrorLine action={action}/><Btn type="submit" action={action}>{decision==='Verified'?'Verify Payment':'Reject Payment'}</Btn></form>
}
function RefundForm({s,reload}){
 const [amount,setAmount]=useState(''),[tx,setTx]=useState(''),action=useAction(reload);
 return <form className="form compact" onSubmit={e=>{e.preventDefault();action.run('post','/admin/statements/'+s.entryId+'/refund',{transactionId:tx,amount:Number(amount)});}}><TextField label="Refund installment (PKR)" type="number" value={amount} onChange={setAmount} min={1} max={s.refundDue} step="1"/><TextField label="Distinct transaction ID" value={tx} onChange={setTx}/><ErrorLine action={action}/><Btn type="submit" action={action}>Record Refund</Btn></form>
}
function Statement({s,admin=false,reload}){
 const pending=s.payments.some(p=>p.status==='Pending');
 return <article className="panel invoice"><div className="card-top"><Link to={'/events/'+s.eventCode}>{s.eventCode}</Link><StateBadge state={s.status}/></div><h3>{s.teamName||'Individual entry'}{s.payer?' • '+s.payer:''}</h3>
 <Details rows={ [['Entry ID',s.entryId],['Confirmed at',dt(s.confirmedAt)],['Entry status',s.entryStatus],['Original fee',money(s.originalFee)],['Discount',s.discountPercent+'% ('+money(s.discount)+')'],['Charge',money(s.charge)],['Verified amount',money(s.verifiedAmount)],['Outstanding balance',money(s.balance)],['Refund entitlement',money(s.refundEntitlement)],['Refund paid',money(s.refundPaid)],['Refund still due',money(s.refundDue)],...(s.voidReason?[['Void reason',s.voidReason]]:[])] }/>
 <h4>Payment history</h4>{s.payments.length?s.payments.map(p=><div className="history-row" key={p.id}><div className="card-top"><strong>{p.reference}</strong><StateBadge state={p.status}/></div><Details rows={ [['Amount',money(p.amount)],['Submitted',dt(p.submittedAt)],['Decided',dt(p.decidedAt)],['Reason',p.reason||'—']] }/>{admin&&p.status==='Pending'&&<PaymentDecision payment={p} reload={reload}/>}</div>):<p className="hint">No payment submissions.</p>}
 <h4>Refund installments</h4>{s.refunds.length?s.refunds.map(p=><div className="history-row" key={p.id}><strong>{money(p.amount)}</strong><p>{p.transactionId} • {dt(p.at)}</p></div>):<p className="hint">No installments recorded.</p>}
 {!admin&&s.canPay&&!pending&&<PaymentForm s={s} reload={reload}/>}
 {!admin&&pending&&<p className="notice">Awaiting administrator verification.</p>}
 {admin&&s.refundDue>0&&<RefundForm s={s} reload={reload}/>}
 </article>
}
export function MyStatements(){const r=useResource('/participant/statements');return <Page title="My Statements"><p>One invoice for each confirmed entry, including withdrawn entries. All original members retain this history.</p><Result resource={r}>{d=>d.statements.length?<div className="registration-grid">{d.statements.map(s=><Statement key={s.id} s={s} reload={r.reload}/>)}</div>:empty('No confirmed-entry statements yet.')}</Result></Page>}
const adminLinks=[['/admin/venues','Venues'],['/admin/finance','Finance'],['/admin/cancellations','Cancellations'],['/admin/appeals','Appeals'],['/admin/audit','Audit']];
function AdminLinks(){return <div className="actions final-tabs">{adminLinks.map(([to,label])=><Link className="btn btn-secondary" key={to} to={to}>{label}</Link>)}</div>}
export function AdminOperations(){return <Page title="Festival Operations"><div className="panel"><h2>Manage the festival program</h2><AdminLinks/></div></Page>}
export function AdminFinance(){
 const [params,change,clear]=useFilters(),[search,setSearch]=useState(params.get('search')||''),r=useResource('/admin/finance?'+params.toString());
 return <Page title="Finance"><AdminLinks/><Result resource={r}>{d=><><div className="panel form-grid">
  <Select label="Organizer" value={params.get('organizer')||''} onChange={v=>change('organizer',v)} options={[{value:'',label:'All organizers'},...d.organizers.map(u=>({value:u._id,label:u.name}))]}/>
  <Select label="Event" value={params.get('event')||''} onChange={v=>change('event',v)} options={[{value:'',label:'All events'},...d.events.filter(e=>!params.get('organizer')||e.organizer===params.get('organizer')||e.code===params.get('event')).map(e=>({value:e.code,label:e.code+' — '+e.title}))]}/>
  <form className="form compact" onSubmit={e=>{e.preventDefault();change('search',search);}}><TextField label="Entry ID or payment reference" value={search} onChange={setSearch} required={false}/><Btn type="submit">Search</Btn></form>
  <Btn onClick={()=>{setSearch('');clear();}} secondary>Clear Filters</Btn></div>
  <h2 className="section-heading">Entry counts</h2><Stats values={d.counts}/><h2 className="section-heading">Financial totals</h2><Stats values={{'Verified receipts':money(d.totals.receipts),'Refunds paid':money(d.totals.refundsPaid),'Refunds outstanding':money(d.totals.refundsOutstanding),'Net cash retained':money(d.totals.net)}}/>
  <h2 className="section-heading">Statements ({d.statements.length})</h2><div className="registration-grid">{d.statements.map(s=><Statement key={s.id} s={s} admin reload={r.reload}/>)}</div>{!d.statements.length&&empty('No matching invoices.')}
 </>}</Result></Page>;
}
function VenueForm({venue,reload}){
 const [code,setCode]=useState(venue?.code||''),[name,setName]=useState(venue?.name||''),[seats,setSeats]=useState(venue?.seats||''),a=useAction(reload);
 return <form className="panel form" onSubmit={e=>{e.preventDefault();a.run(venue?'put':'post',venue?'/admin/venues/'+encodeURIComponent(code):'/admin/venues',{...(venue?{}:{code}),name,seats:Number(seats)});}}><h3>{venue?'Edit '+venue.code:'Create venue'}</h3><TextField label="Venue code" value={code} onChange={setCode} readOnly={!!venue}/><TextField label="Venue name" value={name} onChange={setName}/><TextField label="Seat count" type="number" min={1} step="1" value={seats} onChange={setSeats}/><ErrorLine action={a}/><Btn type="submit" action={a}>{venue?'Save Venue':'Create Venue'}</Btn></form>;
}
export function AdminVenues(){const r=useResource('/admin/program');return <Page title="Venues"><AdminLinks/><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="registration-grid"><VenueForm reload={r.reload}/>{d.venues.map(v=><VenueForm key={v.code} venue={v} reload={r.reload}/>)}</div><h2 className="section-heading">Current allocations</h2><div className="event-grid">{d.events.filter(e=>e.session).map(e=><EventCard key={e.code} event={e}/>)}</div></>}</Result></Page>}
function CancelCard({e,reload}){const [reason,setReason]=useState(''),a=useAction(reload);return <EventCard event={e}>{e.state==='Canceled'?<p>{e.cancelReason}</p>:e.attendance?<p className="hint">Attendance {e.attendance.toLowerCase()}: cancellation locked.</p>:<form className="form compact" onSubmit={x=>{x.preventDefault();if(window.confirm('Permanently cancel '+e.code+'? Active entries will be withdrawn and verified payments fully refundable.'))a.run('post','/admin/events/'+e.code+'/cancel',{reason});}}><TextField label="Cancellation reason" value={reason} onChange={setReason} required={false}/><ErrorLine action={a}/><Btn action={a} type="submit" secondary>Cancel Event</Btn></form>}</EventCard>}
export function AdminCancellations(){const r=useResource('/admin/program');return <Page title="Cancellations"><AdminLinks/><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="event-grid">{d.events.map(e=><CancelCard key={e.code} e={e} reload={r.reload}/>)}</div></>}</Result></Page>}

const times=Array.from({length:19},(_,i)=>String(9+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00'));
function AllocationForm({d,reload}){
 const a=useAction(reload),old=d.allocation,att=d.attendance;
 const [f,set]=useState({venueCode:old?.venueCode||'',day:old?.day||d.festival.dates[0]||'',start:old?.start||'09:00',end:old?.end||'10:00',judgeIds:old?.judgeIds||['','','']});
 const update=(k,v)=>set(prev=>({...prev,[k]:v}));
 const judge=(i,v)=>update('judgeIds',Array.from({length:3},(_,n)=>n===i?v:f.judgeIds[n]||''));
 return <form className="panel form" onSubmit={e=>{e.preventDefault();a.run('put',path(d.event.code)+'/allocation',{...f,judgeIds:d.event.format==='Competition'?f.judgeIds:[],version:old?.version||0});}}><h2>{old?'Session allocation':'Allocate session'}</h2>
 <p>{old?sessionText(old):'Unscheduled'} • Version {old?.version||0}</p><p>Required seats: <strong>{d.requiredSeats}</strong></p>
 {att&&<p className="hint">Attendance has opened. Venue and session are fixed.</p>}<div className="form-grid">
 <Select label="Venue" disabled={!!att} required value={f.venueCode} onChange={v=>update('venueCode',v)} options={[{value:'',label:'Select venue'},...d.venues.map(v=>({value:v.code,label:v.code+' — '+v.name+' ('+v.seats+' seats)'}))]}/>
 <Select label="Festival day" disabled={!!att} required value={f.day} onChange={v=>update('day',v)} options={d.festival.dates}/>
 <Select label="Start (PKT)" disabled={!!att} required value={f.start} onChange={v=>update('start',v)} options={times}/><Select label="End (PKT)" disabled={!!att} required value={f.end} onChange={v=>update('end',v)} options={times}/>
 {d.event.format==='Competition'&&[0,1,2].map(i=><Select key={i} label={'Judge '+(i+1)} disabled={d.judgesFrozen} required value={f.judgeIds[i]||''} onChange={v=>judge(i,v)} options={[{value:'',label:'Select judge'},...d.judges.map(j=>({value:j._id,label:j.name+' ('+j.email+')'}))]}/>)}</div>
 {d.judgesFrozen&&<p className="hint">Assignments fixed after the first evaluation submission.</p>}
 <ErrorLine action={a}/><div className="actions"><Btn action={a} type="submit" disabled={!d.event.isPublished||d.event.state==='Canceled'||(!!att&&(d.event.format==='Workshop'||d.judgesFrozen))}>Save Session</Btn><Btn onClick={reload} secondary>Refresh Current Allocation</Btn></div></form>
}
function AttendanceForm({d,reload}){
 const a=useAction(reload),att=d.attendance,url=path(d.event.code)+'/attendance';
 const [decisions,setDecisions]=useState(Object.fromEntries((att?.roster||[]).map(m=>[m.entryId+':'+m.userId,m.decision||''])));
 return <div className="panel form"><h2>Attendance</h2><ErrorLine action={a}/>
 {!att?<><p>Open after registration closes. The session, venue and confirmed roster will become fixed.</p><Btn action={a} disabled={d.event.state!=='Closed'||!d.allocation} onClick={()=>{if(window.confirm('Open attendance and permanently freeze this session and roster?'))a.run('post',url+'/open');}}>Open Attendance</Btn></>:<>
 <p><StateBadge state={att.status}/> Opened {dt(att.openedAt)} {att.finalizedAt&&' • Finalized '+dt(att.finalizedAt)}</p>
 {att.roster.map(m=>{const k=m.entryId+':'+m.userId;return <div className="history-row" key={k}><strong>{m.name} {m.captain&&' • Captain'}</strong><p>{m.teamName||'Individual entry'} • {m.settled?'Settled':'Not settled'}</p><p className="hint">{m.entryId}</p>{att.status==='Final'?<StateBadge state={m.decision}/>:<Select label={'Attendance — '+m.name} value={decisions[k]} onChange={v=>setDecisions(x=>({...x,[k]:v}))} options={[{value:'',label:'Not decided'},...(m.settled?['Present']:[]),'Absent']}/>}</div>})}
 {!att.roster.length&&<p>No confirmed members.</p>}
 {att.status==='Open'&&<div className="actions"><Btn action={a} disabled={!Object.values(decisions).some(Boolean)} onClick={()=>a.run('put',url,{decisions:att.roster.filter(m=>decisions[m.entryId+':'+m.userId]).map(m=>({entryId:m.entryId,userId:m.userId,decision:decisions[m.entryId+':'+m.userId]}))})}>Save Attendance</Btn><Btn action={a} secondary disabled={att.roster.some(m=>!m.decision||m.decision!==decisions[m.entryId+':'+m.userId])} onClick={()=>{if(window.confirm('Finalize attendance? It cannot be revised.'))a.run('post',url+'/finalize')}}>Finalize Attendance</Btn></div>}
 {att.status==='Final'&&d.event.format==='Competition'&&<><h3>Eligibility</h3>{att.eligibility.map(t=><div className="history-row" key={t.entryId}><strong>{att.roster.find(m=>m.entryId===t.entryId)?.teamName}</strong><p>{t.present}/{t.required} present required • {t.reason}</p></div>)}</>}
 </>}</div>
}
export function OrganizerProgram(){const {code}=useParams(),r=useResource(path(code)+'/program');return <Page title={'Program & Attendance — '+code} back={{to:'/organizer/events',label:'Manage Events'}}><Result resource={r}>{d=><><Clock festival={d.festival}/><h2>{d.event.title}</h2><div className="actions"><Link className="btn btn-secondary" to={path(code)+'/entries'}>View Entries</Link>{d.event.format==='Competition'&&<Link className="btn btn-secondary" to={path(code)+'/results'}>Competition Results</Link>}</div><div className="two-col section-heading"><AllocationForm d={d} reload={r.reload}/><AttendanceForm d={d} reload={r.reload}/></div></>}</Result></Page>}

function RankingTable({ranking}){
 return ranking?<div className="panel ranking"><h3>Ranking version {ranking.version}</h3><p className="hint">Published {dt(ranking.publishedAt)} • Design 35% · Execution 45% · Impact 20%</p><div className="table-scroll"><table className="data-table"><thead><tr><th>Rank</th><th>Team</th>{criteria.map(k=><th key={k}>{k}</th>)}<th>Score / 100</th></tr></thead><tbody>{ranking.rows.map(t=><tr key={t.entryId}><td>{t.rank}</td><td>{t.teamName}</td>{criteria.map(k=><td key={k}>{t.averages[k]}</td>)}<td><strong>{t.score}</strong></td></tr>)}</tbody></table></div></div>:empty('No published ranking yet.')
}
export function PublicResults(){
 const [params,change]=useFilters(),r=useResource('/results?'+params.toString());
 return <Page title="Competition Results"><Result resource={r}>{d=>{const code=d.ranking?.eventCode||'',selected=d.competitions.find(e=>e.code===code);return <>{d.competitions.length?<><div className="panel form-grid">
 <Select label="Competition" value={code} onChange={v=>{change('event',v);}} options={d.competitions.map(e=>({value:e.code,label:e.code+' — '+e.title}))}/>
 <Select label="Publication version" value={String(d.ranking?.version||'')} onChange={v=>change('version',v)} options={(selected?.versions||[]).map(v=>({value:String(v),label:'Version '+v}))}/></div><RankingTable ranking={d.ranking}/></>:empty('No competition results have been published.')}</>}}</Result></Page>
}
function OwnerResultsContent({d,reload}){const a=useAction(reload),eligible=d.teams.filter(t=>t.eligible),ready=d.final&&eligible.length>0&&eligible.every(t=>t.submitted===3);return <><Clock festival={d.festival}/><div className="panel"><h2>{d.event.title}</h2><p>Only eligible teams with three submitted evaluations can be ranked. Private scores are not visible before publication.</p>{!d.final&&<p>Finalize attendance first.</p>}{d.teams.map(t=><div className="history-row" key={t.entryId}><strong>{t.teamName}</strong><p>{t.reason} {t.eligible&&' • '+t.submitted+'/3 judge submissions'}</p></div>)}<ErrorLine action={a}/>{!d.ranking&&<Btn action={a} disabled={!ready} onClick={()=>{if(window.confirm('Publish immutable ranking version 1 and lock ordinary judge edits?'))a.run('post',path(d.event.code)+'/results/publish')}}>Publish Results</Btn>}</div>{d.ranking&&<RankingTable ranking={d.ranking}/>}</>}
export function OrganizerResults(){const {code}=useParams(),r=useResource(path(code)+'/results');return <Page title={'Competition Results — '+code} back={{to:path(code)+'/program',label:'Program & Attendance'}}><Result resource={r}>{d=><OwnerResultsContent d={d} reload={r.reload}/>}</Result></Page>}
export function JudgeDashboard(){const r=useResource('/judge/dashboard'),{user}=useAuth();return <Page title="Judge Dashboard"><div className="panel"><h2>Account identity</h2><Identity user={user}/></div><Result resource={r}>{d=><><Clock festival={d.festival}/><h2 className="section-heading">Assigned competitions</h2><div className="event-grid">{d.competitions.map(e=><article key={e.code} className="event-card"><span className="event-code">{e.code}</span><h3>{e.title}</h3><p>{sessionText(e.session)}</p><p>{e.attendance==='Final'?e.submitted+' / '+e.eligible+' evaluations submitted':'Awaiting final attendance'} {e.published&&' • Published'}</p><Link className="btn btn-primary" to={'/judge/competitions/'+e.code}>View Competition</Link></article>)}</div>{!d.competitions.length&&empty('No assigned competitions.')}</>}</Result></Page>}
function ScoreForm({team,code,published,reload}){
 const {user}=useAuth();const [scores,setScores]=useState(Object.fromEntries(criteria.map(k=>[k,team.evaluation?.draft?.[k]??'']))),a=useAction(reload);
 const base='/judge/competitions/'+code+'/teams/'+team.entryId;
 function submit(mode){const data=Object.fromEntries(criteria.filter(k=>scores[k]!=='').map(k=>[k,Number(scores[k])]));a.run(mode==='draft'?'put':'post',base+'/'+mode,{scores:data});}
 return <article className="panel form"><h3>{team.teamName}</h3><p className="hint">Entry {team.entryId}</p>{criteria.map(k=><TextField key={k} label={k} type="number" min={0} max={100} step="1" value={scores[k]} onChange={v=>setScores(s=>({...s,[k]:v}))} required={false} readOnly={published}/>)}<ErrorLine action={a}/><div className="actions">{!published&&<><Btn action={a} secondary onClick={()=>submit('draft')}>Save Private Draft</Btn><Btn action={a} onClick={()=>submit('submit')}>Submit Evaluation</Btn></>}</div>
 <h4>My submitted versions</h4>{team.evaluation?.submissions?.length?team.evaluation.submissions.map(s=><div className="history-row" key={s.version}><strong>Version {s.version}</strong><p>{dt(s.at)} • Author: {user.name}</p><p>{criteria.map(k=>k+': '+s.scores[k]).join(' • ')}</p></div>):<p>Not submitted.</p>}</article>
}
export function JudgeCompetition(){const {code}=useParams(),r=useResource('/judge/competitions/'+code);return <Page title={'Judge Competition — '+code} back={{to:'/judge/dashboard',label:'Judge Dashboard'}}><Result resource={r}>{d=><><Clock festival={d.festival}/><h2>{d.event.title}</h2><p>{sessionText(d.session)}</p>{!d.attendanceFinal?empty('Scoring becomes available after final attendance.'):!d.teams.length?empty('No eligible teams.'):<><p>{d.published?'Results published. Evaluations are locked.':'Only your private drafts and submissions are visible.'}</p><div className="registration-grid">{d.teams.map(t=><ScoreForm key={t.entryId} team={t} code={code} published={d.published} reload={r.reload}/>)}</div></>}</>}</Result></Page>}

function AppealForm({r,reload}){
 const [criterion,setCriterion]=useState('Design'),[grounds,setGrounds]=useState(''),a=useAction(reload);
 return <form className="form compact" onSubmit={e=>{e.preventDefault();a.run('post','/participant/results/'+r.entryId+'/appeal',{criterion,grounds});}}><p>Appeal deadline (exclusive): {dt(r.deadline)}. One criterion, one appeal per competition.</p><Select label="Criterion" value={criterion} onChange={setCriterion} options={criteria}/><Area label="Written grounds" value={grounds} onChange={setGrounds}/><ErrorLine action={a}/><Btn action={a} type="submit">File Appeal</Btn></form>
}
export function MyResults(){const r=useResource('/participant/results');return <Page title="My Results & Appeals"><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="registration-grid">{d.results.map(t=><article className="panel" key={t.entryId}><Link to={'/events/'+t.eventCode}>{t.eventCode}</Link><h3>{t.teamName}</h3><p>{t.eligibility.reason}</p>{t.ranking?<><Details rows={ [['Ranking version',t.version],['Rank',t.ranking.rank],...criteria.map(k=>[k,t.ranking.averages[k]]),['Score',t.ranking.score],['Appeal deadline',dt(t.deadline)]] }/><Link to={'/results?event='+t.eventCode}>All public rankings</Link></>:<p>{t.eligibility.eligible?'Awaiting publication.':'Not ranked.'}</p>}{t.appeal?<><h4>Appeal — {t.appeal.status}</h4><Details rows={ [['Criterion',t.appeal.criterion],['Grounds',t.appeal.grounds],['Filed',dt(t.appeal.filedAt)],['Decision reason',t.appeal.reason],['Certified score',t.appeal.certifiedScore],['New version',t.appeal.newVersion]] }/></>:t.canAppeal&&<AppealForm r={t} reload={r.reload}/>}</article>)}</div>{!d.results.length&&empty('No final competition attendance records yet.')}</>}</Result></Page>}
function RuleCard({appeal:t,reload}){
 const [decision,setDecision]=useState('Accepted'),[score,setScore]=useState(''),[reason,setReason]=useState(''),a=useAction(reload);
 return <article className="panel form"><div className="card-top"><strong>{t.eventCode} — {t.teamName}</strong><StateBadge state={t.status}/></div><Details rows={ [['Entry ID',t.entryId],['Criterion',t.criterion],['Grounds',t.grounds],['Filed',dt(t.filedAt)],['Filed version',t.filedVersion],['Current version',t.currentVersion],['Current disputed average',t.currentAverage],...(t.status==='Pending'?[]:[['Reviewed version',t.decisionVersion],['Decision reason',t.reason],['Certified score',t.certifiedScore],['New ranking version',t.newVersion],['Decided at',dt(t.decidedAt)]])] }/>
 {t.status==='Pending'&&<form className="form compact" onSubmit={e=>{e.preventDefault();a.run('patch','/admin/appeals/'+t.id,{decision,reason,version:t.currentVersion,...(decision==='Accepted'?{certifiedScore:Number(score)}:{})});}}><Select label="Decision" value={decision} onChange={setDecision} options={['Accepted','Rejected']}/>{decision==='Accepted'&&<TextField label="Certified score (0–100)" type="number" min={0} max={100} step="1" value={score} onChange={setScore}/>}<Area label="Decision reason" value={reason} onChange={setReason}/><ErrorLine action={a}/><Btn action={a} type="submit">Record Ruling</Btn><Btn onClick={reload} secondary>Refresh Current Version</Btn></form>}</article>
}
export function AdminAppeals(){const r=useResource('/admin/appeals');return <Page title="Appeals"><AdminLinks/><Result resource={r}>{d=>d.appeals.length?<div className="registration-grid">{d.appeals.map(t=><RuleCard key={t.id} appeal={t} reload={r.reload}/>)}</div>:empty('No appeals filed.')}</Result></Page>}
export function AdminAudit(){
 const [params,change,clear]=useFilters(),r=useResource('/admin/audit?'+params.toString());return <Page title="Audit History"><AdminLinks/><Result resource={r}>{d=><><Clock festival={d.festival}/><div className="panel form-grid">
 <Select label="Event or venue" value={params.get('event')||''} onChange={v=>change('event',v)} options={[{value:'',label:'All events'},...d.events]}/>
 <Select label="Action" value={params.get('action')||''} onChange={v=>change('action',v)} options={[{value:'',label:'All actions'},...d.actions]}/>
 <Select label="Actor" value={params.get('actor')||''} onChange={v=>change('actor',v)} options={[{value:'',label:'All actors'},...d.actors.map(a=>({value:a.id,label:a.name+' ('+a.role+')'}))]}/><Btn onClick={clear} secondary>Clear Filters</Btn></div>
 <p>{d.total} audit records</p>{d.rows.map(a=><details className="panel audit-row" key={a._id}><summary><strong>{a.eventCode||'Festival'} — {a.action}</strong> · {a.actor.name} · {dt(a.at)}</summary><div className="two-col"><div><h4>Before</h4><pre>{JSON.stringify(a.before,null,2)}</pre></div><div><h4>After</h4><pre>{JSON.stringify(a.after,null,2)}</pre></div></div></details>)}
 <div className="pagination"><Btn secondary disabled={d.page<=1} onClick={()=>change('page',String(d.page-1))}>Previous</Btn><span>Page {d.page} of {d.pages}</span><Btn secondary disabled={d.page>=d.pages} onClick={()=>change('page',String(d.page+1))}>Next</Btn></div></>}</Result></Page>
}
