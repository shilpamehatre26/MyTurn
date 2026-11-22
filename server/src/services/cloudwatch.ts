
import {
  CloudWatchLogsClient,
  PutLogEventsCommand,
} from "@aws-sdk/client-cloudwatch-logs";
import { fromLoginCredentials } from "@aws-sdk/credential-providers";

const client = new CloudWatchLogsClient({
  region: "ap-south-1",
  credentials: fromLoginCredentials(),
});

const LOG_GROUP = "/myturn/application";
const LOG_STREAM = "myturn-backend";

export async function cloudwatchLog(
  level: "INFO" | "WARN" | "ERROR",
  message: string,
  details?: unknown
) {
  try {
    await client.send(
      new PutLogEventsCommand({
        logGroupName: LOG_GROUP,
        logStreamName: LOG_STREAM,
        logEvents: [{
          timestamp: Date.now(),
          message: JSON.stringify({
            application: "MyTurn",
            level,
            message,
            details,
            time: new Date().toISOString(),
          }),
        }],
      })
    );
  } catch (error) {
    console.error("CloudWatch logging failed:", error);
  }
}
