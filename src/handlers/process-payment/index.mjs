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
  const customerId = event.customerId;
  const metadata = event.metadata || {};

  // Deterministic failure based on specific inputs
  
  // 1. Customer ID ends with "FAIL" -> Payment fails
  if (customerId && customerId.toUpperCase().endsWith('FAIL')) {
    console.error('Payment failed - Customer ID ends with FAIL');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Failed',
      errorMessage: 'Payment gateway declined the transaction - Card declined'
    }));
    err.name = 'Payment.Failed';
    throw err;
  }

  // 2. Amount is exactly 9999 -> Payment timeout (will retry)
  if (amount === 9999) {
    console.error('Payment timeout - Amount is 9999');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Timeout',
      errorMessage: 'Payment gateway timeout - will retry'
    }));
    err.name = 'Payment.Timeout';
    throw err;
  }

  // 3. Metadata contains "forceFailure": true -> Payment fails
  if (metadata.forceFailure === true) {
    console.error('Payment failed - forceFailure flag set');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Failed',
      errorMessage: 'Payment gateway declined - Insufficient funds'
    }));
    err.name = 'Payment.Failed';
    throw err;
  }

  // 4. Amount ends with 666 (e.g., 1666, 2666) -> Payment fails
  if (amount % 1000 === 666 || amount.toString().endsWith('666')) {
    console.error('Payment failed - Amount ends with 666');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Failed',
      errorMessage: 'Payment gateway declined - Fraud detection triggered'
    }));
    err.name = 'Payment.Failed';
    throw err;
  }

  // 5. Customer ID contains "TIMEOUT" -> Payment timeout
  if (customerId && customerId.toUpperCase().includes('TIMEOUT')) {
    console.error('Payment timeout - Customer ID contains TIMEOUT');
    const err = new Error(JSON.stringify({
      errorType: 'Payment.Timeout',
      errorMessage: 'Payment gateway timeout - Network issue'
    }));
    err.name = 'Payment.Timeout';
    throw err;
  }

  // Payment successful - proceed normally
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