import { useAuth } from '../context/AuthContext';
import useResource from '../hooks/useResource';
import { Clock, Identity, Result } from '../components/FestivalUI';
export default function AccountPage({title}){
  const {user}=useAuth(), r=useResource('/festival');
  return <section className="wrap page narrow"><h1>{title}</h1><Result resource={r}>{d=><Clock festival={d.festival}/>}</Result><div className="panel"><Identity user={user}/></div></section>;
}
