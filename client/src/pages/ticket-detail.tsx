import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { formatDistanceToNow, format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { DashboardLayout } from "@/components/dashboard-layout";
import { TicketResponseList } from "@/components/ticket-response-list";
import { TicketResponseForm, type ResponseFormValues } from "@/components/ticket-response-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
import {
  Clock,
  AlertTriangle,
  CheckCircle,
  User,
  Calendar,
  Tag,
  Flag,
} from "lucide-react";
import type { TicketWithRelations, UserProfile } from "@shared/schema";

const priorityColors = {
  low: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  medium: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  high: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  urgent: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const statusColors = {
  open: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  in_progress: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  resolved: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  closed: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

export default function TicketDetail() {
  const [, params] = useRoute("/tickets/:id");
  const ticketId = params?.id;
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery<UserProfile>({
    queryKey: ["/api/profile"],
    enabled: !!user,
  });

  const { data: ticket, isLoading } = useQuery<TicketWithRelations>({
    queryKey: ["/api/tickets", ticketId],
    enabled: !!ticketId,
  });

  const { data: agents } = useQuery<(UserProfile & { user: { firstName: string | null; lastName: string | null; email: string | null } })[]>({
    queryKey: ["/api/agents"],
    enabled: profile?.role === "supervisor",
  });

  const role = profile?.role || "customer";
  const isAgentOrSupervisor = role === "agent" || role === "supervisor";
  const isSupervisor = role === "supervisor";
  const canRespond = role !== "customer" || ticket?.createdById === user?.id;

  const addResponseMutation = useMutation({
    mutationFn: async (values: ResponseFormValues) => {
      const response = await apiRequest("POST", `/api/tickets/${ticketId}/responses`, values);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
      toast({ title: "Response Added", description: "Your response has been posted." });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session Expired", description: "Please log in again.", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: "Failed to add response.", variant: "destructive" });
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: async (updates: Partial<{ status: string; priority: string; assignedToId: string | null }>) => {
      const response = await apiRequest("PATCH", `/api/tickets/${ticketId}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({ title: "Ticket Updated", description: "Changes have been saved." });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session Expired", description: "Please log in again.", variant: "destructive" });
        setTimeout(() => { window.location.href = "/api/login"; }, 500);
        return;
      }
      toast({ title: "Error", description: "Failed to update ticket.", variant: "destructive" });
    },
  });

  const claimTicketMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/tickets/${ticketId}/claim`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/queue"] });
      toast({ title: "Ticket Claimed", description: "This ticket is now assigned to you." });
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

  if (isLoading) {
    return (
      <DashboardLayout title="Loading...">
        <div className="space-y-6">
          <Skeleton className="h-[200px]" />
          <Skeleton className="h-[300px]" />
        </div>
      </DashboardLayout>
    );
  }

  if (!ticket) {
    return (
      <DashboardLayout title="Not Found">
        <div className="text-center py-16">
          <h2 className="text-xl font-semibold mb-2">Ticket Not Found</h2>
          <p className="text-muted-foreground">The ticket you're looking for doesn't exist.</p>
        </div>
      </DashboardLayout>
    );
  }

  const creatorName = ticket.creator?.user?.firstName && ticket.creator?.user?.lastName
    ? `${ticket.creator.user.firstName} ${ticket.creator.user.lastName}`
    : ticket.creator?.user?.email || "Unknown";

  const agentName = ticket.assignedAgent?.user?.firstName && ticket.assignedAgent?.user?.lastName
    ? `${ticket.assignedAgent.user.firstName} ${ticket.assignedAgent.user.lastName}`
    : ticket.assignedAgent?.user?.email;

  const isSlaBreach = ticket.slaBreach;
  const slaWarning = ticket.slaDeadline && !isSlaBreach && new Date(ticket.slaDeadline) > new Date() &&
    new Date(ticket.slaDeadline).getTime() - Date.now() < 60 * 60 * 1000;

  return (
    <DashboardLayout 
      title={`Ticket #${ticket.id.slice(0, 8)}`}
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Tickets", href: "/tickets" },
        { label: `#${ticket.id.slice(0, 8)}` }
      ]}
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">#{ticket.id.slice(0, 8)}</Badge>
                    <Badge className={statusColors[ticket.status]}>
                      {ticket.status.replace("_", " ")}
                    </Badge>
                    <Badge className={priorityColors[ticket.priority]}>
                      {ticket.priority}
                    </Badge>
                  </div>
                  <CardTitle className="text-xl">{ticket.subject}</CardTitle>
                </div>
                {(isSlaBreach || slaWarning) && (
                  <div className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm font-medium ${
                    isSlaBreach 
                      ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" 
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                  }`}>
                    <AlertTriangle className="w-4 h-4" />
                    {isSlaBreach ? "SLA Breach" : "SLA Warning"}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <p className="whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Conversation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <TicketResponseList 
                responses={ticket.responses || []} 
                currentUserId={user?.id || ""}
              />
              
              {canRespond && ticket.status !== "closed" && (
                <>
                  <Separator />
                  <TicketResponseForm
                    onSubmit={(values) => addResponseMutation.mutate(values)}
                    isSubmitting={addResponseMutation.isPending}
                    showInternalOption={isAgentOrSupervisor}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center">
                  <User className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">Created by</p>
                  <div className="flex items-center gap-2">
                    <Avatar className="w-5 h-5">
                      <AvatarImage src={ticket.creator?.user?.profileImageUrl || undefined} />
                      <AvatarFallback className="text-[10px]">
                        {creatorName.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium truncate">{creatorName}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Created</p>
                  <p className="text-sm font-medium">
                    {format(new Date(ticket.createdAt), "MMM d, yyyy 'at' h:mm a")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center">
                  <Tag className="w-4 h-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Category</p>
                  <p className="text-sm font-medium capitalize">{ticket.category.replace("_", " ")}</p>
                </div>
              </div>

              {ticket.slaDeadline && (
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-md flex items-center justify-center ${
                    isSlaBreach 
                      ? "bg-red-100 dark:bg-red-900/30" 
                      : slaWarning 
                      ? "bg-amber-100 dark:bg-amber-900/30" 
                      : "bg-muted"
                  }`}>
                    <Clock className={`w-4 h-4 ${
                      isSlaBreach 
                        ? "text-red-600 dark:text-red-400" 
                        : slaWarning 
                        ? "text-amber-600 dark:text-amber-400" 
                        : "text-muted-foreground"
                    }`} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">SLA Deadline</p>
                    <p className={`text-sm font-medium ${
                      isSlaBreach ? "text-red-600 dark:text-red-400" : ""
                    }`}>
                      {format(new Date(ticket.slaDeadline), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {isAgentOrSupervisor && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!ticket.assignedToId && isAgentOrSupervisor && (
                  <Button 
                    className="w-full" 
                    onClick={() => claimTicketMutation.mutate()}
                    disabled={claimTicketMutation.isPending}
                    data-testid="button-claim-ticket"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Claim Ticket
                  </Button>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select
                    value={ticket.status}
                    onValueChange={(value) => updateTicketMutation.mutate({ status: value })}
                    disabled={updateTicketMutation.isPending}
                  >
                    <SelectTrigger data-testid="select-update-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Priority</label>
                  <Select
                    value={ticket.priority}
                    onValueChange={(value) => updateTicketMutation.mutate({ priority: value })}
                    disabled={updateTicketMutation.isPending}
                  >
                    <SelectTrigger data-testid="select-update-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {isSupervisor && agents && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Assign To</label>
                    <Select
                      value={ticket.assignedToId || "unassigned"}
                      onValueChange={(value) => 
                        updateTicketMutation.mutate({ 
                          assignedToId: value === "unassigned" ? null : value 
                        })
                      }
                      disabled={updateTicketMutation.isPending}
                    >
                      <SelectTrigger data-testid="select-assign-agent">
                        <SelectValue placeholder="Select agent" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {agents.map((agent) => (
                          <SelectItem key={agent.userId} value={agent.userId}>
                            {agent.user.firstName && agent.user.lastName 
                              ? `${agent.user.firstName} ${agent.user.lastName}`
                              : agent.user.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {agentName && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Assigned Agent</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={ticket.assignedAgent?.user?.profileImageUrl || undefined} />
                    <AvatarFallback>{agentName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{agentName}</p>
                    <p className="text-sm text-muted-foreground capitalize">{ticket.assignedAgent?.role}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
