import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  appId: "in.dealerhisab.app",
  appName: "DealerHisab",
  webDir: "out",
  android: {
    // Portal requests go through native HTTP (CapacitorHttp), not the WebView.
    allowMixedContent: false,
  },
}

export default config
