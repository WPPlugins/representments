The TypeScript source of assets/app.js and assets/app.css, as bundled.
assets/app.js is built from src/woo-app/main.tsx by scripts/woo/build-plugin.ts
with esbuild (unminified), and assets/app.css from src/woo-app/app.css with Tailwind,
followed by the CSS esbuild writes for the CSS modules it bundles (Marlo's face).

React is not bundled: the app uses the copy WordPress loads through its react,
react-dom and react-jsx-runtime scripts.

Open-source packages in the bundle, at these versions:
  @rive-app/canvas-lite@2.50.0
  tailwindcss 4.1.13 (MIT), compiled into assets/app.css

To rebuild, install these build tools at these exact versions:
  esbuild@0.28.0
  postcss@8.5.15
  @tailwindcss/postcss@4.1.13
  tailwindcss@4.1.13
