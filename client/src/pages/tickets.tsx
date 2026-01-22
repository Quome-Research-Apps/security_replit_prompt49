import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { TicketCard } from "@/components/ticket-card";
import { TicketFilters } from "@/components/ticket-filters";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Plus, Ticket, Inbox } from "lucide-react";
import type { TicketWithRelations, UserProfile } from "@shared/schema";

export default function Tickets() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: tickets, isLoading } = useQuery<TicketWithRelations[]>({
    queryKey: ["/api/tickets"],
    enabled: !!user,
  });

  const role = profile?.role || "customer";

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
      return true;
    });
  }, [tickets, search, status, priority, category]);

  const statusCounts = useMemo(() => {
    if (!tickets) return {};
    return tickets.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
  }, [tickets]);

  return (
    <DashboardLayout 
      title="My Tickets"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "My Tickets" }]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">My Tickets</h1>
            <p className="text-muted-foreground">
              {role === "customer" 
                ? "View and manage your support requests"
                : "Tickets assigned to you"}
            </p>
          </div>
          {role === "customer" && (
            <Link href="/tickets/new">
              <Button data-testid="button-new-ticket">
                <Plus className="w-4 h-4 mr-2" />
                New Ticket
              </Button>
            </Link>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {Object.entries(statusCounts).map(([s, count]) => (
            <Button
              key={s}
              variant={status === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStatus(status === s ? "all" : s)}
              data-testid={`filter-status-${s}`}
            >
              {s.replace("_", " ")} ({count})
            </Button>
          ))}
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
        ) : tickets && tickets.length > 0 ? (
          <div className="text-center py-16">
            <Inbox className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="font-medium mb-1">No matching tickets</h3>
            <p className="text-sm text-muted-foreground">
              Try adjusting your filters to find what you're looking for.
            </p>
          </div>
        ) : (
          <div className="text-center py-16">
            <Ticket className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="font-medium mb-1">No tickets yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {role === "customer"
                ? "Create your first support ticket to get started."
                : "No tickets have been assigned to you yet."}
            </p>
            {role === "customer" && (
              <Link href="/tickets/new">
                <Button data-testid="button-create-first-ticket">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Ticket
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
