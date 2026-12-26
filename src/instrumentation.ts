export async function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.ENABLE_LOCAL_SCHEDULER === "true"
  ) {
    const globalForCron = globalThis as unknown as { __jfSchedulerStarted?: boolean };
    if (!globalForCron.__jfSchedulerStarted) {
      globalForCron.__jfSchedulerStarted = true;
      const { executeDueScheduledScans } = await import("@/lib/scraper/scheduler");
      setInterval(() => {
        executeDueScheduledScans().catch(() => {});
      }, 15 * 60 * 1000);
    }
  }
}
