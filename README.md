# Order Placement Saga Orchestrator

A production-ready serverless order placement system using AWS Step Functions, Lambda (Node.js 22.x), DynamoDB, and SNS.

## Features

- ✅ Saga Pattern with compensating transactions
- ✅ Retry logic with exponential backoff
- ✅ Parallel execution (notifications + order completion)
- ✅ Choice states for conditional logic
- ✅ Wait states for approvals
- ✅ Comprehensive error handling
- ✅ DynamoDB integration
- ✅ SNS notifications
- ✅ REST API with API Gateway

## Quick Start

1. Install dependencies:
   ```bash
   sam build
   ```

2. Deploy:
   ```bash
   sam deploy --guided
   ```

3. Initialize inventory:
   ```bash
   aws lambda invoke --function-name InitializeInventory response.json
   ```

4. Test the API:
   ```bash
   curl -X POST <API_ENDPOINT> \
     -H "Content-Type: application/json" \
     -d '{"customerId":"CUST-001","items":[{"productId":"PROD-001","quantity":2}],"amount":2500}'
   ```

See `DEPLOYMENT_GUIDE.md` for detailed instructions.
EOF

# Create .gitignore
```
echo -e "${GREEN}Creating .gitignore...${NC}"
cat > .gitignore << 'EOF'
.aws-sam/
node_modules/
*.log
response.json
samconfig.toml
.DS_Store
EOF

echo ""
echo -e "${BOLD}${GREEN}✅ Project structure created successfully!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. Copy template.yaml to $PROJECT_NAME/"
echo "2. Copy all handler index.mjs files to their respective directories"
echo "3. Copy DEPLOYMENT_GUIDE.md to $PROJECT_NAME/"
echo "4. cd $PROJECT_NAME && sam build"
echo "5. sam deploy --guided"
echo ""
echo -e "${BOLD}Project directory structure:${NC}"
tree -L 3 -I 'node_modules' || ls -R

echo ""
echo -e "${GREEN}Happy deploying! 🎉${NC}"

```

# Build
sam build

# Deploy
sam deploy --guided

# Initialize inventory
aws lambda invoke --function-name InitializeInventory response.json

# Test
curl -X POST <API_ENDPOINT> -H "Content-Type: application/json" \
  -d '{"customerId":"CUST-001","items":[{"productId":"PROD-001","quantity":2}],"amount":2500}'