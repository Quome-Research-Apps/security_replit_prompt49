import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { TicketCard } from "@/components/ticket-card";
import { TicketFilters } from "@/components/ticket-filters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import { Clock, AlertTriangle, Inbox, Ticket } from "lucide-react";
import type { TicketWithRelations, UserProfile } from "@shared/schema";

export default function Queue() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("unassigned");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [category, setCategory] = useState("all");

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: queueTickets, isLoading } = useQuery<TicketWithRelations[]>({
    queryKey: ["/api/queue"],
    enabled: !!user && (profile?.role === "agent" || profile?.role === "supervisor"),
  });

  const { data: myTickets } = useQuery<TicketWithRelations[]>({
    queryKey: ["/api/tickets"],
    enabled: !!user && (profile?.role === "agent" || profile?.role === "supervisor"),
  });

  const claimTicketMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      const response = await apiRequest("POST", `/api/tickets/${ticketId}/claim`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/queue"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Ticket Claimed", description: "The ticket is now assigned to you." });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session Expired", description: "Please log in again.", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: "Failed to claim ticket.", variant: "destructive" });
    },
  });

  const tickets = tab === "unassigned" ? queueTickets : myTickets;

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

  const urgentCount = queueTickets?.filter(t => t.priority === "urgent" || t.slaBreach).length || 0;
  const unassignedCount = queueTickets?.length || 0;
  const myOpenCount = myTickets?.filter(t => t.status === "open" || t.status === "in_progress").length || 0;

  return (
    <DashboardLayout 
      title="Ticket Queue"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Queue" }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Ticket Queue</h1>
          <p className="text-muted-foreground">
            View and claim unassigned tickets or manage your assigned tickets.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="hover-elevate cursor-pointer" onClick={() => setTab("unassigned")}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Inbox className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{unassignedCount}</p>
                <p className="text-sm text-muted-foreground">Unassigned</p>
              </div>
            </CardContent>
          </Card>

          <Card className="hover-elevate cursor-pointer" onClick={() => { setTab("unassigned"); setPriority("urgent"); }}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{urgentCount}</p>
                <p className="text-sm text-muted-foreground">Urgent / SLA Breach</p>
              </div>
            </CardContent>
          </Card>

          <Card className="hover-elevate cursor-pointer" onClick={() => setTab("my")}>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Ticket className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{myOpenCount}</p>
                <p className="text-sm text-muted-foreground">My Open Tickets</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="unassigned" data-testid="tab-unassigned">
              Unassigned
              {unassignedCount > 0 && (
                <Badge variant="secondary" className="ml-2">{unassignedCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="my" data-testid="tab-my-tickets">
              My Tickets
              {myOpenCount > 0 && (
                <Badge variant="secondary" className="ml-2">{myOpenCount}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <div className="mt-4">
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
          </div>

          <TabsContent value="unassigned" className="mt-4">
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
                <h3 className="font-medium mb-1">No unassigned tickets</h3>
                <p className="text-sm text-muted-foreground">
                  All tickets are currently assigned. Check back later!
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="my" className="mt-4">
            {isLoading ? (
              <div className="space-y-3">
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
                <Ticket className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="font-medium mb-1">No assigned tickets</h3>
                <p className="text-sm text-muted-foreground">
                  Claim a ticket from the queue to get started.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
