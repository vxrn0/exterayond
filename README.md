# exterayond

Unofficial web client inspired by [exteraless](https://github.com/exteraless/exteraless), built on [Telegram Web K](https://github.com/morethanwords/tweb) for desktop browsers on Linux, BSD, macOS, and Windows.

![exterayond — the app](.github/preview.webp)

The port is in progress. See the [unified roadmap](docs/ROADMAP.md), [feature checklist](docs/exterayond-feature-checklist.md), [source inventory](docs/exteraless-feature-inventory.md), [task log](docs/tasks/README.md), and [current state](docs/tasks/CURRENT.md).

Updates: [@exterayond](https://t.me/exterayond).

## Development

Requires Node.js 22.18+ or 24.11+ and pnpm 11.16.0:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm start
```

The dev server listens on `http://localhost:8080/` by default. Run focused tests with:

```sh
corepack pnpm exec vitest run <test-file> --maxWorkers=1
```

## Production build

```sh
corepack pnpm run build
node scripts/server.js 0 8080 --dist
```

For static hosting (such as Cloudflare Pages), `corepack pnpm run build:pages` assembles `dist-pages/` (`public/` + `dist/` + `_headers`, without source maps). Generated bundles and source maps are not tracked in git.

## License and attribution

exterayond is an unofficial project and is not affiliated with Telegram. It is based on Telegram Web K by Eduard Kuzmenko and contributors, itself based on Webogram; Android behavior is referenced from exteraless and its upstream projects.

Distributed under [GPL-3.0](LICENSE.md). Third-party notices and licenses are kept in the source tree and in [third-party attribution](docs/attribution.md).
