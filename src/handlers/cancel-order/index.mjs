import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('CancelOrder event:', JSON.stringify(event, null, 2));

  const orderId = event.orderId;
  const errorInfo = event.error || {};

  const params = {
    TableName: process.env.ORDERS_TABLE,
    Key: { orderId },
    UpdateExpression: 'SET #status = :status, cancelledAt = :time, errorInfo = :error, cancellationReason = :reason',
    ExpressionAttributeNames: {
      '#status': 'status'
    },
    ExpressionAttributeValues: {
      ':status': 'CANCELLED',
      ':time': new Date().toISOString(),
      ':error': errorInfo,
      ':reason': errorInfo.errorMessage || 'Unknown error'
    },
    ReturnValues: 'ALL_NEW'
  };

  try {
    const result = await docClient.send(new UpdateCommand(params));
    console.log('Order cancelled:', orderId);

    return {
      ...event,
      orderCancelled: true,
      cancelledOrder: result.Attributes
    };

  } catch (error) {
    console.error('Error cancelling order:', error);
    throw error;
  }
};