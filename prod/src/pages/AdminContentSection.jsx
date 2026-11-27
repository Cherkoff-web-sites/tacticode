import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  apiGetAdminPageContent,
  apiResetAdminPageContent,
  apiSaveAdminPageContent,
} from "../api/client";
import { cloneContactsDefault, cloneSubscriptionDefault } from "../content/defaults";

const mainText = "text-[16px] md:text-[20px] leading-[1.25] font-light";
const adminInputClass =
  "w-full rounded-full border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D]";
const adminTextareaClass =
  "w-full min-h-[120px] rounded-[16px] border border-[#D9E3F1] bg-white px-[20px] py-[12px] text-[16px] leading-[1.25] font-light text-[#1A1A1A] outline-none focus:border-[#00459D] resize-y";
const secondButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-[#00459D] bg-[#F2F5FA] cursor-pointer transition-colors md:hover:bg-[#00459D] md:hover:text-white active:bg-[#003982] active:text-white";
const primaryModalButtonClass =
  "w-full md:w-auto md:self-start flex justify-center items-center px-[40px] py-[16px] rounded-full border-none text-[20px] leading-[1.25] font-light text-white bg-[#00459D] cursor-pointer transition-colors md:hover:bg-[#F2F5FA] md:hover:text-[#00459D] active:bg-[#D9E3F1] active:text-[#00459D]";
const cardClass =
  "rounded-[20px] bg-white p-[24px] md:p-[32px] cursor-pointer transition-shadow md:hover:shadow-[0px_4px_25px_rgba(0,69,157,0.08)]";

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
      await apiSaveAdminPageContent(pageKey, form);
      setSuccess("Сохранено. Обновите страницу сайта, чтобы увидеть изменения.");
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
        <div className="grid grid-cols-1 gap-[16px] md:grid-cols-2">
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
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[24px]">
      <div className="flex flex-col gap-[12px] md:flex-row md:items-center md:justify-between">
        <h2 className="m-0 text-[24px] leading-[1.2] font-bold text-[#1A1A1A] md:text-[32px]">
          {pageKey === "contacts" ? "Редактирование контактов" : "Редактирование подписки"}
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
