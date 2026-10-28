# Play Console: Data safety answers (Vaultlet 1.0.0)

Play Console → App content → **Data safety**. Answers for the production build (`com.vaultlet.pocketvault`, versionCode 1).

## Why the answer is "no data collected"

Google's rules count data as **collected** only when it is "transmitted off a user's device". Data processed only on the device "does not need to be disclosed". Transfers made by a "specific user-initiated action, where the user reasonably expects the data to be shared", such as the share sheet, don't count as **sharing**. (Source: Play Console Help, "Provide information for Google Play's Data safety section".)

Vaultlet:

- stores everything only on the phone, encrypted
- has **no `INTERNET` permission** in the release build, so neither the app nor any library inside it can send anything
- has no accounts, analytics, ads, crash reporting or remote config
- sends data out only when the user exports a backup or shares a document copy, through Android's file picker or share sheet (user-initiated, so exempt)

### Libraries checked

| Library                                                  | Network?                                                                                   | Notes                                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| ML Kit text recognition and barcode (bundled in the app) | Would send usage diagnostics over HTTPS, but **can't**: the app has no internet permission | Their diagnostics never leave the device from Vaultlet              |
| ML Kit Document Scanner (Google Play services)           | Runs inside Google Play services, not in Vaultlet                                          | Google's privacy policy covers it (disclosed in our privacy policy) |
| expo-notifications                                       | Local notifications only, no push token requested                                          | Push permission (`c2dm`) is removed from the build                  |
| Everything else                                          | No network access (no permission)                                                          | —                                                                   |

**Judgement call:** ML Kit's page says its features may log diagnostics such as device information, app information, per-install IDs and performance metrics, and that the developer is responsible for the Data safety answers. From Vaultlet itself that's impossible without the internet permission. The document scanner's own logging, if any, happens in Google Play services under Google's policy. **Recommended:** declare no data collected. **Conservative alternative:** see the end of this file.

## The form

### Step 1: Data collection and security

| Question                                                            | Answer |
| ------------------------------------------------------------------- | ------ |
| Does your app collect or share any of the required user data types? | **No** |

Choosing **No** skips the data-types and security questions (encryption in transit, deletion requests); Google only asks those if you answer Yes.

### Step 2: Privacy policy

Paste the hosted policy URL: https://irfan106.github.io/vaultlet-privacy/privacy-policy.html (public repo `irfan106/vaultlet-privacy`; copy `docs/privacy-policy.html` there to update it).

### Step 3: Review and submit

The store listing will show:

- **No data shared with third parties**
- **No data collected**

## If you'd rather be conservative

Answer **Yes** to collection and declare only ML Kit's diagnostics:

| Data type                              | Collected | Shared | Ephemeral | Required | Purpose   |
| -------------------------------------- | --------- | ------ | --------- | -------- | --------- |
| App info and performance → Diagnostics | Yes       | No     | No        | Required | Analytics |
| Device or other IDs                    | Yes       | No     | No        | Required | Analytics |

Then for the security questions: encrypted in transit **Yes** (HTTPS), deletion requests **No** (nothing is stored by the developer).

This is cautious but, for this build, inaccurate (the app can't send it), and it removes "No data collected" from the listing. Use it only if Play review queries the "No" answer.

## Keep this true

Re-check these answers if a future version adds the internet permission, any analytics, crash reporting, cloud sync, sign-in, or push notifications.
