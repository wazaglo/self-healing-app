# Troubleshooting Guide

## App Returns 503 / 504

**Cause:** ALB health checks failing — tasks not responding on port 3000.

**Fix:**
```bash
# Check target group health
aws elbv2 describe-target-health \
  --region us-east-1 \
  --target-group-arn $(aws elbv2 describe-target-groups --region us-east-1 --names self-healing-tg --query 'TargetGroups[0].TargetGroupArn' --output text)
```

If status is `unhealthy` with reason `Target.Timeout`:
- Verify ECS tasks security group allows port 3000 from ALB security group
- Verify ALB security group egress allows port 3000 to ECS tasks
- Check task logs: `aws logs get-log-events --region us-east-1 --log-group-name /ecs/self-healing-app --log-stream-name ecs/app/{task-id}`

## ECS Tasks Not Starting

**Cause:** Missing `latest` tag in ECR, or insufficient IAM permissions.

**Fix:**
```bash
# Tag and push latest
docker tag your-image:tag 379995600362.dkr.ecr.us-east-1.amazonaws.com/self-healing-app:latest
docker push 379995600362.dkr.ecr.us-east-1.amazonaws.com/self-healing-app:latest

# Force new deployment
aws ecs update-service \
  --region us-east-1 \
  --cluster self-healing-cluster-01 \
  --service self-healing-app-service \
  --force-new-deployment
```

Check events:
```bash
aws ecs describe-services \
  --region us-east-1 \
  --cluster self-healing-cluster-01 \
  --services self-healing-app-service \
  --query 'services[].events[:5]'
```

Common errors:
- `CannotPullContainerError` — Image doesn't exist in ECR or wrong tag
- `RESOURCE:CPU` — Insufficient CPU in the region/AZ

## CI/CD Pipeline Fails

**Cause:** GitHub Secrets not configured, or AWS credentials expired.

**Fix:**
```bash
# Verify secrets exist
gh secret list -R wazaglo/self-healing-app

# Required secrets:
#   AWS_ACCESS_KEY_ID
#   AWS_SECRET_ACCESS_KEY
#   AWS_REGION
#   ECR_REPO
#   ECS_CLUSTER
#   ECS_SERVICE
```

If credentials expired, regenerate the IAM user keys and update the secrets.

## ALB DNS Not Resolving

**Cause:** ALB is in private subnets without internet gateway, or DNS propagation delay.

**Fix:**
```bash
# Check ALB scheme
aws elbv2 describe-load-balancers --region us-east-1 --names self-healing-alb \
  --query 'LoadBalancers[].Scheme'
```
Must be `internet-facing`. If it's `internal`, recreate the ALB in public subnets.

## Auto-Scaling Not Working

**Cause:** CloudWatch alarm not triggering, or scaling policy misconfigured.

**Fix:**
```bash
# Check alarm state
aws cloudwatch describe-alarms --region us-east-1 \
  --alarm-names HighCPU-Alarm-Demo \
  --query 'MetricAlarms[].StateValue'

# Check service auto-scaling
aws application-autoscaling describe-scalable-targets \
  --region us-east-1 \
  --service-namespace ecs
```

## SNS Alerts Not Arriving

**Cause:** Email subscription not confirmed.

**Fix:**
- Check your email (including spam) for the SNS confirmation message
- Click **Confirm subscription**
- Verify subscription status:
```bash
aws sns list-subscriptions-by-topic \
  --region us-east-1 \
  --topic-arn arn:aws:sns:us-east-1:379995600362:AutoHealAlerts \
  --query 'Subscriptions[].SubscriptionArn'
```
Confirmed subscriptions have an ARN (not `PendingConfirmation`).

## Docker Build Fails

**Cause:** Node.js version mismatch, or missing dependencies.

**Fix:**
```bash
# Test locally
docker build -t self-healing-app .
docker run -p 3000:3000 self-healing-app

# Check for errors
npm install
npm start
```

## Rollback a Bad Deployment

### Method 1: Revert to previous task definition
```bash
aws ecs update-service \
  --region us-east-1 \
  --cluster self-healing-cluster-01 \
  --service self-healing-app-service \
  --task-definition self-healing-app:{previous-revision} \
  --force-new-deployment
```

### Method 2: Revert code and push
```bash
git revert HEAD
git push origin main
```

### Method 3: Direct image rollback
Tag the previous image in ECR with `latest` and force a new deployment.

## Useful Debug Commands

```bash
# ECS
aws ecs list-tasks --cluster self-healing-cluster-01 --region us-east-1
aws ecs describe-tasks --cluster self-healing-cluster-01 --region us-east-1 --tasks $(aws ecs list-tasks --cluster self-healing-cluster-01 --region us-east-1 --query 'taskArns[]' --output text)

# Logs
aws logs get-log-events --region us-east-1 --log-group-name /ecs/self-healing-app --log-stream-name ecs/app/{task-id} --query 'events[].message'

# Target Group
aws elbv2 describe-target-health --region us-east-1 --target-group-arn $(aws elbv2 describe-target-groups --region us-east-1 --names self-healing-tg --query 'TargetGroups[0].TargetGroupArn' --output text)

# Service Events
aws ecs describe-services --region us-east-1 --cluster self-healing-cluster-01 --services self-healing-app-service --query 'services[].events[:10]'
```

## Support

Open an issue or email wazaglo87@gmail.com
