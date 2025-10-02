import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('MarkOrderCompleted event:', JSON.stringify(event, null, 2));

  const orderId = event.orderId;

  const params = {
    TableName: process.env.ORDERS_TABLE,
    Key: { orderId },
    UpdateExpression: 'SET #status = :status, completedAt = :time, paymentId = :paymentId',
    ExpressionAttributeNames: {
      '#status': 'status'
    },
    ExpressionAttributeValues: {
      ':status': 'COMPLETED',
      ':time': new Date().toISOString(),
      ':paymentId': event.paymentId || null
    },
    ReturnValues: 'ALL_NEW'
  };

  try {
    const result = await docClient.send(new UpdateCommand(params));
    console.log('Order marked as completed:', orderId);

    return {
      ...event,
      orderCompleted: true,
      updatedOrder: result.Attributes
    };

  } catch (error) {
    console.error('Error marking order as completed:', error);
    throw error;
  }
};