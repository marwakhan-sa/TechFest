import { Link } from 'react-router-dom';
import { useAuth, ROLE_HOME } from '../context/AuthContext';

export default function AccessDenied() {
  const { user } = useAuth();
  return (
    <section className="wrap page narrow">
      <h1>Access denied</h1>
      <div className="panel" role="alert">
        <p>
          Your account is signed in as <strong>{user?.role}</strong>, and that role cannot open this page.
        </p>
        <Link className="btn btn-primary" to={user ? ROLE_HOME[user.role] : '/'}>Go to your dashboard</Link>
      </div>
    </section>
  );
}
