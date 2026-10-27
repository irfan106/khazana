# Vaultlet privacy policy

**Effective date:** [DATE YOU PUBLISH]
**Developer:** Irfan Ali
**Contact:** [YOUR CONTACT EMAIL]

Vaultlet is a vault for your cards, bank details, passwords and identity documents. It is built so that your information stays on your phone. This policy explains what the app handles and what it doesn't.

## The short version

- Everything you add to Vaultlet is **stored only on your phone**, **encrypted**.
- Vaultlet has **no internet access**. The Android app doesn't request the internet permission, so it can't send your data anywhere.
- There are **no accounts, no ads, no analytics and no tracking**.
- We (the developer) **never receive, see or store** any of your data.
- Your data leaves your phone only when you choose to send it somewhere: a backup file you save or share, or a document copy you share.

## What you can store in Vaultlet

Whatever you choose to add, for example:

- Payment cards: card number, expiry, CVV, card PIN, name on card, issuer, limits, due dates and notes
- Bank accounts: account number, IFSC, UPI ID, customer ID, net banking ID, PINs and notes
- Logins: website, username and password
- Identity documents: details such as Aadhaar, PAN, passport, driving licence, voter ID, vehicle RC and insurance, with photos or PDFs of them
- Family members you add, and which items belong to whom
- Reminders, tags and notes

You decide what to add. Vaultlet doesn't collect anything else.

## How your data is protected

- **Encryption on the device:** the database is encrypted (SQLCipher), and document photos and PDFs are encrypted with AES-256-GCM. The encryption key is protected by your vault PIN and by your phone's secure hardware (Android Keystore). Fingerprint or face unlock, if you turn it on, uses the same secure hardware.
- **Lock:** the vault locks automatically when you leave the app (after 30 seconds by default) and needs your PIN or fingerprint to open.
- **Reveal and screenshots:** by default, card numbers and other secrets need your fingerprint or PIN before they're shown, and screenshots and screen recording of the app are blocked.
- **Clipboard:** when you copy a number, Vaultlet marks it as sensitive and clears it from the clipboard after a short time (45 seconds by default). Some keyboard apps keep their own clipboard history, which Vaultlet can't clear. You can turn that off in your keyboard's settings.
- **No cloud copy:** Android's automatic app backup is turned off for Vaultlet, so your vault isn't copied to Google's backup service.

## Permissions the app uses

| Permission              | Why                                                                              |
| ----------------------- | -------------------------------------------------------------------------------- |
| Camera                  | Scanning a card or a document, only when you choose to                           |
| Notifications           | Reminders you set (bill due dates, card and document expiry) and backup progress |
| Alarms, run at start-up | So reminders still fire after your phone restarts                                |
| Fingerprint or face     | Unlocking the vault and confirming sensitive actions, if you turn it on          |
| Vibration               | Haptic feedback                                                                  |

Photos and files you pick are chosen through Android's own photo picker and file picker, which give Vaultlet only the item you select.

## Features provided by Google Play services

- **Document scanner:** when you scan a document, the scanning screen is provided by Google Play services (ML Kit Document Scanner). It processes the images on your phone and returns them to Vaultlet. Google's own privacy policy applies to Google Play services: https://policies.google.com/privacy
- **Text recognition:** reading a card number from a photo is done on your phone by a model that is built into the app (ML Kit), with no network connection.

## When data leaves your phone

Only when you do one of these:

- **Backups:** you can export your vault to a file. It's encrypted with a passphrase you choose, and you decide where it goes: a folder on your phone, a cloud drive, email or another app. Whoever holds that file still needs your passphrase to open it. We never receive backups and can't recover a forgotten passphrase. Choose a strong one: anyone who gets the file can try passphrases without limit.
- **Sharing a document copy:** when you share a copy of a document, it goes to the app you pick in Android's share sheet. The receiving app's privacy policy then applies to that copy.
- **Links:** helpline and government website links open in your browser.

## Keeping and deleting your data

- Your data stays on your phone until you delete it.
- You can delete single items at any time, or erase everything in **Settings → Erase everything**.
- Uninstalling Vaultlet deletes the vault from your phone.
- You can turn on automatic erasing after 10 wrong PIN attempts in Settings.
- Because we never receive your data, there's nothing for us to delete on our side.

## If you forget your PIN

Your PIN can't be recovered, by you or by us. It's the key to your encrypted data. The only way back is to erase the vault and restore a backup, so keep a recent backup.

## Children

Vaultlet is intended for adults (18+). It isn't directed at children, and we don't knowingly collect any information from anyone, children included.

## Changes to this policy

If this policy changes, we'll update this page and the effective date above. If a change affects how your data is handled, the app will tell you before it applies.

## Contact

Questions about this policy or about Vaultlet's privacy: [YOUR CONTACT EMAIL]
