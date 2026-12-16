export type RuntimeConfig = {
  naavreCatalogueServiceUrl: string | null;
  naavreWorkflowServiceUrl: string | null;
}

export const defaultRuntimeConfig: RuntimeConfig = {
  naavreCatalogueServiceUrl: null,
  naavreWorkflowServiceUrl: null,
}

export default function getRuntimeConfig(): RuntimeConfig {
  const config: RuntimeConfig = {...defaultRuntimeConfig};
  if ('NAAVRE_CATALOGUE_SERVICE_URL' in process.env) {
    config.naavreCatalogueServiceUrl = process.env.NAAVRE_CATALOGUE_SERVICE_URL.replace(/\/$/, '');
  } else {
    throw new Error("NAAVRE_CATALOGUE_SERVICE_URL environment variable is not set.");
  }
  if (process.env.NAAVRE_WORKFLOW_SERVICE_URL) {
    config.naavreWorkflowServiceUrl = process.env.NAAVRE_WORKFLOW_SERVICE_URL.replace(/\/$/, '');
  } else {
    console.warn("NAAVRE_WORKFLOW_SERVICE_URL environment variable is not set, workflow run statuses will not be updated.");
  }
  return config;
}
