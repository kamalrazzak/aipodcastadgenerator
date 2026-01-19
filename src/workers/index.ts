/**
 * Worker Services Entry Point
 *
 * This file sets up all the BullMQ workers for processing AI generation tasks.
 * Run with: npm run worker
 */

import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { QUEUE_NAMES } from '@/lib/queue';
import { processGenerationJob } from './generation-worker';
import { processQAJob } from './qa-worker';
import { processFeedbackJob } from './feedback-worker';
import type { GenerationJobData, JobResult } from '@/types';

// Redis connection
const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

console.log('🚀 Starting AI Podcast Ad Generator Workers...');

// Generation Worker
const generationWorker = new Worker<GenerationJobData, JobResult>(
  QUEUE_NAMES.GENERATION,
  async (job: Job<GenerationJobData>) => {
    console.log(`📦 Processing generation job: ${job.id} (${job.data.stage})`);
    return processGenerationJob(job);
  },
  {
    connection,
    concurrency: 3,
    limiter: {
      max: 10,
      duration: 60000, // Max 10 jobs per minute (rate limiting)
    },
  }
);

// QA Worker
const qaWorker = new Worker<GenerationJobData, JobResult>(
  QUEUE_NAMES.QA,
  async (job: Job<GenerationJobData>) => {
    console.log(`🔍 Processing QA job: ${job.id}`);
    return processQAJob(job);
  },
  {
    connection,
    concurrency: 2,
  }
);

// Feedback Worker
const feedbackWorker = new Worker<GenerationJobData, JobResult>(
  QUEUE_NAMES.FEEDBACK,
  async (job: Job<GenerationJobData>) => {
    console.log(`🔄 Processing feedback job: ${job.id}`);
    return processFeedbackJob(job);
  },
  {
    connection,
    concurrency: 2,
  }
);

// Event handlers
const setupWorkerEvents = (worker: Worker, name: string) => {
  worker.on('completed', (job) => {
    console.log(`✅ ${name} completed: ${job.id}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ ${name} failed: ${job?.id}`, err.message);
  });

  worker.on('error', (err) => {
    console.error(`🔥 ${name} error:`, err);
  });

  worker.on('stalled', (jobId) => {
    console.warn(`⚠️ ${name} stalled: ${jobId}`);
  });
};

setupWorkerEvents(generationWorker, 'Generation');
setupWorkerEvents(qaWorker, 'QA');
setupWorkerEvents(feedbackWorker, 'Feedback');

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down workers...');

  await Promise.all([
    generationWorker.close(),
    qaWorker.close(),
    feedbackWorker.close(),
  ]);

  await connection.quit();

  console.log('👋 Workers stopped gracefully');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('✨ Workers running. Press Ctrl+C to stop.');
