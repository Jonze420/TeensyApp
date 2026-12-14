# StompFlow Synth — Store Submission Fields

**Prepared:** 2026-12-14  
**Listing language:** English (United States)  
**App version in source:** `1.0.0`  
**Build revision in source:** `2` (`1.0.0(rev2)`)  
**Status:** Copy-ready listing draft with publisher, legal, privacy, and release fields marked for owner confirmation.

This document covers store listing text and the current app identifiers. The upload pack contains listing artwork and rendered web UI screenshots, not signed iOS or Android binaries. The screenshots were rendered from the Expo static web export; verify them against native iOS and Android builds before submission.

## Shared listing copy

### App name

**StompFlow Synth** — 15/30 characters (Google Play and Apple name limits).

### Short description

> Play a touch synth, write sequences, shape effects, and record LOOPZ layers.

Use this for Google Play's short description (80-character limit), Amazon's short description, and as the starting point for other storefronts' brief introduction fields. Recheck the byte/character counter in each portal.

### Apple subtitle

> Touch synth & sequencer

23/30 characters.

### Apple promotional text

> Make music on a touch synth with a sequencer, pedalboard, local LOOPZ recording, and portable .420 projects.

Within Apple's 170-character promotional text limit.

### Apple keywords

> synth,synthesizer,sequencer,MIDI,looper,audio,keyboard,pedalboard,loop recorder,music

Comma-separated and under Apple's 100-character limit. Review keyword competition and remove terms that do not match the final store build.

### Full description

> StompFlow Synth brings a touch-playable synthesizer and performance workspace to mobile music sessions.
>
> **PLAY**  
> Choose a factory patch, play the on-screen keyboard, and shape oscillator, filter, envelope, and modulation controls.
>
> **SEQUENCE**  
> Build four looping tracks with independent lengths, set tempo and swing, and manage transport from a global play/stop bar. Detach the piano roll when you want more space to edit.
>
> **SHAPE**  
> Route synth audio or optional live input through the shared pedalboard chain, with overdrive, chorus, reverb, and master controls.
>
> **LOOPZ**  
> Capture and layer audio on the device, organize up to eight layers, adjust offsets and levels, and keep recordings with your project.
>
> **PROJECTS**  
> Save studio state locally, then export or import StompFlow `.420` projects with patches, sequences, effects, and LOOPZ audio. Core features do not require an account.
>
> **CONNECT**  
> Use compatible MIDI devices through supported USB or BLE-MIDI connections. Device support varies by operating system, hardware, and native build. The on-screen instrument works without external MIDI equipment.
>
> Microphone access is requested only when you enable recording or live input. Audio capture is local to the device. Use headphones when monitoring input.
>
> Built for mobile music sessions by StompFlow Studios.

Use this as the full description draft for Google Play, Apple, Amazon, Samsung, and Huawei. Review platform character counters and localize separately before choosing additional languages.

### Release notes draft

> First release: touch synth, four-track sequencer, pedalboard, LOOPZ audio layers, and `.420` project import and export.

Only use this wording if the submitted binary contains all listed features.

## Identifiers and build details

| Store field | Current value | Notes |
| --- | --- | --- |
| iOS bundle ID | `org.stompflow.synth` | From `app.json`; create this app record under the intended Apple developer team. |
| Android package name | `org.stompflow.synth` | From `app.json`; create this app under the intended Google Play developer account. |
| Expo slug | `stompflow-synth` | Internal Expo project slug; not a storefront SKU. |
| Expo owner | `jonze420` | Expo account owner only; not verified as the legal seller name. |
| EAS project ID | `4bff87cf-a281-4683-bd55-b99249c4169d` | Project configuration value. |
| Customer-facing version | `1.0.0` | From `app.json`. |
| iOS build number | `2` | Must increase for subsequent iOS build submissions. |
| Android version code | `2` | Must increase for subsequent Android uploads. |
| Internal revision label | `1.0.0(rev2)` | StompFlow build label; storefront version fields normally use `1.0.0`. |
| SKU (Apple internal field) | **OWNER TO SET** | Unique internal identifier; not visible to customers. |

## Publisher and legal fields — owner action required

Do not submit with placeholders. Enter values from the actual store-owner accounts and approved legal materials.

| Field | Value to enter |
| --- | --- |
| Developer / seller / provider display name | Suggested display brand: `StompFlow Studios`; confirm the legal seller name and account ownership first. |
| Support email | **OWNER TO PROVIDE** |
| Support URL | **OWNER TO PROVIDE** |
| Marketing / product URL | **OWNER TO PROVIDE** |
| Privacy policy URL | **OWNER TO PROVIDE — required by Apple and several other storefronts.** Publish a policy that matches actual app and SDK behavior. |
| Copyright line | **OWNER TO CONFIRM** legal entity and year; example format only: `2026 [legal entity]`. |
| Store SKU | **OWNER TO SET** for Apple App Store Connect. |
| Price / free or paid | **OWNER TO DECIDE** |
| Countries / regions | **OWNER TO SELECT** |
| Primary language and localizations | English (United States) is the draft language; **OWNER TO SELECT** additional locales. |
| Release date / manual or automatic release | **OWNER TO SELECT** in each portal. |
| Minimum supported OS / device list | **OWNER TO CONFIRM** from final native builds and hardware testing. |

The project name and Expo account are not proof of a legal publisher name, support address, or privacy-policy URL. Do not invent these values.

## Store portal fields

### Google Play Console

| Field | Draft / action |
| --- | --- |
| App name | `StompFlow Synth` |
| Short description | Use the shared short description above (must be 80 characters or fewer). |
| Full description | Use the shared full description above (maximum 4,000 characters). |
| App category | Suggested: **Music & Audio**; confirm the closest current category in Play Console. |
| App icon | `icons/google-amazon-icon-512.png` (512 × 512 PNG with alpha; checked under 1 MB). |
| Phone screenshots | Use the three `cross-store/google-huawei/phone/` portrait images. Google requires 2–8 phone screenshots; each side must be 320–3,840 px. |
| Large-screen screenshots | Use the four `cross-store/google-huawei/landscape/` images. The set uses 16:9 at 1920 × 1080, suitable for the large-screen promotion guidance. |
| Feature graphic | `headers/google-amazon-feature-1024x500.jpg` (1024 × 500). |
| Support email | **OWNER TO PROVIDE; required.** |
| Website / support URL | **OWNER TO PROVIDE.** |
| Privacy policy URL | **OWNER TO PROVIDE** and ensure it matches Data safety declarations. |
| Content rating | Complete the current Play questionnaire in Console; do not guess an age rating. |
| Data safety | **OWNER TO COMPLETE after reviewing the final app and all SDK/network behavior.** See privacy notes below. |
| Target audience, ads, app access, pricing, and countries | **OWNER TO COMPLETE** in Play Console. No account is required by the app's current core flow; reviewers can use the touch keyboard without MIDI hardware. |

Google Play accepts screenshots in portrait or landscape ratios of 9:16 or 16:9. The six custom dimensions requested for this pack are also included under `screenshots/`, but some of those ratios are not Google's recommended listing ratios; use the platform-specific set above for Play.

### Apple App Store Connect

| Field | Draft / action |
| --- | --- |
| Name | `StompFlow Synth` |
| Subtitle | `Touch synth & sequencer` |
| Promotional text | Use the shared Apple promotional text. |
| Description | Use the shared full description (maximum 4,000 characters). |
| Keywords | Use the shared comma-separated keyword string (maximum 100 characters). |
| Primary category | Suggested: **Music**; confirm the current category choices. |
| Bundle ID | `org.stompflow.synth` |
| SKU | **OWNER TO SET**; unique internal identifier. |
| iPhone screenshots | Use `apple/iphone/synth-landscape-2556x1179.png` and `apple/iphone/synth-portrait-1179x2556.png`, or the existing `screenshots/` pair at 2622 × 1206 / 1206 × 2622. |
| iPad screenshots | Use `apple/ipad/synth-landscape-2732x2048.png` and `apple/ipad/synth-portrait-2048x2732.png`, or the existing `screenshots/` pair at 2752 × 2064 / 2064 × 2752. Confirm the available screenshot display class in App Store Connect. |
| App Previews | `apple/app-preview-frames/` contains still frames at 1920 × 886 landscape and 886 × 1920 portrait. These PNGs are references only; App Store Connect App Previews require video files. |
| App icon | `icons/apple-icon-1024.png` (1024 × 1024 PNG without alpha). |
| Support URL | **OWNER TO PROVIDE; required.** |
| Privacy Policy URL | **OWNER TO PROVIDE; required.** |
| Marketing URL | **OWNER TO PROVIDE** or leave blank if optional in the current form. |
| Copyright | **OWNER TO CONFIRM** legal entity and year. |
| Age rating | Complete Apple's current age-rating questionnaire in App Store Connect. |
| App privacy | **OWNER TO COMPLETE after final code and SDK audit.** |
| Export compliance | Current `app.json` sets `ITSAppUsesNonExemptEncryption` to `false`. Confirm the App Store Connect export-compliance answers against the final binary and actual cryptography; the config value is not a substitute for the questionnaire. |
| Review notes | `The app can be tested with its on-screen keyboard without MIDI hardware. Microphone permission is requested only when live input or recording is enabled. No sign-in is required for the core flow.` Confirm this remains accurate for the submitted build. |

Apple supports up to 10 screenshots per device size and requires at least one screenshot for an iPhone with Dynamic Island (medium display) and, because this app supports tablets, one for the 13-inch iPad display. This pack includes the additional user-requested 2556 × 1179 / 1179 × 2556 and 2732 × 2048 / 2048 × 2732 pairs, plus the earlier 2622 × 1206 / 1206 × 2622 and 2752 × 2064 / 2064 × 2752 pairs. The screenshots are web-rendered and must be checked on native builds before submission. The preview-size PNG frames are not App Preview videos.

### Amazon Appstore

| Field | Draft / action |
| --- | --- |
| App title / display title | `StompFlow Synth` |
| Developer name | Suggested display brand: `StompFlow Studios`; confirm seller account name. |
| Short description | Use the shared short description. Amazon documents a 2,000-byte limit for this field. |
| Long description | Use the shared full description (maximum 4,000 characters; plain text). |
| Feature bullets | Use the five bullets below. |
| Keywords | `synthesizer, synth, sequencer, MIDI, audio effects, pedalboard, loop recorder, music production` |
| Category | Suggested: Music / Music & Audio; confirm the available Amazon category. |
| Fire Tablet screenshots | Use the three `amazon/fire-tablet/` images at 2560 × 1600. This is one of Amazon's accepted Fire Tablet screenshot sizes. |
| App icon | `icons/google-amazon-icon-512.png` (512 × 512 PNG). Confirm Seller Central's current icon requirements for the chosen device type. |
| Promotional image | `headers/google-amazon-feature-1024x500.jpg` (1024 × 500; optional for Fire Tablet listings). |
| Contact email / support URL / privacy policy | **OWNER TO PROVIDE** in the Amazon Developer Console. |
| Content rating, pricing, territories, and release settings | **OWNER TO COMPLETE** in the portal. |

**Feature bullets**

1. Play and shape synth patches from a touch keyboard.
2. Compose four looping tracks with tempo and swing controls.
3. Route synth audio and optional live input through onboard effects.
4. Record local LOOPZ layers and arrange up to eight tracks.
5. Save and share studio sessions as `.420` projects.

Amazon's Fire Tablet screenshot dimensions are restricted to its listed options. The requested 3840 × 2560 screenshot is not an accepted Amazon Fire Tablet size, so use the 2560 × 1600 Amazon set instead.

### Samsung Galaxy Store

| Field | Draft / action |
| --- | --- |
| App title | `StompFlow Synth` |
| Description | Use the shared full description. |
| Category / age rating | Suggested category: Music; **OWNER TO SELECT** the portal's available category and complete its rating. |
| Screenshots | Use `cross-store/google-huawei/phone/` and `cross-store/google-huawei/landscape/` after confirming the current Seller Portal slots and device targets. |
| Seller / contact / support / privacy URL | **OWNER TO PROVIDE**. |
| Price, countries, languages, ads, and in-app purchases | **OWNER TO COMPLETE**. |
| Permissions explanation | Explain that microphone access is opt-in for live input/recording and Bluetooth is for compatible BLE-MIDI devices. |

Samsung's distribution guidance requires accurate metadata, a category and age rating, accurate purchase/ad disclosures, and a privacy policy URL when the app collects or shares user data. Confirm country-specific requirements in Seller Portal.

### Huawei AppGallery

| Field | Draft / action |
| --- | --- |
| App name | `StompFlow Synth` |
| Brief introduction | Use the shared short description. |
| Full introduction | Use the shared full description. |
| New features | Use the shared release notes only if they match the submitted version. |
| Category / language / content rating | Suggested category: Music; English (United States); **OWNER TO SELECT/CONFIRM** in AppGallery Connect. |
| Screenshots | Reuse the 1920 × 1080 landscape and 1080 × 1920 portrait images in `cross-store/google-huawei/`. Huawei documents these orientations and resolutions for HarmonyOS phone/tablet assets; confirm the selected app type and current portal limits. |
| Contact / privacy-policy URL / permission descriptions | **OWNER TO PROVIDE**. |

Huawei requires app information, a content rating, contact information, a privacy policy URL, and permission descriptions. Its listed screenshot sizes differ from the custom sizes in `screenshots/`.

### Other storefronts

Samsung Galaxy Store and Huawei AppGallery are included as relevant mobile storefronts. The current project has iOS/Android and static web targets, but no Windows desktop package; this pack does not claim a Microsoft Store submission is ready. For another storefront, reuse the shared copy only after checking its current package, screenshot, privacy, and listing rules.

## Privacy and permissions — verify before submission

Current project configuration and source indicate:

- No account is required for the app's core mobile flow.
- Patches, patterns, studio snapshots, and LOOPZ audio are designed to remain on-device; browser storage uses IndexedDB and native storage uses app-local storage.
- Microphone access is requested only when live input or recording is enabled. The iOS permission text says: `StompFlow Synth uses the microphone only when live input is enabled.`
- Android declares `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS`.
- Bluetooth is for connecting compatible BLE-MIDI devices; the configured permission text says: `Allow StompFlow Synth to connect to BLE-MIDI devices`.
- The mobile app does not require the workspace API or database for its core features.

Before answering Apple App Privacy, Google Play Data safety, Amazon, Samsung, or Huawei disclosures, audit the final native build and every included SDK for analytics, crash reporting, identifiers, network transmission, and retention. Local-only storage is not by itself proof that no SDK collects data. Make the privacy policy, in-app permission prompts, and store forms consistent.

## Submission blockers / owner checklist

- [ ] Confirm legal seller/developer name and store account ownership.
- [ ] Supply a public support email, support URL, and privacy-policy URL.
- [ ] Confirm marketing URL, copyright line, Apple SKU, pricing, territories, and languages.
- [ ] Complete each store's content/age-rating questionnaire.
- [ ] Complete Apple App Privacy and Google Play Data safety from a final SDK/data-flow review.
- [ ] Verify all permission descriptions and reviewer notes against the final native builds.
- [ ] Capture or verify screenshots on actual iOS and Android native builds; the current pack was rendered from the shared Expo web export.
- [ ] Create App Preview videos at the selected Apple device resolutions; the included preview-size files are still-image frames only.
- [ ] Build and test signed iOS and Android store binaries. No `.ipa` or `.aab` is included in this pack.
- [ ] Confirm each store portal accepts the asset sizes for the selected device categories.

## Official references checked

Reviewed on 2026-12-14:

- [Google Play: create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152)
- [Google Play: preview assets](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Apple: app information and compliance](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information)
- [Apple: screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)
- [Amazon: add store listing information](https://developer.amazon.com/docs/app-submission/add-store-listing-information.html)
- [Samsung: distribution guide](https://developer.samsung.com/galaxy-store/distribution-guide.html)
- [Huawei: app visual asset specifications](https://developer.huawei.com/consumer/en/doc/app/agc-help-app-visual-asset-spec-0000002277607976)
- [Huawei: app information requirements](https://developer.huawei.com/consumer/en/doc/distribution/app/50104-01)

Store rules can change. Recheck the live portal requirements when submitting.
