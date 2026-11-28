import type { WorkflowIntegrations } from "@wix/whenever-workflow-sdk";

import {
  type AiGenerateImagePort,
  type AiGenerateTextPort,
  type AiGenerateVideoPort,
  createAiIntegration,
  unavailableAiGenerateImage,
  unavailableAiGenerateText,
  unavailableAiGenerateVideo,
} from "./ai-integration";
import { type RefuseDestination, type ResolveHost } from "./egress";
import type { FetchLike } from "./http";
import {
  createHttpIntegrationFromEnv,
  type HttpConnection,
} from "./http-integration";
import {
  createMcpIntegrationFromEnv,
  type McpConnection,
} from "./mcp-integration";
import {
  createPostgresIntegration,
  type PostgresQueryPort,
  unavailablePostgresQuery,
} from "./postgres-integration";

export interface CreateWorkflowIntegrationsFromEnvOptions {
  fetch?: FetchLike;
  /** See McpIntegrationOptions.probeFetch. Defaults to `fetch`. */
  probeFetch?: FetchLike;
  resolveHost?: ResolveHost;
  refuseDestination?: RefuseDestination;
  generateImage?: AiGenerateImagePort;
  generateText?: AiGenerateTextPort;
  generateVideo?: AiGenerateVideoPort;
  queryPostgres?: PostgresQueryPort;
  httpConnections?: Readonly<Record<string, HttpConnection>>;
  mcpConnections?: Readonly<Record<string, McpConnection>>;
}

export function createWorkflowIntegrationsFromEnv(
  options: CreateWorkflowIntegrationsFromEnvOptions,
): WorkflowIntegrations {
  const fetchImplementation: FetchLike =
    options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const resolveHost = options.resolveHost ?? defaultResolveHost();
  const egressOptions = {
    ...(resolveHost === undefined ? {} : { resolveHost }),
    ...(options.refuseDestination === undefined
      ? {}
      : { refuseDestination: options.refuseDestination }),
  };

  return {
    ai: createAiIntegration({
      generateImage: options.generateImage ?? unavailableAiGenerateImage(),
      generateText: options.generateText ?? unavailableAiGenerateText(),
      generateVideo: options.generateVideo ?? unavailableAiGenerateVideo(),
    }),
    http: createHttpIntegrationFromEnv({
      fetch: fetchImplementation,
      ...egressOptions,
      ...(options.httpConnections === undefined
        ? {}
        : { connections: options.httpConnections }),
    }),
    mcp: createMcpIntegrationFromEnv({
      fetch: fetchImplementation,
      ...(options.probeFetch === undefined
        ? {}
        : { probeFetch: options.probeFetch }),
      ...egressOptions,
      ...(options.mcpConnections === undefined
        ? {}
        : { connections: options.mcpConnections }),
    }),
    postgres: createPostgresIntegration({
      query: options.queryPostgres ?? unavailablePostgresQuery(),
    }),
  };
}

function defaultResolveHost(): ResolveHost | undefined {
  const runtime = globalThis as typeof globalThis & {
    process?: { versions?: { node?: string } };
  };
  if (runtime.process?.versions?.node === undefined) return undefined;
  return async (hostname) => {
    const { lookup } = await import("node:dns/promises");
    const records = await lookup(hostname, { all: true });
    return records.map((record) => record.address);
  };
}
