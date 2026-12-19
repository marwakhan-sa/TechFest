import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import SignIn from './pages/SignIn';
import Register from './pages/Register';
import {Program,MySchedule,MyStatements,MyResults,PublicResults,AdminOperations,AdminFinance,AdminVenues,AdminCancellations,AdminAppeals,AdminAudit,OrganizerProgram,OrganizerResults,JudgeDashboard,JudgeCompetition} from './pages/Final';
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

          <Route path="/program" element={<Program/>}/>
          <Route path="/results" element={<PublicResults/>}/>
          {/* participant */}
          <Route path="/participant/dashboard" element={only(['participant'], <ParticipantDashboard />)} />
          <Route path="/participant/profile" element={only(['participant'], <MyProfile />)} />

          <Route path="/participant/entries" element={only(['participant'], <MyEntries />)} />
          <Route path="/participant/teams" element={only(['participant'], <MyTeams />)} />
          <Route path="/participant/invitations" element={only(['participant'], <Invitations />)} />
          <Route path="/participant/notices" element={only(['participant'], <Notices />)} />

          <Route path="/participant/schedule" element={only(['participant'],<MySchedule/>)}/>
          <Route path="/participant/statements" element={only(['participant'],<MyStatements/>)}/>
          <Route path="/participant/results" element={only(['participant'],<MyResults/>)}/>
          {/* organizer */}
          <Route path="/organizer/dashboard" element={only(['organizer'], <OrganizerDashboard />)} />
          <Route path="/organizer/events" element={only(['organizer'], <ManageEvents />)} />

          <Route path="/organizer/events/:code/entries" element={only(['organizer'], <OrganizerEntries />)} />

          <Route path="/organizer/events/:code/program" element={only(['organizer'],<OrganizerProgram/>)}/>
          <Route path="/organizer/events/:code/results" element={only(['organizer'],<OrganizerResults/>)}/>
          {/* administrator */}
          <Route path="/admin/dashboard" element={only(['administrator'], <AdminDashboard />)} />
          <Route path="/admin/users" element={only(['administrator'], <AdminUsers />)} />

          <Route path="/admin/operations" element={only(['administrator'],<AdminOperations/>)}/>
          <Route path="/admin/venues" element={only(['administrator'],<AdminVenues/>)}/>
          <Route path="/admin/finance" element={only(['administrator'],<AdminFinance/>)}/>
          <Route path="/admin/cancellations" element={only(['administrator'],<AdminCancellations/>)}/>
          <Route path="/admin/appeals" element={only(['administrator'],<AdminAppeals/>)}/>
          <Route path="/admin/audit" element={only(['administrator'],<AdminAudit/>)}/>
          {/* judge */}
          <Route path="/judge/dashboard" element={only(['judge'], <JudgeDashboard/>)} />

          <Route path="/judge/competitions/:code" element={only(['judge'],<JudgeCompetition/>)}/>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
