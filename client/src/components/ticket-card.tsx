import { Link } from "wouter";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Clock, AlertTriangle, MessageSquare, User } from "lucide-react";
import type { TicketWithRelations } from "@shared/schema";

interface TicketCardProps {
  ticket: TicketWithRelations;
}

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

const categoryLabels = {
  technical: "Technical",
  billing: "Billing",
  general: "General",
  feature_request: "Feature Request",
  bug: "Bug Report",
};

export function TicketCard({ ticket }: TicketCardProps) {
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
    <Link href={`/tickets/${ticket.id}`}>
      <Card
        className="hover-elevate cursor-pointer transition-all"
        data-testid={`ticket-card-${ticket.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge variant="outline" className="text-xs">
                  #{ticket.id.slice(0, 8)}
                </Badge>
                <Badge className={`text-xs ${statusColors[ticket.status]}`}>
                  {ticket.status.replace("_", " ")}
                </Badge>
                <Badge className={`text-xs ${priorityColors[ticket.priority]}`}>
                  {ticket.priority}
                </Badge>
              </div>
              <h3 className="font-medium text-sm line-clamp-1">{ticket.subject}</h3>
            </div>
            {(isSlaBreach || slaWarning) && (
              <div className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${
                isSlaBreach 
                  ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" 
                  : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
              }`}>
                <AlertTriangle className="w-3 h-3" />
                {isSlaBreach ? "SLA Breach" : "SLA Warning"}
              </div>
            )}
          </div>

          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
            {ticket.description}
          </p>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <Avatar className="w-4 h-4">
                  <AvatarImage src={ticket.creator?.user?.profileImageUrl || undefined} />
                  <AvatarFallback className="text-[8px]">
                    {creatorName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span>{creatorName}</span>
              </div>
              <Badge variant="secondary" className="text-xs">
                {categoryLabels[ticket.category]}
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              {agentName && (
                <div className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  <span>{agentName}</span>
                </div>
              )}
              {ticket.responses && ticket.responses.length > 0 && (
                <div className="flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  <span>{ticket.responses.length}</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
