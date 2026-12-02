# Deploy

Day to day there is nothing to do: merge to `main`, CI builds `sha-<short>` and pins
it in `charts/vault/values.yaml`, Argo CD syncs that commit. This file covers the
one-time bootstrap and rollback.

Every deploy is a short outage. The rollout is `Recreate`, because SQLite has one
writer and the volume is `ReadWriteOnce` (ADR-0004).

## Bootstrap — once, by hand

Performed 2026-12-01 by hand; the first deploy was `sha-a6484db`, read back off
`/health`. The output of the individual steps was not recorded here.

Order matters: CI must pin a real image tag **before** the Application is applied, or
the first sync pulls `sha-0000000` and sits in `ImagePullBackOff`.

1. **Docker Hub token for CI.** `DOCKERHUB_TOKEN` already exists on the repository,
   carried over from when it was `vault-frontend`. It must be able to push
   `nandanjp/vault`, a different image from the one it was made for. If the build
   fails at the push, replace it:

   ```sh
   gh secret set DOCKERHUB_TOKEN --repo nandanjp/vault
   ```

2. **The data directory on the node.** The volume is a `local` PersistentVolume, and
   Kubernetes does not create its path. The old MinIO data, if any is left in
   `/mnt/drive1`, is not touched by this and is not used.

   ```sh
   ssh homelab "sudo mkdir -p /mnt/drive1/vault && df -h /mnt/drive1"
   ```

   No `chown` is needed: the pod's `fsGroup` takes ownership on first mount. If the pod
   crash-loops with `EACCES` on `/data`, that assumption was wrong — the server checks
   the volume is writable at boot precisely so this shows up here and not at the first
   upload.

3. **Merge the step 2 PR and wait for the pin.** The `Docker` workflow pushes the
   first image and commits `deploy: pin vault to sha-…`.

   ```sh
   git pull && grep '  tag:' charts/vault/values.yaml
   ```

4. **Register with Argo CD.** This is the only cluster object this repo applies. The
   repository is public, so Argo CD reads it over HTTPS with no deploy key.
   `CreateNamespace=true` is set, so the sync creates the `vault` namespace.

   ```sh
   kubectl apply -f argocd/application.yaml
   kubectl -n argocd get application vault
   kubectl -n vault get pv,pvc,pods
   ```

   Argo CD is shared with the other homelab apps and not installed from here. Never apply an `argocd-cm` or
   `argocd-cmd-params-cm` from here.

5. **Webhook**, so a push syncs at once instead of on the poll interval. In the
   repository's settings add `https://argocd.nandan-hl.dev/api/webhook`, content type
   `application/json`, push events only. The secret is `webhook.github.secret` in
   `argocd-secret`, which is shared with every repository on this Argo CD: read the
   existing value, do not overwrite it.

6. **Owner sign-in** (from roadmap step 4). Two keys in one secret, created out of
   band. The password is typed into the hashing script and never leaves the machine;
   only its scrypt hash goes to the cluster.

   `homelab` has `kubectl` but no Node, and the dev machine has Node but no
   kubeconfig, so the hash is made here and only the hash crosses over. It contains
   nothing but letters, digits, `-`, `_` and `:`, so single quotes hold it safely. The
   session secret is generated on the node.

   ```sh
   HASH="$(npm run -s hash-password)"

   ssh homelab "kubectl -n vault create secret generic vault \
     --from-literal=owner-password-hash='$HASH' \
     --from-literal=session-secret=\"\$(openssl rand -base64 48)\" \
     && kubectl -n vault rollout restart deploy/vault"
   ```

   The restart is required: env-injected secrets are read once at process start.
   Until the secret exists the pod runs normally with sign-in disabled, and
   `/api/auth/me` reports `"loginEnabled": false`.

   To change the password or sign out everywhere later, `patch` one key — `create`
   fails on an existing secret — and restart again:

   ```sh
   HASH="$(npm run -s hash-password)"
   ssh homelab "kubectl -n vault patch secret vault \
     -p '{\"stringData\":{\"owner-password-hash\":\"$HASH\"}}' \
     && kubectl -n vault rollout restart deploy/vault"
   ```

   Signing out everywhere is the same with `session-secret` and a fresh
   `openssl rand -base64 48`.

7. **Acceptance.** `/health` reports the pinned tag:

   ```sh
   curl -s https://vault.nandan-hl.dev/health
   ```

   Then push a commit to `main` that touches no chart or docs path and watch that
   value change with no manual step. Observed 2026-12-01: merging step 3 moved it
   from `sha-a6484db` to `sha-2f135c5` with nothing done by hand.

## Rollback

Revert the `deploy: pin` commit on `main`. It touches only the chart, so no image is
rebuilt and Argo CD syncs the previous tag. The image for every earlier pin is still
on Docker Hub.

## Data

Everything lives in `/mnt/drive1/vault` on `homelab`, mounted at `/data`.

The PersistentVolume is `Retain` and both it and the claim are annotated
`Prune=false`, so deleting the Application leaves the data in place. It also leaves
the volume `Released`, and a `Released` volume does not rebind. To reuse it:

```sh
kubectl patch pv vault-data --type json -p '[{"op":"remove","path":"/spec/claimRef"}]'
```

There is no backup, by decision (2026-12-02). Everything in `/mnt/drive1/vault` exists
once. If that changes, the database must be copied with `VACUUM INTO` or SQLite's
backup API, not `cp`, because it is a live WAL database (ADR-0004).
