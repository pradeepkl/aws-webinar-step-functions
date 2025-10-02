import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

class PaymentFailedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'Payment.Failed';
  }
}

class PaymentTimeoutError extends Error {
  constructor(message) {
    super(message);
    this.name = 'Payment.Timeout';
  }
}

export const handler = async (event) => {
  console.log('ProcessPayment event:', JSON.stringify(event, null, 2));

  const orderId = event.orderId;
  const amount = event.amount;

  // Simulate payment processing with different scenarios
  const random = Math.random();

  // 10% chance of timeout (for retry demonstration)
  if (random < 0.1) {
    console.error('Payment timeout occurred');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Timeout',
      errorMessage: 'Payment gateway timeout - will retry'
    }));
    err.name = 'Payment.Timeout';
    throw err;
  }

  // 10% chance of payment failure
  if (random < 0.2) {
    console.error('Payment failed');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Failed',
      errorMessage: 'Payment gateway declined the transaction'
    }));
    err.name = 'Payment.Failed';
    throw err;
  }

  // Payment successful
  const paymentId = `PAY-${orderId}`;

  const payment = {
    paymentId,
    orderId,
    amount,
    status: 'COMPLETED',
    processedAt: new Date().toISOString(),
    gateway: 'MOCK_GATEWAY',
    transactionId: `TXN-${Date.now()}`
  };

  const params = {
    TableName: process.env.PAYMENTS_TABLE,
    Item: payment
  };

  try {
    await docClient.send(new PutCommand(params));
    console.log('Payment processed successfully:', paymentId);

    return {
      ...event,
      paymentId,
      paymentStatus: 'COMPLETED'
    };

  } catch (error) {
    console.error('Error processing payment:', error);
    throw error;
  }
};