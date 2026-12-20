import { createDispatchResultsRuntime } from '../dispatch-results/runtime.js';
import { startOwnerApprovalContinuations } from '../owner-approval/resume.js';

export function createPipelineDeliveries(options: Parameters<typeof createDispatchResultsRuntime>[0]) {
  const results = createDispatchResultsRuntime(options);
  let approvals: ReturnType<typeof startOwnerApprovalContinuations> | undefined;
  return {
    ...results,
    start: () => {
      const unsubscribe = results.start();
      approvals ??= startOwnerApprovalContinuations(options);
      return unsubscribe;
    },
    stop: () => {
      approvals?.stop();
      approvals = undefined;
      results.stop();
    },
  };
}
