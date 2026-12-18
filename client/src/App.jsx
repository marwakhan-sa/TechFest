import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import SignIn from './pages/SignIn';
import Register from './pages/Register';
import AccountPage from './pages/AccountPage';
import Events from './pages/Events';
import EventDetails from './pages/EventDetails';
import { ParticipantDashboard, MyProfile } from './pages/Participant';
import { OrganizerDashboard, ManageEvents } from './pages/Organizer';
import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import NotFound from './pages/NotFound';
import {MyEntries,MyTeams,Invitations,Notices,OrganizerEntries} from './pages/Registration';

const only = (roles, el) => <ProtectedRoute roles={roles}>{el}</ProtectedRoute>;

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Navbar />
      <main id="main">
        <Routes>
          {/* public */}
          <Route path="/" element={<Home />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:eventId" element={<EventDetails />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/register" element={<Register />} />

          {/* participant */}
          <Route path="/participant/dashboard" element={only(['participant'], <ParticipantDashboard />)} />
          <Route path="/participant/profile" element={only(['participant'], <MyProfile />)} />

          <Route path="/participant/entries" element={only(['participant'], <MyEntries />)} />
          <Route path="/participant/teams" element={only(['participant'], <MyTeams />)} />
          <Route path="/participant/invitations" element={only(['participant'], <Invitations />)} />
          <Route path="/participant/notices" element={only(['participant'], <Notices />)} />

          {/* organizer */}
          <Route path="/organizer/dashboard" element={only(['organizer'], <OrganizerDashboard />)} />
          <Route path="/organizer/events" element={only(['organizer'], <ManageEvents />)} />

          <Route path="/organizer/events/:code/entries" element={only(['organizer'], <OrganizerEntries />)} />

          {/* administrator */}
          <Route path="/admin/dashboard" element={only(['administrator'], <AdminDashboard />)} />
          <Route path="/admin/users" element={only(['administrator'], <AdminUsers />)} />

          {/* judge */}
          <Route path="/judge/dashboard" element={only(['judge'], <AccountPage title="Judge Account" identityOnly />)} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
