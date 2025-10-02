import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const snsClient = new SNSClient({});

export const handler = async (event) => {
  console.log('SendConfirmation event:', JSON.stringify(event, null, 2));

  const orderId = event.orderId;
  const customerId = event.customerId;
  const amount = event.amount;

  const message = {
    orderId,
    customerId,
    amount,
    status: 'CONFIRMED',
    message: `Your order ${orderId} has been confirmed!`,
    timestamp: new Date().toISOString()
  };

  const params = {
    TopicArn: process.env.NOTIFICATION_TOPIC,
    Subject: `Order Confirmation - ${orderId}`,
    Message: JSON.stringify(message, null, 2),
    MessageAttributes: {
      orderId: {
        DataType: 'String',
        StringValue: orderId
      },
      customerId: {
        DataType: 'String',
        StringValue: customerId
      },
      eventType: {
        DataType: 'String',
        StringValue: 'ORDER_CONFIRMED'
      }
    }
  };

  try {
    const result = await snsClient.send(new PublishCommand(params));
    console.log('Notification sent successfully:', result.MessageId);

    return {
      ...event,
      notificationSent: true,
      messageId: result.MessageId
    };

  } catch (error) {
    console.error('Error sending notification:', error);
    
    // If notification fails, mark it but don't fail the entire saga
    // This can be logged for manual follow-up
    return {
      ...event,
      notificationSent: false,
      notificationError: error.message
    };
  }
};