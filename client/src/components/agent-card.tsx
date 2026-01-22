import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Ticket, Clock, CheckCircle } from "lucide-react";

interface AgentCardProps {
  agent: {
    userId: string;
    role: string;
    isAvailable: boolean;
    user?: {
      firstName: string | null;
      lastName: string | null;
      email: string | null;
      profileImageUrl: string | null;
    };
  };
  stats?: {
    openTickets: number;
    resolvedToday: number;
    avgResponseTime: string;
  };
  onViewTickets?: () => void;
}

export function AgentCard({ agent, stats, onViewTickets }: AgentCardProps) {
  const agentName = agent.user?.firstName && agent.user?.lastName
    ? `${agent.user.firstName} ${agent.user.lastName}`
    : agent.user?.email || "Unknown Agent";
  const initials = agentName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <Card data-testid={`agent-card-${agent.userId}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          <div className="relative">
            <Avatar className="w-12 h-12">
              <AvatarImage src={agent.user?.profileImageUrl || undefined} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-card ${
              agent.isAvailable ? "bg-green-500" : "bg-gray-400"
            }`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className="font-medium truncate">{agentName}</h4>
              <Badge variant={agent.isAvailable ? "default" : "secondary"} className="text-xs">
                {agent.isAvailable ? "Available" : "Busy"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground capitalize">{agent.role}</p>
            
            {stats && (
              <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Ticket className="w-3.5 h-3.5" />
                  <span>{stats.openTickets} open</span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{stats.resolvedToday} today</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{stats.avgResponseTime}</span>
                </div>
              </div>
            )}
          </div>
          {onViewTickets && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={onViewTickets}
              data-testid={`button-view-agent-tickets-${agent.userId}`}
            >
              View Tickets
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
