import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('RefundPayment event:', JSON.stringify(event, null, 2));

  const paymentId = event.paymentId;

  // Only process refund if payment was actually made
  if (!paymentId) {
    console.log('No payment to refund');
    return {
      ...event,
      paymentRefunded: false,
      reason: 'NO_PAYMENT_FOUND'
    };
  }

  const params = {
    TableName: process.env.PAYMENTS_TABLE,
    Key: { paymentId },
    UpdateExpression: 'SET #status = :status, refundedAt = :time, refundReason = :reason',
    ExpressionAttributeNames: {
      '#status': 'status'
    },
    ExpressionAttributeValues: {
      ':status': 'REFUNDED',
      ':time': new Date().toISOString(),
      ':reason': event.error?.errorMessage || 'Order cancellation'
    },
    ReturnValues: 'ALL_NEW'
  };

  try {
    const result = await docClient.send(new UpdateCommand(params));
    console.log('Payment refunded successfully:', paymentId);

    return {
      ...event,
      paymentRefunded: true,
      refundedPayment: result.Attributes
    };

  } catch (error) {
    console.error('Error refunding payment:', error);
    
    // Log error but don't fail - refund can be processed manually
    return {
      ...event,
      paymentRefunded: false,
      refundError: error.message
    };
  }
};