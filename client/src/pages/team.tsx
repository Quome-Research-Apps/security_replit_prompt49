import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { AgentCard } from "@/components/agent-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import { Users, UserCheck, UserX } from "lucide-react";
import type { UserProfile, User } from "@shared/schema";

interface AgentWithStats extends UserProfile {
  user: User;
  stats?: {
    openTickets: number;
    resolvedToday: number;
    avgResponseTime: string;
  };
}

export default function Team() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: agents, isLoading } = useQuery<AgentWithStats[]>({
    queryKey: ["/api/team"],
    enabled: !!user && profile?.role === "supervisor",
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const response = await apiRequest("PATCH", `/api/users/${userId}/role`, { role });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/team"] });
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      toast({ title: "Role Updated", description: "User role has been updated." });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session Expired", description: "Please log in again.", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: "Failed to update role.", variant: "destructive" });
    },
  });

  const availableAgents = useMemo(() => {
    return agents?.filter(a => a.isAvailable && a.role === "agent").length || 0;
  }, [agents]);

  const busyAgents = useMemo(() => {
    return agents?.filter(a => !a.isAvailable && a.role === "agent").length || 0;
  }, [agents]);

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
      title="Team"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Team" }]}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Team Management</h1>
          <p className="text-muted-foreground">
            View team members, their workload, and manage roles.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{agents?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Total Team Members</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{availableAgents}</p>
                <p className="text-sm text-muted-foreground">Available Agents</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <UserX className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{busyAgents}</p>
                <p className="text-sm text-muted-foreground">Busy Agents</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Team Members</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-[80px]" />
                <Skeleton className="h-[80px]" />
                <Skeleton className="h-[80px]" />
              </div>
            ) : agents && agents.length > 0 ? (
              <div className="space-y-4">
                {agents.map((agent) => (
                  <div key={agent.userId} className="flex items-center gap-4 p-4 rounded-lg border">
                    <AgentCard 
                      agent={agent} 
                      stats={agent.stats}
                      onViewTickets={() => navigate(`/all-tickets?agent=${agent.userId}`)}
                    />
                    <div className="ml-auto flex items-center gap-2">
                      <Select
                        value={agent.role}
                        onValueChange={(value) => 
                          updateRoleMutation.mutate({ userId: agent.userId, role: value })
                        }
                        disabled={updateRoleMutation.isPending}
                      >
                        <SelectTrigger className="w-[130px]" data-testid={`select-role-${agent.userId}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="customer">Customer</SelectItem>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="supervisor">Supervisor</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Users className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="font-medium mb-1">No team members</h3>
                <p className="text-sm text-muted-foreground">
                  Team members will appear here once they sign up.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
