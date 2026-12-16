import {ArgoWorkflowPhase, ArgoWorkflowRun, ArgoWorkflowStatus} from "@/types/workflow-runs";

export const WORKFLOW_STATUS_POLL_INTERVAL = 10000; // ms

export function isWorkflowRunActive(phase: ArgoWorkflowPhase | null | undefined): boolean {
  return phase === 'Pending' || phase === 'Running';
}

async function getStatusFromWorkflowService(
  run: Pick<ArgoWorkflowRun, 'run_url'>,
  workflowServiceUrl: string,
  virtualLab: string,
  accessToken: string | undefined,
): Promise<Partial<ArgoWorkflowStatus>> {
  const res = await fetch(
    `${workflowServiceUrl}/status/${encodeURIComponent(virtualLab)}?workflow_url=${encodeURIComponent(run.run_url)}`,
    {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json',
      },
    }
  );
  if (res.status === 404) {
    // The workflow no longer exists (or never existed) on argo, report its phase as unknown.
    return {phase: ''};
  }
  if (res.status !== 200) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  if (typeof data?.status !== 'object' || data.status === null) {
    throw new Error(`Unexpected response: ${JSON.stringify(data)}`);
  }
  return data.status;
}

async function updateStatusInCatalogue(
  run: Pick<ArgoWorkflowRun, 'url'>,
  status: Partial<ArgoWorkflowStatus>,
  accessToken: string | undefined,
): Promise<void> {
  const data: Partial<ArgoWorkflowStatus> = {
    phase: status.phase || '',
  };
  if (status.progress !== undefined) {
    data.progress = status.progress || '';
  }
  if (status.nodes !== undefined) {
    data.nodes = status.nodes || {};
  }
  const res = await fetch(run.url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (res.status !== 200) {
    throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  }
}

function statusChanged(run: Partial<ArgoWorkflowStatus>, status: Partial<ArgoWorkflowStatus>): boolean {
  return (
    (status.phase || '') !== (run.phase || '')
    || (status.progress !== undefined && (status.progress || '') !== (run.progress || ''))
    || (status.nodes !== undefined && JSON.stringify(status.nodes || {}) !== JSON.stringify(run.nodes || {}))
  );
}

/** Check the status of a workflow run once
 *
 * - Get the status from the workflow service
 * - Update the run in the catalogue if its status changed
 *
 * Returns the new status of the run. If the status could not be retrieved,
 * the phase is reported as unknown ('') and the catalogue is not updated.
 */
export async function checkWorkflowRunStatus(
  run: Pick<ArgoWorkflowRun, 'url' | 'run_url' | 'phase' | 'progress' | 'nodes'>,
  workflowServiceUrl: string,
  virtualLab: string,
  accessToken: string | undefined,
): Promise<Partial<ArgoWorkflowStatus>> {
  let status: Partial<ArgoWorkflowStatus>;
  try {
    status = await getStatusFromWorkflowService(run, workflowServiceUrl, virtualLab, accessToken);
  } catch (error) {
    console.error(`Could not get workflow status: ${error}`);
    return {phase: ''};
  }
  if (statusChanged(run, status)) {
    try {
      await updateStatusInCatalogue(run, status, accessToken);
    } catch (error) {
      console.error(`Could not update workflow run in the catalogue: ${error}`);
    }
  }
  return status;
}
