<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/lockup-on-dark.png">
    <img src="assets/brand/lockup-on-light.png" width="420" alt="Compresix">
  </picture>
</p>
<h1 align="center">Compress Tokens. Preserve Intent.</h1>
<p align="center">
  <a href="#install">Install</a> · <a href="#first-prompt">First prompt</a> · <a href="#screenshots">Screenshots</a> · <a href="#settings">Settings</a> · <a href="#optional-engine">Local engine</a> · <a href="#troubleshooting">Troubleshooting</a>
</p>

**Compresix** is an open-source Chromium extension that shortens drafts inside AI chat composers. Preview a change, keep your original, or opt in to automatic compression on individual sites. Basic Mode runs in your browser without Python, a paid API, or a Compresix account.

**Manual installation only.** Compresix is distributed as source code in this repository, outside browser extension stores. Build it once and load the resulting folder in developer mode. Updates are manual.

| Example from Basic Mode | Visible tokens |
| --- | ---: |
| I would like you to create a weekly meal plan for two. | 13 |
| Create a weekly meal plan for two. | 8 |

This [measured example](assets/script/demo.json) saves five visible input tokens using `o200k_base`. Many short prompts already use few tokens and stay unchanged. Review important instructions before sending.

## Install

### 1. Get the source

On Windows or Linux, install [Node.js 24 with npm](https://nodejs.org/en/download). Choose either method below. See Verification status for browser test coverage.

- **Without Git** — [Download the source ZIP](https://github.com/Azrul16/Compresix/archive/refs/heads/main.zip), extract it to a permanent location, and open a terminal in the extracted folder containing `package.json`. The folder is usually named `Compresix-main`.
- **With Git** — Open a terminal and run these commands.

```sh
git clone https://github.com/Azrul16/Compresix.git
cd Compresix
```

### 2. Build the extension

Run these commands from the folder containing `package.json`. The first command downloads the pinned dependencies. The second creates `dist/manifest.json`, the browser scripts, icons, and popup.

```sh
npm ci --cache .cache/npm
npm run build
```

**Already have a trusted copy of `compresix-chromium.zip`?** That is a prebuilt package produced by the local packaging command. Extract it and go straight to step 3. The GitHub source ZIP requires the build above.

### 3. Load the extension

Paste the address for your browser into its address bar.

| Desktop browser | Extensions manager |
| --- | --- |
| Google Chrome | `chrome://extensions` |
| Microsoft Edge | `edge://extensions` |
| Brave | `brave://extensions` |

1. Turn on **Developer mode**.
2. Click **Load unpacked**.
3. Select **`dist`** from the source build, or the extracted prebuilt folder. The selected folder must directly contain `manifest.json`.
4. Find <img src="extensions/browser/public/icons/32.png" width="18" alt="Compresix icon"> **Compresix** in the extensions menu and pin it to your toolbar.
5. Refresh any AI chat tabs that were already open. Keep the loaded folder in place. The browser reads the extension from it.

You can close the terminal now. Basic Mode works without a background process. For browser-specific instructions, see [Chrome's unpacked extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) or [Microsoft Edge's sideloading guide](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading).

## First prompt

1. Open a supported chat site and type the meal-plan example above into its regular composer.
2. Click **Preview** next to the composer. Check the proposed wording and estimated savings.
3. Choose **Undo / Close** to leave your draft untouched, or **Send optimized** to submit the displayed version.
4. For automatic optimization, open the toolbar popup on that site. Keep the main switch on, check **Auto** for the site, then click **Save settings**. The inline Compresix toggle also changes the site's opt-in.
5. Select **Skip once** to let the next eligible submission go through unchanged. Enable **Review before sending** in settings if you want to approve each change.

**Every site starts with automatic submission interception off.** The default mode named Automatic selects a compression strategy. It does not enable a site. When opted in, a plain Enter or Send click can trigger optimization. Shift+Enter, modified keyboard shortcuts, active IME composition and unsupported editor states pass through to the site.

## Screenshots

<p align="center">
  <img src="assets/ui/composer-demo.png" width="680" alt="Inline Compresix toggle, Preview and Skip once buttons above the example draft">
</p>
<p align="center">
  <img src="assets/ui/preview-demo.png" width="680" alt="Preview showing the original and shortened meal-plan request with five visible tokens saved">
</p>
<p align="center">
  <img src="assets/ui/popup-light.png" width="310" alt="Light theme popup showing Basic Mode, site opt-in and local statistics">
  <img src="assets/ui/popup-dark.png" width="310" alt="Dark theme popup showing Basic Mode, site opt-in and local statistics">
</p>

These captures show the built extension in a local Chromium test profile with a simulated chat composer and one example submission. **Engine offline** is expected when you use Basic Mode on its own.

### Compatibility

The extension includes site-specific adapters for [ChatGPT](https://chatgpt.com), [Gemini](https://gemini.google.com), [Claude](https://claude.ai) and [DeepSeek](https://chat.deepseek.com). The adapters have been tested against local HTML fixtures. Live chat sites can change their layouts, and their current behavior has not been verified. The project ships a Chromium Manifest V3 build. A separate Firefox development build is available. Direct browser and mobile testing remain open.

## Settings

| Mode | How it works |
| --- | --- |
| **Basic** | Browser rules shorten supported request phrases and minify standalone JSON. Optional compact mode also considers repeated lines, logs and compatible TOON tables. |
| **Automatic** | Starts with Basic. For longer eligible prompts, it can consult a paired engine when the time budget allows. |
| **Advanced** | Requests the paired Python service. When installed, the optional neural model checks entailment in both directions. Browser rules remain available on disconnect. |

Open **Dashboard & settings** from the popup. Click **Save settings** after making changes.

| Setting | Default | What it controls |
| --- | --- | --- |
| Target | OpenAI o200k | The browser counts visible text with `o200k_base`. Other profiles use it as an estimate. |
| Minimum tokens saved | 2 | Avoids changing drafts for very small savings. |
| Timeout | 500 ms | Limits how long submission waits for optimization. On timeout the original can be submitted unless review is required. |
| Protected phrases | Empty | Enter one phrase per line to keep its occurrence count unchanged. |
| Compact tables, repeats and logs | Off | Allows representation changes. Leave off when formatting or repetition matters. |
| Review before sending | Off | Opens a comparison before eligible submissions. |
| Collect local aggregates | On | Records daily counts and timing by site, mode and method. Use **Export JSON** or **Reset statistics** to manage them. |

Compresix uses conservative rules and token comparisons. It can miss a condition or alter meaning. Use preview for prompts involving strict formats, code, numerical constraints or intentional repetition. An observed composer clear is only a signal that the host accepted a send action. Statistics cannot confirm delivery, total provider usage, credits or billed savings.

## Update or remove

**Git installation** — Run the following in the same repository folder.

```sh
git pull --ff-only
npm ci --cache .cache/npm
npm run build
```

**ZIP installation** — Extract the latest source into a fresh folder and rebuild it. Replace the contents of the previously loaded `dist` folder with the new build. For a prebuilt ZIP, replace the contents of the previously loaded extension folder.

In either case, click **Reload** on the Compresix card in the extensions manager and refresh your chat tabs. Changing the loaded folder can change the extension ID and require pairing again.

**Removal** — Export any reports you want to keep. If you enabled engine login startup, disable it and stop the engine using the commands below. Choose **Remove** in the extensions manager. Delete local project files and downloaded models only when you no longer need them.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Manifest missing or unreadable | Open the selected folder. If it contains `package.json` instead of `manifest.json`, build first and select its `dist` subfolder. |
| `npm` is unavailable | Install Node.js 24, reopen your terminal and check `node --version` and `npm --version`. In PowerShell, try `npm.cmd` if script execution is restricted. |
| No inline controls | Refresh the chat tab, check site access in the browser and confirm there is a visible, editable composer. Changed layouts and complex editors may be unsupported. |
| Enter sends the original | Check the global switch, site opt-in, minimum savings and timeout. Try **Preview** with the example above. |
| Engine offline | Basic works independently. For Advanced, check the service status, pairing key and extension origin. |
| Statistics stay at zero | Check **Collect local aggregates**. Preview alone does not count as a send. Navigation or editor replacement can prevent recording. |

## Optional engine

Use Python 3.14 and run commands from the project or extracted engine folder. On Linux use the following setup.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --cache-dir .cache/pip -r requirements.txt
```

On Windows use PowerShell.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --cache-dir .cache/pip -r requirements.txt
```

With the environment active, optionally install the tokenizer and neural weights. These explicit setup commands require network access. Inference uses local files. Without the assets, the service uses a rough UTF-8 size estimate and deterministic rules.

```sh
python launcher/model.py tokens
python launcher/model.py install
python launcher/model.py status
```

Run **pair** with the exact chrome-extension origin printed in settings, replacing the placeholder below. Paste the printed random secret into **Loopback pairing key** and save. Keep it private. Re-pairing after stopping rotates the secret.

```sh
python launcher/control.py pair chrome-extension://YOUR_EXTENSION_ID
python launcher/control.py start
python launcher/control.py status
```

To disable login startup and stop the service during removal, run the following commands.

```sh
python launcher/control.py disable-login
python launcher/control.py stop
```

Use **stop** or **restart** in place of **status**. The background monitor retries crashed processes up to two times. For optional login launch use **enable-login**. Undo with **disable-login** before moving the repository. These two commands manage a user Startup entry on Windows or an XDG autostart file on Linux. Startup is off by default. If a forced shutdown left .local/monitor.pid behind, check the process and port before removing a stale marker.

Use **python launcher/model.py remove** with the engine stopped to remove neural weights. Set COMPRESIX_THREADS (default 2) and COMPRESIX_IDLE (seconds, default 300) before starting. The bundled dependency selection uses CPU. COMPRESIX_CUDA=1 requests the CUDA provider if a compatible GPU build of ONNX Runtime is independently installed. GPU execution and memory usage remain unverified. For optional local vocabulary support place a trusted Hugging Face tokenizer.json in .local/DeepSeek, .local/Qwen or .local/Llama and restart. Exactness refers only to that specific file without special tokens. Check the file's model version and license yourself.

## Development and evaluation

Activate the virtual environment, build the extension and install the optional assets above. A project-local Node installation is also possible with pip install nodejs-wheel==24.19.0 inside the environment.

```sh
npm test
python -m pytest -q
ruff check engine server launcher benchmarks datasets tests
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/browser"
npx playwright install chromium
node tests/browser.mjs
node tests/integration.mjs
python -m datasets.generate
python -m benchmarks.run
python -m launcher.package
```

In PowerShell set $env:PLAYWRIGHT_BROWSERS_PATH to a project path instead of using export. Stop the background service before integration tests so port 8765 is free. Browser tests intercept the four URLs with local HTML. The integration test starts a temporary server and uses a real extension service worker.

Generated results include synthetic.jsonl, metrics.json, metrics.csv, report.md and two ZIPs under results/. Benchmarks run only on local synthetic inputs. The no_verification variant is isolated from the HTTP interface. Consult [PROGRESS.md](PROGRESS.md) for measured results and gaps.

## Trust and dependencies

The extension uses [Chromium content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) and esbuild to produce local Manifest V3 bundles. It stores settings, a pairing key and daily aggregates in local extension storage. No prompt history or telemetry is implemented. The service binds to 127.0.0.1:8765 and requires a bearer token on all routes. It checks Host, rejects mismatched Origin when present, limits requests to 64 KiB and turns off access logs. The key is stored in .local/pair.json. Protect the browser profile, project directory and local account. Plain loopback HTTP assumes a trusted local machine.

Authenticated GET endpoints are /v1/health, /v1/models, /v1/stats and /v1/capabilities. POST JSON to /v1/tokenize or /v1/compress with a text field. Compression accepts profile, min, budget (milliseconds) and attempts. POST text and candidate to /v1/verify for source spans and heuristic issues. See [FastAPI request body documentation](https://fastapi.tiangolo.com/tutorial/body/) and server/app.py.

Compresix uses the MIT license. Browser notices include [gpt-tokenizer](https://github.com/niieani/gpt-tokenizer) and [TOON](https://github.com/toon-format/toon). The optional [MiniLM NLI model](https://huggingface.co/cross-encoder/nli-MiniLM2-L6-H768) is Apache-2.0. Its pinned AVX2 quantized ONNX file is 82,823,063 bytes. The installer verifies all three model files by SHA-256. Weights and third-party Python packages are excluded from release archives.

### Optional public instruction benchmark

See [Databricks Dolly 15k](https://huggingface.co/datasets/databricks/databricks-dolly-15k) for dataset attribution and CC BY-SA 3.0 terms. The dataset stays outside release files. The comparison script checks its digest and uses only instruction fields after row 1,000. Run from the built source tree.

```sh
curl -fL https://huggingface.co/datasets/databricks/databricks-dolly-15k/resolve/main/databricks-dolly-15k.jsonl -o .cache/dolly.jsonl
python -c "from benchmarks.run import cases;import json;print(json.dumps(list(cases.values())))" | node benchmarks/compare-basic.mjs
```

For a paired comparison, save .cache/basic.mjs from the earlier build as .cache/before.mjs and pass that path as the final argument to compare-basic.mjs. The optional table example is synthetic and reported separately. See PROGRESS.md for the measured comparison.

## Userscript and Firefox builds

Compresix can be installed through a native extension or through Violentmonkey or Tampermonkey. Use one Compresix installation per chat tab. All targets share the same TypeScript compression core, site adapters and submission controller.

After `npm ci --cache .cache/npm`, run `npm run build` to produce the following files.

| Target | Build output |
| --- | --- |
| Chromium Manifest V3 | `dist/` |
| Firefox Manifest V3 | `results/firefox/` |
| Violentmonkey and Tampermonkey | `results/compresix.user.js` |

Run `python launcher/package.py` to package both extensions and the optional engine source as ZIPs in `results/`. Tagged builds automate packaging and publish versioned GitHub Release assets. Repository maintainers can enable **GitHub Actions** as the Pages source and push a numeric version tag such as `v0.1.0` to deploy the installation page and userscript update URL. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-a-github-pages-site)

### Userscript installation and permissions

1. Install Violentmonkey or Tampermonkey from its official distribution channel.
2. Open the released `compresix.user.js` file in the manager or paste the contents of a locally built script into its editor. Confirm the script metadata before saving.
3. Refresh ChatGPT, Gemini, Claude or DeepSeek. Compresix shows **Preview**, **Skip once** and **Settings** near compatible composers.
4. Under **Settings**, enable optimization for the current site. Check **Review before sending** if desired. Basic Mode works in the browser. Savings in Settings are estimates based on observed composer clears.

| Permission | Purpose |
| --- | --- |
| `@match` | Restricts execution to the four supported HTTPS hostnames. |
| `@noframes` | Runs the script in the top-level document. |
| `GM_getValue`, `GM_setValue` | Stores settings and aggregate estimated savings in manager storage. |
| `GM_addValueChangeListener` | Refreshes site options when settings change in another tab. |
| `GM_xmlhttpRequest`, `@connect 127.0.0.1` | Contacts the optional local engine at port 8765 with a bearer key. |

Executable dependencies are bundled. The script has no remote `@require` rules. Managers can use the versioned metadata and GitHub Pages URLs to install new releases. For Advanced Mode, install the engine as described above, pair with `python launcher/control.py pair userscript`, and start the service. Store the printed key in the inline Settings and select Advanced. Manager-specific loopback behavior still needs direct testing.

### Firefox installation

Open `about:debugging#/runtime/this-firefox` and use **Load Temporary Add-on** to select the built Firefox `manifest.json`. This installation ends when Firefox restarts. Persistent installations in standard Firefox require a Mozilla-signed extension. For local Advanced Mode, use the `moz-extension://…` origin shown in settings when pairing. [Mozilla temporary installation guide](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

### Verification status

The native extension and standalone userscript run in local Chromium fixtures. The userscript fixture provides simulated manager APIs. Direct Chrome, Brave, Firefox, Violentmonkey and Tampermonkey compatibility remains unverified. The build targets and installation instructions describe intended platforms. [Progress and test scope](PROGRESS.md)
