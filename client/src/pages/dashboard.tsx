import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { StatsCard } from "@/components/stats-card";
import { TicketCard } from "@/components/ticket-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Ticket,
  Clock,
  CheckCircle,
  AlertTriangle,
  Plus,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import type { TicketWithRelations, UserProfile } from "@shared/schema";

interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  resolvedToday: number;
  avgResponseTime: string;
  slaBreaches: number;
  pendingTickets: number;
}

export default function Dashboard() {
  const { user } = useAuth();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    enabled: !!user,
  });

  const { data: recentTickets, isLoading: ticketsLoading } = useQuery<TicketWithRelations[]>({
    queryKey: ["/api/tickets", { limit: 5 }],
    enabled: !!user,
  });

  const role = profile?.role || "customer";
  const isAgentOrSupervisor = role === "agent" || role === "supervisor";
  const firstName = user?.firstName || "there";

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Welcome back, {firstName}!</h1>
            <p className="text-muted-foreground">
              {role === "customer"
                ? "Track your support requests and get help."
                : "Here's an overview of your support activities."}
            </p>
          </div>
          {role === "customer" && (
            <Link href="/tickets/new">
              <Button data-testid="button-create-ticket">
                <Plus className="w-4 h-4 mr-2" />
                New Ticket
              </Button>
            </Link>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {statsLoading ? (
            <>
              <Skeleton className="h-[120px]" />
              <Skeleton className="h-[120px]" />
              <Skeleton className="h-[120px]" />
              <Skeleton className="h-[120px]" />
            </>
          ) : (
            <>
              <StatsCard
                title={role === "customer" ? "My Tickets" : "Total Tickets"}
                value={stats?.totalTickets || 0}
                icon={Ticket}
                description="All time"
              />
              <StatsCard
                title="Open Tickets"
                value={stats?.openTickets || 0}
                icon={Clock}
                description="Awaiting response"
              />
              <StatsCard
                title="Resolved Today"
                value={stats?.resolvedToday || 0}
                icon={CheckCircle}
                trend={{ value: 12, isPositive: true }}
              />
              {isAgentOrSupervisor && (
                <StatsCard
                  title="SLA Breaches"
                  value={stats?.slaBreaches || 0}
                  icon={AlertTriangle}
                  description="This week"
                />
              )}
              {role === "customer" && (
                <StatsCard
                  title="Avg Response Time"
                  value={stats?.avgResponseTime || "N/A"}
                  icon={TrendingUp}
                  description="Last 30 days"
                />
              )}
            </>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
              <CardTitle>Recent Tickets</CardTitle>
              <Link href="/tickets">
                <Button variant="ghost" size="sm" data-testid="button-view-all-tickets">
                  View All
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {ticketsLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-[100px]" />
                  <Skeleton className="h-[100px]" />
                  <Skeleton className="h-[100px]" />
                </div>
              ) : recentTickets && recentTickets.length > 0 ? (
                <div className="space-y-3">
                  {recentTickets.slice(0, 5).map((ticket) => (
                    <TicketCard key={ticket.id} ticket={ticket} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Ticket className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="font-medium mb-1">No tickets yet</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    {role === "customer"
                      ? "Create your first support ticket to get help."
                      : "No tickets have been assigned to you yet."}
                  </p>
                  {role === "customer" && (
                    <Link href="/tickets/new">
                      <Button size="sm" data-testid="button-create-first-ticket">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Ticket
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {role === "customer" && (
                <>
                  <Link href="/tickets/new" className="block">
                    <Button variant="outline" className="w-full justify-start" data-testid="button-quick-new-ticket">
                      <Plus className="w-4 h-4 mr-2" />
                      Create New Ticket
                    </Button>
                  </Link>
                  <Link href="/tickets" className="block">
                    <Button variant="outline" className="w-full justify-start" data-testid="button-quick-my-tickets">
                      <Ticket className="w-4 h-4 mr-2" />
                      View My Tickets
                    </Button>
                  </Link>
                </>
              )}
              {isAgentOrSupervisor && (
                <>
                  <Link href="/queue" className="block">
                    <Button variant="outline" className="w-full justify-start" data-testid="button-quick-queue">
                      <Clock className="w-4 h-4 mr-2" />
                      View Ticket Queue
                    </Button>
                  </Link>
                  <Link href="/tickets?status=open" className="block">
                    <Button variant="outline" className="w-full justify-start" data-testid="button-quick-open-tickets">
                      <Ticket className="w-4 h-4 mr-2" />
                      Open Tickets
                    </Button>
                  </Link>
                </>
              )}
              <Link href="/notifications" className="block">
                <Button variant="outline" className="w-full justify-start" data-testid="button-quick-notifications">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Notifications
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
