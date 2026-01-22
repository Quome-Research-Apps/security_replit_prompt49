# HelpDesk Pro - Customer Support Ticketing System

## Overview

HelpDesk Pro is a full-stack customer support ticketing system built for businesses to manage support requests, track SLAs (Service Level Agreements), and deliver customer service. The application features role-based access control with three user types: customers, agents, and supervisors.

Key capabilities include:
- Ticket creation, assignment, and lifecycle management
- Real-time updates via WebSocket connections
- SLA tracking with configurable response/resolution deadlines
- Team management and performance metrics
- Email notifications for ticket events
- Dark/light theme support

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state, React hooks for local state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Build Tool**: Vite with HMR support

The frontend follows a page-based structure under `client/src/pages/` with shared components in `client/src/components/`. Custom hooks in `client/src/hooks/` handle authentication, WebSocket connections, and toast notifications.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful endpoints under `/api/` prefix
- **Real-time**: WebSocket server (ws library) for live ticket updates
- **Authentication**: Replit Auth integration using OpenID Connect with Passport.js
- **Session Management**: PostgreSQL-backed sessions via connect-pg-simple

The server uses a storage abstraction layer (`server/storage.ts`) that interfaces with the database, making it easier to swap implementations if needed.

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Migrations**: Managed via drizzle-kit with `db:push` command

Key tables: users, sessions, user_profiles, tickets, ticket_responses, sla_configs, notifications

### Authentication & Authorization
- Replit Auth handles user authentication via OIDC flow
- User profiles extend auth users with roles (customer, agent, supervisor)
- Role-based route protection on both frontend and backend
- Session tokens stored in PostgreSQL with 1-week TTL

### Real-time Communication
WebSocket connections authenticate with user ID after connection. The server broadcasts ticket updates to relevant users, enabling live updates for:
- New tickets and responses
- Status changes
- Assignment notifications

## External Dependencies

### Database
- PostgreSQL (required, connection via DATABASE_URL environment variable)

### Authentication
- Replit Auth (OIDC provider at replit.com/oidc)
- Required environment variables: ISSUER_URL, REPL_ID, SESSION_SECRET

### Email
- Email service integration stubbed in `server/email.ts` (currently logs to console)
- Ready for SendGrid, Mailgun, or similar provider integration

### Frontend Libraries
- Recharts for metrics visualization
- date-fns for date formatting
- lucide-react for icons
- embla-carousel-react for carousels

### Development Tools
- Vite plugins for Replit integration (cartographer, dev-banner, runtime-error-modal)
- esbuild for production server bundling