import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

function warnForMissingConfiguration(variableName: string) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      `${variableName} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variableName} is configured`
    );
  }
}

function createLoggerProvider() {
  if (!token) {
    warnForMissingConfiguration("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN");
    return null;
  }

  if (!host) {
    warnForMissingConfiguration("NEXT_PUBLIC_POSTHOG_HOST");
    return null;
  }

  try {
    const logsUrl = new URL("/i/v1/logs", host).toString();
    return new LoggerProvider({
      resource: resourceFromAttributes({
        "service.name": "mel-mccutcheon-site",
      }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: logsUrl,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ],
    });
  } catch {
    warnForMissingConfiguration("NEXT_PUBLIC_POSTHOG_HOST");
    return null;
  }
}

export const posthogLoggerProvider = createLoggerProvider();
export const posthogLogger = posthogLoggerProvider?.getLogger("mel-mccutcheon-site.posthog");

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && posthogLoggerProvider) {
    process.once("SIGTERM", () => {
      void posthogLoggerProvider.forceFlush().catch(() => {});
    });
  }
}
