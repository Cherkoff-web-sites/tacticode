import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  apiAdminRequestCode,
  apiGetDevices,
  apiGetAdminUserDetails,
  apiGetAdminUsers,
  apiAdminDeleteUserDevice,
  apiAdminClearUserSubscriptions,
  apiAdminDeleteUserSubscription,
  apiGetMe,
  apiLogin,
  apiLogout,
  apiDeleteDevice,
  apiRenameDevice,
  apiDeleteAdminUser,
  apiUpdateProfileDetails,
  apiUpdateMyPassword,
  apiGetSubscriptions,
  apiGetSubscriptionHistory,
  apiGetSubscriptionPlans,
  apiActivateSubscription,
  apiGetNews,
} from "../api/client";
import { newsItems as fallbackNewsItems } from "../data";
import {
  consumePendingSubscriptionPurchase,
  formatMoscowDateOnly,
  formatRemainingDetails,
  getLastInclusiveActiveDate,
  savePendingSubscriptionPurchase,
} from "../utils/subscriptionDisplay";

const AppContext = createContext(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export function AppProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [subscriptionHistory, setSubscriptionHistory] = useState([]);
  const [devices, setDevices] = useState([]);
  const [activeModal, setActiveModal] = useState(null);
  const [period, setPeriod] = useState("year");
  const [subscriptionPlans, setSubscriptionPlans] = useState({
    monthEnabled: true,
    yearEnabled: true,
    demoEnabled: false,
    monthDemoMinutes: 7,
    yearDemoMinutes: 60,
  });
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [deviceToRemove, setDeviceToRemove] = useState(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [displayedNewsCount, setDisplayedNewsCount] = useState(8);
  const [newsModalItem, setNewsModalItem] = useState(null);
  const [newsItems, setNewsItems] = useState(fallbackNewsItems);
  const [isNewsLoading, setIsNewsLoading] = useState(false);
  const [authMode, setAuthMode] = useState("login"); // "login" | "register"
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [codePurpose, setCodePurpose] = useState(null); // 'register' | 'reset' | 'change_login'
  const [codeEmail, setCodeEmail] = useState("");
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [isAuthResolved, setIsAuthResolved] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [isAdminUsersLoading, setIsAdminUsersLoading] = useState(false);

  const isLoggedIn = !!user;

  // Бэк отдаёт sportId; для карточек в ЛК нужен id (тот же ключ, что в subscriptionItems)
  const normalizeSubs = (subs) =>
    (subs || []).map((s) => ({
      ...s,
      dbId: s.dbId ?? (typeof s.id === "number" ? s.id : undefined),
      id: s.sportId ?? s.id,
    }));

  const clearAuthorizedData = () => {
    setSubscriptions([]);
    setSubscriptionHistory([]);
    setDevices([]);
    setAdminUsers([]);
    setActiveModal(null);
    setDeviceToRemove(null);
  };

  const loadAuthorizedData = async ({ includeUser = false } = {}) => {
    const requests = [
      apiGetDevices(),
      apiGetSubscriptions(),
      apiGetSubscriptionHistory(),
    ];

    if (includeUser) {
      requests.unshift(apiGetMe());
    }

    const results = await Promise.all(requests);

    const me = includeUser ? results[0] : null;
    const devicesResult = includeUser ? results[1] : results[0];
    const subsResult = includeUser ? results[2] : results[1];
    const historyResult = includeUser ? results[3] : results[2];

    if (me) {
      setUser(me);
    }

    setDevices(devicesResult || []);
    setSubscriptions(normalizeSubs(subsResult).map(enrichSubscription));
    setSubscriptionHistory(historyResult || []);

    return {
      user: me,
      devices: devicesResult || [],
      subscriptions: subsResult || [],
      history: historyResult || [],
    };
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await loadAuthorizedData({ includeUser: true });
      } catch {
        apiLogout();
        setUser(null);
        clearAuthorizedData();
      } finally {
        setIsAuthResolved(true);
      }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadNews = async () => {
      setIsNewsLoading(true);
      try {
        const items = await apiGetNews();
        if (!cancelled && Array.isArray(items) && items.length > 0) {
          setNewsItems(items);
        }
      } catch (err) {
        console.error("Failed to load news:", err);
      } finally {
        if (!cancelled) setIsNewsLoading(false);
      }
    };
    loadNews();
    return () => {
      cancelled = true;
    };
  }, []);

  const reloadNews = async () => {
    const items = await apiGetNews();
    if (Array.isArray(items)) {
      setNewsItems(items);
    }
    return items;
  };

  useEffect(() => {
    if (
      !isLoggedIn ||
      !(location.pathname === "/lk" || location.pathname === "/admin" || location.pathname.startsWith("/admin/"))
    ) {
      return;
    }

    loadAuthorizedData({ includeUser: true }).catch((err) => {
      console.error("Failed to refresh LK data:", err);
      apiLogout();
      setUser(null);
      clearAuthorizedData();
    });
  }, [isLoggedIn, location.pathname]);

  const enrichSubscription = (sub) => {
    if (!sub.startedAt || !sub.expiresAt) {
      return {
        ...sub,
        status: "inactive",
        purchasedStatus: "active",
        since: "",
        until: "",
        details: "Подписка неактивна",
      };
    }

    const now = Date.now();
    const startMs = new Date(sub.startedAt).getTime();
    const endMs = new Date(sub.expiresAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      return {
        ...sub,
        status: "inactive",
        purchasedStatus: "active",
        since: "",
        until: "",
        details: "Подписка неактивна",
      };
    }

    const totalMs = Math.max(endMs - startMs, 1);
    const remainingMs = Math.max(endMs - now, 0);

    let status = "inactive";
    let details = "Подписка неактивна";

    if (remainingMs <= 0) {
      status = "expired";
      details = "Подписка истекла";
    } else {
      details = formatRemainingDetails({
        remainingMs,
        totalMs,
        expiresAt: sub.expiresAt,
        now,
      });
      const warningThresholdMs = totalMs * 0.15;
      status = remainingMs <= warningThresholdMs ? "warning" : "active";
    }

    const lastActive = getLastInclusiveActiveDate(endMs);
    const sinceLabel = `Активна с ${formatMoscowDateOnly(startMs)}`;
    const untilLabel = lastActive ? formatMoscowDateOnly(lastActive) : "";

    return {
      ...sub,
      status,
      purchasedStatus: "active",
      since: sinceLabel,
      until: untilLabel,
      details,
    };
  };

  // Тик обновления таймера подписок (каждую секунду)
  useEffect(() => {
    if (!subscriptions.length) return undefined;
    const id = setInterval(() => {
      setSubscriptions((prev) => prev.map(enrichSubscription));
    }, 1000);
    return () => clearInterval(id);
  }, [subscriptions.length]);

  const loadSubscriptionPlans = async () => {
    const plans = await apiGetSubscriptionPlans();
    const next = {
      monthEnabled: plans?.monthEnabled !== false,
      yearEnabled: plans?.yearEnabled !== false,
      demoEnabled: Boolean(plans?.demoEnabled),
      monthDemoMinutes: Number(plans?.monthDemoMinutes) > 0 ? Number(plans.monthDemoMinutes) : 7,
      yearDemoMinutes: Number(plans?.yearDemoMinutes) > 0 ? Number(plans.yearDemoMinutes) : 60,
    };
    setSubscriptionPlans(next);
    setPeriod((prev) => {
      if (prev === "month" && next.monthEnabled) return "month";
      if (prev === "year" && next.yearEnabled) return "year";
      if (next.monthEnabled) return "month";
      if (next.yearEnabled) return "year";
      return prev;
    });
    return next;
  };

  useEffect(() => {
    loadSubscriptionPlans().catch(() => {
      /* keep defaults */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resumePendingSubscriptionPurchase = () => {
    const pending = consumePendingSubscriptionPurchase();
    if (!pending?.id) return false;
    if (pending.period === "month" || pending.period === "year") {
      setPeriod(pending.period);
    }
    setActiveModal({
      id: pending.id,
      title: pending.title || "",
      mode: "buy",
    });
    return true;
  };

  const beginSubscriptionCheckout = ({ subscriptionId, title, period: selectedPeriod }) => {
    const nextPeriod =
      selectedPeriod === "month" || selectedPeriod === "year" ? selectedPeriod : period;
    if (!isLoggedIn) {
      savePendingSubscriptionPurchase({
        id: subscriptionId,
        title: title || "",
        period: nextPeriod,
      });
      setPeriod(nextPeriod);
      setLoginModalOpen(true);
      return { needsAuth: true };
    }
    setPeriod(nextPeriod);
    setActiveModal({
      id: subscriptionId,
      title: title || "",
      mode: "buy",
    });
    return { needsAuth: false };
  };

  const activateSubscription = async ({ subscriptionId, period, method }) => {
    try {
      const data = await apiActivateSubscription({
        sportId: subscriptionId,
        plan: period,
        method,
      });
      setSubscriptions(normalizeSubs(data?.subscriptions || []).map(enrichSubscription));
      setSubscriptionHistory(data?.history || []);
    } catch (err) {
      console.error("Failed to activate subscription:", err);
      throw err;
    }
  };

  const setLoginModalOpenSafe = (v) => setLoginModalOpen(v);

  const handleDownloadClick = () => setDownloadModalOpen(true);

  const registerCurrentDevice = async () => {
    // Браузерные сессии не регистрируем: в квоту и ЛК попадают только устройства приложения (UE5).
    return null;
  };

  const removeDevice = async (deviceId) => {
    const { deletedCurrentDevice } = await apiDeleteDevice(deviceId);
    setDevices((prev) => prev.filter((device) => device.id !== deviceId));
    if (deletedCurrentDevice) {
      apiLogout();
      setUser(null);
      clearAuthorizedData();
      navigate("/");
    }
    return { deletedCurrentDevice };
  };

  const renameDevice = async (deviceId, displayName) => {
    const updatedDevice = await apiRenameDevice(deviceId, displayName);
    setDevices((prev) => prev.map((device) => (device.id === deviceId ? updatedDevice : device)));
    return updatedDevice;
  };

  const handleLogout = () => {
    apiLogout();
    setUser(null);
    clearAuthorizedData();
    navigate("/");
  };

  // Для превью: переключить состояние "залогинен" без бэкенда
  const setDemoLoggedIn = (v) => {
    setUser(v ? { id: 1 } : null);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    setIsAuthLoading(true);
    try {
      const identifier = String(login || "").trim();
      const loggedUser = await apiLogin({ identifier, password });
      setUser(loggedUser);

      await registerCurrentDevice();

      await loadAuthorizedData({ includeUser: true });

      setLoginModalOpen(false);
      setPassword("");
      if (!resumePendingSubscriptionPurchase()) {
        navigate("/lk");
      }
    } catch (err) {
      if (err?.code === "SUPER_ADMIN_CODE_REQUIRED") {
        const adminEmail = String(err.email || login || "").trim().toLowerCase();

        try {
          await apiAdminRequestCode({ email: adminEmail });
          setCodePurpose("admin_login");
          setCodeEmail(adminEmail);
          setCodeModalOpen(true);
          setLoginModalOpen(false);
          setPassword("");
          return;
        } catch (requestCodeErr) {
          setLoginError(requestCodeErr.message || "Не удалось отправить код");
          clearAuthorizedData();
          return;
        }
      }

      apiLogout();
      setUser(null);
      setLoginError(err.message || "Ошибка авторизации");
      clearAuthorizedData();
    } finally {
      setIsAuthLoading(false);
    }
  };

  const loadAdminUsers = async () => {
    if (user?.role !== "super_admin") {
      setAdminUsers([]);
      return [];
    }

    setIsAdminUsersLoading(true);
    try {
      const users = await apiGetAdminUsers();
      setAdminUsers(users);
      return users;
    } finally {
      setIsAdminUsersLoading(false);
    }
  };

  const getAdminUserDetails = async (id) => apiGetAdminUserDetails(id);

  const removeAdminUserDevice = async (userId, deviceId) => {
    await apiAdminDeleteUserDevice(userId, deviceId);
    const updatedDetails = await apiGetAdminUserDetails(userId);
    await loadAdminUsers();
    return updatedDetails;
  };

  const clearAdminUserSubscriptions = async (userId) => {
    await apiAdminClearUserSubscriptions(userId);
    const updatedDetails = await apiGetAdminUserDetails(userId);
    await loadAdminUsers();
    return updatedDetails;
  };

  const removeAdminUserSubscription = async (userId, subscriptionId) => {
    await apiAdminDeleteUserSubscription(userId, subscriptionId);
    const updatedDetails = await apiGetAdminUserDetails(userId);
    await loadAdminUsers();
    return updatedDetails;
  };

  const removeAdminUser = async (id) => {
    await apiDeleteAdminUser(id);
    setAdminUsers((prev) => prev.filter((item) => item.id !== id));
  };

  const saveProfileDetails = async ({ surname, firstName, birthDate, club }) => {
    const updatedUser = await apiUpdateProfileDetails({ surname, firstName, birthDate, club });
    setUser(updatedUser);
    await loadAuthorizedData();
    return updatedUser;
  };

  const changeMyPassword = async ({ password: nextPassword }) => {
    const updatedUser = await apiUpdateMyPassword({ password: nextPassword });
    setUser(updatedUser);
    await loadAuthorizedData();
    return updatedUser;
  };

  const value = {
    user,
    setUser,
    isLoggedIn,
    isAuthResolved,
    adminUsers,
    isAdminUsersLoading,
    loginModalOpen,
    setLoginModalOpen: setLoginModalOpenSafe,
    login,
    setLogin,
    password,
    setPassword,
    loginError,
    isAuthLoading,
    authMode,
    setAuthMode,
    handleLoginSubmit,
    handleDownloadClick,
    handleLogout,
    subscriptions,
    setSubscriptions,
    subscriptionHistory,
    setSubscriptionHistory,
    devices,
    setDevices,
    activeModal,
    setActiveModal,
    period,
    setPeriod,
    subscriptionPlans,
    loadSubscriptionPlans,
    deviceToRemove,
    setDeviceToRemove,
    historyModalOpen,
    setHistoryModalOpen,
    logoutModalOpen,
    setLogoutModalOpen,
    displayedNewsCount,
    setDisplayedNewsCount,
    newsItems,
    isNewsLoading,
    reloadNews,
    newsModalItem,
    setNewsModalItem,
    codeModalOpen,
    setCodeModalOpen,
    codePurpose,
    setCodePurpose,
    codeEmail,
    setCodeEmail,
    downloadModalOpen,
    setDownloadModalOpen,
    activateSubscription,
    beginSubscriptionCheckout,
    resumePendingSubscriptionPurchase,
    loadAuthorizedData,
    loadAdminUsers,
    getAdminUserDetails,
    removeAdminUserDevice,
    clearAdminUserSubscriptions,
    removeAdminUserSubscription,
    removeAdminUser,
    registerCurrentDevice,
    removeDevice,
    renameDevice,
    saveProfileDetails,
    changeMyPassword,
    setDemoLoggedIn
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
