# AI Podcast Ad Generator

A production-ready web application that automatically generates high-performing podcast ads by orchestrating multiple AI systems in a creative feedback loop.

## The Creative System

This is not just "generate an ad once." This is a **creative system** that:

1. **Thinks** like a senior creative director
2. **Generates** creative concepts, scripts, and visuals
3. **Evaluates** output quality with a QA agent
4. **Diagnoses** what failed and why
5. **Rewrites** and regenerates until the ad is genuinely strong

### Pipeline Flow

```
User Input → CD Brain (GPT) → HUMAID → Gemini Image → Vision Analysis → Veo Video → QA Agent
                                                                                      ↓
                                                                              Score < 85?
                                                                                      ↓
                                                              ←←←← Feedback Rewrite ←←←
```

## Features

- **Multi-Model Orchestration**: GPT-4 for strategy, HUMAID for natural speech, Gemini for visuals, Veo for video
- **Iterative Refinement**: Automatic QA evaluation and feedback loops until quality threshold is met
- **Full Transparency**: Every prompt, every response, every iteration is logged and viewable
- **Podcast-Native Output**: Scripts that sound like recommendations from a trusted friend
- **Visual Pipeline**: See the creative process unfold in real-time

## Tech Stack

- **Framework**: Next.js 14 + TypeScript
- **Styling**: TailwindCSS with custom design system
- **Database**: PostgreSQL + Prisma ORM
- **Queue**: BullMQ + Redis
- **AI Providers**: OpenAI (GPT-4, Vision), Google AI (Gemini, Veo)

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- API keys for OpenAI and Google AI

### Installation

1. **Clone and install dependencies**

```bash
cd ai-podcast-ad-generator
npm install
```

2. **Set up environment variables**

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/podcast_ad_generator?schema=public"

# Redis
REDIS_URL="redis://localhost:6379"

# API Keys
OPENAI_API_KEY="sk-..."
GOOGLE_AI_API_KEY="..."

# App Config
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DEMO_MODE="false"  # Set to "true" to use mock providers
QA_THRESHOLD="85"  # Quality score threshold (0-100)
MAX_ITERATIONS="5" # Maximum refinement iterations
```

3. **Set up the database**

```bash
npm run db:generate
npm run db:push
```

4. **Start Redis** (if not running)

```bash
# Using Docker
docker run -d -p 6379:6379 redis:alpine

# Or using Homebrew on macOS
brew services start redis
```

5. **Start the development server**

```bash
npm run dev
```

6. **Start the worker (in a separate terminal)**

```bash
npm run worker:dev
```

7. **Open the app**

Navigate to [http://localhost:3000](http://localhost:3000)

## Demo Mode

For testing without API keys, enable demo mode:

```env
DEMO_MODE="true"
```

This uses realistic mock responses for all AI providers.

## Project Structure

```
ai-podcast-ad-generator/
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── api/               # API routes
│   │   │   └── projects/      # Project CRUD & generation
│   │   ├── dashboard/         # Dashboard pages
│   │   └── page.tsx           # Landing page
│   ├── components/
│   │   ├── ui/                # Base UI components
│   │   ├── dashboard/         # Dashboard components
│   │   ├── ad-builder/        # Ad builder components
│   │   └── timeline/          # Timeline components
│   ├── lib/
│   │   ├── ai/                # AI provider adapters
│   │   │   ├── gpt.ts         # GPT-4 (Creative Director)
│   │   │   ├── humaid.ts      # HUMAID (Script naturalization)
│   │   │   ├── gemini.ts      # Gemini (Image generation)
│   │   │   ├── vision.ts      # GPT-4 Vision (Prompt extraction)
│   │   │   ├── veo.ts         # Veo (Video generation)
│   │   │   ├── qa.ts          # Creative QA Agent
│   │   │   ├── mocks.ts       # Mock providers for demo
│   │   │   └── utils.ts       # AI utilities
│   │   ├── db/                # Database client
│   │   ├── queue/             # BullMQ setup
│   │   └── utils/             # Utility functions
│   ├── workers/               # Background workers
│   │   ├── index.ts           # Worker entry point
│   │   ├── generation-worker.ts
│   │   ├── qa-worker.ts
│   │   └── feedback-worker.ts
│   └── types/                 # TypeScript types
└── package.json
```

## Database Schema

### Core Models

- **AdProject**: Main project entity with brand, product, offer, and creative settings
- **AdIteration**: Each generation/refinement cycle
- **ScriptVersion**: Script drafts with cadence markers
- **ImageVersion**: Generated visual metaphors
- **VideoVersion**: Generated video ads
- **QAResult**: Quality assessment scores and feedback
- **PromptChain**: Full prompt/response history for transparency

## API Routes

### Projects

- `GET /api/projects` - List all projects
- `POST /api/projects` - Create new project
- `GET /api/projects/[id]` - Get project details
- `PATCH /api/projects/[id]` - Update project
- `DELETE /api/projects/[id]` - Delete project

### Generation

- `POST /api/projects/[id]/generate` - Start generation pipeline
- `GET /api/projects/[id]/generate` - Get generation status
- `GET /api/projects/[id]/timeline` - Get iteration timeline

## AI Adapters

Each AI adapter in `/lib/ai/` follows a consistent pattern:

```typescript
async function runProvider(input: Input): Promise<AIResponse<Output>> {
  // 1. Check for demo mode
  if (isDemoMode()) return mockResponse;

  // 2. Build prompts
  const systemPrompt = "...";
  const userPrompt = "...";

  // 3. Call API with retries
  const response = await withRetry(() => api.call(...));

  // 4. Log prompt chain
  logPrompt(provider, model, prompt, response);

  // 5. Return structured output
  return { success: true, data, promptUsed, tokensUsed, latencyMs };
}
```

## Customization

### Adjusting Quality Threshold

The QA threshold determines when an ad is considered "good enough":

```env
QA_THRESHOLD="85"  # Default: 85/100
```

Lower values produce faster results; higher values produce more polished output.

### Custom Prompts

Modify the system prompts in `/lib/ai/*.ts` to adjust:

- Creative direction style
- QA evaluation criteria
- Script naturalization approach

### Adding New AI Providers

1. Create a new adapter in `/lib/ai/`
2. Add mock responses in `/lib/ai/mocks.ts`
3. Update the pipeline stages in workers

## Production Deployment

### Environment

```env
NODE_ENV="production"
DATABASE_URL="postgresql://..."
REDIS_URL="redis://..."
```

### Build & Start

```bash
npm run build
npm start

# Worker (separate process)
npm run worker
```

### Scaling Workers

Workers can be scaled horizontally by running multiple instances:

```bash
# Terminal 1
npm run worker

# Terminal 2
npm run worker

# etc.
```

## License

MIT

---

Built with care for podcast advertisers who want ads that actually work.
