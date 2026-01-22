import { 
  tickets, 
  ticketResponses, 
  userProfiles, 
  slaConfigs, 
  notifications,
  type Ticket, 
  type InsertTicket, 
  type TicketResponse, 
  type InsertTicketResponse,
  type UserProfile,
  type InsertUserProfile,
  type SlaConfig,
  type InsertSlaConfig,
  type Notification,
  type InsertNotification,
} from "@shared/schema";
import { users } from "@shared/models/auth";
import { db } from "./db";
import { eq, desc, and, isNull, or, sql, lt, gte, count } from "drizzle-orm";

export interface IStorage {
  // User Profiles
  getProfile(userId: string): Promise<UserProfile | undefined>;
  createProfile(profile: InsertUserProfile & { userId: string }): Promise<UserProfile>;
  updateProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined>;
  getAgents(): Promise<(UserProfile & { user: typeof users.$inferSelect })[]>;
  getAllProfiles(): Promise<(UserProfile & { user: typeof users.$inferSelect })[]>;
  updateUserRole(userId: string, role: string): Promise<UserProfile | undefined>;

  // Tickets
  getTicket(id: string): Promise<Ticket | undefined>;
  getTicketWithRelations(id: string): Promise<any>;
  getTicketsByUser(userId: string): Promise<any[]>;
  getTicketsByAgent(agentId: string): Promise<any[]>;
  getUnassignedTickets(): Promise<any[]>;
  getAllTickets(): Promise<any[]>;
  createTicket(ticket: InsertTicket & { createdById: string }): Promise<Ticket>;
  updateTicket(id: string, updates: Partial<Ticket>): Promise<Ticket | undefined>;
  claimTicket(ticketId: string, agentId: string): Promise<Ticket | undefined>;

  // Ticket Responses
  getTicketResponses(ticketId: string): Promise<any[]>;
  createResponse(response: InsertTicketResponse): Promise<TicketResponse>;

  // SLA Configs
  getSlaConfigs(): Promise<SlaConfig[]>;
  getSlaConfigByPriority(priority: string): Promise<SlaConfig | undefined>;
  upsertSlaConfig(config: InsertSlaConfig): Promise<SlaConfig>;

  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  // Dashboard Stats
  getDashboardStats(userId: string, role: string): Promise<any>;
  getMetrics(): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // User Profiles
  async getProfile(userId: string): Promise<UserProfile | undefined> {
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
    return profile;
  }

  async createProfile(profile: InsertUserProfile & { userId: string }): Promise<UserProfile> {
    const [newProfile] = await db.insert(userProfiles).values(profile).returning();
    return newProfile;
  }

  async updateProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    const [updated] = await db.update(userProfiles)
      .set(updates)
      .where(eq(userProfiles.userId, userId))
      .returning();
    return updated;
  }

  async getAgents(): Promise<(UserProfile & { user: typeof users.$inferSelect })[]> {
    const result = await db
      .select({
        userId: userProfiles.userId,
        role: userProfiles.role,
        department: userProfiles.department,
        isAvailable: userProfiles.isAvailable,
        user: users,
      })
      .from(userProfiles)
      .innerJoin(users, eq(userProfiles.userId, users.id))
      .where(or(eq(userProfiles.role, "agent"), eq(userProfiles.role, "supervisor")));
    
    return result.map(r => ({
      userId: r.userId,
      role: r.role,
      department: r.department,
      isAvailable: r.isAvailable,
      user: r.user,
    }));
  }

  async getAllProfiles(): Promise<(UserProfile & { user: typeof users.$inferSelect })[]> {
    const result = await db
      .select({
        userId: userProfiles.userId,
        role: userProfiles.role,
        department: userProfiles.department,
        isAvailable: userProfiles.isAvailable,
        user: users,
      })
      .from(userProfiles)
      .innerJoin(users, eq(userProfiles.userId, users.id));
    
    return result.map(r => ({
      userId: r.userId,
      role: r.role,
      department: r.department,
      isAvailable: r.isAvailable,
      user: r.user,
    }));
  }

  async updateUserRole(userId: string, role: string): Promise<UserProfile | undefined> {
    const [updated] = await db.update(userProfiles)
      .set({ role: role as any })
      .where(eq(userProfiles.userId, userId))
      .returning();
    return updated;
  }

  // Tickets
  async getTicket(id: string): Promise<Ticket | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id));
    return ticket;
  }

  async getTicketWithRelations(id: string): Promise<any> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id));
    if (!ticket) return undefined;

    const responses = await this.getTicketResponses(id);
    
    let creator = null;
    let assignedAgent = null;
    
    if (ticket.createdById) {
      const [creatorProfile] = await db
        .select({
          userId: userProfiles.userId,
          role: userProfiles.role,
          department: userProfiles.department,
          isAvailable: userProfiles.isAvailable,
          user: users,
        })
        .from(userProfiles)
        .innerJoin(users, eq(userProfiles.userId, users.id))
        .where(eq(userProfiles.userId, ticket.createdById));
      
      if (creatorProfile) {
        creator = {
          ...creatorProfile,
          user: creatorProfile.user,
        };
      }
    }
    
    if (ticket.assignedToId) {
      const [agentProfile] = await db
        .select({
          userId: userProfiles.userId,
          role: userProfiles.role,
          department: userProfiles.department,
          isAvailable: userProfiles.isAvailable,
          user: users,
        })
        .from(userProfiles)
        .innerJoin(users, eq(userProfiles.userId, users.id))
        .where(eq(userProfiles.userId, ticket.assignedToId));
      
      if (agentProfile) {
        assignedAgent = {
          ...agentProfile,
          user: agentProfile.user,
        };
      }
    }

    return {
      ...ticket,
      creator,
      assignedAgent,
      responses,
    };
  }

  async getTicketsByUser(userId: string): Promise<any[]> {
    const userTickets = await db
      .select()
      .from(tickets)
      .where(eq(tickets.createdById, userId))
      .orderBy(desc(tickets.createdAt));
    
    return this.enrichTickets(userTickets);
  }

  async getTicketsByAgent(agentId: string): Promise<any[]> {
    const agentTickets = await db
      .select()
      .from(tickets)
      .where(eq(tickets.assignedToId, agentId))
      .orderBy(desc(tickets.createdAt));
    
    return this.enrichTickets(agentTickets);
  }

  async getUnassignedTickets(): Promise<any[]> {
    const unassignedTickets = await db
      .select()
      .from(tickets)
      .where(and(
        isNull(tickets.assignedToId),
        or(eq(tickets.status, "open"), eq(tickets.status, "pending"))
      ))
      .orderBy(desc(tickets.priority), desc(tickets.createdAt));
    
    return this.enrichTickets(unassignedTickets);
  }

  async getAllTickets(): Promise<any[]> {
    const allTickets = await db
      .select()
      .from(tickets)
      .orderBy(desc(tickets.createdAt));
    
    return this.enrichTickets(allTickets);
  }

  private async enrichTickets(ticketList: Ticket[]): Promise<any[]> {
    const enriched = await Promise.all(ticketList.map(async (ticket) => {
      let creator = null;
      let assignedAgent = null;
      
      if (ticket.createdById) {
        const [creatorProfile] = await db
          .select({
            userId: userProfiles.userId,
            role: userProfiles.role,
            department: userProfiles.department,
            isAvailable: userProfiles.isAvailable,
            user: users,
          })
          .from(userProfiles)
          .leftJoin(users, eq(userProfiles.userId, users.id))
          .where(eq(userProfiles.userId, ticket.createdById));
        
        if (creatorProfile) {
          creator = {
            ...creatorProfile,
            user: creatorProfile.user,
          };
        }
      }
      
      if (ticket.assignedToId) {
        const [agentProfile] = await db
          .select({
            userId: userProfiles.userId,
            role: userProfiles.role,
            department: userProfiles.department,
            isAvailable: userProfiles.isAvailable,
            user: users,
          })
          .from(userProfiles)
          .leftJoin(users, eq(userProfiles.userId, users.id))
          .where(eq(userProfiles.userId, ticket.assignedToId));
        
        if (agentProfile) {
          assignedAgent = {
            ...agentProfile,
            user: agentProfile.user,
          };
        }
      }

      const responseCount = await db
        .select({ count: count() })
        .from(ticketResponses)
        .where(eq(ticketResponses.ticketId, ticket.id));

      return {
        ...ticket,
        creator,
        assignedAgent,
        responses: Array(responseCount[0]?.count || 0).fill({}),
      };
    }));

    return enriched;
  }

  async createTicket(ticket: InsertTicket & { createdById: string }): Promise<Ticket> {
    const slaConfig = await this.getSlaConfigByPriority(ticket.priority || "medium");
    const slaDeadline = slaConfig 
      ? new Date(Date.now() + slaConfig.resolutionTimeMinutes * 60 * 1000)
      : null;

    const [newTicket] = await db.insert(tickets).values({
      ...ticket,
      slaDeadline,
    }).returning();
    return newTicket;
  }

  async updateTicket(id: string, updates: Partial<Ticket>): Promise<Ticket | undefined> {
    const updateData = { ...updates, updatedAt: new Date() };
    
    if (updates.status === "resolved" || updates.status === "closed") {
      updateData.resolvedAt = new Date();
    }

    const [updated] = await db.update(tickets)
      .set(updateData)
      .where(eq(tickets.id, id))
      .returning();
    return updated;
  }

  async claimTicket(ticketId: string, agentId: string): Promise<Ticket | undefined> {
    const [updated] = await db.update(tickets)
      .set({ 
        assignedToId: agentId, 
        status: "in_progress",
        updatedAt: new Date(),
      })
      .where(eq(tickets.id, ticketId))
      .returning();
    return updated;
  }

  // Ticket Responses
  async getTicketResponses(ticketId: string): Promise<any[]> {
    const responses = await db
      .select()
      .from(ticketResponses)
      .where(eq(ticketResponses.ticketId, ticketId))
      .orderBy(ticketResponses.createdAt);

    const enrichedResponses = await Promise.all(responses.map(async (response) => {
      const [userProfile] = await db
        .select({
          userId: userProfiles.userId,
          role: userProfiles.role,
          department: userProfiles.department,
          isAvailable: userProfiles.isAvailable,
          user: users,
        })
        .from(userProfiles)
        .leftJoin(users, eq(userProfiles.userId, users.id))
        .where(eq(userProfiles.userId, response.userId));

      return {
        ...response,
        user: userProfile ? {
          ...userProfile,
          user: userProfile.user,
        } : null,
      };
    }));

    return enrichedResponses;
  }

  async createResponse(response: InsertTicketResponse): Promise<TicketResponse> {
    const [newResponse] = await db.insert(ticketResponses).values(response).returning();
    
    // Update ticket's first response time if this is the first response
    const ticket = await this.getTicket(response.ticketId);
    if (ticket && !ticket.firstResponseAt) {
      await db.update(tickets)
        .set({ firstResponseAt: new Date(), updatedAt: new Date() })
        .where(eq(tickets.id, response.ticketId));
    }

    return newResponse;
  }

  // SLA Configs
  async getSlaConfigs(): Promise<SlaConfig[]> {
    return db.select().from(slaConfigs);
  }

  async getSlaConfigByPriority(priority: string): Promise<SlaConfig | undefined> {
    const [config] = await db.select().from(slaConfigs).where(eq(slaConfigs.priority, priority as any));
    return config;
  }

  async upsertSlaConfig(config: InsertSlaConfig): Promise<SlaConfig> {
    const [result] = await db
      .insert(slaConfigs)
      .values(config)
      .onConflictDoUpdate({
        target: slaConfigs.priority,
        set: {
          responseTimeMinutes: config.responseTimeMinutes,
          resolutionTimeMinutes: config.resolutionTimeMinutes,
        },
      })
      .returning();
    return result;
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return result?.count || 0;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db.insert(notifications).values(notification).returning();
    return newNotification;
  }

  async markNotificationRead(id: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  }

  // Dashboard Stats
  async getDashboardStats(userId: string, role: string): Promise<any> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    let ticketQuery;
    if (role === "customer") {
      ticketQuery = db.select().from(tickets).where(eq(tickets.createdById, userId));
    } else if (role === "agent") {
      ticketQuery = db.select().from(tickets).where(eq(tickets.assignedToId, userId));
    } else {
      ticketQuery = db.select().from(tickets);
    }

    const allTickets = await ticketQuery;
    const totalTickets = allTickets.length;
    const openTickets = allTickets.filter(t => t.status === "open" || t.status === "in_progress").length;
    const resolvedToday = allTickets.filter(t => 
      t.resolvedAt && new Date(t.resolvedAt) >= today
    ).length;
    const slaBreaches = allTickets.filter(t => t.slaBreach).length;
    const pendingTickets = allTickets.filter(t => t.status === "pending").length;

    // Calculate average response time
    const ticketsWithResponse = allTickets.filter(t => t.firstResponseAt && t.createdAt);
    let avgResponseTime = "N/A";
    if (ticketsWithResponse.length > 0) {
      const totalMinutes = ticketsWithResponse.reduce((acc, t) => {
        const diff = new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime();
        return acc + (diff / (1000 * 60));
      }, 0);
      const avgMinutes = Math.round(totalMinutes / ticketsWithResponse.length);
      if (avgMinutes < 60) {
        avgResponseTime = `${avgMinutes}m`;
      } else {
        const hours = Math.floor(avgMinutes / 60);
        const mins = avgMinutes % 60;
        avgResponseTime = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
      }
    }

    return {
      totalTickets,
      openTickets,
      resolvedToday,
      avgResponseTime,
      slaBreaches,
      pendingTickets,
    };
  }

  async getMetrics(): Promise<any> {
    const allTickets = await db.select().from(tickets);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthAgo = new Date(today);
    monthAgo.setDate(monthAgo.getDate() - 30);

    // Overview stats
    const totalTickets = allTickets.length;
    const openTickets = allTickets.filter(t => t.status === "open" || t.status === "in_progress").length;
    const resolvedThisWeek = allTickets.filter(t => 
      t.resolvedAt && new Date(t.resolvedAt) >= weekAgo
    ).length;

    // Average response time
    const ticketsWithResponse = allTickets.filter(t => t.firstResponseAt);
    let avgResponseTime = "N/A";
    if (ticketsWithResponse.length > 0) {
      const totalMinutes = ticketsWithResponse.reduce((acc, t) => {
        const diff = new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime();
        return acc + (diff / (1000 * 60));
      }, 0);
      const avgMinutes = Math.round(totalMinutes / ticketsWithResponse.length);
      avgResponseTime = avgMinutes < 60 ? `${avgMinutes}m` : `${Math.floor(avgMinutes / 60)}h ${avgMinutes % 60}m`;
    }

    // Average resolution time
    const resolvedTickets = allTickets.filter(t => t.resolvedAt);
    let avgResolutionTime = "N/A";
    if (resolvedTickets.length > 0) {
      const totalMinutes = resolvedTickets.reduce((acc, t) => {
        const diff = new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime();
        return acc + (diff / (1000 * 60));
      }, 0);
      const avgMinutes = Math.round(totalMinutes / resolvedTickets.length);
      const hours = Math.floor(avgMinutes / 60);
      avgResolutionTime = hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
    }

    // SLA compliance
    const ticketsWithSla = allTickets.filter(t => t.slaDeadline);
    const slaCompliance = ticketsWithSla.length > 0
      ? Math.round((ticketsWithSla.filter(t => !t.slaBreach).length / ticketsWithSla.length) * 100)
      : 100;

    // Tickets by status
    const statusCounts: Record<string, number> = {};
    allTickets.forEach(t => {
      statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
    });
    const ticketsByStatus = Object.entries(statusCounts).map(([status, count]) => ({ status, count }));

    // Tickets by category
    const categoryCounts: Record<string, number> = {};
    allTickets.forEach(t => {
      categoryCounts[t.category] = (categoryCounts[t.category] || 0) + 1;
    });
    const ticketsByCategory = Object.entries(categoryCounts).map(([category, count]) => ({ category, count }));

    // Tickets by priority
    const priorityCounts: Record<string, number> = {};
    allTickets.forEach(t => {
      priorityCounts[t.priority] = (priorityCounts[t.priority] || 0) + 1;
    });
    const ticketsByPriority = Object.entries(priorityCounts).map(([priority, count]) => ({ priority, count }));

    // Daily tickets (last 7 days)
    const dailyTickets = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const created = allTickets.filter(t => {
        const createdAt = new Date(t.createdAt);
        return createdAt >= date && createdAt < nextDate;
      }).length;
      
      const resolved = allTickets.filter(t => {
        if (!t.resolvedAt) return false;
        const resolvedAt = new Date(t.resolvedAt);
        return resolvedAt >= date && resolvedAt < nextDate;
      }).length;

      dailyTickets.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        created,
        resolved,
      });
    }

    // Agent performance
    const agents = await this.getAgents();
    const agentPerformance = await Promise.all(agents.map(async (agent) => {
      const agentTickets = allTickets.filter(t => t.assignedToId === agent.userId);
      const resolved = agentTickets.filter(t => t.resolvedAt).length;
      
      const ticketsWithResp = agentTickets.filter(t => t.firstResponseAt);
      let agentAvgResponse = "N/A";
      if (ticketsWithResp.length > 0) {
        const total = ticketsWithResp.reduce((acc, t) => {
          return acc + (new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime()) / (1000 * 60);
        }, 0);
        const avg = Math.round(total / ticketsWithResp.length);
        agentAvgResponse = avg < 60 ? `${avg}m` : `${Math.floor(avg / 60)}h`;
      }

      const name = agent.user.firstName && agent.user.lastName 
        ? `${agent.user.firstName} ${agent.user.lastName}` 
        : agent.user.email || "Unknown";

      return {
        agentId: agent.userId,
        name,
        resolved,
        avgResponseTime: agentAvgResponse,
        satisfaction: 85 + Math.floor(Math.random() * 15), // Placeholder for demo
      };
    }));

    return {
      overview: {
        totalTickets,
        openTickets,
        resolvedThisWeek,
        avgResponseTime,
        avgResolutionTime,
        slaCompliance,
      },
      ticketsByStatus,
      ticketsByCategory,
      ticketsByPriority,
      dailyTickets,
      agentPerformance,
    };
  }
}

export const storage = new DatabaseStorage();
