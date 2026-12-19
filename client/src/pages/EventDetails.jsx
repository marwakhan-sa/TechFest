import { Link,useParams } from 'react-router-dom';
import useResource from '../hooks/useResource';
import { EventRegistration } from './Registration';
import { Result,Clock,StateBadge,formatTime,money } from '../components/FestivalUI';
export default function EventDetails(){
  const {eventId}=useParams(),r=useResource('/events/'+encodeURIComponent(eventId));
  return <section className="wrap page narrow"><Link to="/events">← Back to Events</Link><h1>Event Details</h1>
    <Result resource={r}>{({event:e,festival})=><><Clock festival={festival}/><div className="panel detail">
      <div className="card-top"><span className="event-code">{e.code}</span><StateBadge state={e.state}/></div><h2 className="detail-title">{e.title}</h2><p className="description">{e.description}</p>
      <dl className="identity">{[['Format',e.format],['Capacity',e.capacity+' '+(e.format==='Workshop'?(e.capacity===1?'attendee':'attendees'):(e.capacity===1?'team':'teams'))],['Entry Fee',money(e.fee)],['Opening Time',formatTime(e.openingTime)],['Closing Time',formatTime(e.closingTime)],['Organizer',e.organizerName],['Registration State',e.state],['Session',e.state==='Canceled'?'Canceled':e.session?e.session.day+' '+e.session.start+'–'+e.session.end+' PKT':'Unscheduled'],['Venue',e.session?.venueName||'—'],['Occupancy',e.occupancy],['Vacancies',e.vacancies],['Queue Size',e.queueSize]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {e.cancelReason&&<p className="notice">{e.cancelReason}</p>}<div className="actions"><Link to="/program" className="btn btn-secondary">Festival Program</Link>{e.format==='Competition'&&<Link className="btn btn-secondary" to="/results">Competition Results</Link>}</div>
    </div><EventRegistration event={e} reload={r.reload}/></>}</Result>
  </section>;
}
