# Krikbuzz Live — Browser Testing Guide

This guide is for browser-only testing. You do not need to open the code or change files. Run the tests in order. Use the local app at **http://localhost:4031** unless Friday provides a different preview link.

## Before you start

- The browser preview is available, but live account and match actions require the backend and a usable MongoDB connection. If the app says the server cannot be reached, stop and send that message; it is an environment/service blocker, not something to fix in the browser.
- Use a unique email address you control for each test account. Do not send passwords, login tokens, or screenshots showing private personal information.
- For screenshots, capture the whole browser page when possible. If an error appears, include the exact text and the action immediately before it.
- Keep a short note of the test number, time, result, and any screenshot filename.

## 1. Register a new account

1. Open the app and choose **Sign in**, **Account**, or the sign-in button in the page header.
2. Choose **Create an account** / **New here? Create an account**.
3. Enter a display name, a new email address, and a password of at least 10 characters. Click **Create account**.
4. **Expected:** The dialog closes or shows your signed-in account; no password is displayed afterward.
5. **Failure signs:** An unexplained blank page, a server/network error, a validation message for valid inputs, or success followed by appearing signed out after refresh.
6. **Send:** Screenshot of the form/result and exact error text. Hide the email if you prefer; never send your password.

## 2. Log in and log out

1. Sign out if already signed in.
2. Open **Sign in**, enter the account email/password from Test 1, then click **Sign in**.
3. **Expected:** You appear signed in and can access account-only actions such as prediction/chat.
4. Click **Sign out** (usually in the account menu/header). Refresh the page.
5. **Expected:** You remain signed out, and account-only actions ask you to sign in.
6. **Failure signs:** Correct credentials are rejected, UI looks signed in after logout, or protected actions still work while signed out.
7. **Send:** Screenshots before/after logout and exact error wording. Never share your password or browser storage contents.

## 3. View available matches

1. Open the home page or **Matches / Match Centre**.
2. Look for the demo match card and click it if needed.
3. **Expected:** A match status, teams and score appear from the app; the screen may show loading briefly first.
4. **Failure signs:** Endless spinner, empty page without an explanation, browser error page, or an explicit backend/server message.
5. **Send:** Screenshot showing the match area, status text and approximate time.

## 4. Verify live score updates

1. Keep the demo match page open for at least two simulator intervals (the score may take a little time to change).
2. Note the score and over/ball display, wait, and compare again.
3. **Expected:** A score or ball/event advances, and the displayed match state remains consistent (no backward jump or duplicate ball).
4. **Failure signs:** No change for a long period while the match is meant to be running, a score goes backward, the same ball appears twice, or the page freezes.
5. **Send:** Before/after screenshots with timestamps and any visible connection indicator.

## 5. Read commentary

1. Open **Commentary** or scroll to the match commentary feed.
2. Wait for a new ball/event.
3. **Expected:** Commentary appears in event order and corresponds to the visible ball/score. If AI is unavailable, factual match commentary should still appear when provided by the backend.
4. **Failure signs:** Commentary is missing while scores update, repeats, appears out of order, or describes a different event.
5. **Send:** Screenshot showing the score and commentary together; include the event time if visible.

## 6. Submit a prediction

1. Sign in, open **Predictions**, choose an available prediction option, and select one answer.
2. Click **Submit** / **Save prediction** once.
3. **Expected:** A confirmation appears and your selection remains visible after refreshing or reopening the page.
4. **Failure signs:** The submit button does nothing, repeated clicks create multiple entries, you receive a confusing error, or the saved choice disappears after refresh.
5. **Send:** Screenshot of the chosen option and result/error. Do not include account credentials.

## 7. View the leaderboard

1. Open **Leaderboard** from the navigation.
2. Wait for loading to finish.
3. **Expected:** A ranked list or a clear empty state appears, with no invented/fixed online-count claims.
4. **Failure signs:** Endless loading, blank rows, an error, or rankings that change incorrectly after refreshing.
5. **Send:** Screenshot of the full leaderboard/empty state and the approximate time.

## 8. Send and receive chat messages

1. Sign in and open **Fan Chat** for the demo match.
2. Enter a short harmless message and press **Send** once.
3. **Expected:** The app may first show that moderation is pending. Only approved messages should become visible in the shared chat.
4. **Failure signs:** You can send while signed out, the UI claims delivery but the message never resolves, your message appears multiple times, or the page crashes.
5. **Send:** Screenshot of the status/result. Do not send personal information or offensive content as a test.

## 9. Ask the Match

1. Open **Ask the Match**.
2. Enter a short question answerable from the match screen, such as “What is the current score?”
3. Click **Ask** / **Send**.
4. **Expected:** A response is based on the current match, or a clear unavailable message appears if the AI service is not configured.
5. **Failure signs:** Endless spinner, unrelated answer, fabricated score, or an unhandled technical error.
6. **Send:** Screenshot of the question and response/error. Do not include any API keys or secrets.

## 10. Test with two separate browser accounts

1. Open a second browser profile or a private/incognito window. Keep the first window open.
2. Register/sign in as Account A in the first window and Account B in the second window. Use separate email addresses.
3. Open the same demo match in both windows. Send one safe chat message from A; check B. If prediction testing is available, submit a different allowed prediction per account.
4. **Expected:** Both browsers show the same match state; B receives A’s approved chat message without needing a refresh; each account retains its own signed-in identity and prediction.
5. **Failure signs:** A’s action is only visible to A, the other window signs in as the same account unexpectedly, duplicate events appear, or one user can alter another user’s data.
6. **Send:** Two screenshots (one from each window) with account names visible if comfortable; redact email addresses. State which action was sent from which account.

## 11. Disconnect and reconnect the internet

1. Keep the match page open and wait until a score/event is visible.
2. Turn off Wi-Fi briefly or enable airplane mode. Wait about 10–15 seconds. Do not close the browser tab.
3. Turn internet back on and wait up to 30 seconds.
4. **Expected:** The browser reconnects by itself, and the latest score/events appear without a manual page refresh.
5. **Failure signs:** A permanent disconnected state, spinner that never clears, or needing to close/reopen the app to recover.
6. **Send:** Screenshots before disconnection, while disconnected (if an indicator appears), and after reconnecting, with approximate timestamps.

## 12. Verify missed-event recovery

1. Note the last visible sequence/ball/event in the match page if the UI shows it. If no sequence number is visible, note the score and over/ball.
2. Disconnect internet for 20–30 seconds while the simulator is running; reconnect and wait up to 30 seconds.
3. Compare the event/commentary feed with the score. Check that events missed during the outage arrive in order and only once.
4. **Expected:** The current score is up to date; catch-up events appear in order without duplicate balls. If the simulator did not advance during the outage, repeat while it is active.
5. **Failure signs:** A permanent sequence gap, score updated but missing intermediate event(s), repeated ball/commentary, or the UI is stuck behind the current score.
6. **Send:** Before/after screenshots, the time internet was disconnected/reconnected, visible over/ball and score. If your browser itself shows a network error, capture that too.

## When reporting a failure

Please send the **test number**, **what you clicked**, **what you expected**, **what happened**, the **approximate time**, and relevant screenshots. You may use the browser’s visible error message; do not open developer tools or inspect code unless Friday specifically asks. Never send passwords, JWT tokens, MongoDB connection strings, or AI keys.
