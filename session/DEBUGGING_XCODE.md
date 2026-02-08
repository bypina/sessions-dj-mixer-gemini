# Debugging black screen in Xcode build

**Black screen with no errors?** → Start Metro first: `npx expo start` (in the `session` folder), then run from Xcode.

## Why Expo Go works but the Xcode app shows black

- **Expo Go** is an app that always loads your project’s JavaScript from Metro. When you run `npx expo start` and open the app in Expo Go (e.g. press `i` for simulator), Metro is already running, so the app gets the JS and shows your UI.
- **The Xcode build** is your real “Session” app (no Expo Go). In Debug it does **not** ship with JS inside the app; it expects to load JS from Metro at `localhost:8081` when it launches. If Metro isn’t running **before** you press Run in Xcode, the app has no code to run → **black screen, no errors** (the native app started; there’s just no React UI).

**Practical takeaway:** For day-to-day development, **use Expo Go** if it works. Use the Xcode build when you need the actual app (e.g. testing on device without Expo Go, or building for TestFlight/App Store).

---

**Important:** The Xcode build (simulator or device) does **not** use Expo Go. It’s a separate app that must load the JS bundle from **Metro** on your Mac. If Metro isn’t running or the app can’t connect, you get a black screen.

## Get the Xcode build to show the app (required every time)

1. **Start Metro first** – from the project root (the `session` folder):
   ```bash
   cd /path/to/session
   npx expo start
   ```
   Leave this terminal open. You should see “Metro waiting on …” and optionally a QR code.

2. **Then** run the app from Xcode:
   - Open `ios/Session.xcworkspace` in Xcode (not the `.xcodeproj`).
   - Select the **iOS Simulator** (e.g. iPhone 16) as the run destination from the device dropdown in the toolbar.
   - **Use Debug (so the app loads JS from Metro):** Click the **scheme** in the toolbar (it shows “Session” next to the device). Choose **Edit Scheme…**. In the left column select **Run**; in the main area set **Build Configuration** to **Debug**. Close the sheet. (On some Xcode versions: **Product** → **Scheme** → **Edit Scheme…** → **Run** → **Build Configuration** = **Debug**.)
   - Press **⌘R** to run.

3. The simulator app will connect to Metro (localhost:8081) and load the JS bundle. **If you see the red “React is running” screen** (with `DEBUG_DARK_SCREEN = true` in `_layout.tsx`), the Xcode build is loading React correctly.

If you run the app from Xcode **without** Metro running, the app has no bundle to load and the screen stays black.

**If your other Expo projects work from Xcode but this one didn’t:** The custom `bundleURL` / `sourceURLForBridge` override in `AppDelegate.mm` was reverted so this app uses Expo’s default bundle URL (same as a fresh Expo app). Rebuild in Xcode and try again with Metro running.

## How to see if Metro is connected to the Xcode build

1. **Xcode console** (bottom panel, or **View → Debug Area → Activate Console**):
   - When the app launches you should see: `RCT bundle URL: http://localhost:8081/...`
   - That means the app is trying to load from Metro. If the next thing you see is your app UI (or the red “React is running” screen), the connection worked. If you see nothing after that and the screen stays black, the request may be failing (e.g. Metro not running, or wrong port).

2. **Metro terminal** (where you ran `npx expo start`):
   - When you run the app from Xcode, Metro should log a request, e.g. a line with `GET` and something like `.bundle?platform=ios` or “Loading dependency graph” / bundle build output. If **nothing** appears in Metro when you launch from Xcode, the app is not reaching Metro (e.g. not running, or app is using Release and not hitting the packager).

3. **Simulator**:
   - If you see the red “React is running” screen (with `DEBUG_DARK_SCREEN = true`) or your real app UI, Metro connected and served the bundle.

The app now uses Expo’s default bundle URL (no custom override in `AppDelegate.mm`). Ensure Metro is on port **8081** (default for `expo start`).

## 1. Confirm React is loading

- **`app/_layout.tsx`** has `DEBUG_DARK_SCREEN` (set to `true` for this test).
- With Metro running, run the **Xcode** app on the **simulator** (not Expo Go).
  - **If you see the red screen in the simulator:** JS bundle is loading. Set `DEBUG_DARK_SCREEN = false` and use the app as normal.
  - **If you still see black:** Ensure Metro is running and the scheme is Debug; check the Metro terminal for errors when the app launches.

## 3. Optional: confirm layout mounts

In `app/_layout.tsx`, in the `useEffect`, uncomment:

```ts
Alert.alert('Debug', 'Root layout mounted – React is running');
```

If the alert appears when the app opens, the root layout mounted and the issue is downstream (e.g. Stack or index screen).

## 4. Scene snapshot / UIScene messages

Messages like:

- `UIScene lifecycle will soon be required`
- `FBSSceneSnapshotErrorDomain code 4`

are **system/iOS** warnings (e.g. app switcher snapshot). They are not the cause of the black screen and can be ignored for this issue.

## 5. After you find the cause

- Set **`DEBUG_DARK_SCREEN = false`** in `app/_layout.tsx` to restore the normal UI.
- If the red screen never appeared, consider a **Release** build with an embedded bundle (`npx expo export` then build in Xcode) and see if the problem is specific to Debug/Metro.
