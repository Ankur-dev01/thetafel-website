# Mobile e2e (Maestro)

Five flows that drive the real app on an Android emulator or phone against the **E2E test restaurant** (`_e2e_test_restaurant`). No other restaurant is touched.

| Flow | What it checks |
| --- | --- |
| `01-owner-login` | Owner signs in, lands on Today with all tabs, signs out |
| `02-kitchen-login` | Kitchen signs in, lands on Orders; no Today / Bookings / Tables tabs |
| `03-qr-order-kitchen-owner` | A pay-at-table QR order arrives → kitchen: start preparing → ready → serve → owner closes the tab ("paid at table") |
| `04-walk-in-appears-in-all` | Owner adds a walk-in booking → it shows in **Alle** |
| `05-menu-item-photo` | Owner adds a menu item to *Voorgerechten* and gives it a photo from the gallery |

The flows match labels in Dutch and English, so either app language works.

## Run

```bash
cd thetafel-mobile
npm run e2e              # all flows
npm run e2e -- 03        # flows whose file name contains "03"
npm run e2e -- --dry-run # seed + push photo + clean up, without Maestro
```

`run.mjs` handles everything around Maestro:

1. **Reads** `../.env.local`: `E2E_DASHBOARD_*`, `E2E_KITCHEN_*`, Supabase URL and service role.
2. **Seeds** the E2E restaurant only. It clears its orders and tabs, then adds one QR order on an open tab for table `T1`, the way a guest's pay-at-table order arrives. The guest's web checkout is covered by the Playwright specs, not here.
3. **Pushes** a 2400×1800 JPEG to `/sdcard/Pictures` for the photo flow.
4. **Runs** `maestro test e2e/flows`. Logins and run values reach the flows as `MAESTRO_*` environment variables, never on a command line.
5. **Cleans up**, always, even when a flow fails: the order and tab, the walk-in booking and its guest, the menu item and its photos, and the pushed picture.

## Setup (once)

- **Java 17+.** Android Studio's JDK works: set `JAVA_HOME` to it (here: `B:\Android\jdk17`).
- **Maestro CLI.** Install from <https://maestro.mobile.dev> and put it on `PATH`, or set `MAESTRO_BIN` to the `maestro` / `maestro.bat` path.
- **adb** on `PATH`, or `ADB_BIN` set to `.../platform-tools/adb.exe`.
- **An app build with the JS bundle embedded.** Every flow starts with `clearState`, and on a dev-client build that lands on the Expo dev launcher instead of the app. Use the new APK, or a local `npx expo run:android --variant release`.
- **The build must point at an API that has the APP-12 routes.** Production after this PR is deployed, or a local `next dev` reached through `adb reverse`.

## Notes

- The menu photo flow taps the first thumbnail in Android's system photo picker (`com.google.android.providers.media.module`). On other picker apps that step needs its own id.
- Playwright's owner sign-in (`signInAsTestOwner`) resets the owner's password. That revokes any owner session in the app, which then goes back to login (APP-12). Don't run both suites at the same time.
- Status: the seeding, photo and cleanup parts were run with `--dry-run`. The Maestro flows themselves have **not been run yet**: Maestro wasn't installed on the machine they were written on. The first real run may need small selector fixes.
