import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

export const handler = async (event) => {
  console.log('ReleaseInventory event:', JSON.stringify(event, null, 2));

  // Get items from either reservedItems or items field
  const items = event.reservedItems || event.items || [];

  const releasedItems = [];

  try {
    for (const item of items) {
      const { productId, quantity } = item;

      const params = {
        TableName: process.env.INVENTORY_TABLE,
        Key: { productId },
        UpdateExpression: 'SET stock = stock + :qty, reserved = reserved - :qty REMOVE reservedBy',
        ExpressionAttributeValues: {
          ':qty': quantity
        }
      };

      await docClient.send(new UpdateCommand(params));

      releasedItems.push({
        productId,
        quantity,
        released: true
      });

      console.log(`Released ${quantity} units of ${productId}`);
    }

    return {
      ...event,
      inventoryReleased: true,
      releasedItems
    };

  } catch (error) {
    console.error('Error releasing inventory:', error);
    throw error;
  }
};