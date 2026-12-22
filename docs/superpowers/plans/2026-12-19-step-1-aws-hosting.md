# Step 1: AWS hosting

> Outline. Status: ON HOLD. Branch: `step/1-aws-hosting`. Expand into a full task-by-task plan (superpowers:writing-plans) when the step starts.

**Spec:** the SaaS plan (not in this repository). **Depends on:** nothing

**Goal:** Run the app for real users on AWS within the under-$50/month budget.

## Tasks

1. **Infrastructure as code (CDK, TypeScript):** one EC2 instance (x86, 2 vCPU / 4–8 GB, e.g. t3.large or a cheaper burstable size after measuring), Elastic IP, security group (80/443 only; SSH via SSM Session Manager, no port 22), an S3 bucket for media (private, lifecycle rule for `work/` files), an IAM role with only that bucket and SES send.
2. **Run the existing Docker Compose** on the instance: web, worker, Postgres 16 with data on its own EBS volume. Caddy in front for HTTPS (Let's Encrypt).
3. **Backups:** nightly `pg_dump` to S3 (30-day retention), EBS snapshots weekly; a tested restore runbook.
4. **Deploys:** the existing GHCR image; a pull-and-restart on the instance like the old Mac's auto-update, triggered by the GitHub Actions build.
5. **Monitoring:** CloudWatch agent (CPU, memory, disk), an uptime check on `/api/health`, alerts to email; a billing alarm at $40.
6. **Domain and DNS** (Route 53) once the product name is chosen.
7. **Old Mac** stays as a spare/extra render worker (needs the database reachable from it: WireGuard or Tailscale, decide then).

**Done when:** the app runs at its domain over HTTPS, renders to S3, survives an instance reboot, and a backup restore has been tested.
