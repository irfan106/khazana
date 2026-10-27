# Play Console: store listing (Vaultlet 1.0.0)

Play Console → Grow → Store presence → **Main store listing**. Character counts are checked against Play's limits (name 30, short description 80, full description 4000, release notes 500).

## App details

### App name (≤ 30)

```
Vaultlet: Cards & ID Vault
```

### Short description (≤ 80)

```
Cards, bank details, IDs and passwords, encrypted on your phone. No internet.
```

### Full description (≤ 4000)

```
Vaultlet keeps your cards, bank accounts, identity documents and passwords in one place, encrypted on your phone. The app has no internet access, no account and no cloud. Nothing you add ever leaves your phone unless you send it yourself.

YOUR CARDS
• Credit and debit cards with number, expiry, CVV, card PIN and the name on the card
• Scan a card with the camera to read the number, or type it in
• Real card looks for many Indian cards, so the right card is easy to spot
• Bill due dates, limits and spend targets, with reminders before they're due
• Card benefits per category, and a "Which card?" screen that tells you which card gives the most back
• Lost a card? A step-by-step kit with your bank's helpline, the national cyber-fraud helpline 1930 and how to get a replacement

YOUR DOCUMENTS
• Aadhaar, PAN, passport, driving licence, voter ID, vehicle RC, insurance and more
• Scan documents with the camera, or add photos and PDFs
• Expiry reminders and renewal checklists for passport, licence, RC and insurance
• Bundles: pick the documents for KYC, a visa, travel or a rental and share them as one PDF
• Masked sharing: black out all but the last 4 digits of a number and add a "For KYC only" line before you share a copy

BANK ACCOUNTS AND PASSWORDS
• Account number, IFSC, UPI ID, customer ID and net-banking ID
• Logins with a password generator and warnings for weak, reused or old passwords
• PINs and passwords always need your fingerprint or PIN to show or copy

FOR THE WHOLE FAMILY
• Add family members and keep everyone's cards and documents in one vault
• Switch between people, or see everyone at once
• Reminders say whose bill or document it is

PRIVATE BY DESIGN
• Everything is encrypted on your phone (SQLCipher database, AES-256-GCM files), with the key protected by your PIN and your phone's secure hardware
• No internet permission: Vaultlet can't send your data anywhere
• No sign-up, no ads, no analytics, no tracking
• Locks when you leave the app; unlock with your PIN or fingerprint
• Screenshots of the app are blocked, and copied numbers are cleared from the clipboard
• Optional: erase the vault after 10 wrong PIN attempts

BACKUPS YOU CONTROL
• Export an encrypted backup file protected by a passphrase you choose
• Save it to a folder, a cloud drive or another phone; restore it any time
• Your PIN can't be recovered by anyone, so keep a recent backup

KEEP IT TIDY
• Finds things saved twice, cards long expired, documents a newer one replaced, and documents with no scan

Vaultlet is an independent app. It isn't affiliated with, endorsed by or connected to any bank, card network or government body. Card looks and bank names are used only to help you recognise your own cards. Helpline numbers and website links open in your phone's dialler or browser.

Vaultlet is for adults (18+).
```

## Release notes for 1.0.0 (≤ 500)

```
First release of Vaultlet: cards, bank accounts, IDs and passwords, encrypted on your phone with no internet access. Scan cards and documents, get bill and expiry reminders, share masked copies and document bundles, and keep encrypted backups you control.
```

## Categorisation

| Field    | Answer                                                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| App/game | App                                                                                                                           |
| Category | **Productivity** (it organises your own records; it isn't a bank, payment or lending app). Finance is the alternative.        |
| Tags     | Pick up to 5 from Play's list that match: e.g. password manager, document scanner, personal organiser, budgeting (if offered) |

## Contact details

| Field   | Value                                    |
| ------- | ---------------------------------------- |
| Email   | ir.irfan106@gmail.com                    |
| Website | Optional (can be the privacy policy URL) |
| Phone   | Optional, leave empty                    |

## Graphics checklist

| Asset             | Spec                                                 | Status                           |
| ----------------- | ---------------------------------------------------- | -------------------------------- |
| App icon          | 512 × 512 PNG, 32-bit, ≤ 1 MB                        | To export from `assets/icon.png` |
| Feature graphic   | 1024 × 500 JPG or 24-bit PNG (no transparency)       | To make                          |
| Phone screenshots | 2–8, PNG or JPG, 16:9 or 9:16, each side 320–3840 px | To take with test data           |

### Screenshot plan (test data only)

1. Home with cards and the summary
2. A card's detail (number masked)
3. Documents list with ID tiles
4. Masked sharing (number blacked out)
5. Document bundle as one PDF
6. Reminders
7. Family switcher
8. Lock screen / backup screen ("No internet" message)

Use published test card numbers and made-up names and document numbers only. Screenshots are blocked by default: turn off Settings → Block screenshots while taking them, then turn it back on.

## Policy notes

- **No superlatives or rankings** in the name, icon or short description ("best", "#1", "most secure"): Play rejects them. The text above avoids them.
- **Bank and card brands:** the description doesn't name any bank. Keep real bank logos and card designs out of screenshots and the feature graphic (use plain or bank-colour looks) so the listing doesn't look affiliated with a bank.
- **Government documents:** the non-affiliation line covers Play's rule for apps that mention government IDs or link to government sites.
- **Claims must stay true:** if a future version adds internet access, sync or analytics, update "No internet", "can't send your data anywhere" and the Data safety answers together.
