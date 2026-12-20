# AGENTS.md — Zenail

Read `HOMELAB_INFRA.md`, `CLAUDE.md`, and `K8S_DEPLOY.md` before changing
deployment behavior.

Zenail is an app repo. Home Lab is the infrastructure repo. Do not debug k8s,
Flux, registry, Nginx Proxy Manager, Talos, or runner issues from this repo
alone.

## Live Deployment

- Namespace: `zenail`
- Frontend NodePort: `30006`
- Backend service: `backend:8000`
- Images:
  - `10.0.0.7:30500/zenail-backend:latest`
  - `10.0.0.7:30500/zenail-frontend:latest`
- Manifest source: `/Users/lirkangel/ProjectsStuff/AppsDeployment/zenail/manifest.yaml`
- Public route: `zenail.mathisterben.org` -> Cloudflare/NPM -> `10.0.0.7:30006`

## Deploy

Push the deploy branch to the GitLab remote:

```bash
git push gitlab main
```

The `.gitlab-ci.yml` in this repo is the deploy definition. It builds backend
and frontend images, pushes them to the Talos registry, runs migrations, and
restarts the k8s deployments.

## Home Lab / k8s Infra Reference

If the issue might involve cluster state, Flux, the registry, ingress, the
GitLab runner, DNS, or host access, read these before guessing:

- `HOMELAB_INFRA.md`
- `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab/APP_PROJECT_HANDOFF.md`
- `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab/AGENTS.md`
- `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab/CLAUDE.md`
- `/Users/lirkangel/ProjectsStuff/AppsDeployment/zenail/manifest.yaml`
- `/Users/lirkangel/ProjectsStuff/AppsDeployment/talos-homelab/`

Useful checks:

```bash
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig get pods -n zenail
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig rollout status deployment/backend -n zenail
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig rollout status deployment/frontend -n zenail
```

## Retired Paths

Do not use the old Zenail webhook or Docker Compose production path as the
normal deploy route. Those are recovery history only.

## Shared context

Infra, deploy, decisions and history: **homelab-context** (MCP `search_context`, or `~/ProjectsStuff/homelab-context`) — it supersedes the infra sections here and any `ClaudeProj/Home Lab/*` or `HOMELAB_INFRA.md` references. End-of-task write rule: its README. Secrets: `sops:homelab#<key>`, never values.
