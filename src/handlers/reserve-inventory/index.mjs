import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

class OutOfStockError extends Error {
  constructor(message) {
    super(message);
    this.name = 'Inventory.OutOfStock';
  }
}

export const handler = async (event) => {
  console.log('ReserveInventory event:', JSON.stringify(event, null, 2));

  const items = event.items || [];
  const orderId = event.orderId;
  const reservedItems = [];

  try {
    for (const item of items) {
      const { productId, quantity } = item;

      // Get current inventory
      const getParams = {
        TableName: process.env.INVENTORY_TABLE,
        Key: { productId }
      };

      const { Item } = await docClient.send(new GetCommand(getParams));

      if (!Item) {
        throw new OutOfStockError(`Product ${productId} not found`);
      }

      const currentStock = Item.stock || 0;

      if (currentStock < quantity) {
        throw new OutOfStockError(
          `Insufficient stock for ${productId}. Available: ${currentStock}, Required: ${quantity}`
        );
      }

      // Reserve inventory
      const updateParams = {
        TableName: process.env.INVENTORY_TABLE,
        Key: { productId },
        UpdateExpression: 'SET stock = stock - :qty, reserved = reserved + :qty, reservedBy = :orderId',
        ExpressionAttributeValues: {
          ':qty': quantity,
          ':orderId': orderId
        }
      };

      await docClient.send(new UpdateCommand(updateParams));

      reservedItems.push({
        productId,
        quantity,
        reserved: true
      });

      console.log(`Reserved ${quantity} units of ${productId} for order ${orderId}`);
    }

    return {
      ...event,
      reservedItems,
      inventoryReserved: true
    };

  } catch (error) {
    console.error('Error reserving inventory:', error);
    
    if (error instanceof OutOfStockError) {
      const err = new Error(JSON.stringify({
        errorType: 'Inventory.OutOfStock',
        errorMessage: error.message
      }));
      err.name = 'Inventory.OutOfStock';
      throw err;
    }
    
    throw error;
  }
};