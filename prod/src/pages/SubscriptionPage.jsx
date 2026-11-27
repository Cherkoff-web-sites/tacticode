import React, { useEffect, useState } from "react";
import { mapSubscriptionSports } from "../data";
import { HowToStartSection } from "../components/HowToStartSection";
import { SubscriptionCard } from "../components/SubscriptionCard";
import { apiGetPageContent } from "../api/client";
import { cloneSubscriptionDefault } from "../content/defaults";

export function SubscriptionPage() {
  const [displayedCount, setDisplayedCount] = useState(3);
  const [isMobile, setIsMobile] = useState(false);
  const [content, setContent] = useState(cloneSubscriptionDefault);
  const subscriptionItems = mapSubscriptionSports(content.sports);
  const totalSubscriptions = subscriptionItems.length;
  const visibleCount = isMobile ? Math.min(displayedCount, totalSubscriptions) : totalSubscriptions;
  const hasMore = isMobile && displayedCount < totalSubscriptions;
  const containerClass = "w-full max-w-[1868px] px-[24px] mx-auto";

  useEffect(() => {
    let cancelled = false;
    apiGetPageContent("subscription")
      .then((payload) => {
        if (!cancelled && payload?.content) {
          setContent({
            ...cloneSubscriptionDefault(),
            ...payload.content,
            sports: payload.content.sports || cloneSubscriptionDefault().sports,
            howToStart: {
              ...cloneSubscriptionDefault().howToStart,
              ...(payload.content.howToStart || {}),
            },
          });
        }
      })
      .catch(() => {
        /* keep defaults */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const handleChange = () => setIsMobile(media.matches);
    handleChange();
    if (media.addEventListener) {
      media.addEventListener("change", handleChange);
      return () => media.removeEventListener("change", handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setDisplayedCount(3);
    } else {
      setDisplayedCount(totalSubscriptions);
    }
  }, [isMobile, totalSubscriptions]);

  return (
    <>
      <section>
        <div className={containerClass}>
          <h1 className="h2 text-center md:text-left">{content.title || "Оформить подписку"}</h1>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-[24px]">
            {subscriptionItems.slice(0, visibleCount).map((item) => (
              <SubscriptionCard key={item.id} item={item} />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setDisplayedCount((prev) => Math.min(prev + 3, totalSubscriptions))}
                className="w-full lg:w-auto p-[12px] lg:px-[40px] lg:py-[16px] rounded-full border-none mt-[32px] text-[16px] lg:text-[20px] leading-[20px] lg:leading-[25px] font-light text-white bg-[#00459D] cursor-pointer transition-colors md:hover:bg-[#F2F5FA] md:hover:text-[#00459D] active:bg-[#D9E3F1] active:text-[#00459D]"
              >
                Загрузить еще
              </button>
            </div>
          )}
        </div>
      </section>

      <HowToStartSection content={content.howToStart} />
    </>
  );
}
