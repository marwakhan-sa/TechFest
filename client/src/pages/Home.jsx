import { Link } from 'react-router-dom';
import useResource from '../hooks/useResource';
import { useAuth, ROLE_HOME } from '../context/AuthContext';
import { formatDate, Clock, EventGrid, Result } from '../components/FestivalUI';
export default function Home(){
  const r=useResource('/home'), {user}=useAuth();
  return <Result resource={r}>{({festival:f,publishedCount,deadlines})=><>
    <section className="hero"><div className="wrap hero-grid">
      <div><h1 className="hero-label">Home</h1><h2 className="hero-title">{f.title||'TechFest'}</h2>
      <p className="lead">Three days of building, learning and competing.</p>
      {f.configured?<p className="festival-dates">{formatDate(f.dates[0])} — {formatDate(f.dates[2])}</p>:<p>Festival dates have not yet been configured.</p>}
      <div className="actions"><Link className="btn btn-accent" to="/events">Browse Events</Link>
      {user?<Link className="btn btn-ghost" to={ROLE_HOME[user.role]}>Go to dashboard</Link>:<><Link className="btn btn-ghost" to="/register">Register</Link><Link className="btn btn-ghost" to="/signin">Sign In</Link></>}</div></div>
      <div className="hero-info"><Clock festival={f}/><div className="hero-metrics"><div><strong>{publishedCount}</strong><span>Published events</span></div><div><strong className="profile-id">{f.profileId||'—'}</strong><span>Festival profile ID</span></div></div>
      <div className="day-strip">{f.dates.map(d=><div key={d}>{formatDate(d)}</div>)}</div></div>
    </div></section>
    <section className="wrap section"><div className="heading-row"><h2>Next registration deadlines</h2><Link to="/events">View all events</Link></div><EventGrid events={deadlines} empty="No upcoming registration deadlines."/></section>
  </>}</Result>;
}
