import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { useAuth } from "@/hooks/use-auth";
import { useWebSocket } from "@/hooks/use-websocket";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import Tickets from "@/pages/tickets";
import CreateTicket from "@/pages/create-ticket";
import TicketDetail from "@/pages/ticket-detail";
import Queue from "@/pages/queue";
import AllTickets from "@/pages/all-tickets";
import Team from "@/pages/team";
import Metrics from "@/pages/metrics";
import SlaSettings from "@/pages/sla-settings";
import Notifications from "@/pages/notifications";
import Profile from "@/pages/profile";
import { Skeleton } from "@/components/ui/skeleton";

function AuthenticatedRouter() {
  useWebSocket();
  
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/tickets" component={Tickets} />
      <Route path="/tickets/new" component={CreateTicket} />
      <Route path="/tickets/:id" component={TicketDetail} />
      <Route path="/queue" component={Queue} />
      <Route path="/all-tickets" component={AllTickets} />
      <Route path="/team" component={Team} />
      <Route path="/metrics" component={Metrics} />
      <Route path="/sla-settings" component={SlaSettings} />
      <Route path="/notifications" component={Notifications} />
      <Route path="/profile" component={Profile} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppRouter() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="space-y-4 w-full max-w-md p-8">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-4 w-64 mx-auto" />
          <Skeleton className="h-[200px] w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Landing />;
  }

  return <AuthenticatedRouter />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="helpdesk-theme">
        <TooltipProvider>
          <Toaster />
          <AppRouter />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
