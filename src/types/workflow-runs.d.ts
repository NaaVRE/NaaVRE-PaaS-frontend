// Partial https://argo-workflows.readthedocs.io/en/latest/fields/#nodestatus
export interface ArgoNodeStatus {
  id: string,
  name: string,
  displayName: string,
  phase: 'Pending' | 'Running' | 'Succeeded' | 'Skipped' | 'Failed' | 'Error' | 'Omitted',
}

export type ArgoWorkflowPhase = '' | 'Pending' | 'Running' | 'Succeeded' | 'Failed' | 'Error';

// Partial https://argo-workflows.readthedocs.io/en/latest/fields/#workflowstatus
export interface ArgoWorkflowStatus {
  phase: ArgoWorkflowPhase,
  progress: string,
  nodes: { [id: string]: ArgoNodeStatus },
}

export interface WorkflowRunParameter {
  node_id: string,
  name: string,
  value: string,
}

export interface ArgoWorkflowRun extends ArgoWorkflowStatus {
  url: string,
  title: string,
  description?: string,
  created?: string,
  modified?: string,
  owner?: string,
  virtual_lab?: string | null,
  workflow_file: string,
  parameters: Array<WorkflowRunParameter>,
  run_url: string,
}

export interface PaginatedResponse<T> {
  count: number,
  next: string | null,
  previous: string | null,
  results: Array<T>,
}
