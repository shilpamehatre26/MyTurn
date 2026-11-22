import {
  SNSClient,
  PublishCommand,
} from "@aws-sdk/client-sns";
import { fromLoginCredentials } from "@aws-sdk/credential-providers";

const client = new SNSClient({
  region: process.env.AWS_REGION || "ap-south-1",
  credentials: fromLoginCredentials(),
});

export async function sendSms(
  phoneNumber: string,
  message: string
): Promise<string | undefined> {
  if (!/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
    throw new Error("Phone number must use international E.164 format");
  }

  if (!message.trim()) {
    throw new Error("SMS message cannot be empty");
  }

  const result = await client.send(
    new PublishCommand({
      PhoneNumber: phoneNumber,
      Message: message,
      MessageAttributes: {
        "AWS.SNS.SMS.SMSType": {
          DataType: "String",
          StringValue: "Transactional",
        },
      },
    })
  );

  return result.MessageId;
}
