import {
  SESClient,
  SendEmailCommand,
} from "@aws-sdk/client-ses";
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

class ConsoleMailer implements Mailer {
  async send(mail: Mail): Promise<void> {
    console.log(
      `[email:console] to=${mail.to} subject="${mail.subject}" body="${mail.text}"`
    );
  }
}

class SesMailer implements Mailer {
  private client = new SESClient({
    region: process.env.AWS_REGION || "ap-south-1",
  });

  async send(mail: Mail): Promise<void> {
    const sender = process.env.SES_FROM_EMAIL;

    console.log("[MYTURN SES CHECK]", {
      sender,
      recipient: mail.to,
      emailMode: process.env.EMAIL_MODE,
      region: process.env.AWS_REGION,
    });

    if (!sender) {
      throw new Error("SES_FROM_EMAIL is not configured");
    }

    await this.client.send(
      new SendEmailCommand({
        Source: sender,
        Destination: {
          ToAddresses: [mail.to],
        },
        Message: {
          Subject: {
            Data: mail.subject,
            Charset: "UTF-8",
          },
          Body: {
            Text: {
              Data: mail.text,
              Charset: "UTF-8",
            },
            ...(mail.html ? {
              Html: {
                Data: mail.html,
                Charset: "UTF-8",
              },
            } : {}),
          },
        },
      })
    );

    console.log(`[email:ses] Email accepted for ${mail.to}`);
  }
}

const emailMode = (process.env.EMAIL_MODE || "console").toLowerCase();

export const mailer: Mailer =
  emailMode === "ses" ? new SesMailer() : new ConsoleMailer();

export const EMAIL_TYPES = new Set([
  "auth.registered",
  "token.booked",
  "token.near",
  "token.called",
  "token.recalled",
  "token.cancelled",
  "token.skipped",
  "token.completed",
]);



