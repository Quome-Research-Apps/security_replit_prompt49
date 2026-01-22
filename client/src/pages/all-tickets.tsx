import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { TicketCard } from "@/components/ticket-card";
import { TicketFilters } from "@/components/ticket-filters";
import { Skeleton } from "@/components/ui/skeleton";
import { Inbox } from "lucide-react";
import type { TicketWithRelations, UserProfile } from "@shared/schema";

export default function AllTickets() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");
  const [agent, setAgent] = useState("all");

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: tickets, isLoading } = useQuery<TicketWithRelations[]>({
    queryKey: ["/api/tickets/all"],
    enabled: !!user && profile?.role === "supervisor",
  });

  const { data: agents } = useQuery<(UserProfile & { user: { firstName: string | null; lastName: string | null; email: string | null } })[]>({
    queryKey: ["/api/agents"],
    enabled: !!user && profile?.role === "supervisor",
  });

  const agentsList = useMemo(() => {
    if (!agents) return [];
    return agents.map(a => ({
      id: a.userId,
      name: a.user.firstName && a.user.lastName 
        ? `${a.user.firstName} ${a.user.lastName}` 
        : a.user.email || "Unknown"
    }));
  }, [agents]);

  const filteredTickets = useMemo(() => {
    if (!tickets) return [];
    return tickets.filter((ticket) => {
      if (search && !ticket.subject.toLowerCase().includes(search.toLowerCase()) &&
          !ticket.description.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      if (status !== "all" && ticket.status !== status) return false;
      if (priority !== "all" && ticket.priority !== priority) return false;
      if (category !== "all" && ticket.category !== category) return false;
      if (agent !== "all") {
        if (agent === "unassigned" && ticket.assignedToId) return false;
        if (agent !== "unassigned" && ticket.assignedToId !== agent) return false;
      }
      return true;
    });
  }, [tickets, search, status, priority, category, agent]);

  if (profile?.role !== "supervisor") {
    return (
      <DashboardLayout title="Access Denied">
        <div className="text-center py-16">
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">You don't have permission to view this page.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout 
      title="All Tickets"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "All Tickets" }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">All Tickets</h1>
          <p className="text-muted-foreground">
            View and manage all tickets across your organization.
          </p>
        </div>

        <TicketFilters
          search={search}
          setSearch={setSearch}
          status={status}
          setStatus={setStatus}
          priority={priority}
          setPriority={setPriority}
          category={category}
          setCategory={setCategory}
          showAgentFilter
          agent={agent}
          setAgent={setAgent}
          agents={agentsList}
        />

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[120px]" />
          </div>
        ) : filteredTickets.length > 0 ? (
          <div className="space-y-3">
            {filteredTickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <Inbox className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="font-medium mb-1">No tickets found</h3>
            <p className="text-sm text-muted-foreground">
              Try adjusting your filters to find what you're looking for.
            </p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
