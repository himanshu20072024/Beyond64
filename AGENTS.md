# Beyond64 working agreement

## Scope and delivery

Use this workflow for every completed feature or fix unless the user gives different instructions. Respect requests for inspection, planning or local-only work.

- Start at the repository root. Check the branch, remotes, staged and unstaged diffs, and all untracked paths. Read each pending file and preserve work already in progress.
- Include **all reviewed, legitimate project changes**, even those outside the latest feature. Split independent changes into meaningful commits. Never discard, stash, overwrite or ignore source changes to make the working tree look clean.
- Check for merge conflicts, regressions, secrets and generated files. Never commit real environment files, credentials, private keys, dependency directories, databases, temporary files, build output, copied engine binaries or test reports. Keep example settings free of secrets. Use explicit paths when staging. Review the full staged diff and run `git diff --cached --check`.
- Update relevant documentation and regression tests. Fix genuine failures and rerun affected checks before release.

## Verification

Use the Node version in `.node-version` and dependencies from both lockfiles. Run from the repository root with `npm.cmd` on Windows or `npm` elsewhere. Keep tests isolated from Atlas and production credentials. Use the temporary test database, distinct ephemeral signing secrets and the local test servers. See [README](README.md#verification) for browser and database prerequisites.

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run smoke
npm.cmd --prefix frontend run e2e
npm.cmd --prefix frontend run test:providers -- --output=provider-results
```

The browser suites share ports, so run them sequentially. The provider suite uses public Chess.com and Lichess game data. Verify desktop and mobile behavior for UI changes. Check that the committed tree matches what was tested.

## GitHub and deployment

- Confirm that `origin` points to [himanshu20072024/Beyond64](https://github.com/himanshu20072024/Beyond64). Check remote changes before pushing. Use a normal push to `origin/main`. Never force-push.
- Verify the remote branch hash directly, compare it with local `HEAD` and `origin/main`, then check `git status --short --branch` including untracked files. Investigate any remaining files and explain exclusions.
- Let the existing Render service deploy automatically. Preserve the service, database, signing keys and deployment settings. Do not create a second service. Check [health](https://beyond64.onrender.com/api/v1/health), compare the deployed revision or assets with the tested commit, and exercise the changed behavior on the [live site](https://beyond64.onrender.com). Use non-destructive checks.
- Report changes, commit hashes, tests, build, working tree and deployment results. Clearly distinguish verified results from failures, skipped checks or unavailable services. Never claim deployment based solely on a push.
