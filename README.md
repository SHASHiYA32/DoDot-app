# DoDot - Daily Diary with manage day

Expo (React Native) + Supabase. A locked, encrypted diary and a todo list in one app.

## 1. Set up Supabase (about 5 minutes)
1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, press **Run**. This creates the tables, the security rules and the private photo bucket.
   **Already ran the older `schema.sql`?** Run only `supabase/update-2.sql` instead.
3. For quick testing you can turn off **Authentication > Sign In / Providers > Email > Confirm email**. Turn it on again before real users.
4. Copy the **Project URL** and the **anon / publishable key** from the project's API settings.
   Never put the `service_role` / secret key in the app.

## 2. Run it
You need Node.js 20.19 or newer (22 LTS is a good choice).

    npm install
    cp .env.example .env        # Windows: copy .env.example .env
    # edit .env with your URL and key
    npx expo start

Scan the QR code with Expo Go (it must support Expo SDK 58). If Expo Go cannot open it, build the APK below.
Test fingerprint and screenshot blocking in the APK, not only in Expo Go.

Checks: `npm run typecheck` and `npm test`.

## 3. Build the APK (cloud build, no Android Studio)
1. Make a free account at https://expo.dev.
2. In the project folder:

        npm install -g eas-cli
        eas login
        eas init

3. `.env` is not uploaded, so give the keys to the build server (one time):

        eas env:set --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR-PROJECT.supabase.co --environment preview --visibility plaintext
        eas env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value YOUR-ANON-KEY --environment preview --visibility plaintext

4. Build:

        eas build -p android --profile preview

   Say **Yes** when asked to create a new Android keystore.
5. When it finishes, open the link on your phone, download the `.apk`, and allow "Install unknown apps" when Android asks.

Skipping step 3 gives an app that only says "Supabase is not set up".

### Build on your own PC instead
Needs Android Studio (Android SDK) and JDK 17. Keep your `.env` file in place.

    npx expo prebuild -p android
    cd android
    ./gradlew assembleRelease     # Windows: gradlew.bat assembleRelease

The APK is `android/app/build/outputs/apk/release/app-release.apk`. It is signed with a debug key: fine for your own phone, not for the Play Store.

### Play Store
`eas build -p android --profile production` makes an `.aab` file, which is what Google Play needs.

## How the security works
- Diary title, text, mood and photos are encrypted **on the phone** (XChaCha20-Poly1305) before upload. Supabase stores only scrambled data.
- The diary key is random. It is stored in Supabase only in locked form: locked by your PIN/password (scrypt) and by your recovery code.
- Fingerprint unlock keeps a copy of the key in the Android Keystore / iOS Keychain behind your biometrics.
- The diary locks when the app goes to the background. Screenshots are blocked while it is unlocked.
- Row Level Security: each account can only read its own rows and photos.

### Limits you should know
- A 6-digit PIN can be guessed by someone who steals a copy of the database. **Use a long password** for real protection.
- The delay after wrong tries is stored on the phone; it slows someone holding your phone, not someone with the database.
- If you lose both the PIN and the recovery code, nobody can recover the diary.
- Todos are protected by account login and RLS but are **not** end-to-end encrypted. Entry dates are not encrypted either.
- An unsaved entry is lost if the app locks. Save before switching apps.
- Task names show in notifications, including on the lock screen.
- This code has had no independent security audit.

## Using tasks
- **+** button adds a task.
- Swipe right to edit, swipe left to delete (with Undo). Tap a task to add or update its details.
- Finished tasks stay struck through under **Done today**. Tap the circle or the arrow to recover one.

## Reminders and routines
- In a task, turn on **Remind me at a time**. **Ring like an alarm** uses a louder, longer alert (it is a notification, not a ringing alarm screen).
- **Menu > Routines**: tasks that repeat on chosen days in a time slot.
- Reminders are scheduled on the phone for the next 14 days (up to 60). Open the app now and then to top them up.

## Offline use
Changes are saved on the phone first and sent when the internet is back (diary text and photos stay encrypted).
These still need internet: first sign in, creating or changing the diary PIN, erasing the diary, deleting the account.
If two phones edit the same item, the change sent last wins.

## Upgrading to 1.1.0
1. Run `supabase/update-2.sql`, then `supabase/update-3.sql`.
2. `npm install`
3. `node scripts/add-reminder-config.js`
4. `eas build -p android --profile preview` (native change, so `eas update` is not enough).

## Upgrading to 1.2.0 (new look, moods, drawings, voice memos, calendar)
1. Run `supabase/update-4.sql` (adds the `moods` table).
2. `npm install` then `npx expo install expo-audio`
3. `node scripts/add-v12-config.js` (microphone permission, dark mode, version 1.2.0)
4. `eas build -p android --profile preview` (native change, so `eas update` is not enough).
Notes: diary text, drawings and voice memos are encrypted like photos. The daily mood (just a date and a face) is stored as plain rows so it can be charted, protected by the same row-level security.

## Delete account
**You > Delete account** asks for the account password, then erases photos, diary, tasks and the login.

## Folder map
    App.tsx                 start: fonts, login state
    src/Main.tsx            tabs, menu, auto-lock
    src/screens/            Today, Tasks, Diary, Lock, You, Sign in
    src/components/         pill tab bar, push-back menu, stat cards, butterflies/flowers
    src/lib/                encryption, vault, diary, Supabase
    src/theme.ts            colours and diary themes
    supabase/schema.sql     database and security rules

Change `com.shashintha.dodot` in `app.json` before publishing if you want another app ID.
