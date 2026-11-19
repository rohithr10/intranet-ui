# Test results

All tests are integration tests: they drive the real Express app through HTTP with
Supertest, against a real MongoDB database (`MONGODB_URI_TEST`, default
`mongodb://127.0.0.1:27017/intranet_test`). Nothing is mocked — a test that says
an editor cannot publish is making the HTTP request an editor's browser would make
and asserting on the status the server returns.

Run them with:

```sh
cd server
npm test
```

The suite drops and re-seeds the collections in the test database between files,
so point `MONGODB_URI_TEST` at a scratch database, never a real one.

## Summary

```
 Test Files  7 passed (7)
      Tests  100 passed (100)
   Duration  ~3s
```

| Suite | Tests | Covers |
| --- | --- | --- |
| `auth.test.ts` | 15 | Sign-in, session persistence, refresh, logout, revocation, password change |
| `rbac.test.ts` | 17 | Each default role, 401 vs 403, privilege escalation, custom roles |
| `services.test.ts` | 15 | Service CRUD, enable/disable reflected in the portal, option types and validation |
| `content.test.ts` | 11 | Drafts, publishing, scheduling, archiving, revisions, HTML sanitisation |
| `news.test.ts` | 18 | News lifecycle, dynamic tag creation, tag filtering, related articles |
| `security.test.ts` | 18 | CSRF, CORS, security headers, input scrubbing, upload validation |
| `dashboard.test.ts` | 6 | Live statistics, audit entries, people directory |

Alongside these, both TypeScript projects compile clean in strict mode:

```sh
cd server && npm run typecheck     # API — no errors
npx tsc --noEmit                   # frontend — no errors
npm run build                      # both build successfully
```

## Full results

### Authentication — `tests/auth.test.ts`

- ✓ signs in with valid credentials and sets httpOnly session cookies
- ✓ never returns the password hash or token version
- ✓ rejects a wrong password with 401 and the same message as an unknown email
- ✓ records failed sign-in attempts in the audit log
- ✓ rejects a malformed email before touching the database
- ✓ refuses an operator-injection payload instead of matching any user
- ✓ blocks sign-in for a deactivated account
- ✓ keeps the session across requests and returns it from /auth/me
- ✓ issues a new session from the refresh cookie
- ✓ clears the session on logout, after which /auth/me is 401
- ✓ rejects an unauthenticated request to a protected endpoint with 401
- ✓ rejects a tampered token
- ✓ invalidates existing sessions when the token version is bumped
- ✓ lets a user change their own password and refuses a wrong current password
- ✓ rejects a weak new password

### Role-based access control — `tests/rbac.test.ts`

- ✓ gives the super admin every permission and access to every module
- ✓ lets an admin read users but not create or delete them
- ✓ refuses a content manager access to user and role management
- ✓ lets an editor edit news but not create, publish or delete it
- ✓ stops an editor from publishing through the update endpoint as well
- ✓ gives a viewer read-only access
- ✓ answers 401 when unauthenticated and 403 when authenticated but unauthorised

**privilege escalation**

- ✓ stops a user from changing their own role
- ✓ stops a user from changing their own status
- ✓ stops a non-super-admin from granting permissions it does not hold
- ✓ stops a non-super-admin from assigning the super admin role
- ✓ stops a non-super-admin from editing a super admin account
- ✓ refuses to delete the last active super admin
- ✓ rejects an unknown permission key

**custom roles**

- ✓ lets a super admin create a custom role and assign it to a user
- ✓ applies a permission change to existing sessions on the next request
- ✓ refuses to delete a system role or one still in use

### Service management and application options — `tests/services.test.ts`

- ✓ creates a service, derives its key and shows it in the portal
- ✓ rejects a duplicate service key
- ✓ edits a service and the portal reflects the change
- ✓ removes a disabled service from the portal and brings it back when enabled
- ✓ hides an authenticated-only service from anonymous visitors
- ✓ shows a restricted service only to the roles assigned to it
- ✓ never exposes role assignments or config through the public API
- ✓ deletes a service
- ✓ refuses to delete a service that application options point at
- ✓ creates an option and serves it to the portal when public
- ✓ keeps a non-public option out of the anonymous payload
- ✓ changes a value and the portal sees the new one
- ✓ enforces the option type and its validation rules
- ✓ restricts a select option to its listed choices
- ✓ refuses option keys that look like credentials

### Content management — `tests/content.test.ts`

- ✓ saves a draft that is invisible to visitors
- ✓ publishes content and it appears in the portal Documents section
- ✓ groups published documents into folders per country
- ✓ unpublishes content and the portal stops serving it
- ✓ archives content and keeps it out of the portal
- ✓ holds a scheduled item until its time passes
- ✓ updates content and keeps a revision of what was replaced
- ✓ strips dangerous markup from a submitted body
- ✓ rejects content without a folder
- ✓ deletes content
- ✓ lets an authorised admin see drafts that visitors cannot

### News management with dynamic tags — `tests/news.test.ts`

- ✓ creates a draft article that visitors cannot see
- ✓ publishes an article and the portal serves it
- ✓ creates a brand-new tag from inside the news editor and assigns it
- ✓ reuses an existing tag rather than creating a duplicate
- ✓ assigns multiple tags, mixing existing ids with new names
- ✓ stores tags as references, not as a comma-separated string
- ✓ removes a tag from an article without deleting the tag
- ✓ reports how many articles use each tag
- ✓ renames a tag and the change shows on its articles
- ✓ refuses to delete a tag that is in use, and allows it once free
- ✓ filters published news by tag slug for the portal chips
- ✓ returns related news based on shared tags
- ✓ only offers public tags that published news actually uses
- ✓ filters by scope and by search term
- ✓ paginates published news
- ✓ never exposes an author email or draft field through the public API
- ✓ rejects a media reference that does not exist
- ✓ deletes an article

### Security — `tests/security.test.ts`

**CSRF**

- ✓ rejects a cookie-authenticated write without the CSRF header
- ✓ rejects a mismatched CSRF token
- ✓ accepts a write that echoes the CSRF cookie back in the header
- ✓ does not require CSRF for reads

**headers and CORS**

- ✓ sends the expected security headers
- ✓ refuses an origin that is not on the allow-list
- ✓ allows a configured origin with credentials

**input handling**

- ✓ strips operator keys from a request body
- ✓ ignores unknown fields instead of writing them
- ✓ rejects a malformed object id with 422 rather than a 500
- ✓ rejects malformed JSON with 400
- ✓ caps the page size a caller can request

**error handling**

- ✓ answers 404 in the standard shape for an unknown route
- ✓ does not leak a stack trace in production mode

**media uploads**

- ✓ refuses a file type that is not on the allow-list
- ✓ refuses a file whose bytes do not match its declared type
- ✓ accepts a real PNG and stores only metadata in MongoDB
- ✓ requires authentication to upload

### Dashboard, audit log and directory — `tests/dashboard.test.ts`

- ✓ counts real documents rather than returning fixed numbers
- ✓ writes an audit entry for each administrative action
- ✓ serves the people directory to the portal without email addresses
- ✓ searches the directory by the requested field
- ✓ leaves accounts marked hidden out of the directory
- ✓ keeps the health endpoint open and unauthenticated

## What was found while testing

Two defects the tests caught, both fixed:

1. **Blank directory initials.** `listDirectory` relied on a Mongoose schema
   virtual while reading with `.lean()`, which does not run virtuals, so every
   avatar in the portal's people dialog would have rendered empty. Initials are
   now derived in the service.

2. **Operator queries neutralised by `sanitizeFilter`.** Enabling Mongoose's
   global `sanitizeFilter` also rewrote the server's own `$lte` / `$in` / `$or`
   filters into literal comparisons, which broke every public listing. NoSQL
   injection defence now lives in the request-scrubbing middleware and the zod
   schemas, where it only touches caller input.

## Not covered by automated tests

- **Browser UI behaviour.** The admin screens and the portal were exercised by
  hand against the running app (sign in, create an article with a new tag,
  publish it, see it in the portal, toggle a service, change an option) and the
  API calls behind each of those flows are covered above, but there are no
  Playwright or component tests. That is the obvious next addition.
- **Scheduled publication firing over time.** The query that releases a scheduled
  item once its time passes is covered, and so is the refusal of a past date, but
  no test advances the clock to watch one go live on its own.
- **Load and concurrency.** No performance testing was done; the rate limiters
  use an in-process store, which needs replacing with a shared one (Redis) before
  running more than one API instance.
