# Step 4: Instagram connection for all users

The code is written, type-checked, and the production build passes. There are
four things to do, in this order. Do not skip ahead, and do one step at a time.

---

## Part A. Make a Meta app (about 10 minutes)

You need two values from Meta. You will paste them into Vercel later, not here.

1. Go to **https://developers.facebook.com/apps**
2. Click the green **Create app** button, top right.
3. **App name**: type `Content Studio`. **App contact email**: your email.
   Click **Next**.
4. On "What do you want to do?" pick **Other**. Click **Next**.
5. On "Select an app type" pick **Business**. Click **Next**, then
   **Create app**. It will ask for your password.
6. You are now on the app dashboard. In the left sidebar find
   **App settings -> Basic**. Scroll down and fill in:
   - **Privacy Policy URL**:
     `https://content-studio-sigma-seven.vercel.app/privacy`
   - **Terms of Service URL**:
     `https://content-studio-sigma-seven.vercel.app/terms`
   - **User data deletion**: click the dropdown, choose
     **Data deletion instructions URL**, and paste
     `https://content-studio-sigma-seven.vercel.app/data-deletion`
   - **Category**: Business and Pages
   Click **Save changes** at the bottom.

7. Now add the Instagram product. In the left sidebar, scroll to the bottom and
   click the **+** next to **Products**. Find **Instagram** and click
   **Set up**.
8. In the left sidebar you now have **Instagram -> API setup with Instagram
   login**. Click it.
9. Look for section **3. Set up Instagram business login**. Click
   **Business login settings**.
10. In **OAuth redirect URIs**, click **Add** and paste exactly this, then save:

    ```
    https://content-studio-sigma-seven.vercel.app/api/instagram/callback
    ```

11. On the same screen there are two more fields. Fill both in:
    - **Deauthorize callback URL**:
      `https://content-studio-sigma-seven.vercel.app/api/instagram/deauthorize`
    - **Data deletion request URL**:
      `https://content-studio-sigma-seven.vercel.app/api/instagram/data-deletion`

    Click **Save changes**.

12. Go back to **Instagram -> API setup with Instagram login**, section
    **3**. You will see **Instagram app ID** and **Instagram app secret**.
    Leave this tab open. You need both in Part C.

> **Do not paste either of these to me in chat.** The secret is a password.
> It goes straight into Vercel and nowhere else.

---

## Part B. Run the database migration (2 minutes)

1. Go to **https://supabase.com/dashboard** and open your project
   (**claude insta**).
2. Left sidebar: click **SQL Editor**.
3. Click **New query**.
4. Open the file `0013_instagram_oauth.sql` from this folder, select all of it,
   copy it, and paste it into the editor.
5. Click **Run** (bottom right).

You should see `Success. No rows returned`. That is correct. Running it twice is
harmless, so if you are unsure whether it ran, just run it again.

---

## Part C. Add three environment variables to Vercel (5 minutes)

1. Go to **https://vercel.com/dashboard** and click your **content-studio**
   project.
2. Click **Settings** (top tabs), then **Environment Variables** in the left
   sidebar.
3. Add these three, one at a time. For each one: type the name in **Key**,
   paste the value in **Value**, leave all three environment checkboxes ticked,
   and click **Save**.

   | Key | Value |
   |---|---|
   | `INSTAGRAM_APP_ID` | the **Instagram app ID** from Part A step 12 |
   | `INSTAGRAM_APP_SECRET` | the **Instagram app secret** from Part A step 12 |
   | `APP_URL` | `https://content-studio-sigma-seven.vercel.app` |

4. While you are on this screen, check one existing variable:
   **`APP_TIMEZONE`** should be `America/Phoenix`. If it says
   `America/Los_Angeles`, click the three dots next to it, **Edit**, change it,
   and save. Arizona does not do daylight saving, so this starts giving wrong
   post dates in November if it is left wrong.

---

## Part D. Get the code onto GitHub

I could not push this branch myself: the git proxy blocked it because this
repository is not in this session's authorized sources. Two options.

### Option 1 (better, one-time setup, then I can push for you)

Add `Powersuggs/content-studio` to this session's sources, and I will push the
branch and hand you the merge link directly, the way you asked. Tell me once
you have done it and I will push.

### Option 2 (do it yourself now)

Open a terminal in your project folder and run these, one line at a time:

```
git checkout main
git pull
git checkout -b instagram-oauth
git am instagram-oauth.patch
git push -u origin instagram-oauth
```

Replace `instagram-oauth.patch` with the full path to the patch file in this
folder if the terminal says it cannot find it.

The last command prints a GitHub link. Open it, click **Create pull request**,
then **Merge pull request**. Vercel deploys automatically after the merge.

---

## Part E. Check it worked

After the merge finishes deploying:

1. Go to **https://content-studio-sigma-seven.vercel.app/settings**
2. You should see an **Instagram** panel at the top.
3. Click **Connect Instagram**. Instagram asks you to approve.
   **Approve both permissions.** If you decline the insights one, views, reach
   and saves come back empty and the panel will warn you about it.
4. You should land back on the settings page with "Instagram connected" and
   your handle.

Also open these three in a private/incognito window to confirm they load
without a login, because Meta's reviewer will:

- https://content-studio-sigma-seven.vercel.app/privacy
- https://content-studio-sigma-seven.vercel.app/terms
- https://content-studio-sigma-seven.vercel.app/data-deletion

---

## One thing you will hit later

Right now your Meta app is in **development mode**. That means only you and
people you add as testers can connect. For your wife, or any paying customer,
to connect their own Instagram, Meta requires **App Review** with **Advanced
Access** plus **Business Verification**. That is a separate submission and it
takes them days to weeks.

Everything on their checklist is now built: the privacy policy, terms, data
deletion page, the deauthorize callback and the data deletion callback. So the
submission is paperwork, not more code. Tell me when you want to do it and I
will walk you through the form.

---

## Two things I could not run from here

- `scripts/test-isolation.mjs` and `scripts/test-rls.mjs` need your database
  password, which I should not have. Run them locally after Part B if you want
  the reassurance. They do not block anything.
- I found and fixed a real bug while doing this:
  `scripts/check-secrets.sh` used `grep -EnP`, which is an error rather than a
  search. That means the secret scanner had been silently passing everything
  since it was written. It actually catches keys now. The fix is in this patch.
