import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('InitializeInventory event:', JSON.stringify(event, null, 2));

  const products = [
    {
      productId: 'PROD-001',
      name: 'Laptop',
      description: 'High-performance laptop',
      price: 1200,
      stock: 50,
      reserved: 0
    },
    {
      productId: 'PROD-002',
      name: 'Mouse',
      description: 'Wireless mouse',
      price: 25,
      stock: 200,
      reserved: 0
    },
    {
      productId: 'PROD-003',
      name: 'Keyboard',
      description: 'Mechanical keyboard',
      price: 80,
      stock: 150,
      reserved: 0
    },
    {
      productId: 'PROD-004',
      name: 'Monitor',
      description: '27-inch 4K monitor',
      price: 400,
      stock: 30,
      reserved: 0
    },
    {
      productId: 'PROD-005',
      name: 'Headphones',
      description: 'Noise-canceling headphones',
      price: 150,
      stock: 75,
      reserved: 0
    }
  ];

  const putRequests = products.map(product => ({
    PutRequest: {
      Item: product
    }
  }));

  const params = {
    RequestItems: {
      [process.env.INVENTORY_TABLE]: putRequests
    }
  };

  try {
    await docClient.send(new BatchWriteCommand(params));
    console.log('Inventory initialized successfully');

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: 'Inventory initialized successfully',
        productsAdded: products.length,
        products: products.map(p => ({ productId: p.productId, name: p.name, stock: p.stock }))
      })
    };

  } catch (error) {
    console.error('Error initializing inventory:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to initialize inventory',
        message: error.message
      })
    };
  }
};