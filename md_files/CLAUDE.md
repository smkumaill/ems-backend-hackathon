# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Build and Development
- `npm run build` - Build the project using NestJS CLI
- `npm run start:dev` - Start development server with hot reload
- `npm run start:prod` - Start production server
- `npm run start:debug` - Start with debug mode and watch

### Code Quality
- `npm run lint` - Run ESLint with auto-fix
- `npm run format` - Format code with Prettier
- `npm run test` - Run Jest tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:cov` - Run tests with coverage
- `npm run test:e2e` - Run end-to-end tests

### Database
- `npx prisma generate` - Generate Prisma client after schema changes
- `npx prisma db push` - Push schema changes to database
- `npx prisma migrate dev` - Create and apply new migration
- `npx prisma studio` - Open Prisma Studio database browser

## Architecture Overview

This is a **NestJS backend** for an Event Management System (EMS) that handles event planning, workflow management, email automation, and vendor coordination.

### Core Architecture Patterns
- **NestJS Modules**: Organized into 19 feature modules (auth, events, workflows, email-engine, etc.)
- **Prisma ORM**: PostgreSQL database with comprehensive schema for multi-tenant organizations
- **Multi-tenant**: Organization-based isolation with users belonging to organizations
- **Gmail Integration**: OAuth2 integration with webhook support for real-time email processing
- **Workflow Engine**: Dynamic workflow system with stages, transitions, and history tracking

### Key Modules
- **Auth Module**: JWT-based authentication with multiple providers (local, Google)
- **Email Engine**: Automated email generation and sending with template system
- **Gmail Module**: Gmail API integration with OAuth2 and webhook handling
- **Workflows Module**: Dynamic workflow management with stage progression
- **Events Module**: Event creation and management
- **Automation Module**: Task automation and scheduling

### Database Schema Highlights
- Multi-tenant with `Organization` as root entity
- Users with role-based access (OWNER, ADMIN, MEMBER)
- Comprehensive workflow system with `Workflow`, `WorkflowStage`, and `TaskStageHistory`
- Gmail integration with token management and webhook history tracking
- Email notifications and template system

### Configuration
- **Environment Variables**: Uses `.env` files with examples for different environments
- **CORS**: Configured for specific frontend origins including localhost for development
- **Network Fix**: Special Azure VM network binding configuration in `main.ts:12-21`
- **API Documentation**: Swagger available at `/docs` endpoint
- **Port**: Runs on port 3001 by default, bound to 127.0.0.1

### Testing Strategy
- Jest for unit testing with coverage support
- E2E testing configuration available
- Test files use `.spec.ts` naming convention
- Test root directory is `src/`

### Email System Architecture
The application includes a sophisticated email management system:
- **Email Engine**: Handles template generation and email sending
- **Gmail Integration**: Two-way sync with Gmail accounts
- **Workflow Email Automation**: Automated emails based on workflow stage transitions
- **Webhook Processing**: Real-time Gmail webhook handling for inbox monitoring

### Workflow System
Advanced workflow management with:
- **Dynamic Workflows**: Database-driven workflow definitions
- **Stage Management**: Sequential and direct stage transitions
- **History Tracking**: Complete audit trail of all stage changes
- **Automation**: Email triggers and task automation based on stage progression