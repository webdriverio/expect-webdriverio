---
name: release-expect-webdriverio
description: >-
  Release expect-webdriverio to npm with "Prepare Release", the version PR and
  "NPM Publish". Use when picking a release type, preparing, approving or
  checking a release, or a pre-release on `next`.
metadata:
  internal: true
---

# Release expect-webdriverio

"Prepare Release"
([prepare-release.yml](../../../.github/workflows/prepare-release.yml)) bumps
`package.json` and opens a version PR. Its merge starts "NPM Publish"
([release.yml](../../../.github/workflows/release.yml)), which waits for a
`release` approval, then publishes with npm trusted publishing (OIDC), tags
`v<version>` on the merge commit, and creates the GitHub release. A publish from a laptop has no provenance: release
through the workflows only.

## 1. Pick the release type

| The change | Type |
|---|---|
| Can break a user's test or types (see [Migrations.md](../../../docs/Migrations.md)) | `major` |
| Adds a matcher, an option or an export | `minor` |
| Fixes behavior | `patch` |

`preRelease: yes` gives `X.Y.Z-alpha.N` on the npm tag `next`: from a stable
version, the release type picks `X.Y.Z`; from an alpha, the alpha number goes
up. From `X.0.0-alpha.N`, `preRelease: no` gives `X.0.0` with any type.

## 2. Check before the run

- `main` is green on the push runs (Node 22, 24 and 26, and the e2e tests).
- The `package.json` version has its `v<version>` tag. "Prepare Release"
  stops if not: approve or re-run the waiting "NPM Publish" run first.

## 3. Prepare, review, merge

1. Run "Prepare Release" on `main` with the release type. It waits for a
   `release` approval, the same as NPM Publish: click **Review deployments**
   on the run. A release needs 2 approvals.
2. In the version PR, read the version and the release notes preview. To
   stop, close the PR and delete its branch: nothing is published.
3. If a `feat`, `fix` or breaking PR merges on `main` before the version PR,
   run "Prepare Release" again: it bumps from the current `main` and updates
   the open version PR.
4. Squash merge it when the required checks pass.

## 4. Approve, then check

1. In the newest "NPM Publish" run, read the warning "Merged after the
   version PR", if there is one. Then click **Review deployments**, select
   `release`, and approve. Only a `project-publishers` member can approve.
   If the version is wrong, reject: nothing is published. Then open a PR that
   sets the correct version in `package.json`; its merge releases it.
2. If a job fails, click **Re-run failed jobs**: each step skips itself when
   it is already done.

Then check:

- `npm view expect-webdriverio@<version> version dist-tags`, and the npm page
  shows provenance. npm can show a new version only about 2 minutes after the
  publish.
- `git fetch --tags && git rev-parse v<version>^{commit}` is the merge commit
  of the version PR.
- The GitHub release exists. A `feat!` commit puts a "BREAKING CHANGES"
  section in it: edit the text so that a user can act on it.

## v7 releases

v7.x releases come from the `v7` branch, with the workflow of that branch.
