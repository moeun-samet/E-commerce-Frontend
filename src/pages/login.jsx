import React, { useState, useEffect, useRef, useCallback } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import {
  Lock,
  Mail,
  Sun,
  Moon,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const normalizeApiBase = (url) => {
  const cleaned = (url || "http://localhost:8000/api/v1").trim().replace(/\/+$/, "");
  return cleaned.endsWith("/api/v1") ? cleaned : `${cleaned}/api/v1`;
};

const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);
const GOOGLE_CLIENT_ID = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const googleBtnRef = useRef(null);
  const telemetryRef = useRef({
    device_timezone:
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : undefined,
    device_utc_offset_mins: -new Date().getTimezoneOffset(),
    location_permission: "pending",
  });

  const captureBrowserTelemetry = useCallback((maxWaitMs = 700) => {
    const base = {
      device_timezone:
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : undefined,
      device_utc_offset_mins: -new Date().getTimezoneOffset(),
    };
    if (
      telemetryRef.current?.latitude != null &&
      telemetryRef.current?.longitude != null
    ) {
      return Promise.resolve({ ...base, ...telemetryRef.current });
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      return Promise.resolve({ ...base, location_permission: "unavailable" });
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (extra) => {
        telemetryRef.current = { ...base, ...extra };
        if (!settled) {
          settled = true;
          resolve(telemetryRef.current);
        } else if (extra?.latitude != null && extra?.longitude != null) {
          // Late GPS lock resolved after quick login: quietly attach GPS to latest log
          const token = localStorage.getItem("omni_admin_token");
          if (token) {
            fetch(`${API_BASE}/auth/session-open`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                source: "Admin Web Portal",
                quiet_gps_update: true,
                ...base,
                ...extra,
              }),
            }).catch(() => {});
          }
        }
      };
      const timer = setTimeout(() => done({ location_permission: "timeout" }), maxWaitMs);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(timer);
          done({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            location_accuracy_m: pos.coords.accuracy,
            location_permission: "granted",
          });
        },
        () => {
          clearTimeout(timer);
          done({ location_permission: "denied" });
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
      );
    });
  }, []);

  // Init theme
  useEffect(() => {
    const savedTheme = localStorage.getItem("omni_theme");
    const isDark = savedTheme === "dark" || (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Check if already logged in with valid token
    const token = localStorage.getItem("omni_admin_token");
    if (token) {
      fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(async (res) => {
          if (res.ok) {
            const me = await res.json();
            router.push(me?.role === "driver" ? "/driver" : "/");
          } else {
            localStorage.removeItem("omni_admin_token");
            localStorage.removeItem("omni_admin_user");
          }
        })
        .catch(() => {
          localStorage.removeItem("omni_admin_token");
          localStorage.removeItem("omni_admin_user");
        });
    }
  }, [router]);

  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("omni_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("omni_theme", "light");
    }
  };

  const handleGoogleResponse = useCallback(
    async (response) => {
      if (!response?.credential) return;
      setErrorMsg("");
      setLoading(true);
      try {
        const telemetry = await captureBrowserTelemetry();
        const res = await fetch(`${API_BASE}/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_token: response.credential, ...telemetry }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Google authentication failed");
        }
        if (!["admin", "cashier", "driver"].includes(data.user?.role)) {
          throw new Error(
            "Access denied: Only Admin, Cashier, or Driver accounts can sign in here."
          );
        }
        localStorage.setItem("omni_admin_token", data.access_token);
        localStorage.setItem("omni_admin_user", JSON.stringify(data.user));
        router.push(data.user?.role === "driver" ? "/driver" : "/");
      } catch (err) {
        setErrorMsg(err.message || "Google sign-in failed.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleResponse,
        use_fedcm_for_prompt: true,
        use_fedcm_for_button: true,
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: darkMode ? "filled_black" : "outline",
        size: "large",
        width: 360,
        text: "continue_with",
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", initGoogle);
      return () => existingScript.removeEventListener("load", initGoogle);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.body.appendChild(script);
  }, [darkMode, handleGoogleResponse]);

  useEffect(() => {
    captureBrowserTelemetry(5000);
  }, [captureBrowserTelemetry]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const telemetry = await captureBrowserTelemetry();
      const res = await fetch(`${API_BASE}/auth/admin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...telemetry }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Authentication failed");
      }

      // Store token and user
      localStorage.setItem("omni_admin_token", data.access_token);
      localStorage.setItem("omni_admin_user", JSON.stringify(data.user));

      router.push(data.user?.role === "driver" ? "/driver" : "/");
    } catch (err) {
      setErrorMsg(err.message || "Failed to sign in. Please verify credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <Head>
        <title>Login - Multi Shop Admin Portal</title>
        <link rel="icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" href="/omni-logo.png" />
      </Head>

      {/* Top Bar with Theme Toggle */}
      <div className="flex items-center justify-between p-6 max-w-7xl w-full mx-auto">
        <div className="flex items-center space-x-3">
          <img
            src="/omni-logo.png"
            alt="Omni POS & Delivery logo"
            className="h-10 w-10 rounded-xl object-cover shadow-lg shadow-blue-500/25"
          />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Multi Shop Admin Portal</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Enterprise POS & Dispatch System</p>
          </div>
        </div>

        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-md mx-auto p-4 sm:p-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 mb-3 border border-blue-100 dark:border-blue-900">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Sign In to Dashboard</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authorized personnel only (Admin, Cashier &amp; Driver)
            </p>
          </div>

          {errorMsg && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start space-x-3">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/30 flex items-center justify-center space-x-2 transition disabled:opacity-60"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {GOOGLE_CLIENT_ID && (
            <div className="mt-6">
              <div className="relative flex items-center justify-center mb-4">
                <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
                <span className="bg-white dark:bg-slate-900 px-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Or
                </span>
                <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
              </div>
              <div className="flex justify-center">
                <div ref={googleBtnRef} />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Footer Info */}
      <footer className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        <p>Omni Delivery & Enterprise POS System • Secured with JWT & PostgreSQL</p>
      </footer>
    </div>
  );
}
