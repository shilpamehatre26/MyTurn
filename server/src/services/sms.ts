import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import { env } from "../config/env";

const sns = new SNSClient({ region: env.AWS_REGION });

/** Sends a user-requested, transactional account-verification SMS via AWS SNS. */
export async function sendRegistrationOtp(phoneNumber: string, otp: string): Promise<void> {
  const message = `Your MyTurn verification code is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`;
  await sns.send(new PublishCommand({
    PhoneNumber: phoneNumber,
    Message: message,
    MessageAttributes: {
      "AWS.SNS.SMS.SMSType": { DataType: "String", StringValue: "Transactional" },
    },
  }));
}
