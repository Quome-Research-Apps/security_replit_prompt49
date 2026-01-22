import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export * from "./models/auth";

// Enums
export const userRoleEnum = pgEnum("user_role", ["customer", "agent", "supervisor"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["open", "in_progress", "pending", "resolved", "closed"]);
export const ticketPriorityEnum = pgEnum("ticket_priority", ["low", "medium", "high", "urgent"]);
export const ticketCategoryEnum = pgEnum("ticket_category", ["technical", "billing", "general", "feature_request", "bug"]);

// User Profiles with roles (extends auth users)
export const userProfiles = pgTable("user_profiles", {
  userId: varchar("user_id").primaryKey(),
  role: userRoleEnum("role").default("customer").notNull(),
  department: varchar("department"),
  isAvailable: boolean("is_available").default(true),
});

export const userProfilesRelations = relations(userProfiles, ({ many }) => ({
  assignedTickets: many(tickets, { relationName: "assignedAgent" }),
  createdTickets: many(tickets, { relationName: "creator" }),
  responses: many(ticketResponses),
}));

// Tickets
export const tickets = pgTable("tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subject: varchar("subject", { length: 255 }).notNull(),
  description: text("description").notNull(),
  status: ticketStatusEnum("status").default("open").notNull(),
  priority: ticketPriorityEnum("priority").default("medium").notNull(),
  category: ticketCategoryEnum("category").default("general").notNull(),
  createdById: varchar("created_by_id").notNull(),
  assignedToId: varchar("assigned_to_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  firstResponseAt: timestamp("first_response_at"),
  resolvedAt: timestamp("resolved_at"),
  slaDeadline: timestamp("sla_deadline"),
  slaBreach: boolean("sla_breach").default(false),
});

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  creator: one(userProfiles, {
    fields: [tickets.createdById],
    references: [userProfiles.userId],
    relationName: "creator",
  }),
  assignedAgent: one(userProfiles, {
    fields: [tickets.assignedToId],
    references: [userProfiles.userId],
    relationName: "assignedAgent",
  }),
  responses: many(ticketResponses),
}));

// Ticket Responses
export const ticketResponses = pgTable("ticket_responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").notNull(),
  userId: varchar("user_id").notNull(),
  content: text("content").notNull(),
  isInternal: boolean("is_internal").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ticketResponsesRelations = relations(ticketResponses, ({ one }) => ({
  ticket: one(tickets, {
    fields: [ticketResponses.ticketId],
    references: [tickets.id],
  }),
  user: one(userProfiles, {
    fields: [ticketResponses.userId],
    references: [userProfiles.userId],
  }),
}));

// SLA Configurations
export const slaConfigs = pgTable("sla_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  priority: ticketPriorityEnum("priority").notNull(),
  responseTimeMinutes: integer("response_time_minutes").notNull(),
  resolutionTimeMinutes: integer("resolution_time_minutes").notNull(),
});

// Notifications
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  ticketId: varchar("ticket_id"),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(userProfiles, {
    fields: [notifications.userId],
    references: [userProfiles.userId],
  }),
  ticket: one(tickets, {
    fields: [notifications.ticketId],
    references: [tickets.id],
  }),
}));

// Insert schemas
export const insertUserProfileSchema = createInsertSchema(userProfiles).omit({ userId: true });
export const insertTicketSchema = createInsertSchema(tickets).omit({ 
  id: true, 
  createdAt: true, 
  updatedAt: true, 
  firstResponseAt: true, 
  resolvedAt: true,
  slaDeadline: true,
  slaBreach: true,
});
export const insertTicketResponseSchema = createInsertSchema(ticketResponses).omit({ 
  id: true, 
  createdAt: true 
});
export const insertSlaConfigSchema = createInsertSchema(slaConfigs).omit({ id: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ 
  id: true, 
  createdAt: true 
});

// Types
export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type TicketResponse = typeof ticketResponses.$inferSelect;
export type InsertTicketResponse = z.infer<typeof insertTicketResponseSchema>;
export type SlaConfig = typeof slaConfigs.$inferSelect;
export type InsertSlaConfig = z.infer<typeof insertSlaConfigSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// Extended types for frontend
export type TicketWithRelations = Ticket & {
  creator?: UserProfile & { user?: { firstName: string | null; lastName: string | null; email: string | null; profileImageUrl: string | null } };
  assignedAgent?: UserProfile & { user?: { firstName: string | null; lastName: string | null; email: string | null; profileImageUrl: string | null } };
  responses?: (TicketResponse & { user?: UserProfile & { user?: { firstName: string | null; lastName: string | null; profileImageUrl: string | null } } })[];
};

export type UserRole = "customer" | "agent" | "supervisor";
export type TicketStatus = "open" | "in_progress" | "pending" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";
export type TicketCategory = "technical" | "billing" | "general" | "feature_request" | "bug";
