# What was checked, and what was not

Checked on one Windows computer with Docker Desktop, on 18 December 2026. The stack was started with its data deleted first; the tests were run on it, the failures below were fixed, and the full API and browser suites were run again on the final state.

## Passed

| Where | What | Result |
|---|---|---|
| `sdk` | build, unit tests, "every package is ready to publish" | 90 tests: sample 3, tokens 2, kit 13, schema 20, cli 11, renderer 6, registry 30, scaffolder 5 |
| `graph` | build and tests | 30 tests: gateway 12, subgraph registry 16, identity 2 |
| `screens` | build and tests; the Studio builds inside the image | 15 tests: screen service 12, Studio 3 |
| `domain-vehicles` | Java build and tests (run inside the image build) | 28 tests: rules 17, graph over HTTP 8, federation 3 |
| `domain-upkeep` | service tests against its own DynamoDB | 13 tests |
| `domain-parts` | made by the scaffolder; check and tests | 4 tests, and the scaffolded repo is what the stack ran |
| Scaffolder, Spring flavour | scaffolded into a scratch folder and built in Docker (the tests run in the build) | passed |
| `web`, `mobile` | `tsc`, `next build` and `expo export`, inside the image builds | passed |
| `stack` API tests | 59 tests through the real gateway: 30 (the original platform suite), 13 (gateway: limits, token handling, one subgraph down, a subgraph back at another address…), 16 (the new architecture) | all passed |
| `stack` browser tests | 24 in Edge: pages, flows, accessibility (axe, WCAG 2.2 AA), a phone-sized page, the phone app in a browser, and the page of the team that joined later | all passed |

The 16 architecture tests are the ones that exist because of the split:

- the registry composes the graph and the gateway and screen service read the same one;
- a check writes nothing; a schema that does not join, removes a field, uses `@override` or touches another team's part is refused;
- a schema that would break a screen that can still be shown is refused, and the screen's version is named; once nothing shows it, it is accepted;
- the screen service answers the registry's question only for the platform team;
- the Spring service answers `_service` and `_entities`, takes only its own token (a person's token and another subgraph's are 401), takes the business from the token, and answers a missing permission with a code;
- a team made by the scaffolder is in the graph, shows each business its own items, and cannot touch another team's subgraph or screens.

## Found and fixed on the way

- `npm ci` read the registry address recorded in the lock file (`localhost`), which does not exist inside a build. The images set `registry=` and `replace-registry-host=always`.
- The registry's uplink was marked offline after two network failures and then refused every package for five minutes. It now tolerates failures (`max_fails`).
- The screen service read a cached copy of the graph for three seconds, so a screen that used a field published a moment before was refused. It now asks for the graph's version on every use.
- A test left a screen's newest version pointing at a field it had removed, and the Studio opens the newest. The test now puts the real screen back as the newest version.
- The disk filled while building (the Docker disk file grows and is not compacted without administrator rights), the engine stopped, and Windows wrote about 10 GB of crash dumps. Cleaned: build cache, npm and pnpm caches, the installed packages of the new repos. The dumps were left (see below).

## Not done, or not checked

- **Nothing was deployed**: not to Vercel, not to a cloud. `web/docs/vercel.md` is a plan; the build was checked.
- **Not tried on a Mac** or in Linux CI. The CI files parse as YAML and follow the commands used here; none has run.
- **No remote**: every folder is a git repository with no remote. Pushing, and the repository names the whole-product workflow expects (`garage-<folder>`), are to be decided.
- **The phone app was checked in a browser only**, not in a simulator or on a device.
- **Watch mode** (edit a file, see it in the running stack) was not rebuilt. `stack.mjs refresh <repo>` rebuilds one repo's image and replaces its containers.
- **Vehicles' Spring federation is hand-written** and covers `@key` entities; see `spring-subgraph.md` for what it does not cover.
- **The first build takes several minutes** and needs the network: Maven and npm packages are downloaded. The npm registry caches what it fetches.
- **Two things a team cannot do alone** are real steps, not hidden ones: permissions (identity) and turning a module on in an app (platform). See `joining.md`.
- **The Docker disk file was not compacted** (needs an administrator window). It stays large until it is. The WSL crash dumps in `%LOCALAPPDATA%\Temp\wsl-crashes` (about 10 GB, from the full-disk stop) were not deleted: the automated cleanup was refused, and they may be wanted for diagnosis. They can be deleted by hand.
- **The original Garage repos were not changed.** `garage-platform`, `garage-vehicles` and `garage-upkeep` keep working as before (their installed packages were deleted to free space: `pnpm install` / `npm install` brings them back), and their Docker data was removed with the stack that used it.
