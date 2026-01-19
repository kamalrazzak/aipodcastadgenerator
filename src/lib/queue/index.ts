/**
 * Queue System with BullMQ (Optional)
 *
 * Handles background processing for AI generation tasks.
 * Falls back to mock/in-memory mode when Redis is unavailable.
 */

import type { GenerationJobData, JobResult, PipelineStage } from '@/types';

// Track if Redis is available
let redisAvailable = false;
let Queue: any;
let Worker: any;
let Job: any;
let Redis: any;
let generationQueueInstance: any;
let qaQueueInstance: any;
let feedbackQueueInstance: any;

// Queue names
export const QUEUE_NAMES = {
  GENERATION: 'ad-generation',
  QA: 'creative-qa',
  FEEDBACK: 'feedback-loop',
} as const;

// Try to initialize Redis connection
async function initializeQueues() {
  if (process.env.DEMO_MODE === 'true') {
    console.log('Demo mode enabled - using mock queue system');
    return false;
  }

  try {
    const bullmq = await import('bullmq');
    const ioredis = await import('ioredis');

    Queue = bullmq.Queue;
    Worker = bullmq.Worker;
    Job = bullmq.Job;
    Redis = ioredis.default;

    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const connection = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      connectTimeout: 5000,
      retryStrategy: () => null, // Don't retry, fail fast
    });

    // Test the connection
    await connection.ping();

    // Create queues
    const defaultJobOptions = {
      attempts: 3,
      backoff: {
        type: 'exponential' as const,
        delay: 2000,
      },
      removeOnComplete: {
        age: 24 * 3600,
        count: 100,
      },
      removeOnFail: {
        age: 7 * 24 * 3600,
      },
    };

    generationQueueInstance = new Queue(QUEUE_NAMES.GENERATION, {
      connection,
      defaultJobOptions,
    });

    qaQueueInstance = new Queue(QUEUE_NAMES.QA, {
      connection,
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'fixed' as const,
          delay: 1000,
        },
      },
    });

    feedbackQueueInstance = new Queue(QUEUE_NAMES.FEEDBACK, {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential' as const,
          delay: 3000,
        },
      },
    });

    redisAvailable = true;
    console.log('Redis connected - using BullMQ queue system');
    return true;
  } catch (error) {
    console.warn('Redis unavailable - using mock queue system:', (error as Error).message);
    redisAvailable = false;
    return false;
  }
}

// Initialize on module load
const initPromise = initializeQueues();

// Mock job counter for generating IDs
let mockJobCounter = 0;

// Mock job class for when Redis is unavailable
class MockJob {
  id: string;
  data: GenerationJobData;

  constructor(data: GenerationJobData) {
    this.id = `mock-job-${++mockJobCounter}`;
    this.data = data;
  }
}

/**
 * Check if the queue system is available
 */
export async function isQueueAvailable(): Promise<boolean> {
  await initPromise;
  return redisAvailable;
}

/**
 * Add a generation job to the queue
 */
export async function queueGeneration(
  projectId: string,
  iterationNum: number,
  stage: PipelineStage,
  context: GenerationJobData['context']
): Promise<{ id: string; data: GenerationJobData }> {
  await initPromise;

  const jobData: GenerationJobData = {
    projectId,
    iterationNum,
    stage,
    context,
  };

  if (!redisAvailable) {
    return new MockJob(jobData);
  }

  const jobId = `${projectId}-${iterationNum}-${stage}`;
  return generationQueueInstance.add(stage, jobData, {
    jobId,
    priority: getPriority(stage),
  });
}

/**
 * Add a QA job to the queue
 */
export async function queueQA(
  projectId: string,
  iterationNum: number,
  context: GenerationJobData['context']
): Promise<{ id: string; data: GenerationJobData }> {
  await initPromise;

  const jobData: GenerationJobData = {
    projectId,
    iterationNum,
    stage: 'CREATIVE_QA',
    context,
  };

  if (!redisAvailable) {
    return new MockJob(jobData);
  }

  const jobId = `qa-${projectId}-${iterationNum}`;
  return qaQueueInstance.add('CREATIVE_QA', jobData, { jobId });
}

/**
 * Add a feedback loop job
 */
export async function queueFeedbackLoop(
  projectId: string,
  iterationNum: number,
  context: GenerationJobData['context']
): Promise<{ id: string; data: GenerationJobData }> {
  await initPromise;

  const jobData: GenerationJobData = {
    projectId,
    iterationNum,
    stage: 'FEEDBACK_REWRITE',
    context,
  };

  if (!redisAvailable) {
    return new MockJob(jobData);
  }

  const jobId = `feedback-${projectId}-${iterationNum}`;
  return feedbackQueueInstance.add('FEEDBACK_REWRITE', jobData, { jobId });
}

/**
 * Get job status
 */
export async function getJobStatus(jobId: string): Promise<{
  status: 'waiting' | 'active' | 'completed' | 'failed' | 'unknown';
  progress?: number;
  result?: JobResult;
  error?: string;
}> {
  await initPromise;

  if (!redisAvailable) {
    // In mock mode, jobs are processed synchronously, so they're always "completed"
    return { status: 'completed', progress: 100 };
  }

  const job = await generationQueueInstance.getJob(jobId);

  if (!job) {
    return { status: 'unknown' };
  }

  const state = await job.getState();
  const progress = job.progress as number;

  if (state === 'completed') {
    return {
      status: 'completed',
      progress: 100,
      result: job.returnvalue as JobResult,
    };
  }

  if (state === 'failed') {
    return {
      status: 'failed',
      error: job.failedReason,
    };
  }

  return {
    status: state as 'waiting' | 'active',
    progress,
  };
}

/**
 * Get all jobs for a project
 */
export async function getProjectJobs(projectId: string): Promise<any[]> {
  await initPromise;

  if (!redisAvailable) {
    return [];
  }

  const waiting = await generationQueueInstance.getWaiting();
  const active = await generationQueueInstance.getActive();
  const completed = await generationQueueInstance.getCompleted();

  const allJobs = [...waiting, ...active, ...completed];

  return allJobs.filter((job: any) => job.data.projectId === projectId);
}

/**
 * Cancel all jobs for a project
 */
export async function cancelProjectJobs(projectId: string): Promise<void> {
  await initPromise;

  if (!redisAvailable) {
    return;
  }

  const jobs = await getProjectJobs(projectId);

  await Promise.all(
    jobs.map(async (job: any) => {
      const state = await job.getState();
      if (state === 'waiting' || state === 'delayed') {
        await job.remove();
      }
    })
  );
}

/**
 * Get priority for a pipeline stage
 */
function getPriority(stage: PipelineStage): number {
  const priorities: Record<PipelineStage, number> = {
    CREATIVE_DIRECTOR: 1,
    HUMAID_SCRIPT: 2,
    GEMINI_IMAGE: 3,
    VISION_ANALYSIS: 4,
    VEO_VIDEO: 5,
    CREATIVE_QA: 6,
    FEEDBACK_REWRITE: 7,
  };

  return priorities[stage] || 10;
}

/**
 * Get queue metrics
 */
export async function getQueueMetrics(): Promise<{
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}> {
  await initPromise;

  if (!redisAvailable) {
    return { waiting: 0, active: 0, completed: 0, failed: 0 };
  }

  const [waiting, active, completed, failed] = await Promise.all([
    generationQueueInstance.getWaitingCount(),
    generationQueueInstance.getActiveCount(),
    generationQueueInstance.getCompletedCount(),
    generationQueueInstance.getFailedCount(),
  ]);

  return { waiting, active, completed, failed };
}

/**
 * Clean up old jobs
 */
export async function cleanupOldJobs(): Promise<void> {
  await initPromise;

  if (!redisAvailable) {
    return;
  }

  const grace = 24 * 60 * 60 * 1000; // 24 hours
  const limit = 100;

  await Promise.all([
    generationQueueInstance.clean(grace, limit, 'completed'),
    generationQueueInstance.clean(grace * 7, limit, 'failed'),
    qaQueueInstance.clean(grace, limit, 'completed'),
    feedbackQueueInstance.clean(grace, limit, 'completed'),
  ]);
}

// Export for backwards compatibility
export const generationQueue = { add: queueGeneration };
export const qaQueue = { add: queueQA };
export const feedbackQueue = { add: queueFeedbackLoop };
