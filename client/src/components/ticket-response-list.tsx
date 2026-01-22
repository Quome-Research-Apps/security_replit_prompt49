import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Lock } from "lucide-react";
import type { TicketResponse, UserProfile } from "@shared/schema";

interface ResponseWithUser extends TicketResponse {
  user?: UserProfile & { 
    user?: { 
      firstName: string | null; 
      lastName: string | null; 
      profileImageUrl: string | null 
    } 
  };
}

interface TicketResponseListProps {
  responses: ResponseWithUser[];
  currentUserId: string;
}

export function TicketResponseList({ responses, currentUserId }: TicketResponseListProps) {
  if (responses.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No responses yet. Be the first to respond!
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {responses.map((response) => {
        const userName = response.user?.user?.firstName && response.user?.user?.lastName
          ? `${response.user.user.firstName} ${response.user.user.lastName}`
          : "Unknown User";
        const userInitials = userName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
        const isOwn = response.userId === currentUserId;
        const role = response.user?.role || "customer";

        return (
          <Card 
            key={response.id} 
            className={`${response.isInternal ? "border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-900/10" : ""}`}
            data-testid={`response-${response.id}`}
          >
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Avatar className="w-8 h-8 flex-shrink-0">
                  <AvatarImage src={response.user?.user?.profileImageUrl || undefined} />
                  <AvatarFallback className="text-xs">{userInitials}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="font-medium text-sm">{userName}</span>
                    <Badge variant="secondary" className="text-xs capitalize">
                      {role}
                    </Badge>
                    {response.isInternal && (
                      <Badge variant="outline" className="text-xs text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700">
                        <Lock className="w-3 h-3 mr-1" />
                        Internal
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground ml-auto">
                      {formatDistanceToNow(new Date(response.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <div className="text-sm whitespace-pre-wrap">
                    {response.content}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
