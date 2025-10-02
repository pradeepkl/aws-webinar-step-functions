import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('CreateOrder event:', JSON.stringify(event, null, 2));

  const orderId = event.orderId || `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  const order = {
    orderId,
    customerId: event.customerId,
    items: event.items || [],
    amount: event.amount || 0,
    status: 'CREATED',
    createdAt: new Date().toISOString(),
    metadata: event.metadata || {}
  };

  const params = {
    TableName: process.env.ORDERS_TABLE,
    Item: order
  };

  try {
    await docClient.send(new PutCommand(params));
    console.log('Order created successfully:', orderId);
    
    return {
      orderId: order.orderId,
      customerId: order.customerId,
      items: order.items,
      amount: order.amount,
      status: order.status
    };
  } catch (error) {
    console.error('Error creating order:', error);
    throw error;
  }
};