import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  apiGetAdminPageContent,
  apiResetAdminPageContent,
  apiSaveAdminPageContent,
  apiUploadDownloadFile,
} from "../api/client";
import {
  cloneContactsDefault,
  cloneDownloadDefault,
  cloneSubscriptionDefault,
  cloneSubscriptionDurationsDefault,
} from "../content/defaults";

const mainText = "text-[16px] md:text-[20px] leading-[1.25] font-light";
const adminInputClass =
  "w-full rounded-full border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D]";
const adminTextareaClass =
  "w-full min-h-[120px] rounded-[16px] border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D] resize-y";
const secondButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-[#00459D] bg-[#F2F5FA] cursor-pointer transition-colors md:hover:bg-[#00459D] md:hover:text-white active:bg-[#003982] active:text-white";
const primaryModalButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-white bg-[#00459D] cursor-pointer transition-colors md:hover:bg-[#F2F5FA] md:hover:text-[#00459D] active:bg-[#D9E3F1] active:text-[#00459D]";
const smallActionButtonClass =
  "inline-flex items-center justify-center rounded-full border-none px-[16px] py-[10px] text-[14px] md:text-[16px] leading-[1.25] font-light cursor-pointer transition-colors bg-[#F2F5FA] text-[#00459D] md:hover:bg-[#00459D] md:hover:text-white active:bg-[#003982] active:text-white";
const cardClass =
  "rounded-[20px] bg-white p-[24px] md:p-[32px] cursor-pointer transition-shadow md:hover:shadow-[0px_4px_25px_rgba(0,69,157,0.08)]";

function createDownloadButton(group = "primary") {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `btn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    label: group === "secondary" ? "Новая кнопка" : "Windows",
    group,
    fileUrl: "",
    fileName: "",
  };
}

function normalizeDownloadContent(content) {
  const base = cloneDownloadDefault();
  return {
    ...base,
    ...(content || {}),
    buttons: Array.isArray(content?.buttons) ? content.buttons : base.buttons,
  };
}

function normalizeSubscriptionDurationsContent(content) {
  const base = cloneSubscriptionDurationsDefault();
  const src = content && typeof content === "object" ? content : {};
  const pick = (plan) => {
    const raw = src[plan] || {};
    const legacyValue = Number(raw.value);
    const legacyUnit = String(raw.unit || "").toLowerCase();
    const legacyMinutes =
      legacyUnit === "minutes" && Number.isFinite(legacyValue) && legacyValue > 0
        ? Math.floor(legacyValue)
        : legacyUnit === "days" && Number.isFinite(legacyValue) && legacyValue > 0
          ? Math.floor(legacyValue) * 24 * 60
          : null;
    const demoMinutes = Number(raw.demoMinutes ?? legacyMinutes);
    return {
      enabled: raw.enabled === undefined ? base[plan].enabled : Boolean(raw.enabled),
      demoMinutes:
        Number.isFinite(demoMinutes) && demoMinutes > 0
          ? Math.floor(demoMinutes)
          : base[plan].demoMinutes,
    };
  };
  return {
    demoEnabled: src.demoEnabled === undefined ? base.demoEnabled : Boolean(src.demoEnabled),
    month: pick("month"),
    year: pick("year"),
  };
}

function SubscriptionDurationsEditor({ form, setForm }) {
  const setPlan = (plan, patch) => {
    setForm((prev) => ({
      ...prev,
      [plan]: {
        ...(prev[plan] || {}),
        ...patch,
      },
    }));
  };

  const renderPlan = (plan, title) => (
    <div className="rounded-[16px] bg-[#F8F8F8] p-[20px]">
      <div className="mb-[16px] flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
        <h3 className="m-0 text-[20px] font-bold text-[#1A1A1A]">{title}</h3>
        <label className="inline-flex items-center gap-[10px] cursor-pointer select-none">
          <input
            type="checkbox"
            className="h-[18px] w-[18px] accent-[#00459D]"
            checked={Boolean(form[plan]?.enabled)}
            onChange={(e) => setPlan(plan, { enabled: e.target.checked })}
          />
          <span className={`${mainText} text-[#1A1A1A]`}>
            {form[plan]?.enabled ? "Включена на сайте" : "Выключена на сайте"}
          </span>
        </label>
      </div>
      <label className={`${mainText} mb-[8px] block text-[#8D8D8D]`}>
        Демо-минуты (только для вашего теста)
      </label>
      <input
        type="number"
        min="1"
        step="1"
        className={adminInputClass}
        placeholder="Минуты"
        value={form[plan]?.demoMinutes ?? ""}
        onChange={(e) => setPlan(plan, { demoMinutes: e.target.value })}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-[24px]">
      <p className={`${mainText} m-0 text-[#8D8D8D]`}>
        Обычные пользователи всегда получают календарный месяц или год (дата оформления + 1 месяц/год,
        последний день включительно). Уже активные подписки не меняются.
      </p>
      <div className="rounded-[16px] bg-[#F8F8F8] p-[20px]">
        <label className="inline-flex items-center gap-[10px] cursor-pointer select-none">
          <input
            type="checkbox"
            className="h-[18px] w-[18px] accent-[#00459D]"
            checked={Boolean(form.demoEnabled)}
            onChange={(e) => setForm((prev) => ({ ...prev, demoEnabled: e.target.checked }))}
          />
          <span className={`${mainText} text-[#1A1A1A]`}>Протестировать демо (минуты)</span>
        </label>
        <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
          Влияет только на новые оформления под супер-админом. Остальные пользователи продолжают получать
          календарные сроки.
        </p>
      </div>
      {renderPlan("month", "Подписка на месяц")}
      {renderPlan("year", "Подписка на год")}
    </div>
  );
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} Б`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} КБ`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} МБ`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} ГБ`;
}

function DownloadEditor({ form, setForm, onError }) {
  const [uploadingId, setUploadingId] = useState(null);
  const [uploadProgress, setUploadProgress] = useState({});
  const fileInputRefs = useRef({});

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const updateButton = (id, patch) => {
    setForm((prev) => ({
      ...prev,
      buttons: (prev.buttons || []).map((btn) => (btn.id === id ? { ...btn, ...patch } : btn)),
    }));
  };

  const removeButton = (id) => {
    setForm((prev) => ({
      ...prev,
      buttons: (prev.buttons || []).filter((btn) => btn.id !== id),
    }));
    setUploadProgress((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const moveButton = (id, direction) => {
    setForm((prev) => {
      const buttons = [...(prev.buttons || [])];
      const current = buttons.find((btn) => btn.id === id);
      if (!current) return prev;
      const group = current.group || "primary";
      const groupIndexes = buttons
        .map((btn, index) => ((btn.group || "primary") === group ? index : -1))
        .filter((index) => index >= 0);
      const position = groupIndexes.findIndex((index) => buttons[index].id === id);
      const targetPosition = position + direction;
      if (position < 0 || targetPosition < 0 || targetPosition >= groupIndexes.length) return prev;
      const from = groupIndexes[position];
      const to = groupIndexes[targetPosition];
      const tmp = buttons[from];
      buttons[from] = buttons[to];
      buttons[to] = tmp;
      return { ...prev, buttons };
    });
  };

  const addButton = (group) => {
    setForm((prev) => ({
      ...prev,
      buttons: [...(prev.buttons || []), createDownloadButton(group)],
    }));
  };

  const handleUpload = async (buttonId, file) => {
    if (!file) return;
    setUploadingId(buttonId);
    setUploadProgress((prev) => ({
      ...prev,
      [buttonId]: { percent: 0, loaded: 0, total: file.size, fileName: file.name },
    }));
    onError?.("");
    try {
      const uploaded = await apiUploadDownloadFile(file, {
        onProgress: (progress) => {
          setUploadProgress((prev) => ({
            ...prev,
            [buttonId]: {
              percent: progress.percent,
              loaded: progress.loaded,
              total: progress.total || file.size,
              fileName: file.name,
            },
          }));
        },
      });
      updateButton(buttonId, {
        fileUrl: uploaded.fileUrl || "",
        fileName: uploaded.fileName || file.name,
      });
      setUploadProgress((prev) => ({
        ...prev,
        [buttonId]: {
          percent: 100,
          loaded: file.size,
          total: file.size,
          fileName: uploaded.fileName || file.name,
          done: true,
        },
      }));
    } catch (err) {
      onError?.(err?.message || "Не удалось загрузить файл");
      setUploadProgress((prev) => {
        const next = { ...prev };
        delete next[buttonId];
        return next;
      });
    } finally {
      setUploadingId(null);
      if (fileInputRefs.current[buttonId]) {
        fileInputRefs.current[buttonId].value = "";
      }
    }
  };

  const renderGroup = (group, title) => {
    const buttons = (form.buttons || []).filter((btn) => (btn.group || "primary") === group);
    return (
      <div className="rounded-[16px] bg-[#F8F8F8] p-[20px]">
        <div className="mb-[16px] flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
          <h3 className="m-0 text-[20px] font-bold text-[#1A1A1A]">{title}</h3>
          <button type="button" className={smallActionButtonClass} onClick={() => addButton(group)}>
            Добавить кнопку
          </button>
        </div>
        <div className="flex flex-col gap-[12px]">
          {buttons.length === 0 ? (
            <p className={`${mainText} m-0 text-[#8D8D8D]`}>Кнопок пока нет</p>
          ) : (
            buttons.map((btn) => {
              const progress = uploadProgress[btn.id];
              const isUploading = uploadingId === btn.id;
              return (
                <div key={btn.id} className="flex flex-col gap-[12px] rounded-[12px] bg-white p-[16px]">
                  <input
                    className={adminInputClass}
                    value={btn.label || ""}
                    placeholder="Текст кнопки"
                    onChange={(e) => updateButton(btn.id, { label: e.target.value })}
                  />
                  <div className="flex flex-col gap-[8px] md:flex-row md:items-center md:justify-between">
                    <p className={`${mainText} m-0 text-[#8D8D8D]`}>
                      {btn.fileName
                        ? `Файл: ${btn.fileName}`
                        : "Файл не прикреплён — кнопка на сайте будет неактивна"}
                    </p>
                    <div className="flex flex-wrap gap-[8px]">
                      <input
                        ref={(el) => {
                          fileInputRefs.current[btn.id] = el;
                        }}
                        type="file"
                        className="hidden"
                        onChange={(e) => handleUpload(btn.id, e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={Boolean(uploadingId)}
                        onClick={() => fileInputRefs.current[btn.id]?.click()}
                      >
                        {isUploading
                          ? `Загружаем ${progress?.percent ?? 0}%`
                          : btn.fileUrl
                            ? "Заменить файл"
                            : "Прикрепить файл"}
                      </button>
                      {btn.fileUrl && !isUploading && (
                        <button
                          type="button"
                          className={smallActionButtonClass}
                          disabled={Boolean(uploadingId)}
                          onClick={() => updateButton(btn.id, { fileUrl: "", fileName: "" })}
                        >
                          Убрать файл
                        </button>
                      )}
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={Boolean(uploadingId)}
                        onClick={() => moveButton(btn.id, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={smallActionButtonClass}
                        disabled={Boolean(uploadingId)}
                        onClick={() => moveButton(btn.id, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={`${smallActionButtonClass} !bg-[#FFE3E3] !text-[#FF383C]`}
                        disabled={Boolean(uploadingId)}
                        onClick={() => removeButton(btn.id)}
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                  {progress && (
                    <div className="flex flex-col gap-[8px]">
                      <div className="h-[10px] w-full overflow-hidden rounded-full bg-[#F2F5FA]">
                        <div
                          className={`h-full rounded-full transition-[width] duration-150 ${
                            progress.done ? "bg-[#2E7D32]" : "bg-[#00459D]"
                          }`}
                          style={{ width: `${Math.max(0, Math.min(100, progress.percent || 0))}%` }}
                        />
                      </div>
                      <p className={`${mainText} m-0 text-[#8D8D8D]`}>
                        {progress.done
                          ? `Готово: ${progress.fileName || btn.fileName || "файл"} (${formatBytes(progress.total)})`
                          : `Загрузка: ${progress.percent || 0}% · ${formatBytes(progress.loaded)} / ${formatBytes(progress.total)}`}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-[24px]">
      <input
        className={adminInputClass}
        placeholder="Заголовок модалки"
        value={form.title || ""}
        onChange={(e) => setField("title", e.target.value)}
      />
      <textarea
        className={adminTextareaClass}
        placeholder="Описание"
        value={form.description || ""}
        onChange={(e) => setField("description", e.target.value)}
      />
      <input
        className={adminInputClass}
        placeholder="Подзаголовок над кнопками"
        value={form.subtitle || ""}
        onChange={(e) => setField("subtitle", e.target.value)}
      />
      {renderGroup("primary", "Верхний блок кнопок (до разделителя)")}
      {renderGroup("secondary", "Нижний блок кнопок (после разделителя)")}
      <p className={`${mainText} m-0 text-[#8D8D8D]`}>
        Файлы сохраняются на сервере. После редеплоя без volume на Timeweb загруженные файлы могут пропасть —
        тогда нужно прикрепить их снова. Тексты кнопок в БД сохраняются всегда.
      </p>
    </div>
  );
}

function ContactsEditor({ form, setForm }) {
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="flex flex-col gap-[16px]">
      <input className={adminInputClass} placeholder="Заголовок" value={form.title || ""} onChange={(e) => setField("title", e.target.value)} />
      <textarea className={adminTextareaClass} placeholder="Текст слева" value={form.intro || ""} onChange={(e) => setField("intro", e.target.value)} />
      <input className={adminInputClass} placeholder="Подпись Telegram" value={form.telegramLabel || ""} onChange={(e) => setField("telegramLabel", e.target.value)} />
      <input className={adminInputClass} placeholder="@tacticode" value={form.telegramHandle || ""} onChange={(e) => setField("telegramHandle", e.target.value)} />
      <input className={adminInputClass} placeholder="https://t.me/tacticode" value={form.telegramUrl || ""} onChange={(e) => setField("telegramUrl", e.target.value)} />
      <input className={adminInputClass} placeholder="Подпись Email" value={form.emailLabel || ""} onChange={(e) => setField("emailLabel", e.target.value)} />
      <input className={adminInputClass} placeholder="support@tacticode.ru" value={form.email || ""} onChange={(e) => setField("email", e.target.value)} />
      <textarea className={adminTextareaClass} placeholder="Текст у QR" value={form.helpText || ""} onChange={(e) => setField("helpText", e.target.value)} />
      <p className={`${mainText} m-0 text-[#8D8D8D]`}>QR-картинка пока общая из макета (не загружается через админку).</p>
    </div>
  );
}

function SubscriptionEditor({ form, setForm }) {
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setHowTo = (key, value) =>
    setForm((prev) => ({
      ...prev,
      howToStart: { ...(prev.howToStart || {}), [key]: value },
    }));
  const setSport = (index, key, value) =>
    setForm((prev) => {
      const sports = [...(prev.sports || [])];
      sports[index] = { ...sports[index], [key]: value };
      return { ...prev, sports };
    });
  const setStep = (index, key, value) =>
    setForm((prev) => {
      const steps = [...(prev.howToStart?.steps || [])];
      steps[index] = { ...steps[index], [key]: value };
      return {
        ...prev,
        howToStart: { ...(prev.howToStart || {}), steps },
      };
    });

  return (
    <div className="flex flex-col gap-[24px]">
      <input
        className={adminInputClass}
        placeholder="Заголовок страницы"
        value={form.title || ""}
        onChange={(e) => setField("title", e.target.value)}
      />

      <div className="rounded-[16px] bg-[#F8F8F8] p-[20px]">
        <h3 className="m-0 mb-[16px] text-[20px] font-bold text-[#1A1A1A]">Виды спорта</h3>
        <div className="flex flex-col gap-[12px]">
          {(form.sports || []).map((sport, index) => (
            <div key={sport.id || index} className="grid grid-cols-1 gap-[12px] rounded-[12px] bg-white p-[16px] md:grid-cols-[1fr_auto]">
              <input
                className={adminInputClass}
                value={sport.name || ""}
                onChange={(e) => setSport(index, "name", e.target.value)}
                placeholder="Название"
              />
              <label className={`flex items-center gap-2 ${mainText} cursor-pointer select-none`}>
                <input
                  type="checkbox"
                  checked={Boolean(sport.locked)}
                  onChange={(e) => setSport(index, "locked", e.target.checked)}
                />
                Закрыт (скоро)
              </label>
            </div>
          ))}
        </div>
        <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>Картинки видов спорта остаются из макета, меняются название и доступность.</p>
      </div>

      <div className="rounded-[16px] bg-[#F8F8F8] p-[20px]">
        <h3 className="m-0 mb-[16px] text-[20px] font-bold text-[#1A1A1A]">Блок «Как начать»</h3>
        <div className="flex flex-col gap-[12px]">
          <input
            className={adminInputClass}
            placeholder="Заголовок блока"
            value={form.howToStart?.title || ""}
            onChange={(e) => setHowTo("title", e.target.value)}
          />
          {(form.howToStart?.steps || []).map((step, index) => (
            <div key={index} className="flex flex-col gap-[8px] rounded-[12px] bg-white p-[16px]">
              <textarea
                className={adminTextareaClass}
                placeholder={`Шаг ${index + 1}`}
                value={step.text || ""}
                onChange={(e) => setStep(index, "text", e.target.value)}
              />
              <input
                className={adminInputClass}
                placeholder="Текст кнопки (можно пусто)"
                value={step.btn || ""}
                onChange={(e) => setStep(index, "btn", e.target.value)}
              />
            </div>
          ))}
          <textarea
            className={adminTextareaClass}
            placeholder="Текст у QR"
            value={form.howToStart?.helpText || ""}
            onChange={(e) => setHowTo("helpText", e.target.value)}
          />
          <input
            className={adminInputClass}
            placeholder="Telegram URL"
            value={form.howToStart?.telegramUrl || ""}
            onChange={(e) => setHowTo("telegramUrl", e.target.value)}
          />
          <input
            className={adminInputClass}
            placeholder="@handle"
            value={form.howToStart?.telegramHandle || ""}
            onChange={(e) => setHowTo("telegramHandle", e.target.value)}
          />
          <input
            className={adminInputClass}
            placeholder="Email"
            value={form.howToStart?.email || ""}
            onChange={(e) => setHowTo("email", e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}

export function AdminContentSection() {
  const navigate = useNavigate();
  const location = useLocation();
  const pathParts = location.pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  const pageKey = pathParts[0] === "content" ? pathParts[1] || null : null;
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!pageKey) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    setSuccess("");
    apiGetAdminPageContent(pageKey)
      .then((payload) => {
        if (cancelled) return;
        if (pageKey === "contacts") {
          setForm({ ...cloneContactsDefault(), ...(payload.content || {}) });
        } else if (pageKey === "download") {
          setForm(normalizeDownloadContent(payload.content));
        } else if (pageKey === "subscription_durations") {
          setForm(normalizeSubscriptionDurationsContent(payload.content));
        } else {
          setForm({
            ...cloneSubscriptionDefault(),
            ...(payload.content || {}),
            sports: payload.content?.sports || cloneSubscriptionDefault().sports,
            howToStart: {
              ...cloneSubscriptionDefault().howToStart,
              ...(payload.content?.howToStart || {}),
            },
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "Не удалось загрузить контент");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pageKey]);

  const save = async () => {
    if (!pageKey || !form) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload =
        pageKey === "subscription_durations"
          ? normalizeSubscriptionDurationsContent(form)
          : form;
      if (
        pageKey === "subscription_durations" &&
        (!Number(payload.month.demoMinutes) || !Number(payload.year.demoMinutes))
      ) {
        setError("Укажите положительное число минут для демо обоих планов");
        setSaving(false);
        return;
      }
      await apiSaveAdminPageContent(pageKey, payload);
      if (pageKey === "subscription_durations") {
        setForm(payload);
      }
      setSuccess(
        pageKey === "subscription_durations"
          ? "Сохранено. Выключенные планы скрыты на сайте; демо-минуты только для супер-админа."
          : "Сохранено. Обновите страницу сайта, чтобы увидеть изменения."
      );
    } catch (err) {
      setError(err?.message || "Не удалось сохранить");
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!pageKey) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = await apiResetAdminPageContent(pageKey);
      if (pageKey === "contacts") {
        setForm({ ...cloneContactsDefault(), ...(payload.content || {}) });
      } else if (pageKey === "download") {
        setForm(normalizeDownloadContent(payload.content));
      } else if (pageKey === "subscription_durations") {
        setForm(normalizeSubscriptionDurationsContent(payload.content));
      } else {
        setForm({
          ...cloneSubscriptionDefault(),
          ...(payload.content || {}),
          sports: payload.content?.sports || cloneSubscriptionDefault().sports,
          howToStart: {
            ...cloneSubscriptionDefault().howToStart,
            ...(payload.content?.howToStart || {}),
          },
        });
      }
      setSuccess("Сброшено к значениям по умолчанию.");
    } catch (err) {
      setError(err?.message || "Не удалось сбросить");
    } finally {
      setSaving(false);
    }
  };

  if (!pageKey) {
    return (
      <div className="flex flex-col gap-[24px]">
        <div className="flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
          <h2 className="m-0 text-[24px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[32px]">
            Управление контентом
          </h2>
          <button type="button" className={secondButtonClass} onClick={() => navigate("/admin")}>
            Назад
          </button>
        </div>
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2 xl:grid-cols-3">
          <Link to="/admin/content/subscription" className={`${cardClass} no-underline text-inherit`}>
            <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">Страница подписки</p>
            <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
              Заголовок, виды спорта, блок «Как начать»
            </p>
          </Link>
          <Link to="/admin/content/contacts" className={`${cardClass} no-underline text-inherit`}>
            <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">Страница контактов</p>
            <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
              Текст, Telegram, email и подпись у QR
            </p>
          </Link>
          <Link to="/admin/content/download" className={`${cardClass} no-underline text-inherit`}>
            <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">Модалка «Скачать»</p>
            <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
              Кнопки Windows/Mac, тексты и файлы для скачивания
            </p>
          </Link>
          <Link to="/admin/content/subscription_durations" className={`${cardClass} no-underline text-inherit`}>
            <p className="m-0 text-[24px] font-bold text-[#1A1A1A]">Сроки подписок</p>
            <p className={`${mainText} m-0 mt-[12px] text-[#8D8D8D]`}>
              Вкл/выкл планов и личный демо-тест в минутах для супер-админа
            </p>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[24px]">
      <div className="flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
        <h2 className="m-0 text-[24px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[32px]">
          {pageKey === "contacts"
            ? "Редактирование контактов"
            : pageKey === "download"
              ? "Редактирование модалки «Скачать»"
              : pageKey === "subscription_durations"
                ? "Сроки подписок"
                : "Редактирование подписки"}
        </h2>
        <button type="button" className={secondButtonClass} onClick={() => navigate("/admin/content")}>
          Назад к контенту
        </button>
      </div>

      {error && (
        <div className="rounded-[16px] bg-[#FFE3E3] p-[20px] text-[#FF383C]">
          <p className={`${mainText} m-0`}>{error}</p>
        </div>
      )}
      {success && (
        <div className="rounded-[16px] bg-[#E8F5E9] p-[20px] text-[#1B5E20]">
          <p className={`${mainText} m-0`}>{success}</p>
        </div>
      )}

      <div className="rounded-[16px] bg-white p-[20px] md:p-[24px]">
        {loading || !form ? (
          <p className={`${mainText} m-0 text-[#8D8D8D]`}>Загрузка...</p>
        ) : pageKey === "contacts" ? (
          <ContactsEditor form={form} setForm={setForm} />
        ) : pageKey === "download" ? (
          <DownloadEditor form={form} setForm={setForm} onError={setError} />
        ) : pageKey === "subscription_durations" ? (
          <SubscriptionDurationsEditor form={form} setForm={setForm} />
        ) : (
          <SubscriptionEditor form={form} setForm={setForm} />
        )}
      </div>

      {!loading && form && (
        <div className="flex flex-wrap gap-[12px]">
          <button type="button" className={primaryModalButtonClass} onClick={save} disabled={saving}>
            {saving ? "Сохраняем..." : "Сохранить"}
          </button>
          <button type="button" className={secondButtonClass} onClick={reset} disabled={saving}>
            Сбросить к умолчанию
          </button>
        </div>
      )}
    </div>
  );
}
