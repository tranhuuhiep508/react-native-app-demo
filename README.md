# Market Lab

Market Lab is a local paper trading demo for Vietnamese equities. Android, iOS, and web share the same Expo app and connect over WebSocket. The Node.js server simulates quotes, trades, and paper executions for 12 companies listed on the Ho Chi Minh Stock Exchange (HOSE).

## Run locally

Install Node.js 24 and run:

```sh
npm ci
npm run server
```

The server listens on port 8787. Check `http://127.0.0.1:8787/health` for status. Set `HOST=127.0.0.1` for same-machine testing, or set `PORT` to use a different port.

In another terminal, choose a target.

| Target | Start |
| --- | --- |
| Web development | Run `npm run web` and open the URL printed by Expo. |
| Web performance | Run `npm run build:web`, then `npx expo serve --port 8081`. |
| Android or iOS | Install Expo Go compatible with SDK 58, run `npm run start`, and open the project using the QR code. With an emulator or simulator, press **a** or **i** in Expo CLI. |
| Android or iOS performance | Run `npm run start -- --no-dev --minify` and reopen the project in Expo Go. Use a physical device for comparable measurements. |

By default the browser connects to port 8787 on the page's hostname. Android defaults to the Android Emulator's host address, `10.0.2.2`. The iOS Simulator defaults to `127.0.0.1`. For physical devices, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_NATIVE_WS_URL=ws://YOUR_LAN_IP:8787/ws`. Keep the phone and host on the same network and allow local network access if the device asks. `EXPO_PUBLIC_WS_URL` sets an explicit endpoint for both web and native. The native-specific variable takes precedence on Android and iOS. Restart Expo after changing either URL. With a Windows-hosted emulator and a server running inside WSL, verify that Windows can reach port 8787. Run the server on the Windows host if the WSL endpoint is unreachable.

### Windows Android emulator

Boot the emulator from Android Studio and install Expo Go for SDK 58. Keep the web preview on port 8081 and run Metro separately for Android.

```sh
REACT_NATIVE_PACKAGER_HOSTNAME=10.0.2.2 npm run start -- --go --no-dev --minify --port 8082
```

Allow Expo Go's local network permission, then use **Enter URL** to open `exp://10.0.2.2:8082`. In Market Lab, **Performance** should show `ws://10.0.2.2:8787/ws`.

### Physical iPhone

Join the computer's Wi‑Fi and install Expo Go. Start the backend on an address the phone can reach. Check `http://YOUR_LAN_IP:8787/health` in Safari first. On Windows with WSL2 in NAT mode, use a Windows-hosted service or forward the Metro and feed ports to WSL on your private network. [Microsoft WSL networking guide](https://learn.microsoft.com/en-us/windows/wsl/networking)

```sh
REACT_NATIVE_PACKAGER_HOSTNAME=YOUR_LAN_IP EXPO_PUBLIC_NATIVE_WS_URL=ws://YOUR_LAN_IP:8787/ws \
  npm run start -- --go --no-dev --minify --port 8083
```

Scan the Metro QR code with the iPhone camera and allow Expo Go's local network permission. Open FPT and use the same three profiles in **Performance**.

## Try the trading flow

Search by ticker or company in **Markets** or use the ticker dropdown in the header. Selecting a ticker opens **Trade** with its one-minute chart, order book, recent trades, and paper order ticket. Review and confirm a paper buy with a limit below the current price, then open **Orders** to see and cancel it. A paper buy with a limit above the recent trade prices will fill on the next simulated trade at or below the limit. Sell limits work in the opposite direction. Fills apply to the full paper order quantity. A reload starts a new paper session, and a temporary network disconnect resumes the existing session.

## Measure performance

On **Trade**, open **Performance**, select a feed profile, then select **Run benchmark**. A run seeds the event generator for repeatable workloads, warms up for 10 seconds, then samples for 60 seconds. The market and open paper orders continue from their current state. Stay on **Trade** for chart measurements. Close the panel to interact with the chart and order form during the run, then reopen it for the results.

- Compare a single foreground client at a time. Record device, OS, browser or Expo Go, build mode, and connection type.
- At 1,000 events/s, check for at least 950 received events/s, zero gaps and reconnects, and a usable chart and ticket. At 5,000 events/s, record degradation and check recovery. The panel reports JavaScript animation frame intervals and the time from app publication to the chart renderer's next animation frame after applying data. The mobile chart measurement includes the WebView bridge.
- To get a transport baseline without a UI, run the CLI against the same server. Run each profile separately.

```sh
npm run bench -- --rate 100
npm run bench -- --rate 1000
npm run bench -- --rate 5000
```

Use `--url` or `--symbol` to override the CLI defaults. The CLI also reports the bytes received during the sample.

## Verification

Run `npm test` for the reducer and real WebSocket integration tests, `npm run typecheck` for the TypeScript check, and `npm run build:native` to export the Android and iOS Hermes bundles.

### Compatibility matrix

| Target | Bundle | Runtime verification |
| --- | --- | --- |
| Web | Production export passed | Chromium desktop and mobile-width tested. Chart, symbol changes, book and trades, paper fill/cancel, and performance controls passed. |
| Android | Hermes export passed | Android 17 emulator tested in Expo Go. Live chart, order book, recent trades, paper orders, and all three feed profiles verified. |
| iOS | Hermes export passed | Runtime and benchmarks pending a physical iPhone. |

### Single-client transport baseline

Measured on the local Linux/WSL host, with 10 seconds of warm-up and 60 seconds of sampling for each rate.

| Target events/s | Received events/s | Sequence gaps | Reconnects |
| ---: | ---: | ---: | ---: |
| 100 | 98 | 0 | 0 |
| 1,000 | 985 | 0 | 0 |
| 5,000 | 4,922 | 0 | 0 |

### Web performance

Measured with the production web export in headless Google Chrome 153 on the local WSL2 host with an Intel Core Ultra 7 258V. The 1,000 and 5,000 events/s runs included chart panning and placing and cancelling a paper order during the sample.

| Target events/s | Received events/s | Gaps | Reconnects | p95 JS frame interval | p95 chart acknowledgement |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 99 | 0 | 0 | 19.5 ms | 12.8 ms |
| 1,000 | 987 | 0 | 0 | 27.9 ms | 21.5 ms |
| 5,000 | 4,938 | 0 | 0 | 19.9 ms | 20.8 ms |

### Android emulator performance

Measured in Expo Go 58.0.6 with a minified production-mode JavaScript bundle on the Windows Medium Phone AVD. The emulator ran Android 17 (API 37) in portrait with four x86-64 virtual CPUs and 2 GB of RAM. It used the same FPT WebSocket profiles and sample windows as the Chrome baseline. The 1,000 and 5,000 events/s samples included chart panning and paper-order submission, and cancellation was verified at the stress rate.

| Target events/s | Received events/s | Gaps | Reconnects | p95 JS frame interval | p95 chart acknowledgement |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 99 | 0 | 0 | 60.5 ms | 93.9 ms |
| 1,000 | 988 | 0 | 0 | 99.7 ms | 309.1 ms |
| 5,000 | 4,953 | 0 | 0 | 1,543.7 ms | 2,556.2 ms |

The 100 events/s result comes from a portrait rerun immediately after the stress profile. The app switched back to the low-rate feed with zero gaps or reconnects, and p95 chart acknowledgement fell from 2,556.2 ms to 93.9 ms.

[TradingView Lightweight Charts™](https://www.tradingview.com/)  
Copyright (с) 2025 TradingView, Inc.
