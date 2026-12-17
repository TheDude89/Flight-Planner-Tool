# Send feedback: setup

Crew notes from the planner's **Send feedback** button become issues in the private repository `flight-planner-feedback`, labelled `feedback` plus the kind of note (Something's wrong, Confusing, Idea, Field result). Each issue carries the note, the sender's name if given, and (unless they untick it) what was on the screen: planner version, tab, Pre-flight place/ground/verdict, field inputs, settings and conditions check.

```
Planner (crew phone/PC) --POST--> Google Apps Script relay (relay.gs) --GitHub API--> flight-planner-feedback issues
```

The relay exists so the GitHub key never ships inside the planner. Notes written without signal wait on the device and send on their own once it's back (the button shows a count while any are waiting). The Claude artifact link can't reach outside services, so there the button offers **Copy note** instead.

## One-time setup (about 10 minutes)

1. **Repository**: the private repo `flight-planner-feedback` (no files needed). GitHub creates the labels the first time they're used.
2. **GitHub token**: GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token. Repository access: *Only select repositories* → `flight-planner-feedback`. Permissions: **Issues: Read and write**, nothing else. Pick an expiry and set a reminder to renew it.
3. **Apps Script**: script.google.com → New project, name it "Flight Planner feedback". Replace `Code.gs` with the contents of `feedback/relay.gs`.
4. **Script Properties** (Project Settings, gear icon → Script Properties):
   - `GITHUB_TOKEN` = the token from step 2
   - `REPO` = `TheDude89/flight-planner-feedback`
   - `APP_KEY` = any random string, e.g. `npa-fb-7Kq2`
5. **Deploy**: Deploy → New deployment → type **Web app**. Execute as: **Me**. Who has access: **Anyone**. Authorise when asked. Copy the web app URL (ends in `/exec`).
6. **Connect the planner**: send Claude the URL and the APP_KEY; it sets `const FEEDBACK={url:'…',key:'…'}` in `src/flight-planner.html`. It goes live with the next rollout (only on Colten's go).

Check: open the URL in a browser. It should show `{"ok":true,"service":"flight-planner-feedback"}`.

## Limits and safety

- `APP_KEY` only keeps random bots out; anyone with the planner can read it. Worst case is junk issues, capped at 30 notes an hour. To rotate it, change the property and the planner.
- The token can only touch issues in the feedback repo.
- Notes are capped at 5,000 characters. Retries of the same note are recognised and filed once.
- `@names` and `#numbers` in notes are neutralised so they don't ping people or link other issues.
- After editing `relay.gs`, use Deploy → Manage deployments → edit (pencil) → Version: New version, so the URL stays the same.
