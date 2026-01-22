import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { StatsCard } from "@/components/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import {
  Ticket,
  Clock,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  Users,
} from "lucide-react";
import type { UserProfile } from "@shared/schema";

interface MetricsData {
  overview: {
    totalTickets: number;
    openTickets: number;
    resolvedThisWeek: number;
    avgResponseTime: string;
    avgResolutionTime: string;
    slaCompliance: number;
  };
  ticketsByStatus: { status: string; count: number }[];
  ticketsByCategory: { category: string; count: number }[];
  ticketsByPriority: { priority: string; count: number }[];
  dailyTickets: { date: string; created: number; resolved: number }[];
  agentPerformance: {
    agentId: string;
    name: string;
    resolved: number;
    avgResponseTime: string;
    satisfaction: number;
  }[];
}

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

export default function Metrics() {
  const { user } = useAuth();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: metrics, isLoading } = useQuery<MetricsData>({
    queryKey: ["/api/metrics"],
    enabled: !!user && profile?.role === "supervisor",
  });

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
      title="Metrics"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Metrics" }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Support Metrics</h1>
          <p className="text-muted-foreground">
            Analyze support performance and identify areas for improvement.
          </p>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[120px]" />
            <Skeleton className="h-[120px]" />
          </div>
        ) : metrics ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <StatsCard
                title="Total Tickets"
                value={metrics.overview.totalTickets}
                icon={Ticket}
                description="All time"
              />
              <StatsCard
                title="Avg Response Time"
                value={metrics.overview.avgResponseTime}
                icon={Clock}
                description="Last 30 days"
              />
              <StatsCard
                title="Resolved This Week"
                value={metrics.overview.resolvedThisWeek}
                icon={CheckCircle}
                trend={{ value: 15, isPositive: true }}
              />
              <StatsCard
                title="SLA Compliance"
                value={`${metrics.overview.slaCompliance}%`}
                icon={AlertTriangle}
                description="Last 30 days"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Tickets by Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={metrics.ticketsByStatus}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="count"
                          nameKey="status"
                          label={({ status, count }) => `${status}: ${count}`}
                        >
                          {metrics.ticketsByStatus.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Tickets by Category</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics.ticketsByCategory} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" />
                        <YAxis dataKey="category" type="category" width={100} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Daily Ticket Volume</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={metrics.dailyTickets}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line 
                          type="monotone" 
                          dataKey="created" 
                          stroke="#3b82f6" 
                          strokeWidth={2}
                          name="Created"
                        />
                        <Line 
                          type="monotone" 
                          dataKey="resolved" 
                          stroke="#10b981" 
                          strokeWidth={2}
                          name="Resolved"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Agent Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-3 px-4 font-medium">Agent</th>
                          <th className="text-center py-3 px-4 font-medium">Resolved</th>
                          <th className="text-center py-3 px-4 font-medium">Avg Response</th>
                          <th className="text-center py-3 px-4 font-medium">Satisfaction</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metrics.agentPerformance.map((agent) => (
                          <tr key={agent.agentId} className="border-b last:border-0">
                            <td className="py-3 px-4">{agent.name}</td>
                            <td className="text-center py-3 px-4">
                              <Badge variant="secondary">{agent.resolved}</Badge>
                            </td>
                            <td className="text-center py-3 px-4">{agent.avgResponseTime}</td>
                            <td className="text-center py-3 px-4">
                              <Badge 
                                variant={agent.satisfaction >= 90 ? "default" : agent.satisfaction >= 70 ? "secondary" : "destructive"}
                              >
                                {agent.satisfaction}%
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
