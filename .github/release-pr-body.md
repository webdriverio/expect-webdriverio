## Release

`expect-webdriverio` {{old}} → **{{new}}** on the npm tag `{{npmTag}}`.

Started by @{{actor}} with `releaseType: {{releaseType}}`, `preRelease: {{preRelease}}`.

## Next steps
- [ ] Review the version and the release notes below.
- [ ] If a `feat`, `fix` or breaking PR merges on `main` before this PR, run Prepare Release again: it updates this PR.
- [ ] Squash merge this PR when the required checks pass.
- [ ] The merge starts NPM Publish. Open its newest run: [NPM Publish runs]({{publishUrl}}).
- [ ] On that run, click **Review deployments**, select `release`, then click **Approve and deploy**. Only a `project-publishers` member can approve. The run waits until someone approves, then until the tests of the merge commit pass.
- [ ] Check npm, the tag `v{{new}}`, and the GitHub release.

If a job fails, open the run and click **Re-run failed jobs**. Each step skips itself when it is already done.

## Release notes preview

{{notes}}
