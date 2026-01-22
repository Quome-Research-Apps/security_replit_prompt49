import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { storage } from "./storage";
import { users } from "@shared/models/auth";
import { insertTicketSchema, insertTicketResponseSchema } from "@shared/schema";
import { z } from "zod";
import { 
  sendTicketCreatedEmail, 
  sendTicketStatusChangedEmail, 
  sendNewResponseEmail,
  sendTicketAssignedEmail,
} from "./email";
import { db } from "./db";
import { eq } from "drizzle-orm";

// Store connected WebSocket clients
const clients = new Map<string, WebSocket>();

function broadcast(message: any, excludeUserId?: string) {
  const data = JSON.stringify(message);
  clients.forEach((ws, userId) => {
    if (userId !== excludeUserId && ws.readyState === WebSocket.OPEN) {
      ws.send(data);
    }
  });
}

function sendToUser(userId: string, message: any) {
  const ws = clients.get(userId);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup authentication
  await setupAuth(app);
  registerAuthRoutes(app);

  // Setup WebSocket for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  
  wss.on("connection", (ws, req) => {
    let userId: string | null = null;

    ws.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === "auth" && data.userId) {
          userId = data.userId;
          clients.set(userId, ws);
        }
      } catch (e) {
        // Ignore invalid messages
      }
    });

    ws.on("close", () => {
      if (userId) {
        clients.delete(userId);
      }
    });
  });

  // Profile routes
  app.get("/api/profile", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      let profile = await storage.getProfile(userId);
      
      if (!profile) {
        // Create profile if it doesn't exist
        profile = await storage.createProfile({
          userId,
          role: "customer",
          isAvailable: true,
        });
      }
      
      res.json(profile);
    } catch (error) {
      console.error("Error fetching profile:", error);
      res.status(500).json({ message: "Failed to fetch profile" });
    }
  });

  app.patch("/api/profile/availability", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { isAvailable } = req.body;
      
      const profile = await storage.updateProfile(userId, { isAvailable });
      res.json(profile);
    } catch (error) {
      console.error("Error updating availability:", error);
      res.status(500).json({ message: "Failed to update availability" });
    }
  });

  // Dashboard stats
  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      const role = profile?.role || "customer";
      
      const stats = await storage.getDashboardStats(userId, role);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Tickets routes
  app.get("/api/tickets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      const role = profile?.role || "customer";
      
      let tickets;
      if (role === "customer") {
        tickets = await storage.getTicketsByUser(userId);
      } else if (role === "agent") {
        tickets = await storage.getTicketsByAgent(userId);
      } else {
        // Supervisor can see all tickets
        tickets = await storage.getAllTickets();
      }
      
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  app.get("/api/tickets/all", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const tickets = await storage.getAllTickets();
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching all tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  app.get("/api/queue", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "agent" && profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const tickets = await storage.getUnassignedTickets();
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching queue:", error);
      res.status(500).json({ message: "Failed to fetch queue" });
    }
  });

  app.get("/api/tickets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      const role = profile?.role || "customer";
      
      const ticket = await storage.getTicketWithRelations(id);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // Check access permissions
      if (role === "customer" && ticket.createdById !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Filter out internal responses for customers
      if (role === "customer" && ticket.responses) {
        ticket.responses = ticket.responses.filter((r: any) => !r.isInternal);
      }
      
      res.json(ticket);
    } catch (error) {
      console.error("Error fetching ticket:", error);
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  app.post("/api/tickets", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validation = insertTicketSchema.safeParse({
        ...req.body,
        createdById: userId,
      });
      
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid ticket data", errors: validation.error.errors });
      }
      
      const ticket = await storage.createTicket({
        ...validation.data,
        createdById: userId,
      });
      
      // Send email confirmation to customer
      const [creator] = await db.select().from(users).where(eq(users.id, userId));
      if (creator?.email) {
        sendTicketCreatedEmail(creator.email, ticket.subject, ticket.id).catch(console.error);
      }
      
      // Notify supervisors of new ticket
      const agents = await storage.getAgents();
      agents.filter(a => a.role === "supervisor").forEach(async (supervisor) => {
        await storage.createNotification({
          userId: supervisor.userId,
          ticketId: ticket.id,
          message: `New ticket created: ${ticket.subject}`,
        });
        sendToUser(supervisor.userId, { type: "notification", ticketId: ticket.id });
      });
      
      broadcast({ type: "ticket_created", ticket }, userId);
      res.status(201).json(ticket);
    } catch (error) {
      console.error("Error creating ticket:", error);
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  app.patch("/api/tickets/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "agent" && profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { status, priority, assignedToId } = req.body;
      const updates: any = {};
      
      if (status) updates.status = status;
      if (priority) updates.priority = priority;
      if (assignedToId !== undefined) updates.assignedToId = assignedToId;
      
      const ticket = await storage.updateTicket(id, updates);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // Notify ticket creator of status change
      if (status) {
        await storage.createNotification({
          userId: ticket.createdById,
          ticketId: ticket.id,
          message: `Your ticket "${ticket.subject}" status changed to ${status}`,
        });
        sendToUser(ticket.createdById, { type: "notification", ticketId: ticket.id });
        
        // Send email notification
        const [creator] = await db.select().from(users).where(eq(users.id, ticket.createdById));
        if (creator?.email) {
          sendTicketStatusChangedEmail(creator.email, ticket.subject, status).catch(console.error);
        }
      }
      
      // Notify assigned agent
      if (assignedToId && assignedToId !== userId) {
        await storage.createNotification({
          userId: assignedToId,
          ticketId: ticket.id,
          message: `Ticket "${ticket.subject}" has been assigned to you`,
        });
        sendToUser(assignedToId, { type: "notification", ticketId: ticket.id });
        
        // Send email notification
        const [agent] = await db.select().from(users).where(eq(users.id, assignedToId));
        if (agent?.email) {
          sendTicketAssignedEmail(agent.email, ticket.subject, ticket.id).catch(console.error);
        }
      }
      
      broadcast({ type: "ticket_updated", ticket });
      res.json(ticket);
    } catch (error) {
      console.error("Error updating ticket:", error);
      res.status(500).json({ message: "Failed to update ticket" });
    }
  });

  app.post("/api/tickets/:id/claim", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "agent" && profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const ticket = await storage.claimTicket(id, userId);
      
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // Notify ticket creator
      await storage.createNotification({
        userId: ticket.createdById,
        ticketId: ticket.id,
        message: `An agent is now working on your ticket "${ticket.subject}"`,
      });
      sendToUser(ticket.createdById, { type: "notification", ticketId: ticket.id });
      
      broadcast({ type: "ticket_updated", ticket });
      res.json(ticket);
    } catch (error) {
      console.error("Error claiming ticket:", error);
      res.status(500).json({ message: "Failed to claim ticket" });
    }
  });

  // Ticket responses
  app.post("/api/tickets/:id/responses", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      const role = profile?.role || "customer";
      
      const ticket = await storage.getTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // Check access permissions
      if (role === "customer" && ticket.createdById !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const validation = insertTicketResponseSchema.safeParse({
        ticketId: id,
        userId,
        content: req.body.content,
        isInternal: role !== "customer" ? req.body.isInternal : false,
      });
      
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid response data", errors: validation.error.errors });
      }
      
      const response = await storage.createResponse(validation.data);
      
      // Notify relevant parties
      if (!response.isInternal) {
        if (role === "customer") {
          // Notify assigned agent
          if (ticket.assignedToId) {
            await storage.createNotification({
              userId: ticket.assignedToId,
              ticketId: ticket.id,
              message: `Customer replied to ticket "${ticket.subject}"`,
            });
            sendToUser(ticket.assignedToId, { type: "notification", ticketId: ticket.id });
            
            // Send email notification
            const [agent] = await db.select().from(users).where(eq(users.id, ticket.assignedToId));
            if (agent?.email) {
              sendNewResponseEmail(agent.email, ticket.subject, "Customer").catch(console.error);
            }
          }
        } else {
          // Notify customer
          await storage.createNotification({
            userId: ticket.createdById,
            ticketId: ticket.id,
            message: `Agent replied to your ticket "${ticket.subject}"`,
          });
          sendToUser(ticket.createdById, { type: "notification", ticketId: ticket.id });
          
          // Send email notification
          const [responder] = await db.select().from(users).where(eq(users.id, userId));
          const responderName = responder?.firstName && responder?.lastName 
            ? `${responder.firstName} ${responder.lastName}` 
            : "Support Agent";
          const [creator] = await db.select().from(users).where(eq(users.id, ticket.createdById));
          if (creator?.email) {
            sendNewResponseEmail(creator.email, ticket.subject, responderName).catch(console.error);
          }
        }
      }
      
      broadcast({ type: "response_added", ticketId: id, response });
      res.status(201).json(response);
    } catch (error) {
      console.error("Error adding response:", error);
      res.status(500).json({ message: "Failed to add response" });
    }
  });

  // Agents routes
  app.get("/api/agents", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const agents = await storage.getAgents();
      res.json(agents);
    } catch (error) {
      console.error("Error fetching agents:", error);
      res.status(500).json({ message: "Failed to fetch agents" });
    }
  });

  // Team routes (for supervisors)
  app.get("/api/team", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const allProfiles = await storage.getAllProfiles();
      
      // Add stats for each team member
      const teamWithStats = await Promise.all(allProfiles.map(async (member) => {
        const stats = await storage.getDashboardStats(member.userId, member.role);
        return {
          ...member,
          stats: {
            openTickets: stats.openTickets,
            resolvedToday: stats.resolvedToday,
            avgResponseTime: stats.avgResponseTime,
          },
        };
      }));
      
      res.json(teamWithStats);
    } catch (error) {
      console.error("Error fetching team:", error);
      res.status(500).json({ message: "Failed to fetch team" });
    }
  });

  app.patch("/api/users/:userId/role", isAuthenticated, async (req: any, res) => {
    try {
      const currentUserId = req.user.claims.sub;
      const profile = await storage.getProfile(currentUserId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { userId } = req.params;
      const { role } = req.body;
      
      if (!["customer", "agent", "supervisor"].includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }
      
      const updatedProfile = await storage.updateUserRole(userId, role);
      
      if (!updatedProfile) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(updatedProfile);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ message: "Failed to update role" });
    }
  });

  // Metrics routes
  app.get("/api/metrics", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const metrics = await storage.getMetrics();
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching metrics:", error);
      res.status(500).json({ message: "Failed to fetch metrics" });
    }
  });

  // SLA config routes
  app.get("/api/sla-configs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const configs = await storage.getSlaConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching SLA configs:", error);
      res.status(500).json({ message: "Failed to fetch SLA configs" });
    }
  });

  app.put("/api/sla-configs", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const profile = await storage.getProfile(userId);
      
      if (profile?.role !== "supervisor") {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const { configs } = req.body;
      
      if (!Array.isArray(configs)) {
        return res.status(400).json({ message: "Invalid config data" });
      }
      
      const results = await Promise.all(configs.map(async (config: any) => {
        return storage.upsertSlaConfig({
          priority: config.priority,
          responseTimeMinutes: config.responseTimeMinutes,
          resolutionTimeMinutes: config.resolutionTimeMinutes,
        });
      }));
      
      res.json(results);
    } catch (error) {
      console.error("Error updating SLA configs:", error);
      res.status(500).json({ message: "Failed to update SLA configs" });
    }
  });

  // Notifications routes
  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/unread-count", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const unreadCount = await storage.getUnreadNotificationCount(userId);
      res.json({ unreadCount });
    } catch (error) {
      console.error("Error fetching unread count:", error);
      res.status(500).json({ message: "Failed to fetch unread count" });
    }
  });

  app.patch("/api/notifications/:id/read", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.markNotificationRead(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ message: "Failed to mark as read" });
    }
  });

  app.post("/api/notifications/mark-all-read", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking all read:", error);
      res.status(500).json({ message: "Failed to mark all as read" });
    }
  });

  return httpServer;
}
