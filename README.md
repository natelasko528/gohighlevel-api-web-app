# GoHighLevel Web App

A streamlined management interface for GoHighLevel (GHL) CRM features including social planning, workflows/automations, opportunities (pipelines), and conversations.

## Features

- **Authentication**: Supabase OAuth (Google, GitHub)
- **Dashboard**: Key metrics, upcoming posts, active automations, open opportunities
- **Social Planner**: Calendar views, post creation, AI caption suggestions
- **Workflows**: List, search, filter, toggle status, AI optimization
- **Opportunities**: Kanban board with drag-and-drop, deal details, stage management
- **Conversations**: Unified inbox for SMS, email, and chat
- **Settings**: User preferences, branding, GHL accounts management
- **AI Features**: OpenAI GPT-4 integration for captions and workflow optimization

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript 5.6
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui (Radix UI primitives)
- **Backend**: Supabase (PostgreSQL, Auth, Vault)
- **API Proxy**: Custom proxy layer with caching and rate limiting for GHL API
- **Testing**: Playwright for E2E tests

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn package manager
- Supabase account (for authentication)
- GoHighLevel account (for integration)

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd gohighlevel-api-web-app-for-streamlined-management

# Install dependencies
npm install

# Copy environment variables template
cp .env.example .env.local

# Edit .env.local with your credentials
# See DEPLOYMENT_GUIDE.md for details on required variables
```

### Development

```bash
# Run development server
npm run dev

# Build for production
npm run build

# Run linting
npm run lint

# Run unit tests
npm test

# Run E2E tests
npm run test:e2e
```

## Project Structure

```
app/                      # Next.js App Router pages
├── (app)/               # Authenticated route group
│   ├── dashboard/        # Dashboard overview
│   ├── social/           # Social media planner
│   ├── workflows/         # Workflows/automations
│   ├── opportunities/      # Kanban board
│   ├── conversations/     # Unified inbox
│   └── settings/         # User settings
├── api/                   # API routes
│   ├── gh/[...path]/       # GHL API proxy
│   ├── auth/               # Auth endpoints
│   └── ai/                # AI features
components/                # React components
├── ui/                    # shadcn/ui components
└── app-shell.ts           # Main layout
lib/                      # Utilities
├── supabase/              # Supabase integration
├── proxy.ts               # GHL API proxy with caching
└── utils.ts               # Helper functions
```

## Configuration

### Environment Variables

See `.env.example` for all available environment variables. Required variables for deployment:

- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key (optional, for server ops)
- `GHL_PIT_TOKEN` - GoHighLevel Private Integration Token (fallback)
- `GHL_LOCATION_ID` - GHL Location ID (for PIT)
- `OPENAI_API_KEY` - OpenAI API key (for AI features)
- `TWILIO_*` - Twilio credentials (optional, for SMS)

### Supabase Setup

1. Create a Supabase project
2. Run the migrations in `supabase/migrations/`
3. Configure authentication providers (Google, GitHub) in Supabase Dashboard
4. Set redirect URLs in Supabase Auth settings

See [docs/SUPABASE_SETUP_GHL_WEB_APP.md](docs/SUPABASE_SETUP_GHL_WEB_APP.md) for detailed instructions.

## Deployment

### Vercel Deployment

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) for comprehensive deployment instructions.

Quick summary:

```bash
# 1. Push to GitHub
git add .
git commit -m "Deploy to Vercel"
git push origin main

# 2. Deploy to Vercel via dashboard or CLI
# Vercel will auto-detect Next.js and build automatically
```

## Testing

### Unit Tests

```bash
npm test
```

### E2E Tests

```bash
npm run test:e2e
```

## API Proxy

The app includes a GHL API proxy at `/api/gh/[...path]` with:

- **Version Header**: Automatically attaches GHL API version
- **Bearer Token**: Handles authentication from session
- **Caching**: In-memory cache with configurable TTLs
- **Rate Limiting**: Exponential backoff on HTTP 429 responses
- **Error Handling**: Graceful fallback and retry logic

See [docs/PROXY_API.md](docs/PROXY_API.md) for API documentation.

## Documentation

- [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) - Vercel deployment guide
- [docs/SUPABASE_SETUP_GHL_WEB_APP.md](docs/SUPABASE_SETUP_GHL_WEB_APP.md) - Supabase setup
- [docs/TASK2_SUPABASE_SETUP.md](docs/TASK2_SUPABASE_SETUP.md) - Database schema
- [docs/TASK3_GHL_OAUTH.md](docs/TASK3_GHL_OAUTH.md) - GHL OAuth integration
- [docs/PROXY_API.md](docs/PROXY_API.md) - API proxy documentation
- [docs/SUPABASE_VAULT_GHL_TOKENS.md](docs/SUPABASE_VAULT_GHL_TOKENS.md) - Token storage
- [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md) - Notifications setup

## License

Private project - All rights reserved

## Status

✅ All 10 implementation tasks completed
✅ Local build passes
✅ Linting passes (minor warnings)
✅ Unit tests pass
✅ Ready for Vercel deployment
