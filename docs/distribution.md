# Packaging and distribution

The first release uses downloadable installers built on GitHub Actions. There are three targets: macOS Apple Silicon, macOS Intel, and Windows x64. No auto-updater is enabled yet; users install subsequent releases manually. End users do not need Bun installed.

## Build installers on GitHub

1. Open Actions → **Package installers (unsigned)** → **Run workflow**.
2. Select the branch or tag to build. For a repeatable release, use a version tag matching `package.json`.
3. Wait for all three jobs to pass.
4. Download the `kerouac-unsigned-*` artifacts from the workflow run.

Each Actions artifact is an outer ZIP containing the files from `artifacts/`. Extract that outer ZIP first. The macOS download is a `.dmg`. Windows uses `win-x64-kerouac-Setup.zip`; extract it and keep the setup executable with its hidden payload, then run Setup. Do not distribute just the Windows setup executable.

The workflow only builds and stores artifacts. It does not publish a public release. Test the downloaded packages on each target before attaching installers and matching checksums to a GitHub Release. Unsigned installers are intended for testing; signing is the remaining step for a polished public release. Windows signing can still leave SmartScreen reputation warnings on a new app.

## Local Mac package

```sh
bun install --frozen-lockfile
bun run prepare:sdk
bun run check
bun test tests
bun run package
```

On Apple Silicon, this produces `artifacts/macos-arm64-kerouac.dmg` and `artifacts/SHA256SUMS-0.1.0-macos-arm64.txt`. The DMG contains an expanded app: copy it to Applications before launching. Build Intel and Windows packages on their corresponding runners; this is not a cross-compilation command.

## Signed and notarized Mac release

Install a **Developer ID Application** certificate with its private key in the build machine's keychain, and provide notarization credentials. Confirm the installed identity with:

```sh
security find-identity -v -p codesigning
```

Configure these environment variables outside the repository:

- `KEROUAC_SIGN_MACOS=1`
- `ELECTROBUN_DEVELOPER_ID`: exact Developer ID Application identity
- `ELECTROBUN_APPLEAPIKEYPATH`: local path to the App Store Connect `.p8` key
- `ELECTROBUN_APPLEAPIKEY`: key ID
- `ELECTROBUN_APPLEAPIISSUER`: issuer ID

Then run `bun run package`. Signing and notarization are enabled together by the configuration; keep credentials out of source control. For CI, import the certificate into a temporary keychain and store credentials in GitHub Actions secrets before enabling signed jobs. The current workflow intentionally has no signing credentials and generates unsigned packages.

Verify the final installed app with `codesign --verify --deep --strict --verbose=2 /Applications/kerouac.app`, `spctl --assess --type execute --verbose=2 /Applications/kerouac.app`, and `xcrun stapler validate /Applications/kerouac.app`.

Windows Authenticode signing needs a certificate-store or Azure Artifact Signing setup, configured under `build.win.signing` and `build.win.codesign`. It is not configured yet.

## Version and release checks

Change `version` in `package.json` before a release; Electrobun reads the same version automatically. Keep `dev.kerouac.editor` stable so installed app identity remains consistent.

Before publishing, test fresh installation, launch, typing and autocorrect, wrapping before and after Enter, forward-only motion and deletion restrictions, save/open, quit/restart recovery, and reinstallation over the previous version. Verify on both Mac architectures and Windows. Local tests do not replace these platform checks.

Checksums identify downloaded bytes; they do not replace code signing. `bun scripts/checksums.ts` writes a target-specific SHA-256 manifest after packaging.

Official references: [packaging](https://docs.electrobun.dev/electrobun/guides/bundling-and-distribution/), [signing](https://docs.electrobun.dev/electrobun/guides/code-signing/), [GitHub runner architectures](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).
