# Self-Healing Web App on AWS ECS Fargate

A self-healing, auto-scaling web application deployed on AWS ECS Fargate with a fully automated CI/CD pipeline via GitHub Actions.

## Architecture

```
                         ┌──────────────┐
                         │   GitHub     │
                         │  Actions     │
                         │  (CI/CD)     │
                         └──────┬───────┘
                                │ push image
                                ▼
┌─────┐      ┌──────────┐      ┌────────┐      ┌───────────┐      ┌──────┐
│User │─────▶│  ALB     │─────▶│  ECS   │─────▶│  Fargate  │─────▶│ App  │
│     │      │:80       │      │Service │      │  Tasks    │      │:3000 │
└─────┘      └──────────┘      └────────┘      └───────────┘      └──────┘
                                    │                  │
                                    ▼                  ▼
                              ┌──────────┐      ┌───────────┐
                              │CloudWatch│      │   ECR     │
                              │Dashboard │      │Container  │
                              │+ Alarms  │      │ Registry  │
                              └──────────┘      └───────────┘
```

## Tech Stack

| Component          | Technology                          |
|--------------------|-------------------------------------|
| App                | Node.js + Express + HTML/CSS        |
| Container          | Docker, stored in Amazon ECR        |
| Orchestration      | AWS ECS Fargate (serverless)        |
| Load Balancing     | Application Load Balancer           |
| CI/CD              | GitHub Actions                      |
| Monitoring         | Amazon CloudWatch + SNS Alerts      |
| Networking         | VPC with public/private subnets     |

## Prerequisites

- AWS account with administrative access
- GitHub account
- Docker installed locally (for testing)
- Node.js 18+ (for local testing)

## Quick Start

### 1. Clone and Run Locally

```bash
git clone https://github.com/wazaglo/self-healing-app.git
cd self-healing-app
npm install
npm start
```

Open http://localhost:3000

### 2. Deploy (Automated)

Push to `main` — GitHub Actions builds, pushes to ECR, and deploys to ECS automatically.

```bash
git add .
git commit -m "your change"
git push origin main
```

### 3. Access the App

```
http://self-healing-alb-1439973358.us-east-1.elb.amazonaws.com
```

## Features

### Zero-Downtime Deployments
ECS performs rolling updates — the ALB keeps serving traffic to healthy tasks while new ones spin up.

### Auto-Scaling
CloudWatch alarms monitor CPU. When sustained above 70%, ECS adds tasks (up to 4). When below 30%, it scales back down to 1.

### Self-Healing
If a task crashes or becomes unhealthy, ECS automatically replaces it within seconds.

### Monitoring Dashboard
Pre-built CloudWatch dashboard with CPU, memory, request count, and 5xx error graphs.

### Email Alerts
SNS sends email when CPU spikes or error rates rise.

## Testing the System

### Test 1: App is Reachable
```bash
curl http://self-healing-alb-1439973358.us-east-1.elb.amazonaws.com/
```

### Test 2: Self-Healing
1. Go to **ECS → Tasks** — note running tasks
2. **Stop** one task
3. Watch ECS automatically replace it within 60 seconds

### Test 3: Auto-Scaling
```bash
# Run a load test
while true; do curl -s http://self-healing-alb-1439973358.us-east-1.elb.amazonaws.com/ > /dev/null; done
```
Watch CPU spike in CloudWatch and ECS add more tasks.

### Test 4: CI/CD Pipeline
1. Edit `app.js` or `public/index.html`
2. Commit and push to `main`
3. Go to **GitHub → Actions** — watch build and deploy
4. Refresh the app to see changes

### Test 5: Error Alert
```bash
curl http://self-healing-alb-1439973358.us-east-1.elb.amazonaws.com/error
```
Check your email for the alarm notification.

## Files

| File | Description |
|------|-------------|
| `app.js` | Express server with routes |
| `public/index.html` | Frontend web page |
| `Dockerfile` | Container definition |
| `package.json` | Node.js dependencies |
| `.github/workflows/deploy.yml` | CI/CD pipeline |

## CI/CD Pipeline

The workflow `.github/workflows/deploy.yml` runs on every push to `main`:

1. **Test** — Runs `npm test`
2. **Build** — Builds Docker image
3. **Push** — Pushes to ECR with `$sha` and `latest` tags
4. **Deploy** — Force-deploys ECS service with new image

### Authentication (OIDC)

AWS authentication uses **OpenID Connect (OIDC)** — no long-lived access keys. GitHub Actions requests a short-lived token from AWS via the `github-actions-oidc` IAM role. The role's trust policy locks access to only this repo (`wazaglo/self-healing-app`), and each workflow run gets temporary credentials that expire automatically.

To replicate:
1. Create an OIDC provider in IAM for `token.actions.githubusercontent.com`
2. Create an IAM role with `AmazonEC2ContainerRegistryFullAccess` and `AmazonECS_FullAccess`
3. Add a trust policy restricted to your repo (`repo:owner/name:*`)
4. In the workflow, use `aws-actions/configure-aws-credentials@v5` with `role-to-assume`
5. Add `permissions: id-token: write` to the workflow

## License

MIT — see `LICENSE`
