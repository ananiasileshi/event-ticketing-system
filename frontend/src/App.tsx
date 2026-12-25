import { FileQuestion } from "lucide-react";
import { lazy } from "react";
import { Link, Route, Routes } from "react-router";
import { RequireRole } from "./auth/RequireRole";
import { AppShell } from "./components/layout/AppShell";
import { buttonClass } from "./components/ui/Button";
import { EmptyState } from "./components/ui/EmptyState";
import { MyTickets } from "./pages/attendee/MyTickets";
import { TicketDetail } from "./pages/attendee/TicketDetail";
import { Dashboard } from "./pages/organizer/Dashboard";
import { EventForm } from "./pages/organizer/EventForm";
import { EventStats } from "./pages/organizer/EventStats";
import { EventDetail } from "./pages/public/EventDetail";
import { EventList } from "./pages/public/EventList";
import { Login } from "./pages/public/Login";
import { Register } from "./pages/public/Register";
import { StaffEvents } from "./pages/staff/StaffEvents";

// The camera scanner is large, so only door staff download it.
const CheckIn = lazy(() => import("./pages/staff/CheckIn"));

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<EventList />} />
        <Route path="events/:id" element={<EventDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route element={<RequireRole role="ATTENDEE" />}>
          <Route path="tickets" element={<MyTickets />} />
          <Route path="tickets/:id" element={<TicketDetail />} />
        </Route>

        <Route element={<RequireRole role="ORGANIZER" />}>
          <Route path="organizer" element={<Dashboard />} />
          <Route path="organizer/events/new" element={<EventForm />} />
          <Route path="organizer/events/:id" element={<EventStats />} />
          <Route path="organizer/events/:id/edit" element={<EventForm />} />
        </Route>

        <Route element={<RequireRole role="STAFF" />}>
          <Route path="staff" element={<StaffEvents />} />
          <Route path="staff/events/:id" element={<CheckIn />} />
        </Route>

        <Route
          path="*"
          element={
            <EmptyState
              icon={FileQuestion}
              title="Page not found"
              description="The address may be wrong or the page has moved."
              action={<Link to="/" className={buttonClass()}>Browse events</Link>}
            />
          }
        />
      </Route>
    </Routes>
  );
}
