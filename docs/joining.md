# How a team joins

A new team gets a repo that works on the first day, and adds pages and fields from there. Joining is
mostly self-service. These are the steps, and the two that are not.

## 1. Make the repo (self-service)

```
npm create garage-domain@latest parts            # a Node subgraph and service
npm create garage-domain@latest parts -- --spring  # a Java service that is itself the subgraph
```

You get `domain-parts/` with one module, one screen (`parts.home`), a schema, a service with tests, a
Dockerfile, a `deploy/compose.yml`, a CI file and an `AGENTS.md` that says how to work in it. The name is
filled in everywhere, and the ports are the next free ones next to the other domain repos.

```
cd domain-parts
npm install
npm run check        # types, the screen, the module file, who imports whom
npm test             # the service, and its contract
```

## 2. Run it with everything else (self-service)

Put the folder next to the other repos, then, from `stack`:

```
node scripts/stack.mjs build domain-parts
node scripts/stack.mjs up
```

Nothing in any other repo changes. The stack finds `deploy/compose.yml`, and the `parts-publish` job sends:

- the schema to the **subgraph registry**, which checks that it joins the graph, only adds, and breaks no screen that can still be shown;
- the module file, the components list and the screens to the **screen service**.

From then on `node scripts/stack.mjs refresh domain-parts` rebuilds and replaces just this team's containers.

## 3. What a team cannot do alone

| Step | Who | Why | How |
|---|---|---|---|
| Say what people may do in the team's area (`parts:read`) | Identity | A real identity provider decides this. Locally the stack passes `deploy/permissions.json` to the stand-in, so it needs no one | In production: ask the identity team to add the permission to a role |
| Turn the module on in an app (web, phone) | Platform | An app profile lists the modules the app has. A team cannot put itself in an app | The platform team adds the module in the Studio's **Profiles** page. No deploy |
| Draw something the apps do not have yet (a custom component) | Team + app owners | The component is code that runs in the app | The team publishes `@garage-teams/<team>` (see below); the app owner adds the dependency |

A team whose pages use only the platform's own components (headings, tables, forms, pagers…) touches
no app repo at all. That is the usual case.

## 4. Custom components

Put them in `components/web/*.tsx` and `components/native/*.tsx`, describe them in `components/components.json`,
and publish them as an npm package:

```
npm run components:index    # writes components/web/index.ts and native/index.ts
npm run components:publish  # publishes @garage-teams/<team>
```

`web`, `mobile` and the Studio list `@garage-teams/<team>` as a dependency. `garage-team-components` (run before
each build) finds every installed team package and registers its components by name. The names must be
declared in `components.json`, which the screen service checks: a team cannot replace a core component, and
a screen that uses a component an older app does not have shows the component's fallback.

A team component arrives with an app build, not with a renderer version, so the renderer version alone can't
say whether an app has it. `garage-team-components` therefore also writes `src/team/types.ts`, the list of team
component types the app was built with, and the app sends it as `ctx.teamComponents` with every screen
request. The screen service sends the fallback for any team component missing from that list. A team component
it does send carries a fallback made of core components, so if the app lacks it after all, the app's renderer
draws that instead of nothing. An app that sends no list is judged by its renderer version only, as before.

## 5. Day-two changes

- **A new field**: add it to `graph/schema.graphql`, run `npx garage check --remote` (against a running graph), publish. The registry refuses a change that removes a field (mark it `@deprecated` first) or that breaks a live screen version, and names the screen.
- **A new page**: `npm run page:new -- parts.history --kind list --field items --columns name`, then `npm run check` and publish.
- **A team leaves a subgraph down**: the gateway answers the page with the fields of the other teams and an error for that team's fields. One team's outage does not take the page down.

## 6. Environments: release, promote, roll back

A team's screens reach people in steps, and no step rebuilds anything.

1. **Merge.** A merge to `main` runs `release.yml`, which runs `garage publish --env dev`. The screens are
   checked against dev's graph and made live there, and each version records the repository, commit and pull
   request it came from.
2. **Promote.** `promote.yml` (started by hand from the Actions tab) runs `garage promote --from dev --to staging`,
   then `--from staging --to prod`. It copies the live screens with their hashes: what was tested is what goes
   on, and the target refuses a file whose hash is not the one it was told to expect. `--percent 10` sends it to
   a tenth of people first. The GitHub environment named after the target holds the approval: put the team's
   reviewers on `staging` and `prod` there.
3. **Roll back.** `garage rollback vehicles.detail --env prod` moves the live pointer to the version before, in
   seconds. A retired version cannot be rolled back to.

`garage diff --from dev --to prod` shows what differs. Production takes releases, promotions and rollbacks only:
a screen cannot be created or saved there by hand, and Studio does not write to it.

The addresses of the environments are in `garage.config.json` under `environments` (these are the local ones);
in CI they come from the variables `GARAGE_ENV_DEV_URL`, `GARAGE_ENV_STAGING_URL` and `GARAGE_ENV_PROD_URL`
(and `GARAGE_ENV_<NAME>_IDENTITY_URL` where an environment signs in elsewhere).

To try it on this computer: `node scripts/stack.mjs up --envs` starts a staging and a production screen
service (ports 5411 and 5412, their own tables), then, from a domain repo,
`npx garage promote --from dev --to staging --dry-run`. `tests/environments.test.mjs` does the whole round.

## A different language for the backend

`--spring` makes the service a Spring Boot application that answers the gateway's GraphQL directly: no Express layer, one container, one fewer hop. See [A Spring Boot subgraph](spring-subgraph.md).
