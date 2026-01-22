import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import { Clock, Save, AlertTriangle, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import type { UserProfile, SlaConfig } from "@shared/schema";

const priorityLabels = {
  low: { label: "Low Priority", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  medium: { label: "Medium Priority", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  high: { label: "High Priority", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  urgent: { label: "Urgent Priority", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
};

export default function SlaSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: slaConfigs, isLoading } = useQuery<SlaConfig[]>({
    queryKey: ["/api/sla-configs"],
    enabled: !!user && profile?.role === "supervisor",
  });

  const [formData, setFormData] = useState<Record<string, { response: number; resolution: number }>>({
    low: { response: 480, resolution: 2880 },
    medium: { response: 240, resolution: 1440 },
    high: { response: 60, resolution: 480 },
    urgent: { response: 15, resolution: 120 },
  });

  useEffect(() => {
    if (slaConfigs) {
      const newFormData: Record<string, { response: number; resolution: number }> = {};
      slaConfigs.forEach((config) => {
        newFormData[config.priority] = {
          response: config.responseTimeMinutes,
          resolution: config.resolutionTimeMinutes,
        };
      });
      if (Object.keys(newFormData).length > 0) {
        setFormData((prev) => ({ ...prev, ...newFormData }));
      }
    }
  }, [slaConfigs]);

  const updateSlaMutation = useMutation({
    mutationFn: async (configs: { priority: string; responseTimeMinutes: number; resolutionTimeMinutes: number }[]) => {
      const response = await apiRequest("PUT", "/api/sla-configs", { configs });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sla-configs"] });
      toast({ title: "SLA Settings Saved", description: "Your SLA configurations have been updated." });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session Expired", description: "Please log in again.", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: "Failed to save SLA settings.", variant: "destructive" });
    },
  });

  const handleSave = () => {
    const configs = Object.entries(formData).map(([priority, times]) => ({
      priority,
      responseTimeMinutes: times.response,
      resolutionTimeMinutes: times.resolution,
    }));
    updateSlaMutation.mutate(configs);
  };

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
  };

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
      title="SLA Settings"
      breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "SLA Settings" }]}
    >
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold">SLA Settings</h1>
          <p className="text-muted-foreground">
            Configure response and resolution time targets for each priority level.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Service Level Agreements
            </CardTitle>
            <CardDescription>
              Define the maximum time allowed for first response and complete resolution based on ticket priority.
              Tickets exceeding these limits will be flagged as SLA breaches.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-6">
                <Skeleton className="h-[100px]" />
                <Skeleton className="h-[100px]" />
                <Skeleton className="h-[100px]" />
                <Skeleton className="h-[100px]" />
              </div>
            ) : (
              <div className="space-y-6">
                {(["urgent", "high", "medium", "low"] as const).map((priority) => (
                  <div key={priority} className="p-4 rounded-lg border">
                    <div className="flex items-center gap-3 mb-4">
                      <Badge className={priorityLabels[priority].color}>
                        {priorityLabels[priority].label}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        Target: Respond in {formatTime(formData[priority].response)}, 
                        Resolve in {formatTime(formData[priority].resolution)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor={`${priority}-response`}>First Response Time (minutes)</Label>
                        <Input
                          id={`${priority}-response`}
                          type="number"
                          min={1}
                          value={formData[priority].response}
                          onChange={(e) => setFormData((prev) => ({
                            ...prev,
                            [priority]: { ...prev[priority], response: parseInt(e.target.value) || 0 }
                          }))}
                          data-testid={`input-sla-${priority}-response`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`${priority}-resolution`}>Resolution Time (minutes)</Label>
                        <Input
                          id={`${priority}-resolution`}
                          type="number"
                          min={1}
                          value={formData[priority].resolution}
                          onChange={(e) => setFormData((prev) => ({
                            ...prev,
                            [priority]: { ...prev[priority], resolution: parseInt(e.target.value) || 0 }
                          }))}
                          data-testid={`input-sla-${priority}-resolution`}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-4 border-t">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <AlertTriangle className="w-4 h-4" />
                    Changes will apply to new tickets immediately.
                  </div>
                  <Button 
                    onClick={handleSave} 
                    disabled={updateSlaMutation.isPending}
                    data-testid="button-save-sla"
                  >
                    {updateSlaMutation.isPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Settings
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
