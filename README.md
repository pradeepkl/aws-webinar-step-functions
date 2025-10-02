# 🛒 Order Placement Saga Orchestrator

A production-ready **serverless order processing system** built with AWS Step Functions, Lambda (Node.js 22.x), DynamoDB, and SNS. This project demonstrates the **Saga Pattern** for distributed transactions with compensating actions, retry logic, and parallel execution.

[![AWS](https://img.shields.io/badge/AWS-Step_Functions-FF9900?logo=amazonaws)](https://aws.amazon.com/step-functions/)
[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?logo=node.js)](https://nodejs.org/)
[![SAM](https://img.shields.io/badge/AWS-SAM-FF9900)](https://aws.amazon.com/serverless/sam/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 📋 Table of Contents

- [Features](#-features)
- [Architecture](#-architecture)
- [State Machine Diagram](#-state-machine-diagram)
- [State Definitions](#-state-definitions)
- [Saga Pattern & Compensating Transactions](#-saga-pattern--compensating-transactions)
- [Prerequisites](#-prerequisites)
- [Project Structure](#-project-structure)
- [Installation & Deployment](#-installation--deployment)
- [Testing](#-testing)
- [Test Scenarios](#-test-scenarios)
- [Monitoring](#-monitoring)
- [Cleanup](#-cleanup)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

### Core Functionality
- ✅ **Order Creation** - Create orders with multiple items
- ✅ **Inventory Management** - Reserve and release inventory with atomic operations
- ✅ **Payment Processing** - Process payments with retry logic and failure handling
- ✅ **Notification System** - Send order confirmations via SNS
- ✅ **Order Completion** - Mark orders as completed in DynamoDB

### Advanced Features
- 🔄 **Saga Pattern** - Distributed transaction management with compensating actions
- ⚡ **Retry Logic** - Exponential backoff for transient failures
- 🎯 **Choice States** - Conditional logic for high-value orders (>$10,000)
- ⏱️ **Wait States** - Simulated approval delays for high-value orders
- 🔀 **Parallel Execution** - Concurrent notification and order completion
- 🛡️ **Error Handling** - Comprehensive error catching and compensation
- 📊 **Full Observability** - CloudWatch Logs integration

### Test Triggers
- 🧪 **Deterministic Failures** - Predictable test scenarios without randomness
- 💳 **Payment Failure** - Trigger by customer ID, amount, or metadata
- 📦 **Out of Stock** - Test inventory shortage handling
- 💰 **Refund Flow** - Complete refund scenario with all compensations

---

## 🏗️ Architecture

```
┌─────────────┐
│   Client    │
│  (Postman)  │
└──────┬──────┘
       │ POST /orders
       ↓
┌─────────────────────────────────────────┐
│          API Gateway (REST)             │
└──────────────┬──────────────────────────┘
               │
               ↓
┌──────────────────────────────────────────┐
│    Lambda: StartOrderSaga                │
│    • Validates input                     │
│    • Starts Step Functions execution     │
└──────────────┬───────────────────────────┘
               │
               ↓
┌──────────────────────────────────────────────────────────┐
│              AWS Step Functions State Machine             │
│                  (OrderPlacementSaga)                     │
│  ┌────────────────────────────────────────────────────┐  │
│  │  States:                                           │  │
│  │  1. CreateOrder                                    │  │
│  │  2. CheckOrderAmount (Choice)                      │  │
│  │  3. HighValueApproval (Wait - if >$10k)           │  │
│  │  4. ReserveInventory                              │  │
│  │  5. ProcessPayment (with Retry)                   │  │
│  │  6. NotifyAndConfirm (Parallel)                   │  │
│  │     ├─ SendConfirmation                           │  │
│  │     └─ MarkOrderCompleted                         │  │
│  │  7. ReleaseInventory (Compensating)               │  │
│  │  8. RefundPayment (Compensating)                  │  │
│  │  9. CancelOrder (Compensating)                    │  │
│  └────────────────────────────────────────────────────┘  │
└───────────────────────┬──────────────────────────────────┘
                        │
        ┌───────────────┼───────────────┐
        │               │               │
        ↓               ↓               ↓
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│   DynamoDB   │ │   DynamoDB   │ │   DynamoDB   │
│ OrdersTable  │ │InventoryTable│ │PaymentsTable │
└──────────────┘ └──────────────┘ └──────────────┘
                        │
                        ↓
                ┌──────────────┐
                │   SNS Topic  │
                │ Notifications│
                └──────────────┘
```

---

## 🔄 State Machine Diagram

```mermaid
graph TD
    Start([Start]) --> CreateOrder[CreateOrder]
    CreateOrder --> CheckAmount{CheckOrderAmount}
    
    CheckAmount -->|Amount > $10,000| HighValue[HighValueApproval<br/>Wait 30s]
    CheckAmount -->|Amount ≤ $10,000| ReserveInventory
    HighValue --> ReserveInventory[ReserveInventory]
    
    ReserveInventory -->|Success| ProcessPayment[ProcessPayment<br/>Retry: 3x exponential]
    ReserveInventory -->|Out of Stock| CancelOrder[CancelOrder]
    
    ProcessPayment -->|Success| Parallel[NotifyAndConfirm<br/>Parallel Execution]
    ProcessPayment -->|Timeout| ProcessPayment
    ProcessPayment -->|Failed| ReleaseInventory[ReleaseInventory<br/>Compensating]
    
    Parallel --> SendNotif[SendConfirmation]
    Parallel --> MarkComplete[MarkOrderCompleted]
    SendNotif --> Success
    MarkComplete --> Success
    
    Parallel -->|Error| RefundPayment[RefundPayment<br/>Compensating]
    RefundPayment --> ReleaseInventory
    ReleaseInventory --> CancelOrder
    
    Success([Success State])
    CancelOrder --> End([End])

    style CreateOrder fill:#90EE90
    style ProcessPayment fill:#FFD700
    style Parallel fill:#87CEEB
    style ReleaseInventory fill:#FFB6C1
    style RefundPayment fill:#FFB6C1
    style CancelOrder fill:#FFB6C1
    style Success fill:#98FB98
    style End fill:#D3D3D3
```

---

## 📊 State Definitions

### 1. CreateOrder (Task)
**Purpose:** Initialize the order in DynamoDB

**Input:**
```json
{
  "customerId": "CUST-001",
  "items": [{"productId": "PROD-001", "quantity": 2}],
  "amount": 2500
}
```

**Output:**
```json
{
  "orderId": "ORD-1696234567890-abc",
  "customerId": "CUST-001",
  "status": "CREATED",
  ...
}
```

**Error Handling:** Catch all errors → CancelOrder

---

### 2. CheckOrderAmount (Choice)
**Purpose:** Route high-value orders for approval

**Logic:**
- If `amount > 10000` → Go to HighValueApproval
- Else → Go to ReserveInventory

---

### 3. HighValueApproval (Wait)
**Purpose:** Simulate manual approval for expensive orders

**Duration:** 30 seconds

**Use Case:** Orders over $10,000 require manager approval

---

### 4. ReserveInventory (Task)
**Purpose:** Reserve stock in inventory table

**Logic:**
- Check available stock for each item
- Decrement `stock`, increment `reserved`
- Atomic DynamoDB operations

**Error Handling:**
- `Inventory.OutOfStock` → CancelOrder (no compensation needed)

---

### 5. ProcessPayment (Task)
**Purpose:** Process payment with payment gateway

**Retry Policy:**
- Error: `Payment.Timeout`
- Interval: 10 seconds
- Max Attempts: 3
- Backoff Rate: 2.0 (exponential)

**Deterministic Failure Triggers:**
| Trigger | Example | Behavior |
|---------|---------|----------|
| Customer ID ends with `FAIL` | `CUST-PAYMENT-FAIL` | Payment declined |
| Amount = `9999` | `9999` | Timeout (retries) |
| Amount ends with `666` | `1666`, `2666` | Fraud detection |
| Metadata `forceFailure: true` | `{"forceFailure": true}` | Declined |
| Customer ID contains `TIMEOUT` | `CUST-TIMEOUT-01` | Timeout (retries) |

**Error Handling:**
- `Payment.Failed` → ReleaseInventory (compensation needed)

---

### 6. NotifyAndConfirm (Parallel)
**Purpose:** Execute notification and order completion concurrently

**Branches:**
- **Branch 1:** SendConfirmation (SNS notification)
- **Branch 2:** MarkOrderCompleted (Update DynamoDB)

**Deterministic Failure Trigger:**
- Metadata `failNotification: true` → Notification fails → RefundPayment

**Error Handling:**
- Any error → RefundPayment (payment succeeded, needs refund)

---

### 7. ReleaseInventory (Task - Compensating)
**Purpose:** Rollback inventory reservation

**Logic:**
- Increment `stock`, decrement `reserved`
- Remove `reservedBy` attribute

---

### 8. RefundPayment (Task - Compensating)
**Purpose:** Refund successful payment

**Logic:**
- Update payment status: `COMPLETED` → `REFUNDED`
- Record `refundedAt` timestamp
- Add `refundReason`

---

### 9. CancelOrder (Task - Compensating)
**Purpose:** Mark order as cancelled

**Logic:**
- Update order status: `CREATED` → `CANCELLED`
- Record `cancelledAt` timestamp
- Store error information

---

## 🔄 Saga Pattern & Compensating Transactions

The system implements the **Saga Pattern** to maintain data consistency across distributed services without distributed transactions.

### Forward Flow (Happy Path)
```
CreateOrder → ReserveInventory → ProcessPayment → Notify → Complete
```

### Compensation Flows

#### Scenario 1: Out of Stock
```
CreateOrder → ReserveInventory ❌
           → CancelOrder
```
**Compensation:** Order cancelled, no other actions needed

#### Scenario 2: Payment Failure
```
CreateOrder → ReserveInventory ✅ → ProcessPayment ❌
           → ReleaseInventory (Compensation)
           → CancelOrder (Compensation)
```
**Compensation:** Inventory released, order cancelled

#### Scenario 3: Notification Failure (Refund)
```
CreateOrder → ReserveInventory ✅ → ProcessPayment ✅ → Notify ❌
           → RefundPayment (Compensation)
           → ReleaseInventory (Compensation)
           → CancelOrder (Compensation)
```
**Compensation:** Payment refunded, inventory released, order cancelled

---

## 📦 Prerequisites

- **AWS Account** with appropriate permissions
- **AWS CLI** installed and configured
- **AWS SAM CLI** installed (`pip install aws-sam-cli`)
- **Node.js 22.x** or later
- **Git** for cloning the repository

### AWS Permissions Required
- CloudFormation (CreateStack, UpdateStack, DeleteStack)
- Lambda (CreateFunction, UpdateFunctionCode)
- DynamoDB (CreateTable, PutItem, UpdateItem)
- Step Functions (CreateStateMachine)
- IAM (CreateRole, AttachRolePolicy)
- API Gateway (CreateRestApi)
- SNS (CreateTopic, Publish)
- CloudWatch Logs (CreateLogGroup)

---

## 📁 Project Structure

```
order-saga/
├── README.md
├── template.yaml                    # SAM template
├── src/
│   └── handlers/
│       ├── package.json            # Node.js dependencies
│       ├── create-order/
│       │   └── index.mjs
│       ├── reserve-inventory/
│       │   └── index.mjs
│       ├── process-payment/
│       │   └── index.mjs
│       ├── send-confirmation/
│       │   └── index.mjs
│       ├── mark-completed/
│       │   └── index.mjs
│       ├── release-inventory/
│       │   └── index.mjs
│       ├── refund-payment/
│       │   └── index.mjs
│       ├── cancel-order/
│       │   └── index.mjs
│       ├── start-order/
│       │   └── index.mjs
│       └── init-inventory/
│           └── index.mjs
└── .gitignore
```

---

## 🚀 Installation & Deployment

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-username/order-saga.git
cd order-saga
```

### Step 2: Configure AWS CLI

```bash
aws configure
# Enter your AWS Access Key ID
# Enter your AWS Secret Access Key
# Default region: us-east-1 (or your preferred region)
# Default output format: json
```

### Step 3: Build the Application

```bash
sam build
```

This will:
- Install Node.js dependencies for each Lambda function
- Package functions for deployment
- Validate the SAM template

### Step 4: Deploy to AWS

#### First-time Deployment (Guided)

```bash
sam deploy --guided
```

**Configuration Prompts:**
- Stack Name: `order-saga-stack`
- AWS Region: `us-east-1` (or your choice)
- Confirm changes before deploy: `Y`
- Allow SAM CLI IAM role creation: `Y`
- Disable rollback: `N`
- All function authentication prompts: `y`
- Save arguments to configuration file: `Y`
- SAM configuration file: Press Enter (default)
- SAM configuration environment: Press Enter (default)

#### Subsequent Deployments

```bash
sam deploy
```

### Step 5: Get Stack Outputs

```bash
aws cloudformation describe-stacks \
  --stack-name order-saga-stack \
  --query 'Stacks[0].Outputs' \
  --output table
```

**Save these values:**
- `ApiEndpoint` - Your REST API URL
- `StateMachineArn` - Step Functions ARN
- `NotificationTopicArn` - SNS Topic ARN

### Step 6: Initialize Inventory

```bash
aws lambda invoke \
  --function-name InitializeInventory \
  --region us-east-1 \
  response.json

cat response.json
```

**Expected Output:**
```json
{
  "statusCode": 200,
  "body": "{\"message\":\"Inventory initialized successfully\",\"productsAdded\":5,...}"
}
```

---

## 🧪 Testing

### Test Environment Setup

1. **Get API Endpoint:**
```bash
export API_ENDPOINT=$(aws cloudformation describe-stacks \
  --stack-name order-saga-stack \
  --query 'Stacks[0].Outputs[?OutputKey==`ApiEndpoint`].OutputValue' \
  --output text)

echo $API_ENDPOINT
```

2. **Subscribe to SNS (Optional):**
```bash
TOPIC_ARN=$(aws cloudformation describe-stacks \
  --stack-name order-saga-stack \
  --query 'Stacks[0].Outputs[?OutputKey==`NotificationTopicArn`].OutputValue' \
  --output text)

aws sns subscribe \
  --topic-arn $TOPIC_ARN \
  --protocol email \
  --notification-endpoint your-email@example.com
```

---

## 📋 Test Scenarios

### 1. ✅ Happy Path - Successful Order

**Request:**
```bash
curl -X POST $API_ENDPOINT \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "CUST-001",
    "items": [
      {"productId": "PROD-001", "quantity": 2},
      {"productId": "PROD-002", "quantity": 5}
    ],
    "amount": 2525
  }'
```

**Expected Flow:**
```
CreateOrder → CheckAmount → ReserveInventory → ProcessPayment 
→ NotifyAndConfirm (Parallel) → Success
```

**Verify:**
```bash
# Check order status (wait 5 seconds first)
sleep 5
aws dynamodb scan --table-name OrdersTable \
  --filter-expression "#status = :status" \
  --expression-attribute-names '{"#status":"status"}' \
  --expression-attribute-values '{":status":{"S":"COMPLETED"}}' \
  --max-items 1
```

---

### 2. ❌ Out of Stock

**Request:**
```bash
curl -X POST $API_ENDPOINT \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "CUST-002",
    "items": [
      {"productId": "PROD-001", "quantity": 1000}
    ],
    "amount": 1200000
  }'
```

**Expected Flow:**
```
CreateOrder → CheckAmount → ReserveInventory ❌ 
→ CancelOrder
```

**Verify:**
```bash
aws dynamodb scan --table-name OrdersTable \
  --filter-expression "#status = :status AND customerId = :cid" \
  --expression-attribute-names '{"#status":"status"}' \
  --expression-attribute-values '{":status":{"S":"CANCELLED"},":cid":{"S":"CUST-002"}}'
```

---

### 3. 🔄 Payment Failure (Compensating)

**Request:**
```bash
curl -X POST $API_ENDPOINT \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "CUST-PAYMENT-FAIL",
    "items": [
      {"productId": "PROD-003", "quantity": 5},
      {"productId": "PROD-004", "quantity": 2}
    ],
    "amount": 1200
  }'
```

**Expected Flow:**
```
CreateOrder → ReserveInventory ✅ → ProcessPayment ❌ 
→ ReleaseInventory (Compensating) 
→ CancelOrder (Compensating)
```

**Verify:**
```bash
# Check order cancelled
aws dynamodb scan --table-name OrdersTable \
  --filter-expression "customerId = :cid" \
  --expression-attribute-values '{":cid":{"S":"CUST-PAYMENT-FAIL"}}'

# Check inventory released
aws dynamodb get-item --table-name InventoryTable \
  --key '{"productId":{"S":"PROD-003"}}' \
  --query 'Item.{Stock:stock.N,Reserved:reserved.N}'
```

---

### 4. 💰 Refund Scenario (Notification Failure)

**Request:**
```bash
curl -X POST $API_ENDPOINT \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "CUST-REFUND-TEST",
    "items": [
      {"productId": "PROD-002", "quantity": 10},
      {"productId": "PROD-005", "quantity": 3}
    ],
    "amount": 1500,
    "metadata": {
      "failNotification": true
    }
  }'
```

**Expected Flow:**
```
CreateOrder → ReserveInventory ✅ → ProcessPayment ✅ 
→ Notify ❌ 
→ RefundPayment (Compensating)
→ ReleaseInventory (Compensating) 
→ CancelOrder (Compensating)
```

**Verify:**
```bash
# Wait for execution
sleep 8

# Check payment was refunded
aws dynamodb scan --table-name PaymentsTable \
  --filter-expression "contains(orderId, :prefix)" \
  --expression-attribute-values '{":prefix":{"S":"ORD-"}}' \
  --query 'Items[?status.S==`REFUNDED`]'
```

---

### 5. ⏱️ High-Value Order (Wait State)

**Request:**
```bash
curl -X POST $API_ENDPOINT \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "CUST-004",
    "items": [
      {"productId": "PROD-001", "quantity": 10}
    ],
    "amount": 12000
  }'
```

**Expected:** 30-second wait before processing (simulates approval)

---

## 📊 Monitoring

### View Step Functions Executions

```bash
STATE_MACHINE_ARN=$(aws cloudformation describe-stacks \
  --stack-name order-saga-stack \
  --query 'Stacks[0].Outputs[?OutputKey==`StateMachineArn`].OutputValue' \
  --output text)

aws stepfunctions list-executions \
  --state-machine-arn $STATE_MACHINE_ARN \
  --max-results 10
```

### View Execution Details

```bash
aws stepfunctions describe-execution \
  --execution-arn <EXECUTION_ARN_FROM_RESPONSE>
```

### CloudWatch Logs

```bash
# Step Functions logs
aws logs tail /aws/vendedlogs/states/OrderSaga --follow

# Specific Lambda logs
aws logs tail /aws/lambda/ProcessPayment --follow
```

### DynamoDB Tables

```bash
# View all orders
aws dynamodb scan --table-name OrdersTable

# View inventory
aws dynamodb scan --table-name InventoryTable

# View payments
aws dynamodb scan --table-name PaymentsTable
```

---

## 🧹 Cleanup

### Delete the Stack

```bash
sam delete --stack-name order-saga-stack
```

Or:

```bash
aws cloudformation delete-stack --stack-name order-saga-stack
```

**Note:** This will delete:
- All Lambda functions
- Step Functions state machine
- DynamoDB tables (and all data)
- API Gateway
- SNS Topic
- IAM roles
- CloudWatch Log groups

---

## 🎯 Key Takeaways

### What You'll Learn

1. **Saga Pattern Implementation**
   - Distributed transactions without 2PC
   - Compensating transactions for rollback
   - Forward recovery vs. backward recovery

2. **AWS Step Functions**
   - State machine design
   - Error handling and retries
   - Parallel execution
   - Choice and Wait states

3. **Serverless Architecture**
   - Lambda function design
   - DynamoDB atomic operations
   - API Gateway integration
   - SNS event-driven notifications

4. **Testing Strategies**
   - Deterministic failure injection
   - End-to-end testing
   - Compensating transaction verification

---



---

## 📚 Additional Resources

- [AWS Step Functions Documentation](https://docs.aws.amazon.com/step-functions/)
- [AWS SAM Documentation](https://docs.aws.amazon.com/serverless-application-model/)
- [Saga Pattern](https://microservices.io/patterns/data/saga.html)
- [AWS Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [DynamoDB Best Practices](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html)

---



---

**Built with ❤️ using AWS Serverless technologies**
