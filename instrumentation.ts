import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

// Same project key as the browser (instrumentation-client.ts). Server-side
// logs go straight to PostHog; the /ingest proxy is only for browsers.
const token = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const host = process.env.POSTHOG_REGION === "eu" ? "https://eu.i.posthog.com" : "https://us.i.posthog.com";

function warnForMissingConfiguration(variableName: string) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      `${variableName} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variableName} is configured`
    );
  }
}

function createLoggerProvider() {
  if (!token) {
    warnForMissingConfiguration("NEXT_PUBLIC_POSTHOG_KEY");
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
    warnForMissingConfiguration("POSTHOG_REGION");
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
