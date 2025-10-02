import { SFNClient, StartSyncExecutionCommand } from '@aws-sdk/client-sfn';

const sfnClient = new SFNClient({});

export const handler = async (event) => {
  console.log('StartOrderSaga event:', JSON.stringify(event, null, 2));

  let body;
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
  } catch (error) {
    return {
      statusCode: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Invalid JSON in request body'
      })
    };
  }

  // Validate required fields
  if (!body.customerId || !body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return {
      statusCode: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Missing required fields: customerId, items (non-empty array)'
      })
    };
  }

  if (typeof body.amount !== 'number' || body.amount <= 0) {
    return {
      statusCode: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Invalid amount: must be a positive number'
      })
    };
  }

  const params = {
    stateMachineArn: process.env.STATE_MACHINE_ARN,
    input: JSON.stringify(body)
  };

  try {
    const command = new StartSyncExecutionCommand(params);
    const response = await sfnClient.send(command);

    console.log('Execution response:', response);

    let output = {};
    try {
      output = response.output ? JSON.parse(response.output) : {};
    } catch (e) {
      console.error('Error parsing output:', e);
    }

    return {
      statusCode: response.status === 'SUCCEEDED' ? 200 : 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        executionArn: response.executionArn,
        status: response.status,
        startDate: response.startDate,
        stopDate: response.stopDate,
        output: output
      })
    };

  } catch (error) {
    console.error('Error starting state machine:', error);

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Failed to start order saga',
        message: error.message
      })
    };
  }
};