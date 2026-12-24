# Build the app and install it through TestFlight

This builds the iPhone app in the cloud and installs it through TestFlight. Your laptop only needs a
browser, because everything runs in GitHub Codespaces, a terminal in your browser that runs on
GitHub's servers.

This route hasn't been run end to end yet. If a step fails, copy the full error.

## What you need

- Your Apple Developer account, with the **Account Holder** or **Admin** role
- Your GitHub account, with this project pushed to it
- About 45 minutes the first time, most of it waiting for the build
- The **TestFlight** app on your iPhone, from the App Store

## Part 1: Create your Expo account (2 minutes)

1. Go to <https://expo.dev/signup> and create a free account.
2. Remember your username and password. You'll use them in Part 3.

## Part 2: Open a Codespace (3 minutes)

1. Open your repo on GitHub: <https://github.com/samieremie/calisthenics-tracker>
2. Click the green **Code** button, then the **Codespaces** tab.
3. Click **Create codespace on main**.
4. Wait for it to finish setting up. This includes installing packages, which takes a few minutes.
5. Find the **Terminal** panel at the bottom. If it's hidden, press `` Ctrl+` ``.

Wait for the `npm ci` output to finish. If you aren't sure it ran, run `npm ci` yourself.

## Part 3: Link the project to Expo (2 minutes)

Run these one at a time:

```bash
npx eas-cli@27.5.0 login --device
npx eas-cli@27.5.0 init
```

- **`login --device`:** follow the link it prints and enter the code or number it shows. Plain
  `login` opens a `localhost` page that can't work in a Codespace.
- **`init`:** answer **Yes** to creating the project. This adds a project ID to `app.json`.

## Part 4: Start the build (5 minutes, then wait)

```bash
npx eas-cli@27.5.0 build --platform ios --profile production --auto-submit
```

Answer the prompts like this:

| Prompt                                                                  | Answer                                      |
| ----------------------------------------------------------------------- | ------------------------------------------- |
| Do you want to log in to your Apple account?                            | **Yes**                                     |
| Apple ID, then password                                                 | Your Apple Developer login                  |
| Two-factor code                                                         | The code shown on your Apple device         |
| Anything starting **Generate a new...** (certificate, profile, API key) | **Yes**                                     |
| Anything starting **Reuse this...**                                     | **Yes**                                     |
| Anything about a bundle identifier                                      | Accept `com.samieremie.calisthenicstracker` |

The tool states the password is only used to authenticate with Apple and is never stored on Expo's
servers.

**If it says the app name is already in use:** App Store names are unique. Choose another name when
asked, or tell me and I'll change it. You can rename the app later.

The build then queues and runs. It can take from 15 minutes to over an hour on the free plan. You
can watch it through the link it prints, and you can close the browser tab once it's started.

## Part 5: Send me the project details

Part 3 added your project ID to `app.json`, and that's expected. **Don't commit it in the Codespace**,
because that would stop my later updates from applying cleanly. Print the values instead:

```bash
grep -E '"owner"|"projectId"' app.json
```

Send me both lines. They aren't secret, and I'll add them to the project in my next update.

## Part 6: Install on your iPhone (10 minutes)

After the build, the app uploads to Apple, and Apple takes around 5-30 minutes to process it.

1. Go to <https://appstoreconnect.apple.com>, then **Apps**, then your app, then **TestFlight**.
2. Under **Internal Testing**, click **+** to create a group, named for example `Me`.
3. Add yourself as a tester, and add the new build to the group.
4. Accept the invitation email on your iPhone. It opens the **TestFlight** app.
5. Tap **Install**.

## Part 7: Run the Setup check

Open the app. On the **Today** tab, check the **Setup check** card:

| Check          | What you should see                                                                   |
| -------------- | ------------------------------------------------------------------------------------- |
| Native modules | `✓ Native modules: 11 of 11 working`                                                  |
| Saved data     | Swipe the app away to fully close it and reopen it. "Database opens recorded" goes up |
| Tab labels     | All five are fully visible at the bottom                                              |
| Dark mode      | Switch your iPhone to dark mode. The app still looks right                            |

Send these results back to finish M0.

## Building later updates

After pushing my update to GitHub, open your Codespace and run:

```bash
git checkout app.json
git pull
npx eas-cli@27.5.0 build --platform ios --profile production --auto-submit
```

Your Apple details are saved after the first time, so it asks for much less. Each TestFlight build
works for 90 days, so upload a new one before then.

**Codespaces:** stop it when you're done, from <https://github.com/codespaces>, so it doesn't use up
your free monthly hours. Expo's free plan also limits builds per month, so changes are best batched.
