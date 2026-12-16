"use client";

import React, {useCallback, useContext, useEffect, useRef, useState} from "react";
import {useSession} from "next-auth/react";
import Box from "@mui/material/Box";
import Chip, {ChipProps} from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import {RuntimeConfigContext} from "@/context/runtime-config";
import {getRefreshedAccessToken} from "@/lib/auth";
import {checkWorkflowRunStatus, isWorkflowRunActive, WORKFLOW_STATUS_POLL_INTERVAL,} from "@/lib/workflow-run-status";
import {ArgoWorkflowRun, ArgoWorkflowStatus, PaginatedResponse} from "@/types/workflow-runs";

const emptyResponse: PaginatedResponse<ArgoWorkflowRun> = {count: 0, next: null, previous: null, results: []};

/** Poll the status of a non-terminated workflow run, and update it in the catalogue when it changes */
function useWorkflowRunWatcher(
  run: ArgoWorkflowRun,
  virtualLab: string | undefined,
  onStatus: (status: Partial<ArgoWorkflowStatus>) => void,
) {
  const {naavreWorkflowServiceUrl} = useContext(RuntimeConfigContext);
  const {data: session} = useSession();
  const sessionAccessToken = session?.accessToken;

  const active = isWorkflowRunActive(run.phase);
  const runRef = useRef(run);
  const onStatusRef = useRef(onStatus);
  const sessionAccessTokenRef = useRef(sessionAccessToken);
  useEffect(() => {
    runRef.current = run;
    onStatusRef.current = onStatus;
    sessionAccessTokenRef.current = sessionAccessToken;
  });

  useEffect(() => {
    if (!active || !naavreWorkflowServiceUrl || !virtualLab) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const accessToken = await getRefreshedAccessToken();
      const status = await checkWorkflowRunStatus(
        runRef.current,
        naavreWorkflowServiceUrl,
        virtualLab,
        accessToken || sessionAccessTokenRef.current,
      );
      if (cancelled) {
        return;
      }
      onStatusRef.current(status);
      if (isWorkflowRunActive(status.phase)) {
        timer = setTimeout(check, WORKFLOW_STATUS_POLL_INTERVAL);
      }
    };
    timer = setTimeout(check, WORKFLOW_STATUS_POLL_INTERVAL);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, run.url, run.run_url, naavreWorkflowServiceUrl, virtualLab]);
}

const phaseChipProps: Record<string, { label: string, color: ChipProps['color'] }> = {
  '': {label: 'Unknown', color: 'warning'},
  Pending: {label: 'Pending', color: 'default'},
  Running: {label: 'Running', color: 'primary'},
  Succeeded: {label: 'Succeeded', color: 'success'},
  Failed: {label: 'Failed', color: 'error'},
  Error: {label: 'Error', color: 'error'},
};

function PhaseChip({run}: { run: ArgoWorkflowRun }) {
  const props = phaseChipProps[run.phase || ''] || {label: run.phase, color: 'default'};
  const label = (run.phase === 'Running' && run.progress) ? `${props.label} (${run.progress})` : props.label;
  return (
    <Chip
      size="small"
      variant="outlined"
      label={label}
      color={props.color}
      icon={isWorkflowRunActive(run.phase) ? <CircularProgress size={12} color="inherit"/> : undefined}
    />
  );
}

function WorkflowRunItem({run: fetchedRun, virtualLab}: { run: ArgoWorkflowRun, virtualLab?: string }) {
  const [status, setStatus] = useState<Partial<ArgoWorkflowStatus>>({});
  const run = {...fetchedRun, ...status};
  useWorkflowRunWatcher(run, virtualLab, setStatus);

  return (
    <ListItem
      divider
      secondaryAction={run.run_url && (
        <Tooltip title="Show in workflow engine" arrow>
          <IconButton
            edge="end"
            aria-label="Show in workflow engine"
            href={run.run_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <OpenInNewIcon fontSize="small"/>
          </IconButton>
        </Tooltip>
      )}
    >
      <ListItemText
        primary={run.title}
        secondary={
          <Box component="span" sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', mt: '4px'}}>
            <PhaseChip run={run}/>
            {run.created && <span>{new Date(run.created).toLocaleString()}</span>}
          </Box>
        }
        slotProps={{
          primary: {noWrap: true, title: run.title},
          secondary: {component: 'span'},
        }}
      />
    </ListItem>
  );
}

/** Get the current page number and page count from a paginated response
 *
 * The catalogue does not send back the page size and page count, so we infer them.
 */
function getPageNumberAndCount(response: PaginatedResponse<unknown>): [number, number] {
  if (response.previous === null) {
    const pageSize = response.results.length;
    return [1, (response.next === null || pageSize === 0) ? 1 : Math.ceil(response.count / pageSize)];
  }
  const previousPage = Number(new URL(response.previous).searchParams.get('page') || 1);
  const currentPage = previousPage + 1;
  if (response.next === null) {
    return [currentPage, currentPage];
  }
  return [currentPage, Math.ceil(response.count / response.results.length)];
}

export default function WorkflowRuns({slug}: { slug?: string | string[] }) {

  const {naavreCatalogueServiceUrl} = useContext(RuntimeConfigContext);
  const virtualLab = Array.isArray(slug) ? slug[0] : slug;

  const {data: session} = useSession()
  const sessionAccessToken = session?.accessToken
  const [url, setUrl] = useState<string | null>(null)
  const [response, setResponse] = useState<PaginatedResponse<ArgoWorkflowRun>>(emptyResponse)
  const [fetchCount, setFetchCount] = useState(0)
  const [loadingAssets, setLoadingAssets] = useState(false)
  const [backendError, setBackendError] = useState(false)

  const initialUrl = (naavreCatalogueServiceUrl && virtualLab)
    ? `${naavreCatalogueServiceUrl}/workflow-runs/argo/?virtual_lab=${encodeURIComponent(virtualLab)}&ordering=-created`
    : null
  const currentUrl = url || initialUrl

  const fetchAssets = useCallback(async () => {
    if (!currentUrl) {
      return
    }

    setLoadingAssets(true);
    setBackendError(false);

    const accessToken = await getRefreshedAccessToken();

    try {
      const res = await fetch(
        currentUrl,
        {
          headers: {
            'Authorization': `Bearer ${accessToken || sessionAccessToken}`,
          },
        }
      );
      if (res.status !== 200) {
        throw new Error(`${res.status} ${res.statusText}`)
      }
      setResponse(await res.json())
      setFetchCount(c => c + 1)
    } catch (e) {
      console.log(e)
      setResponse(emptyResponse)
      setBackendError(true)
    }

    setLoadingAssets(false);
  }, [currentUrl, sessionAccessToken]);

  useEffect(() => {
    Promise.resolve().then(fetchAssets)
  }, [fetchAssets]);

  if (!session) {
    return <p>Not authenticated</p>
  }

  const [currentPage, pageCount] = getPageNumberAndCount(response);

  return (
    <Paper variant="outlined" sx={{overflow: 'hidden'}}>
      <Box sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        minHeight: '48px',
        px: 2,
        borderBottom: 1,
        borderColor: 'divider',
      }}>
        <Typography component="span">
          {backendError ? (
            "Could not fetch workflow runs"
          ) : (
            `${response.count} workflow run${response.count != 1 ? "s" : ""}`
          )}
        </Typography>
        <Tooltip title="Refresh" arrow>
          <span>
            <IconButton aria-label="Refresh" onClick={fetchAssets} disabled={loadingAssets}>
              <RefreshIcon/>
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      {!backendError && (
        <>
          <Box sx={{height: '4px'}}>{loadingAssets && <LinearProgress/>}</Box>
          {!loadingAssets && response.count === 0 && (
            <Typography sx={{m: 2, textAlign: 'center'}}>No workflow runs found.</Typography>
          )}
          {response.results.length > 0 && (
            <List dense disablePadding>
              {response.results.map((run) => (
                <WorkflowRunItem key={`${fetchCount}-${run.url}`} run={run} virtualLab={virtualLab}/>
              ))}
            </List>
          )}
          {(response.previous || response.next) && (
            <Stack direction="row" spacing={1} sx={{justifyContent: 'center', alignItems: 'center', py: 1}}>
              <IconButton
                aria-label="Previous"
                onClick={() => setUrl(response.previous)}
                disabled={loadingAssets}
                sx={{visibility: response.previous === null ? 'hidden' : 'visible'}}
              >
                <NavigateBeforeIcon/>
              </IconButton>
              <Typography component="span">Page {currentPage} of {pageCount}</Typography>
              <IconButton
                aria-label="Next"
                onClick={() => setUrl(response.next)}
                disabled={loadingAssets}
                sx={{visibility: response.next === null ? 'hidden' : 'visible'}}
              >
                <NavigateNextIcon/>
              </IconButton>
            </Stack>
          )}
        </>
      )}
    </Paper>
  )
}
