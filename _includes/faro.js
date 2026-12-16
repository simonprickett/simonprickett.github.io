// Grafana Faro (frontend observability), loaded from CDN: no build step.
// Included from cookie-consent.html, so it only runs once cookies are approved.
(function () {
    var webSdkScript = document.createElement("script");
    webSdkScript.src = "https://unpkg.com/@grafana/faro-web-sdk@2/dist/bundle/faro-web-sdk.iife.js";

    webSdkScript.onload = function () {
        window.GrafanaFaroWebSdk.initializeFaro({
            url: "https://faro-collector-prod-eu-west-2.grafana.net/collect/8f88defa76cff912e214ce2a463a5492",
            app: {
                name: "personal-website",
                version: "1.0.0",
                environment: "production"
            },
            // Sample 100% of sessions (this also governs session replay).
            sessionTracking: {
                samplingRate: 1
            }
        });

        // Custom events. These only fire for visitors who approved the banner on the real domain.
        var faro = window.GrafanaFaroWebSdk.faro;

        // Outbound link clicks. Query strings and fragments are dropped from the URL.
        document.addEventListener("click", function (e) {
            var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
            if (link && link.hostname && link.hostname !== location.hostname &&
                (link.protocol === "http:" || link.protocol === "https:")) {
                faro.api.pushEvent("outbound_link_click", {
                    destination: link.origin + link.pathname,
                    destination_host: link.hostname,
                    page: location.pathname
                });
            }
        });

        // Site search. Records how many results came back and how long it took, but not the
        // search term itself.
        if (typeof window.lunr_search === "function") {
            var originalLunrSearch = window.lunr_search;
            window.lunr_search = function (term) {
                var started = performance.now();
                var result = originalLunrSearch.apply(this, arguments);
                if (term) {
                    faro.api.pushEvent("site_search", {
                        result_count: String(document.querySelectorAll("#lunrsearchresults a .title").length),
                        duration_ms: String(Math.round(performance.now() - started)),
                        page: location.pathname
                    });
                }
                return result;
            };
        }

        // Instrumentations must be added after the Web SDK has loaded and been initialized.
        var webTracingScript = document.createElement("script");
        webTracingScript.src = "https://unpkg.com/@grafana/faro-web-tracing@2/dist/bundle/faro-web-tracing.iife.js";
        webTracingScript.onload = function () {
            window.GrafanaFaroWebSdk.faro.instrumentations.add(
                new window.GrafanaFaroWebTracing.TracingInstrumentation()
            );
        };
        document.head.appendChild(webTracingScript);

        var replayScript = document.createElement("script");
        replayScript.src = "https://unpkg.com/@grafana/faro-instrumentation-replay@2/dist/bundle/faro-instrumentation-replay.iife.js";
        replayScript.onload = function () {
            window.GrafanaFaroWebSdk.faro.instrumentations.add(
                new window.GrafanaFaroInstrumentationReplay.ReplayInstrumentation({
                    // Faro masks ALL text by default (maskTextSelector: '*'). This is a public site,
                    // so only mask text that is explicitly marked with the .grafana-mask class.
                    maskTextSelector: '.grafana-mask',
                    // Input values stay masked (Faro's default maskAllInputs: true).
                    // Only block explicitly marked elements and hidden inputs.
                    blockSelector: '.grafana-block, input[type="hidden"]',
                    ignoreSelector: '.grafana-ignore'
                })
            );
        };
        document.head.appendChild(replayScript);
    };

    document.head.appendChild(webSdkScript);
})();
