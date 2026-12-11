import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import BaseModal from "../components/BaseModal";
import { useApp } from "../context/AppContext";
import { subscriptionItems } from "../data";
import {
  apiCreateAdminNews,
  apiDeleteAdminNews,
  apiGetAdminNews,
  apiUpdateAdminNews,
} from "../api/client";
import { AdminContentSection } from "./AdminContentSection";

const secondButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-[#00459D] bg-[#F2F5FA] cursor-pointer transition-colors md:hover:bg-[#00459D] md:hover:text-white active:bg-[#003982] active:text-white";
const primaryModalButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-white bg-[#00459D] cursor-pointer transition-colors md:hover:bg-[#F2F5FA] md:hover:text-[#00459D] active:bg-[#D9E3F1] active:text-[#00459D]";
const smallActionButtonClass =
  "inline-flex items-center justify-center rounded-full border-none px-[16px] py-[10px] text-[14px] md:text-[16px] leading-[1.25] font-light cursor-pointer transition-colors bg-[#F2F5FA] text-[#00459D] md:hover:bg-[#00459D] md:hover:text-white active:bg-[#003982] active:text-white";
const adminTextareaClass =
  "w-full min-h-[140px] rounded-[16px] border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D] resize-y";

const EMPTY_NEWS_FORM = {
  title: "",
  description: "",
  imageUrl: "",
  displayDate: "",
  sortOrder: 0,
  isPublished: true,
};

const NEWS_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const NEWS_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const NEWS_PAGE_SIZE = 10;

async function compressNewsImageFile(file, { maxSide = 1600, quality = 0.82 } = {}) {
  if (!file?.type?.startsWith("image/")) {
    throw new Error("Выберите файл изображения");
  }
  if (file.size > NEWS_IMAGE_MAX_BYTES) {
    throw new Error("Файл слишком большой (макс. 8 МБ)");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Не удалось открыть изображение"));
      img.src = objectUrl;
    });

    const scale = Math.min(1, maxSide / Math.max(image.width || 1, image.height || 1));
    const width = Math.max(1, Math.round((image.width || 1) * scale));
    const height = Math.max(1, Math.round((image.height || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Не удалось обработать изображение");
    ctx.drawImage(image, 0, 0, width, height);

    const keepPng = file.type === "image/png" || file.type === "image/gif";
    const dataUrl = keepPng
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", quality);

    if (!dataUrl || dataUrl.length > 5_500_000) {
      throw new Error("Изображение слишком большое после обработки");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const mainText = "text-[16px] md:text-[20px] leading-[1.25] font-light";
const adminInputClass =
  "w-full rounded-full border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D]";

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDateOnly(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function formatBirthDate(value) {
  if (!value) return "—";
  const stringValue = String(value).trim();
  const match = stringValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`;
  }
  return stringValue;
}

function getPlanLabel(plan) {
  return plan === "year" ? "1 год" : "1 месяц";
}

function getMethodLabel(method) {
  if (method === "qr") return "QR / СБП";
  if (method === "card") return "Банковская карта";
  return method || "—";
}

function getCodePurposeLabel(purpose) {
  switch (purpose) {
    case "register":
      return "Регистрация";
    case "reset":
      return "Сброс пароля";
    case "change_login":
      return "Смена логина";
    case "admin_login":
      return "Вход супер-админа";
    default:
      return purpose || "—";
  }
}

function pluralizeRu(value, one, few, many) {
  const abs = Math.abs(value) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function formatMembershipDuration(registeredAt) {
  if (!registeredAt) return "0 дней";
  const start = new Date(registeredAt);
  if (Number.isNaN(start.getTime())) return "0 дней";

  const now = new Date();
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth());

  if (now.getDate() < start.getDate()) {
    months -= 1;
  }

  if (months < 0) months = 0;

  if (months >= 12) {
    const years = Math.floor(months / 12);
    const remainMonths = months % 12;
    return remainMonths > 0
      ? `${years} ${pluralizeRu(years, "год", "года", "лет")} ${remainMonths} ${pluralizeRu(remainMonths, "месяц", "месяца", "месяцев")}`
      : `${years} ${pluralizeRu(years, "год", "года", "лет")}`;
  }

  if (months >= 1) {
    const anchor = new Date(start);
    anchor.setMonth(anchor.getMonth() + months);
    const diffDays = Math.max(Math.floor((now - anchor) / (1000 * 60 * 60 * 24)), 0);
    return diffDays > 0
      ? `${months} ${pluralizeRu(months, "месяц", "месяца", "месяцев")} ${diffDays} ${pluralizeRu(diffDays, "день", "дня", "дней")}`
      : `${months} ${pluralizeRu(months, "месяц", "месяца", "месяцев")}`;
  }

  const diffDays = Math.max(Math.floor((now - start) / (1000 * 60 * 60 * 24)), 0);
  return `${diffDays} ${pluralizeRu(diffDays, "день", "дня", "дней")}`;
}

export function AdminPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const sectionPath = location.pathname.replace(/^\/admin\/?/, "");
  const section = sectionPath.split("/")[0] || "home";
  const {
    user,
    isAuthResolved,
    adminUsers,
    isAdminUsersLoading,
    loadAdminUsers,
    getAdminUserDetails,
    removeAdminUserDevice,
    clearAdminUserSubscriptions,
    removeAdminUserSubscription,
    removeAdminUser,
    reloadNews,
  } = useApp();

  const [pageError, setPageError] = useState("");
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyData, setHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [activeActionUserId, setActiveActionUserId] = useState(null);
  const [deletingDeviceId, setDeletingDeviceId] = useState(null);
  const [clearingSubscriptions, setClearingSubscriptions] = useState(false);
  const [deletingSubscriptionId, setDeletingSubscriptionId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [subscriptionFilter, setSubscriptionFilter] = useState("all");
  const [deviceFilter, setDeviceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("registered_desc");
  const [adminNews, setAdminNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState("");
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [newsSaving, setNewsSaving] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [newsForm, setNewsForm] = useState(EMPTY_NEWS_FORM);
  const [newsDeleteId, setNewsDeleteId] = useState(null);
  const [newsDeleteLoading, setNewsDeleteLoading] = useState(false);
  const [newsImagePreview, setNewsImagePreview] = useState("");
  const [newsSearchQuery, setNewsSearchQuery] = useState("");
  const [newsPage, setNewsPage] = useState(1);
  const newsFileInputRef = useRef(null);
  const newsPendingFileRef = useRef(null);
  const newsPreviewObjectUrlRef = useRef(null);

  const clearNewsPreviewObjectUrl = () => {
    if (newsPreviewObjectUrlRef.current) {
      URL.revokeObjectURL(newsPreviewObjectUrlRef.current);
      newsPreviewObjectUrlRef.current = null;
    }
  };

  const resetNewsImageState = (nextPreview = "") => {
    clearNewsPreviewObjectUrl();
    newsPendingFileRef.current = null;
    setNewsImagePreview(nextPreview);
    if (newsFileInputRef.current) {
      newsFileInputRef.current.value = "";
    }
  };

  const clearNewsImage = () => {
    resetNewsImageState("");
    setNewsForm((prev) => ({ ...prev, imageUrl: "" }));
  };

  const handleNewsImagePick = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNewsError("Выберите файл изображения (JPG, PNG, WEBP, GIF)");
      event.target.value = "";
      return;
    }
    if (file.size > NEWS_IMAGE_MAX_BYTES) {
      setNewsError("Файл слишком большой (макс. 8 МБ)");
      event.target.value = "";
      return;
    }

    clearNewsPreviewObjectUrl();
    const previewUrl = URL.createObjectURL(file);
    newsPreviewObjectUrlRef.current = previewUrl;
    newsPendingFileRef.current = file;
    setNewsImagePreview(previewUrl);
    setNewsForm((prev) => ({ ...prev, imageUrl: "" }));
    setNewsError("");
  };

  const loadAdminNews = async () => {
    setNewsLoading(true);
    setNewsError("");
    try {
      const items = await apiGetAdminNews();
      setAdminNews(items || []);
    } catch (err) {
      setNewsError(err?.message || "Не удалось загрузить новости");
    } finally {
      setNewsLoading(false);
    }
  };

  const openCreateNews = () => {
    setEditingNewsId(null);
    setNewsForm(EMPTY_NEWS_FORM);
    resetNewsImageState("");
    setNewsModalOpen(true);
  };

  const openEditNews = (item) => {
    const imageUrl = item.imageUrl || item.image || "";
    setEditingNewsId(item.id);
    setNewsForm({
      title: item.title || "",
      description: item.description || "",
      imageUrl,
      displayDate: item.displayDate || item.date || "",
      sortOrder: Number(item.sortOrder || 0),
      isPublished: item.isPublished !== false,
    });
    resetNewsImageState(imageUrl);
    setNewsModalOpen(true);
  };

  const closeNewsModal = () => {
    setNewsModalOpen(false);
    resetNewsImageState("");
  };

  const saveNews = async () => {
    setNewsSaving(true);
    setNewsError("");
    try {
      let imageUrl = newsForm.imageUrl;
      if (newsPendingFileRef.current) {
        imageUrl = await compressNewsImageFile(newsPendingFileRef.current);
      }

      const payload = {
        title: newsForm.title,
        description: newsForm.description,
        imageUrl,
        displayDate: newsForm.displayDate,
        sortOrder: Number(newsForm.sortOrder) || 0,
        isPublished: Boolean(newsForm.isPublished),
      };
      if (editingNewsId) {
        await apiUpdateAdminNews(editingNewsId, payload);
      } else {
        await apiCreateAdminNews(payload);
      }
      closeNewsModal();
      await loadAdminNews();
      try {
        await reloadNews();
      } catch {
        /* ignore public reload errors */
      }
    } catch (err) {
      setNewsError(err?.message || "Не удалось сохранить новость");
    } finally {
      setNewsSaving(false);
    }
  };

  const confirmDeleteNews = async () => {
    if (!newsDeleteId) return;
    setNewsDeleteLoading(true);
    try {
      await apiDeleteAdminNews(newsDeleteId);
      setNewsDeleteId(null);
      await loadAdminNews();
      try {
        await reloadNews();
      } catch {
        /* ignore */
      }
    } catch (err) {
      setNewsError(err?.message || "Не удалось удалить новость");
    } finally {
      setNewsDeleteLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthResolved) return;
    if (!user || user.role !== "super_admin") {
      navigate("/");
      return;
    }

    if (section === "clients") {
      loadAdminUsers().catch((err) => {
        setPageError(err?.message || "Не удалось загрузить пользователей");
      });
    }
    if (section === "news") {
      loadAdminNews();
    }
  }, [isAuthResolved, user, navigate, section]);

  useEffect(() => {
    return () => {
      clearNewsPreviewObjectUrl();
    };
  }, []);

  const subscriptionNameMap = useMemo(
    () => new Map(subscriptionItems.map((item) => [item.id, item.name])),
    []
  );

  const getSubscriptionName = (id) => subscriptionNameMap.get(id) || id || "Подписка";

  const summary = useMemo(() => {
    return adminUsers.reduce(
      (acc, current) => {
        if (current.role === "user") {
          acc.totalUsers += 1;
        }
        acc.totalDevices += Number(current.devicesCount || 0);
        acc.totalActiveSubscriptions += Number(current.activeSubscriptionsCount || 0);
        acc.totalHistory += Number(current.historyCount || 0);
        acc.totalCodes += Number(current.activeCodesCount || 0);
        return acc;
      },
      {
        totalUsers: 0,
        totalDevices: 0,
        totalActiveSubscriptions: 0,
        totalHistory: 0,
        totalCodes: 0,
      }
    );
  }, [adminUsers]);

  const filteredNews = useMemo(() => {
    const query = newsSearchQuery.trim().toLowerCase();
    if (!query) return adminNews;

    return adminNews.filter((item) => {
      const haystack = [
        item.id,
        item.title,
        item.description,
        item.displayDate || item.date,
        item.sortOrder,
        item.isPublished === false ? "скрыта" : "опубликована",
      ]
        .map((value) => String(value ?? "").toLowerCase())
        .join(" ");
      return haystack.includes(query);
    });
  }, [adminNews, newsSearchQuery]);

  const newsTotalPages = Math.max(1, Math.ceil(filteredNews.length / NEWS_PAGE_SIZE));
  const newsCurrentPage = Math.min(newsPage, newsTotalPages);

  const pagedNews = useMemo(() => {
    const start = (newsCurrentPage - 1) * NEWS_PAGE_SIZE;
    return filteredNews.slice(start, start + NEWS_PAGE_SIZE);
  }, [filteredNews, newsCurrentPage]);

  useEffect(() => {
    setNewsPage(1);
  }, [newsSearchQuery]);

  useEffect(() => {
    if (newsPage > newsTotalPages) {
      setNewsPage(newsTotalPages);
    }
  }, [newsPage, newsTotalPages]);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const getTime = (value) => {
      const time = value ? new Date(value).getTime() : 0;
      return Number.isFinite(time) ? time : 0;
    };

    const list = adminUsers.filter((item) => {
      if (roleFilter !== "all" && item.role !== roleFilter) return false;
      if (subscriptionFilter === "with" && Number(item.activeSubscriptionsCount || 0) === 0) return false;
      if (subscriptionFilter === "without" && Number(item.activeSubscriptionsCount || 0) > 0) return false;
      if (deviceFilter === "with" && Number(item.devicesCount || 0) === 0) return false;
      if (deviceFilter === "without" && Number(item.devicesCount || 0) > 0) return false;

      if (!query) return true;
      const haystack = [
        item.id,
        item.login,
        item.email,
        item.firstName,
        item.surname,
        item.club,
        item.role,
      ]
        .map((value) => String(value || "").toLowerCase())
        .join(" ");
      return haystack.includes(query);
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case "registered_asc":
          return getTime(a.registeredAt) - getTime(b.registeredAt);
        case "registered_desc":
          return getTime(b.registeredAt) - getTime(a.registeredAt);
        case "last_purchase_desc":
          return getTime(b.lastPurchaseAt) - getTime(a.lastPurchaseAt);
        case "last_purchase_asc":
          return getTime(a.lastPurchaseAt) - getTime(b.lastPurchaseAt);
        case "devices_desc":
          return Number(b.devicesCount || 0) - Number(a.devicesCount || 0);
        case "devices_asc":
          return Number(a.devicesCount || 0) - Number(b.devicesCount || 0);
        case "sessions_desc":
          return Number(b.sessionVersion || 0) - Number(a.sessionVersion || 0);
        case "sessions_asc":
          return Number(a.sessionVersion || 0) - Number(b.sessionVersion || 0);
        case "id_desc":
          return Number(b.id || 0) - Number(a.id || 0);
        case "id_asc":
        default:
          return Number(a.id || 0) - Number(b.id || 0);
      }
    });

    return list;
  }, [adminUsers, deviceFilter, roleFilter, searchQuery, sortBy, subscriptionFilter]);

  const openUserDetails = async (userId) => {
    setActiveActionUserId(userId);
    setDetailLoading(true);
    setDetailError("");
    setDetailModalOpen(true);
    try {
      const data = await getAdminUserDetails(userId);
      setDetailData(data);
    } catch (err) {
      setDetailData(null);
      setDetailError(err?.message || "Не удалось загрузить данные пользователя");
    } finally {
      setDetailLoading(false);
      setActiveActionUserId(null);
    }
  };

  const openUserHistory = async (userId) => {
    setActiveActionUserId(userId);
    setHistoryLoading(true);
    setHistoryError("");
    setHistoryModalOpen(true);
    try {
      const data = await getAdminUserDetails(userId);
      setHistoryData(data);
    } catch (err) {
      setHistoryData(null);
      setHistoryError(err?.message || "Не удалось загрузить историю пользователя");
    } finally {
      setHistoryLoading(false);
      setActiveActionUserId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;

    setDeleteLoading(true);
    try {
      await removeAdminUser(deleteTarget.id);
      if (detailData?.user?.id === deleteTarget.id) {
        setDetailModalOpen(false);
        setDetailData(null);
      }
      if (historyData?.user?.id === deleteTarget.id) {
        setHistoryModalOpen(false);
        setHistoryData(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setPageError(err?.message || "Не удалось удалить пользователя");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDeleteUserDevice = async (deviceId) => {
    const userId = detailData?.user?.id;
    if (!userId || !deviceId) return;

    setDeletingDeviceId(deviceId);
    setDetailError("");
    try {
      const updatedDetails = await removeAdminUserDevice(userId, deviceId);
      setDetailData(updatedDetails);
    } catch (err) {
      setDetailError(err?.message || "Не удалось удалить устройство");
    } finally {
      setDeletingDeviceId(null);
    }
  };

  const handleClearUserSubscriptions = async () => {
    const userId = detailData?.user?.id;
    if (!userId || !detailData?.subscriptions?.length) return;
    if (!window.confirm("Обнулить все активные подписки этого пользователя?")) return;

    setClearingSubscriptions(true);
    setDetailError("");
    try {
      const updatedDetails = await clearAdminUserSubscriptions(userId);
      setDetailData(updatedDetails);
    } catch (err) {
      setDetailError(err?.message || "Не удалось обнулить подписки");
    } finally {
      setClearingSubscriptions(false);
    }
  };

  const handleDeleteUserSubscription = async (subscriptionId) => {
    const userId = detailData?.user?.id;
    if (!userId || !subscriptionId) return;

    setDeletingSubscriptionId(subscriptionId);
    setDetailError("");
    try {
      const updatedDetails = await removeAdminUserSubscription(userId, subscriptionId);
      setDetailData(updatedDetails);
    } catch (err) {
      setDetailError(err?.message || "Не удалось удалить подписку");
    } finally {
      setDeletingSubscriptionId(null);
    }
  };

  const detailFields = detailData?.user
    ? [
        ["ID", detailData.user.id],
        ["Роль", detailData.user.role],
        ["Логин", detailData.user.login || "—"],
        ["Почта", detailData.user.email || "—"],
        ["Фамилия", detailData.user.surname || "—"],
        ["Имя", detailData.user.firstName || "—"],
        ["Дата рождения", formatBirthDate(detailData.user.birthDate)],
        ["Клуб", detailData.user.club || "—"],
        ["Session version", detailData.user.sessionVersion],
        ["Зарегистрирован", formatDateTime(detailData.user.registeredAt)],
        ["Обновлен", formatDateTime(detailData.user.updatedAt)],
        ["Последняя покупка", formatDateTime(detailData.user.lastPurchaseAt)],
        ["Последняя активность устройства", formatDateTime(detailData.user.lastDeviceActiveAt)],
      ]
    : [];

  const historyItems = (historyData?.history || []).map((item) => ({
    id: item.id,
    amount: `${item.amountRub ?? 0} р`,
    date: formatDateOnly(item.createdAt),
    purchaseTerm: getPlanLabel(item.plan),
    subscriptionName: getSubscriptionName(item.sportId),
    methodLabel: "Способ оплаты",
    method: getMethodLabel(item.method),
  }));

  if (section === "home") {
    const homeCardClass =
      "rounded-[20px] bg-white p-[24px] md:p-[32px] no-underline text-inherit transition-shadow md:hover:shadow-[0px_4px_25px_rgba(0,69,157,0.08)]";
    return (
      <section className="w-full">
        <div className="mx-auto flex w-full max-w-[1868px] flex-col gap-[24px] px-[24px]">
          <h1 className="m-0 text-[28px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[40px]">
            Админ-панель
          </h1>
          <div className="grid grid-cols-1 gap-[16px] md:grid-cols-3">
            <Link to="/admin/clients" className={homeCardClass}>
              <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">1. Управление клиентами</p>
              <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
                Аккаунты, устройства, подписки и коды
              </p>
            </Link>
            <Link to="/admin/news" className={homeCardClass}>
              <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">2. Управление новостями</p>
              <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
                Создание, редактирование и публикация новостей
              </p>
            </Link>
            <Link to="/admin/content" className={homeCardClass}>
              <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">3. Управление контентом</p>
              <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
                Страницы подписки и контактов
              </p>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (section === "content") {
    return (
      <section className="w-full">
        <div className="mx-auto flex w-full max-w-[1868px] flex-col gap-[24px] px-[24px]">
          <AdminContentSection />
        </div>
      </section>
    );
  }

  return (
    <section className="w-full">
      <div className="mx-auto flex w-full max-w-[1868px] flex-col gap-[24px] px-[24px]">
        {section === "clients" && (
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-[16px] bg-white p-[24px]">
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Пользователей</p>
            <p className="mt-[8px] mb-0 text-[32px] leading-[1.1] font-bold text-[#1A1A1A]">
              {summary.totalUsers}
            </p>
          </div>
          <div className="rounded-[16px] bg-[#F2F5FA] p-[24px]">
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Устройств</p>
            <p className="mt-[8px] mb-0 text-[32px] leading-[1.1] font-bold text-[#1A1A1A]">
              {summary.totalDevices}
            </p>
          </div>
          <div className="rounded-[16px] bg-white p-[24px]">
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Активных подписок</p>
            <p className="mt-[8px] mb-0 text-[32px] leading-[1.1] font-bold text-[#1A1A1A]">
              {summary.totalActiveSubscriptions}
            </p>
          </div>
          <div className="rounded-[16px] bg-[#F2F5FA] p-[24px]">
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Покупок в истории</p>
            <p className="mt-[8px] mb-0 text-[32px] leading-[1.1] font-bold text-[#1A1A1A]">
              {summary.totalHistory}
            </p>
          </div>
          <div className="rounded-[16px] bg-white p-[24px]">
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Активных кодов</p>
            <p className="mt-[8px] mb-0 text-[32px] leading-[1.1] font-bold text-[#1A1A1A]">
              {summary.totalCodes}
            </p>
          </div>
        </div>
        )}

        {pageError && section === "clients" && (
          <div className="rounded-[16px] bg-[#FFE3E3] p-[20px] text-[#FF383C]">
            <p className={`${mainText} m-0`}>{pageError}</p>
          </div>
        )}

        {section === "news" && (
        <>
        <div className="flex flex-col gap-[16px] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-[8px]">
            <button type="button" className={secondButtonClass} onClick={() => navigate("/admin")}>
              Назад
            </button>
            <h2 className="m-0 text-[24px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[32px]">
              Новости
            </h2>
          </div>
          <div className="flex flex-wrap gap-[12px]">
            <button type="button" className={secondButtonClass} onClick={loadAdminNews} disabled={newsLoading}>
              {newsLoading ? "Загрузка..." : "Обновить новости"}
            </button>
            <button type="button" className={primaryModalButtonClass} onClick={openCreateNews}>
              Добавить новость
            </button>
          </div>
        </div>

        {newsError && (
          <div className="rounded-[16px] bg-[#FFE3E3] p-[20px] text-[#FF383C]">
            <p className={`${mainText} m-0`}>{newsError}</p>
          </div>
        )}

        <div className="rounded-[16px] bg-white p-[20px] md:p-[24px]">
          <input
            type="text"
            className={adminInputClass}
            placeholder="Поиск: ID, заголовок, текст, дата, статус"
            value={newsSearchQuery}
            onChange={(event) => setNewsSearchQuery(event.target.value)}
          />
          <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
            Найдено: {filteredNews.length}
            {filteredNews.length > NEWS_PAGE_SIZE
              ? ` · страница ${newsCurrentPage} из ${newsTotalPages}`
              : ""}
          </p>
        </div>

        <div className="overflow-x-auto rounded-[16px] bg-white">
          <table className="min-w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#F2F2F2] bg-[#F8F8F8]">
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>ID</th>
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>Заголовок</th>
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>Дата</th>
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>Порядок</th>
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>Статус</th>
                <th className={`${mainText} px-[16px] py-[14px] font-bold`}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {pagedNews.length === 0 ? (
                <tr>
                  <td colSpan={6} className={`${mainText} px-[16px] py-[20px] text-[#8D8D8D]`}>
                    {newsLoading
                      ? "Загрузка..."
                      : newsSearchQuery.trim()
                        ? "Ничего не найдено"
                        : "Новостей пока нет"}
                  </td>
                </tr>
              ) : (
                pagedNews.map((item) => (
                  <tr key={item.id} className="border-b border-[#F2F2F2]">
                    <td className={`${mainText} px-[16px] py-[14px]`}>{item.id}</td>
                    <td className={`${mainText} max-w-[360px] px-[16px] py-[14px]`}>
                      <div className="line-clamp-2 font-bold">{item.title}</div>
                    </td>
                    <td className={`${mainText} px-[16px] py-[14px]`}>{item.displayDate || item.date || "—"}</td>
                    <td className={`${mainText} px-[16px] py-[14px]`}>{item.sortOrder}</td>
                    <td className={`${mainText} px-[16px] py-[14px]`}>
                      {item.isPublished ? "Опубликована" : "Скрыта"}
                    </td>
                    <td className={`${mainText} px-[16px] py-[14px]`}>
                      <div className="flex flex-wrap gap-[8px]">
                        <button type="button" className={smallActionButtonClass} onClick={() => openEditNews(item)}>
                          Редактировать
                        </button>
                        <button
                          type="button"
                          className={`${smallActionButtonClass} !bg-[#FFE3E3] !text-[#FF383C]`}
                          onClick={() => setNewsDeleteId(item.id)}
                        >
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredNews.length > NEWS_PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-[12px]">
            <button
              type="button"
              className={smallActionButtonClass}
              disabled={newsCurrentPage <= 1}
              onClick={() => setNewsPage((prev) => Math.max(1, prev - 1))}
            >
              Назад
            </button>
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>
              Страница {newsCurrentPage} из {newsTotalPages}
            </p>
            <button
              type="button"
              className={smallActionButtonClass}
              disabled={newsCurrentPage >= newsTotalPages}
              onClick={() => setNewsPage((prev) => Math.min(newsTotalPages, prev + 1))}
            >
              Вперёд
            </button>
          </div>
        )}
        </>
        )}

        {section === "clients" && (
        <>
        <div className="flex items-center justify-between gap-[16px]">
          <div className="flex flex-col gap-[8px]">
            <button type="button" className={secondButtonClass} onClick={() => navigate("/admin")}>
              Назад
            </button>
            <h2 className="m-0 text-[24px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[32px]">
              Аккаунты
            </h2>
          </div>
          <button
            type="button"
            className={secondButtonClass}
            onClick={() => {
              setPageError("");
              loadAdminUsers().catch((err) => {
                setPageError(err?.message || "Не удалось обновить таблицу");
              });
            }}
          >
            Обновить
          </button>
        </div>

        <div className="rounded-[16px] bg-white p-[20px] md:p-[24px]">
          <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2 xl:grid-cols-5">
            <input
              type="text"
              className={adminInputClass}
              placeholder="Поиск: ID, логин, почта, имя, клуб"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <select
              className={adminInputClass}
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
            >
              <option value="all">Все роли</option>
              <option value="user">Только user</option>
              <option value="super_admin">Только super_admin</option>
            </select>
            <select
              className={adminInputClass}
              value={subscriptionFilter}
              onChange={(event) => setSubscriptionFilter(event.target.value)}
            >
              <option value="all">Подписки: все</option>
              <option value="with">С активными подписками</option>
              <option value="without">Без активных подписок</option>
            </select>
            <select
              className={adminInputClass}
              value={deviceFilter}
              onChange={(event) => setDeviceFilter(event.target.value)}
            >
              <option value="all">Устройства: все</option>
              <option value="with">С устройствами</option>
              <option value="without">Без устройств</option>
            </select>
            <select
              className={adminInputClass}
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
            >
              <option value="registered_desc">Сортировка: новые по регистрации</option>
              <option value="registered_asc">Сортировка: старые по регистрации</option>
              <option value="last_purchase_desc">Сортировка: недавние покупки</option>
              <option value="last_purchase_asc">Сортировка: старые покупки</option>
              <option value="devices_desc">Сортировка: больше устройств</option>
              <option value="devices_asc">Сортировка: меньше устройств</option>
              <option value="sessions_desc">Сортировка: больше сессий</option>
              <option value="sessions_asc">Сортировка: меньше сессий</option>
              <option value="id_desc">Сортировка: ID по убыванию</option>
              <option value="id_asc">Сортировка: ID по возрастанию</option>
            </select>
          </div>
          <p className={`${mainText} mt-[12px] mb-0 text-[#8D8D8D]`}>
            Показано аккаунтов: {filteredUsers.length}
          </p>
        </div>

        <div className="hidden overflow-x-auto rounded-[24px] bg-white p-[16px] lg:block">
          <table className="min-w-[1780px] w-full border-separate border-spacing-y-[8px]">
            <thead>
              <tr className="text-left">
                {[
                  "ID",
                  "Логин / почта",
                  "Роль",
                  "Имя / фамилия",
                  "Дата рождения",
                  "Клуб",
                  "Зарегистрирован",
                  "Последняя покупка",
                  "Устройства",
                  "Активные подписки",
                  "История",
                  "Коды",
                  "Session",
                  "Действия",
                ].map((label) => (
                  <th
                    key={label}
                    className="px-[16px] py-[12px] text-[14px] font-light text-[#8D8D8D]"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((item, index) => {
                const rowBg = index % 2 === 0 ? "bg-white" : "bg-[#F8F8F8]";
                const isBusy = activeActionUserId === item.id;
                return (
                  <tr key={item.id}>
                    <td className={`${rowBg} rounded-l-[16px] px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.id}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px]`}>
                      <div className="flex flex-col gap-[4px]">
                        <span className="text-[16px] font-bold text-[#1A1A1A]">{item.login || "—"}</span>
                        <span className="text-[14px] text-[#8D8D8D]">{item.email || "—"}</span>
                      </div>
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.role}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {[item.firstName, item.surname].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {formatBirthDate(item.birthDate)}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.club || "—"}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {formatDateTime(item.registeredAt)}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {formatDateTime(item.lastPurchaseAt)}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.devicesCount}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.activeSubscriptionsCount}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.historyCount}
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      <div className="flex flex-col gap-[4px]">
                        <span>{item.activeCodesCount}</span>
                        <span className="text-[14px] text-[#8D8D8D]">
                          до {formatDateTime(item.nearestCodeExpiresAt)}
                        </span>
                      </div>
                    </td>
                    <td className={`${rowBg} px-[16px] py-[20px] text-[16px] text-[#1A1A1A]`}>
                      {item.sessionVersion}
                    </td>
                    <td className={`${rowBg} rounded-r-[16px] px-[16px] py-[20px]`}>
                      <div className="flex flex-wrap gap-[8px]">
                        <button
                          type="button"
                          className={smallActionButtonClass}
                          disabled={isBusy}
                          onClick={() => openUserDetails(item.id)}
                        >
                          Подробнее
                        </button>
                        <button
                          type="button"
                          className={smallActionButtonClass}
                          disabled={isBusy}
                          onClick={() => openUserHistory(item.id)}
                        >
                          История платежей
                        </button>
                        <button
                          type="button"
                          className={smallActionButtonClass}
                          disabled={isBusy || item.role === "super_admin"}
                          onClick={() => setDeleteTarget(item)}
                        >
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!isAdminUsersLoading && filteredUsers.length === 0 && (
            <div className="py-[24px] text-center text-[#8D8D8D]">
              <p className={`${mainText} m-0`}>Пользователи пока не найдены.</p>
            </div>
          )}
          {isAdminUsersLoading && (
            <div className="py-[24px] text-center text-[#8D8D8D]">
              <p className={`${mainText} m-0`}>Загружаем пользователей...</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-[16px] lg:hidden">
          {isAdminUsersLoading ? (
            <div className="rounded-[16px] bg-white p-[24px] text-center text-[#8D8D8D]">
              <p className={`${mainText} m-0`}>Загружаем пользователей...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-[16px] bg-white p-[24px] text-center text-[#8D8D8D]">
              <p className={`${mainText} m-0`}>Пользователи пока не найдены.</p>
            </div>
          ) : (
            filteredUsers.map((item, index) => {
              const bg = index % 2 === 0 ? "bg-white" : "bg-[#F8F8F8]";
              const isBusy = activeActionUserId === item.id;
              return (
                <article
                  key={item.id}
                  className={`${bg} rounded-[16px] p-[24px] shadow-[0px_4px_25px_rgba(0,69,157,0.05)]`}
                >
                  <div className="flex flex-col gap-[16px]">
                    <div className="flex items-start justify-between gap-[16px]">
                      <div className="flex flex-col gap-[4px]">
                        <span className="text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                          {item.login || "—"}
                        </span>
                        <span className={`${mainText} text-[#8D8D8D]`}>{item.email || "—"}</span>
                      </div>
                      <span className={`${mainText} text-[#8D8D8D]`}>#{item.id}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-[8px]">
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Роль: <span className="text-[#8D8D8D]">{item.role}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Имя: <span className="text-[#8D8D8D]">{[item.firstName, item.surname].filter(Boolean).join(" ") || "—"}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Зарегистрирован: <span className="text-[#8D8D8D]">{formatDateTime(item.registeredAt)}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Последняя покупка: <span className="text-[#8D8D8D]">{formatDateTime(item.lastPurchaseAt)}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Устройства: <span className="text-[#8D8D8D]">{item.devicesCount}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Активные подписки: <span className="text-[#8D8D8D]">{item.activeSubscriptionsCount}</span>
                      </span>
                      <span className={`${mainText} text-[#1A1A1A]`}>
                        Активные коды: <span className="text-[#8D8D8D]">{item.activeCodesCount}</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-[8px]">
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={isBusy}
                        onClick={() => openUserDetails(item.id)}
                      >
                        Подробнее
                      </button>
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={isBusy}
                        onClick={() => openUserHistory(item.id)}
                      >
                        История платежей
                      </button>
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={isBusy || item.role === "super_admin"}
                        onClick={() => setDeleteTarget(item)}
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
        </>
        )}
      </div>

      <BaseModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setDetailData(null);
          setDetailError("");
        }}
        title="Данные пользователя"
        long
        panelClassName="!max-w-[980px]"
        titleClassName="md:text-left"
      >
        <div className="flex flex-1 min-h-0 flex-col">
          {detailLoading ? (
            <div className="flex flex-1 items-center justify-center py-[24px]">
              <p className={`${mainText} m-0 text-[#8D8D8D]`}>Загружаем данные пользователя...</p>
            </div>
          ) : detailError ? (
            <div className="rounded-[16px] bg-[#FFE3E3] p-[20px]">
              <p className={`${mainText} m-0 text-[#FF383C]`}>{detailError}</p>
            </div>
          ) : detailData ? (
            <div className="flex flex-1 min-h-0 flex-col gap-[24px] overflow-y-auto pb-[24px]">
              <div className="rounded-[16px] bg-[#F8F8F8] p-[24px]">
                <div className="mb-[16px] flex flex-col gap-[4px]">
                  <h3 className="m-0 text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                    {detailData.user.login || detailData.user.email || `Пользователь #${detailData.user.id}`}
                  </h3>
                  <p className={`${mainText} m-0 text-[#8D8D8D]`}>
                    Вы с нами {formatMembershipDuration(detailData.user.registeredAt)}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2">
                  {detailFields.map(([label, value]) => (
                    <div key={label} className="rounded-[12px] bg-white p-[16px]">
                      <p className={`${mainText} m-0 text-[#8D8D8D]`}>{label}</p>
                      <p className={`${mainText} mt-[8px] mb-0 text-[#1A1A1A]`}>{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[16px] bg-[#F8F8F8] p-[24px]">
                <h3 className="m-0 mb-[16px] text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                  Устройства
                </h3>
                <div className="flex flex-col gap-[12px]">
                  {detailData.devices.length === 0 ? (
                    <p className={`${mainText} m-0 text-[#8D8D8D]`}>Устройств нет.</p>
                  ) : (
                    detailData.devices.map((device) => (
                      <div key={device.id} className="rounded-[12px] bg-white p-[16px]">
                        <div className="flex flex-col gap-[12px] md:flex-row md:items-start md:justify-between">
                          <p className={`${mainText} m-0 text-[#1A1A1A]`}>
                            {device.name || "Без названия"}
                          </p>
                          <button
                            type="button"
                            className={smallActionButtonClass}
                            disabled={deletingDeviceId === device.id}
                            onClick={() => handleDeleteUserDevice(device.id)}
                          >
                            {deletingDeviceId === device.id ? "Удаляем..." : "Удалить устройство"}
                          </button>
                        </div>
                        {!!device.displayName && device.defaultName && (
                          <p className={`${mainText} mt-[8px] mb-0 text-[#8D8D8D]`}>
                            Автоназвание: {device.defaultName}
                          </p>
                        )}
                        <p className={`${mainText} mt-[8px] mb-0 text-[#8D8D8D]`}>
                          Тип: {device.deviceType || "—"} | Добавлено: {formatDateTime(device.createdAt)} |
                          Активность: {formatDateTime(device.lastActiveAt)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-[16px] bg-[#F8F8F8] p-[24px]">
                <div className="mb-[16px] flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
                  <h3 className="m-0 text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                    Подписки
                  </h3>
                  {detailData.subscriptions.length > 0 && (
                    <button
                      type="button"
                      className={smallActionButtonClass}
                      disabled={clearingSubscriptions}
                      onClick={handleClearUserSubscriptions}
                    >
                      {clearingSubscriptions ? "Обнуляем..." : "Обнулить все подписки"}
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-[12px]">
                  {detailData.subscriptions.length === 0 ? (
                    <p className={`${mainText} m-0 text-[#8D8D8D]`}>Подписок нет.</p>
                  ) : (
                    detailData.subscriptions.map((subscription) => (
                      <div key={subscription.dbId} className="rounded-[12px] bg-white p-[16px]">
                        <div className="flex flex-col gap-[12px] md:flex-row md:items-start md:justify-between">
                          <div>
                            <p className={`${mainText} m-0 font-bold text-[#1A1A1A]`}>
                              {getSubscriptionName(subscription.sportId)}
                            </p>
                            <p className={`${mainText} mt-[8px] mb-0 text-[#8D8D8D]`}>
                              {getPlanLabel(subscription.plan)} | {getMethodLabel(subscription.method)}
                            </p>
                            <p className={`${mainText} mt-[8px] mb-0 text-[#1A1A1A]`}>
                              С {formatDateTime(subscription.startedAt)} до {formatDateTime(subscription.expiresAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            className={smallActionButtonClass}
                            disabled={deletingSubscriptionId === subscription.dbId}
                            onClick={() => handleDeleteUserSubscription(subscription.dbId)}
                          >
                            {deletingSubscriptionId === subscription.dbId ? "Удаляем..." : "Обнулить"}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-[16px] bg-[#F8F8F8] p-[24px]">
                <h3 className="m-0 mb-[16px] text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                  Активные коды
                </h3>
                <div className="flex flex-col gap-[12px]">
                  {detailData.codes.length === 0 ? (
                    <p className={`${mainText} m-0 text-[#8D8D8D]`}>Активных кодов нет.</p>
                  ) : (
                    detailData.codes.map((codeItem) => (
                      <div key={codeItem.id} className="rounded-[12px] bg-white p-[16px]">
                        <div className="flex flex-col gap-[8px] md:flex-row md:items-start md:justify-between">
                          <div className="flex flex-col gap-[8px]">
                            <p className="m-0 text-[24px] leading-[1.1] font-bold text-[#00459D]">
                              {codeItem.code}
                            </p>
                            <p className={`${mainText} m-0 text-[#1A1A1A]`}>
                              {getCodePurposeLabel(codeItem.purpose)}
                            </p>
                          </div>
                          <div className="text-left md:text-right">
                            <p className={`${mainText} m-0 text-[#8D8D8D]`}>
                              Создан: {formatDateTime(codeItem.createdAt)}
                            </p>
                            <p className={`${mainText} mt-[8px] mb-0 text-[#8D8D8D]`}>
                              Истекает: {formatDateTime(codeItem.expiresAt)}
                            </p>
                          </div>
                        </div>
                        <p className={`${mainText} mt-[8px] mb-0 text-[#1A1A1A]`}>
                          Почта: {codeItem.email || "—"}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </BaseModal>

      <BaseModal
        isOpen={historyModalOpen}
        onClose={() => {
          setHistoryModalOpen(false);
          setHistoryData(null);
          setHistoryError("");
        }}
        title="История платежей"
        long
        panelClassName="!max-w-[550px]"
        titleClassName="mb-[16px] md:mb-[24px] md:text-left"
      >
        <div className="flex flex-1 min-h-0 flex-col">
          {historyLoading ? (
            <div className="flex flex-1 items-center justify-center py-[24px]">
              <p className={`${mainText} m-0 text-[#8D8D8D]`}>Загружаем историю...</p>
            </div>
          ) : historyError ? (
            <div className="rounded-[16px] bg-[#FFE3E3] p-[20px]">
              <p className={`${mainText} m-0 text-[#FF383C]`}>{historyError}</p>
            </div>
          ) : historyData ? (
            <div className="flex flex-1 min-h-0 flex-col">
              <div className="mb-[16px] flex shrink-0 items-center justify-between">
                <span className={`${mainText} lg:text-[24px] text-[#8D8D8D]`}>Вы с нами</span>
                <span className={`${mainText} lg:text-[24px] text-[#1A1A1A]`}>
                  {formatMembershipDuration(historyData.user.registeredAt)}
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto">
                {historyItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-[16px] py-[24px] text-center">
                    <p className={`${mainText} m-0 max-w-[290px] text-[#8D8D8D]`}>
                      У пользователя пока нет покупок
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-[16px] pb-[24px]">
                    {historyItems.map((item) => (
                      <div className="rounded-[16px] bg-[#F8F8F8] p-[24px]" key={item.id}>
                        <div className="flex flex-col gap-[16px]">
                          <div className="flex items-center justify-between gap-[16px] md:hidden">
                            <div className="text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                              {item.amount}
                            </div>
                            <div className="text-right text-[20px] leading-[1.25] font-bold text-[#8D8D8D]">
                              {item.subscriptionName}
                            </div>
                          </div>
                          <div className="hidden items-start justify-between gap-[16px] md:flex">
                            <div className="text-[20px] leading-[1.25] font-bold text-[#1A1A1A]">
                              {item.amount}
                            </div>
                            <div className={`${mainText} text-right text-[#1A1A1A]`}>{item.date}</div>
                          </div>
                          <div className="flex items-start justify-between gap-[16px] md:hidden">
                            <div className="flex flex-col gap-[4px]">
                              <span className={`${mainText} text-[#8D8D8D]`}>Куплено на</span>
                              <span className={`${mainText} text-[#1A1A1A]`}>{item.purchaseTerm}</span>
                            </div>
                            <div className="flex flex-col items-end gap-[4px] text-right">
                              <span className={`${mainText} text-[#8D8D8D]`}>Дата покупки</span>
                              <span className={`${mainText} text-[#1A1A1A]`}>{item.date}</span>
                            </div>
                          </div>
                          <div className="hidden items-start justify-between gap-[16px] md:flex">
                            <div className="flex items-start gap-[8px]">
                              <span className={`${mainText} text-[#8D8D8D]`}>Куплено на</span>
                              <span className={`${mainText} text-[#1A1A1A]`}>{item.purchaseTerm}</span>
                            </div>
                            <div className="text-right text-[20px] leading-[1.25] font-light text-[#8D8D8D]">
                              {item.subscriptionName}
                            </div>
                          </div>
                          <div className="flex flex-col gap-[4px] md:flex-row-reverse md:items-start md:justify-between md:gap-[16px]">
                            <span className={`${mainText} text-[#8D8D8D]`}>{item.methodLabel}</span>
                            <span className={`${mainText} text-[#1A1A1A]`}>{item.method}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </BaseModal>

      <BaseModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Вы уверены, что хотите удалить пользователя?"
        panelClassName="w-full !max-w-[444px]"
        titleClassName="md:!mb-[16px]"
      >
        <p className={`${mainText} m-0 mb-[24px] text-center text-[#8D8D8D]`}>
          {deleteTarget
            ? `Будут удалены аккаунт ${deleteTarget.login || deleteTarget.email || `#${deleteTarget.id}`}, устройства, подписки, история и связанные коды.`
            : ""}
        </p>
        <div className="flex flex-col gap-[16px]">
          <button
            type="button"
            className={`${primaryModalButtonClass} w-full md:w-full`}
            onClick={handleDeleteUser}
            disabled={deleteLoading}
          >
            {deleteLoading ? "Удаляем..." : "Удалить пользователя"}
          </button>
          <button
            type="button"
            className={`${secondButtonClass} w-full md:w-full`}
            onClick={() => setDeleteTarget(null)}
            disabled={deleteLoading}
          >
            Вернуться назад
          </button>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={newsModalOpen}
        onClose={closeNewsModal}
        title={editingNewsId ? "Редактировать новость" : "Новая новость"}
        panelClassName="!max-w-[720px] w-[calc(100%-32px)] md:w-full"
        long
      >
        <div className="flex flex-1 min-h-0 flex-col gap-[16px] overflow-y-auto overscroll-contain pb-[24px] pr-[2px]">
          <input
            type="text"
            className={adminInputClass}
            placeholder="Заголовок"
            value={newsForm.title}
            onChange={(e) => setNewsForm((prev) => ({ ...prev, title: e.target.value }))}
          />
          <textarea
            className={`${adminTextareaClass} !min-h-[100px] max-h-[220px] md:!min-h-[120px]`}
            placeholder="Текст новости"
            value={newsForm.description}
            onChange={(e) => setNewsForm((prev) => ({ ...prev, description: e.target.value }))}
          />

          <div className="flex flex-col gap-[12px]">
            <input
              ref={newsFileInputRef}
              type="file"
              accept={NEWS_IMAGE_ACCEPT}
              className="hidden"
              onChange={handleNewsImagePick}
            />

            {newsImagePreview ? (
              <div className="relative w-full overflow-hidden rounded-[16px] border border-[#D9E3F1] bg-[#F8F8F8]">
                <img
                  src={newsImagePreview}
                  alt="Превью новости"
                  className="block max-h-[160px] w-full object-contain bg-[#F8F8F8] sm:max-h-[200px] md:max-h-[240px]"
                />
                <button
                  type="button"
                  aria-label="Удалить фото"
                  className="absolute right-[12px] top-[12px] flex h-[36px] w-[36px] items-center justify-center rounded-full border-none bg-[rgba(26,26,26,0.72)] text-[22px] leading-none text-white cursor-pointer transition-opacity md:hover:opacity-90"
                  onClick={clearNewsImage}
                  disabled={newsSaving}
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="flex w-full flex-col items-center justify-center gap-[8px] rounded-[16px] border border-dashed border-[#D9E3F1] bg-[#F8F8F8] px-[20px] py-[24px] md:py-[36px] text-[16px] leading-[1.25] font-light text-[#00459D] cursor-pointer transition-colors md:hover:bg-[#F2F5FA]"
                onClick={() => newsFileInputRef.current?.click()}
                disabled={newsSaving}
              >
                <span className="text-[18px] md:text-[20px] font-bold">Прикрепить фото</span>
                <span className="text-[#8D8D8D]">JPG, PNG, WEBP или GIF · до 8 МБ</span>
              </button>
            )}

            {newsImagePreview && (
              <button
                type="button"
                className={`${smallActionButtonClass} self-start`}
                onClick={() => newsFileInputRef.current?.click()}
                disabled={newsSaving}
              >
                Заменить фото
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2">
            <input
              type="text"
              className={adminInputClass}
              placeholder="Дата (ДД.ММ.ГГГГ)"
              value={newsForm.displayDate}
              onChange={(e) => setNewsForm((prev) => ({ ...prev, displayDate: e.target.value }))}
            />
            <input
              type="number"
              className={adminInputClass}
              placeholder="Порядок (больше = выше)"
              value={newsForm.sortOrder}
              onChange={(e) => setNewsForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
            />
          </div>
          <label className={`flex items-center gap-2 ${mainText} cursor-pointer select-none`}>
            <input
              type="checkbox"
              checked={Boolean(newsForm.isPublished)}
              onChange={(e) => setNewsForm((prev) => ({ ...prev, isPublished: e.target.checked }))}
            />
            Опубликована на сайте
          </label>
          <button
            type="button"
            className={`${primaryModalButtonClass} w-full md:w-full shrink-0`}
            onClick={saveNews}
            disabled={newsSaving}
          >
            {newsSaving ? "Сохраняем..." : "Сохранить"}
          </button>
        </div>
      </BaseModal>

      <BaseModal
        isOpen={Boolean(newsDeleteId)}
        onClose={() => setNewsDeleteId(null)}
        title="Удалить новость?"
        panelClassName="w-full !max-w-[444px]"
      >
        <p className={`${mainText} m-0 mb-[24px] text-center text-[#8D8D8D]`}>
          Новость будет удалена из базы и пропадёт с сайта.
        </p>
        <div className="flex flex-col gap-[16px]">
          <button
            type="button"
            className={`${primaryModalButtonClass} w-full md:w-full`}
            onClick={confirmDeleteNews}
            disabled={newsDeleteLoading}
          >
            {newsDeleteLoading ? "Удаляем..." : "Удалить"}
          </button>
          <button
            type="button"
            className={`${secondButtonClass} w-full md:w-full`}
            onClick={() => setNewsDeleteId(null)}
            disabled={newsDeleteLoading}
          >
            Отмена
          </button>
        </div>
      </BaseModal>
    </section>
  );
}
