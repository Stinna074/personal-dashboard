"use client";

import { useEffect, useRef } from "react";
import { TIME_ZONE } from "@/lib/dates";

export function TradingViewChart({ dark }: { dark: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    el.appendChild(widget);
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js";
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbol: "OANDA:NAS100USD",
      width: "100%",
      height: 220,
      locale: "en",
      dateRange: "1D",
      colorTheme: dark ? "dark" : "light",
      isTransparent: true,
      autosize: false,
      timezone: TIME_ZONE,
    });
    el.appendChild(script);
  }, [dark]);
  return (
    <div>
      <div ref={ref} className="tradingview-widget-container min-h-[220px]" />
      {/* TradingView's free widgets ask to keep this credit link. */}
      <p className="tradingview-widget-copyright mt-1 text-right text-[11px] text-muted">
        <a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank" className="inline-block py-1 hover:text-fg">
          Chart by TradingView
        </a>
      </p>
    </div>
  );
}
