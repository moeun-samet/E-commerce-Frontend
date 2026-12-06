import React, { useState, useEffect, useCallback, useRef } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import {
  MapPin,
  Phone,
  Navigation,
  RefreshCw,
  LogOut,
  Sun,
  Moon,
  Truck,
  Package,
  Clock,
  CreditCard,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const normalizeApiBase = (url) => {
  const cleaned = (url || "http://localhost:8000/api/v1")
    .trim()
    .replace(/\/+$/, "");
  return cleaned.endsWith("/api/v1") ? cleaned : `${cleaned}/api/v1`;
};

const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);

export default function DriverPortalPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [sharingOrderId, setSharingOrderId] = useState(null);
  const [deliveringOrderId, setDeliveringOrderId] = useState(null);
  const [respondingOrderId, setRespondingOrderId] = useState(null);
  const [gpsStatus, setGpsStatus] = useState("");
  const watchIdRef = useRef(null);
  const sharingOrderIdRef = useRef(null);

  useEffect(() => {
    sharingOrderIdRef.current = sharingOrderId;
  }, [sharingOrderId]);

  const handleLogout = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    localStorage.removeItem("omni_admin_token");
    localStorage.removeItem("omni_admin_user");
    router.push("/login");
  }, [router]);

  const fetchAssignedOrders = useCallback(
    async (silent = false) => {
      const token = localStorage.getItem("omni_admin_token");
      if (!token) {
        handleLogout();
        return;
      }
      if (!silent) setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetch(`${API_BASE}/orders/driver/assigned`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          handleLogout();
          return;
        }
        if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || "Failed to load assigned deliveries");
        }
        const data = await res.json();
        const nextOrders = Array.isArray(data) ? data : [];
        setOrders(nextOrders);
        if (
          sharingOrderIdRef.current !== null &&
          !nextOrders.some((o) => o.id === sharingOrderIdRef.current)
        ) {
          if (watchIdRef.current !== null && navigator.geolocation) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          setSharingOrderId(null);
          setGpsStatus("");
        }
      } catch (err) {
        setErrorMsg(err.message || "Could not load assigned deliveries.");
      } finally {
        setLoading(false);
      }
    },
    [handleLogout]
  );

  useEffect(() => {
    const savedTheme = localStorage.getItem("omni_theme");
    const isDark =
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    const token = localStorage.getItem("omni_admin_token");
    if (!token) {
      router.push("/login");
      return;
    }

    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((me) => {
        if (me.role === "admin" || me.role === "cashier") {
          router.push("/");
          return;
        }
        if (me.role !== "driver") {
          handleLogout();
          return;
        }
        setUser(me);
        localStorage.setItem("omni_admin_user", JSON.stringify(me));
        fetchAssignedOrders();
      })
      .catch(() => handleLogout());

    const timer = setInterval(() => fetchAssignedOrders(true), 15000);
    return () => {
      clearInterval(timer);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [router, handleLogout, fetchAssignedOrders]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("omni_theme", next ? "dark" : "light");
  };

  const stopGpsSharing = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingOrderId(null);
    setGpsStatus("");
  };

  const startGpsSharing = (orderId) => {
    if (!navigator.geolocation) {
      setErrorMsg("Browser does not support GPS geolocation.");
      return;
    }
    stopGpsSharing();
    setSharingOrderId(orderId);
    setGpsStatus("Starting GPS...");

    const sendCoords = async (pos) => {
      const token = localStorage.getItem("omni_admin_token");
      if (!token) return;
      try {
        const res = await fetch(`${API_BASE}/orders/${orderId}/location`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        });
        if (res.status === 401) {
          handleLogout();
          return;
        }
        if (!res.ok) throw new Error("Failed to send GPS");
        setGpsStatus(
          `Live GPS active (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)})`
        );
      } catch (err) {
        setGpsStatus(`GPS error: ${err.message}`);
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      sendCoords,
      (err) => setGpsStatus(`GPS error: ${err.message}`),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  const handleDriverDecision = async (orderId, action) => {
    const token = localStorage.getItem("omni_admin_token");
    if (!token) {
      handleLogout();
      return;
    }
    setRespondingOrderId(orderId);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/driver/${action}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || `Failed to ${action} order`);
      }
      await fetchAssignedOrders(true);
    } catch (err) {
      setErrorMsg(err.message || `Could not ${action} order.`);
    } finally {
      setRespondingOrderId(null);
    }
  };

  const handleMarkDelivered = async (orderId) => {
    const token = localStorage.getItem("omni_admin_token");
    if (!token) {
      handleLogout();
      return;
    }
    setDeliveringOrderId(orderId);
    setErrorMsg("");
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/driver/deliver`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Failed to mark order as delivered");
      }
      if (sharingOrderId === orderId) {
        stopGpsSharing();
      }
      await fetchAssignedOrders(true);
    } catch (err) {
      setErrorMsg(err.message || "Could not mark order as delivered.");
    } finally {
      setDeliveringOrderId(null);
    }
  };

  const getMapHref = (order) =>
    order.delivery_latitude != null && order.delivery_longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${order.delivery_latitude},${order.delivery_longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          order.delivery_address || ""
        )}`;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <Head>
        <title>Driver Portal - Multi Shop</title>
        <link rel="icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" href="/omni-logo.png" />
      </Head>

      <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img
              src="/omni-logo.png"
              alt="Omni logo"
              className="h-9 w-9 rounded-xl object-cover"
            />
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <span>Driver Delivery Portal</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 uppercase font-bold">
                  Driver
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user?.full_name || user?.email || "Loading..."}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => fetchAssignedOrders()}
              aria-label="Refresh deliveries"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center space-x-1.5 hover:bg-rose-100 dark:hover:bg-rose-950 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {gpsStatus && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
            {gpsStatus}
          </div>
        )}

        {loading && orders.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
            Loading assigned deliveries...
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
            <Truck className="w-10 h-10 mx-auto text-slate-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              មិនទាន់មានការដឹកដែលបានចាត់តាំងទេ
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              When an admin assigns an order to you, it will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.map((order) => {
              const isSharing = sharingOrderId === order.id;
              return (
                <div
                  key={order.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-lg font-bold text-slate-900 dark:text-white">
                        Order #{order.id}
                      </span>
                      <p className="text-[11px] text-slate-400 flex items-center space-x-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(order.created_at).toLocaleString()}
                        </span>
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
                      {order.status}
                    </span>
                  </div>

                  <div className="space-y-2 text-sm">
                    <a
                      href={getMapHref(order)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start space-x-2 p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 text-blue-700 dark:text-blue-300 hover:bg-blue-100/70 transition"
                    >
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold underline decoration-dotted underline-offset-2">
                          {order.delivery_address || "Open Customer Map"}
                        </p>
                        <p className="text-[11px] opacity-80 mt-0.5">
                          {order.delivery_latitude != null &&
                          order.delivery_longitude != null
                            ? `ចុចដើម្បីបើកទីតាំង Pin (${order.delivery_latitude.toFixed(4)}, ${order.delivery_longitude.toFixed(4)})`
                            : "ចុចដើម្បីបើក Google Maps"}
                        </p>
                      </div>
                    </a>

                    {order.contact_phone && (
                      <a
                        href={`tel:${order.contact_phone}`}
                        className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600"
                      >
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold">{order.contact_phone}</span>
                      </a>
                    )}

                    {order.delivery_note && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg">
                        Note: {order.delivery_note}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center space-x-1">
                      <Package className="w-3.5 h-3.5" />
                      <span>Items</span>
                    </p>
                    {order.items?.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex justify-between text-xs text-slate-700 dark:text-slate-300"
                      >
                        <span>
                          <strong className="text-blue-600 dark:text-blue-400">
                            {it.quantity}x
                          </strong>{" "}
                          {it.product_name}
                        </span>
                        <span>${Number(it.subtotal).toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm font-bold">
                      <span className="flex items-center space-x-1 text-xs font-medium text-slate-500">
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{order.payment_method || "Cash on Delivery"}</span>
                      </span>
                      <span className="text-slate-900 dark:text-white">
                        ${Number(order.total_amount).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {order.driver_accept_status === "PENDING" ? (
                      <>
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-xl">
                          មានការចាត់តាំងថ្មី! សូមចុចទទួល ឬបដិសេធប្រសិនបើកំពុងរវល់។
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => handleDriverDecision(order.id, "accept")}
                            disabled={respondingOrderId === order.id}
                            className="py-2.5 px-3 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-60"
                          >
                            {respondingOrderId === order.id ? "..." : "ទទួលការដឹក"}
                          </button>
                          <button
                            onClick={() => handleDriverDecision(order.id, "decline")}
                            disabled={respondingOrderId === order.id}
                            className="py-2.5 px-3 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-60"
                          >
                            {respondingOrderId === order.id ? "..." : "កំពុងរវល់ / មិនទទួល"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() =>
                            isSharing ? stopGpsSharing() : startGpsSharing(order.id)
                          }
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition ${
                            isSharing
                              ? "bg-rose-600 hover:bg-rose-700 text-white"
                              : "bg-blue-600 hover:bg-blue-700 text-white"
                          }`}
                        >
                          <Navigation className="w-4 h-4" />
                          <span>
                            {isSharing
                              ? "បញ្ឈប់ការចែករំលែក GPS"
                              : "ចែករំលែកទីតាំង GPS ផ្ទាល់"}
                          </span>
                        </button>

                        <button
                          onClick={() => handleMarkDelivered(order.id)}
                          disabled={deliveringOrderId === order.id}
                          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {deliveringOrderId === order.id
                              ? "កំពុងរក្សាទុក..."
                              : "Mark Delivered (ដឹកជញ្ជូនរួចរាល់)"}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
