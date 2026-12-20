# Zenail Home Lab Infrastructure

Last updated: 2026-06-12.

This file is local to the Zenail repo so an agent can understand production
deployment without relying on remembered Home Lab context.

## What Runs In Home Lab

Zenail runs on the Home Lab Talos Kubernetes cluster.

- Public URL: `https://zenail.mathisterben.org`
- Cluster node: Talos `10.0.0.7`
- Namespace: `zenail`
- Frontend NodePort: `30006`
- Backend service: `backend:8000`
- Database: in-cluster Postgres, PVC `zenail-db-data`
- Registry: `10.0.0.7:30500`
- Images:
  - `10.0.0.7:30500/zenail-backend:latest`
  - `10.0.0.7:30500/zenail-frontend:latest`

## Where The Truth Lives

- App source: this repo, `/Users/lirkangel/ProjectsStuff/OwnProjects/zenail`
- App deploy definition: this repo, `.gitlab-ci.yml`
- K8s manifest: `/Users/lirkangel/ProjectsStuff/AppsDeployment/zenail/manifest.yaml`
- Flux/GitOps repo: `/Users/lirkangel/ProjectsStuff/AppsDeployment`
- Shared infra docs: `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab`
- Home Lab app map: `/Users/lirkangel/ProjectsStuff/ClaudeProj/Home Lab/APP_PROJECT_HANDOFF.md`
- Talos config: `/Users/lirkangel/ProjectsStuff/AppsDeployment/talos-homelab/talosconfig`

## Deploy Flow

Normal deploy:

```bash
git push gitlab main
```

Flow:

```text
push to GitLab remote
  -> GitLab runner "homelab" on docker-host
  -> build backend and frontend production images
  -> push images to 10.0.0.7:30500
  -> run migration job
  -> restart backend/frontend deployments in namespace zenail
  -> Flux reconciles the manifest digest
```

`origin` on GitHub is the primary code repo, but GitHub push alone does not
deploy. Push both remotes when releasing source and production:

```bash
git push origin main
git push gitlab main
```

## Runtime Route

```text
browser
  -> Cloudflare
  -> Nginx Proxy Manager on docker-host 10.0.0.11
  -> Talos NodePort 10.0.0.7:30006
  -> frontend pod
  -> /api proxy to backend:8000
  -> Postgres service in namespace zenail
```

## First Debug Commands

Run from a machine with kubeconfig, or on `docker-host` if remote LAN access is
not available.

```bash
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig get pods -n zenail -o wide
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig get deploy,svc,pvc -n zenail
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig logs -n zenail deploy/backend --tail=100
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig logs -n zenail deploy/frontend --tail=100
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig rollout status deployment/backend -n zenail
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig rollout status deployment/frontend -n zenail
```

Health checks:

```bash
curl http://10.0.0.7:30006/
kubectl --kubeconfig ~/.kube/talos-homelab.kubeconfig port-forward -n zenail svc/backend 8000:8000
curl http://127.0.0.1:8000/health
```

## External Infra To Check

- `docker-host` `10.0.0.11`: GitLab runner, Nginx Proxy Manager, Cloudflare
  tunnel, build host.
- Talos `10.0.0.7`: Kubernetes node, local registry, app runtime.
- AppsDeployment repo: Flux manifests and image automation.
- Home Lab repo: host inventory, access paths, router/DNS notes, Proxmox notes.

## Secrets

Secrets are pre-created in the cluster and are not stored in this repo.

- `zenail-secrets`
- Database password/JWT/database URL values live in k8s secrets.

If pods CrashLoop after a fresh namespace restore, check missing secrets before
changing app code.

## Retired Paths

Do not use these as normal deploy paths:

- Old webhook deploy service.
- Host-side Docker Compose production stack.
- Portainer stack as production source of truth.
- Manual `kubectl apply` to override Flux-owned manifests.

Use them only as recovery history after checking the Home Lab docs.
