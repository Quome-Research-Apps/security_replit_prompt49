import { log } from "./index";

interface EmailOptions {
  to: string;
  subject: string;
  body: string;
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  // In production, this would integrate with an email service like SendGrid, Mailgun, etc.
  // For the MVP, we log the email that would be sent
  log(`📧 EMAIL NOTIFICATION`, "email");
  log(`   To: ${options.to}`, "email");
  log(`   Subject: ${options.subject}`, "email");
  log(`   Body: ${options.body.substring(0, 100)}...`, "email");
  
  // Simulate email delivery delay
  await new Promise(resolve => setTimeout(resolve, 100));
}

export async function sendTicketCreatedEmail(
  customerEmail: string, 
  ticketSubject: string, 
  ticketId: string
): Promise<void> {
  await sendEmail({
    to: customerEmail,
    subject: `Ticket Created: ${ticketSubject}`,
    body: `Your support ticket has been created successfully.\n\nTicket ID: ${ticketId.slice(0, 8)}\nSubject: ${ticketSubject}\n\nOur support team will respond as soon as possible.\n\nThank you for contacting us.`,
  });
}

export async function sendTicketStatusChangedEmail(
  customerEmail: string,
  ticketSubject: string,
  newStatus: string
): Promise<void> {
  await sendEmail({
    to: customerEmail,
    subject: `Ticket Update: ${ticketSubject}`,
    body: `Your support ticket status has been updated.\n\nSubject: ${ticketSubject}\nNew Status: ${newStatus}\n\nLog in to view the latest updates on your ticket.`,
  });
}

export async function sendNewResponseEmail(
  recipientEmail: string,
  ticketSubject: string,
  responderName: string
): Promise<void> {
  await sendEmail({
    to: recipientEmail,
    subject: `New Response: ${ticketSubject}`,
    body: `${responderName} has responded to the ticket.\n\nSubject: ${ticketSubject}\n\nLog in to view the full response.`,
  });
}

export async function sendTicketAssignedEmail(
  agentEmail: string,
  ticketSubject: string,
  ticketId: string
): Promise<void> {
  await sendEmail({
    to: agentEmail,
    subject: `Ticket Assigned: ${ticketSubject}`,
    body: `A new ticket has been assigned to you.\n\nTicket ID: ${ticketId.slice(0, 8)}\nSubject: ${ticketSubject}\n\nPlease review and respond to the customer.`,
  });
}
