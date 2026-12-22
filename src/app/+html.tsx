import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />

        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />

        <title>Plannerly</title>

        <meta name="description" content="Plan together, travel better." />

        <meta name="theme-color" content="#001B48" />

        <link rel="manifest" href="/manifest.webmanifest" />

        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />

        <meta name="apple-mobile-web-app-capable" content="yes" />

        <meta name="apple-mobile-web-app-title" content="Plannerly" />

        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        <meta name="mobile-web-app-capable" content="yes" />

        <ScrollViewStyleReset />
      </head>

      <body>{children}</body>
    </html>
  );
}
