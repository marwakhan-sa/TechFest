import { useEffect, useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const LINKS = {
  participant: [['/participant/dashboard', 'Participant Dashboard'], ['/participant/profile', 'My Profile'], ['/participant/entries','My Entries'], ['/participant/teams','My Teams'], ['/participant/invitations','Invitations'], ['/participant/notices','Notices'], ['/participant/schedule','My Schedule'], ['/participant/statements','My Statements'], ['/participant/results','My Results']],
  organizer: [['/organizer/dashboard', 'Organizer Dashboard'], ['/organizer/events', 'Manage Events']],
  administrator: [['/admin/dashboard', 'Admin Dashboard'], ['/admin/users', 'Users'], ['/admin/operations','Festival Operations']],
  judge: [['/judge/dashboard', 'Judge Dashboard']],
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const signOut = async () => {
    try { await logout(); toast.success('You have been signed out.'); navigate('/signin'); } catch { toast.error('Could not sign out. Please try again.'); }
  };

  const items = [
    ['/', 'Home'],
    ['/events', 'Events'], ['/program','Program'], ['/results','Results'],
    ...(user ? LINKS[user.role] : [['/register', 'Register'], ['/signin', 'Sign In']]),
  ];

  return (
    <header className={user?.role==='participant'?'nav participant-nav':'nav'}>
      <div className="nav-inner">
        <Link to="/" className="brand" aria-label="TechFest home">
          <span className="brand-mark" aria-hidden="true">T</span>TechFest
        </Link>
        <button className="nav-toggle" aria-expanded={open} aria-controls="nav-menu" onClick={() => setOpen((o) => !o)}>
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            {open ? <path d="M4 4l14 14M18 4L4 18" /> : <path d="M3 6h16M3 11h16M3 16h16" />}
          </svg>
        </button>
        <nav id="nav-menu" className={open ? 'nav-menu open' : 'nav-menu'} aria-label="Main">
          {items.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              {label}
            </NavLink>
          ))}
          {user && (
            <button className="nav-signout" onClick={signOut}>Sign Out</button>
          )}
        </nav>
      </div>
    </header>
  );
}
