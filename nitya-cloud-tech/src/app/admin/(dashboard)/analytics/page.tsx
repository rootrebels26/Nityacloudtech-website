"use client";

import { inr, useAdminApi } from "@/lib/adminApi";

type Revenue = {
  series: { date: string; revenue: number; orders: number }[];
  totals: Record<string, number>;
  month_to_date: number;
};
type Sales = {
  courses: { slug: string; title: string; units: number; revenue: number }[];
  plans: { slug: string; name: string; units: number; revenue: number }[];
};
type Users = Record<string, number>;
type Forecast = {
  disclaimer: string;
  upcoming_courses: { slug: string; title: string; start_date: string; seats_available: number }[];
  forecast_revenue_if_sold_out: number;
};

export default function AdminAnalyticsPage() {
  const revenue = useAdminApi<Revenue>("analytics/revenue?days=30");
  const sales = useAdminApi<Sales>("analytics/sales");
  const users = useAdminApi<Users>("analytics/users");
  const forecast = useAdminApi<Forecast>("analytics/forecast");

  const card = (label: string, value: string, hint?: string) => (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="mt-1 text-sm text-slate-400">
          Actuals come from paid orders. Forecasts are shown separately and labelled.
        </p>
      </header>

      {revenue.data ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {card("Gross (30d)", inr(revenue.data.totals.gross_revenue))}
          {card("Net (30d)", inr(revenue.data.totals.net_revenue), `refunds ${inr(revenue.data.totals.refunds)}`)}
          {card("Month to date", inr(revenue.data.month_to_date))}
          {card("Avg order value", inr(revenue.data.totals.average_order_value))}
        </section>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Daily revenue (last 30 days)</h2>
          {revenue.loading ? <p className="text-sm text-slate-400">Loading…</p> : null}
          {revenue.error ? <p className="text-sm text-red-400">{revenue.error}</p> : null}
          <ul className="max-h-72 space-y-1 overflow-y-auto text-sm">
            {revenue.data?.series.map((row) => (
              <li key={row.date} className="flex justify-between text-slate-300">
                <span>{row.date}</span>
                <span>
                  {inr(row.revenue)}{" "}
                  <span className="text-xs text-slate-500">({row.orders})</span>
                </span>
              </li>
            ))}
            {revenue.data?.series.length === 0 ? (
              <li className="text-slate-500">No paid orders in this period.</li>
            ) : null}
          </ul>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="mb-3 text-sm font-semibold text-white">Sales by product</h2>
          {sales.data ? (
            <ul className="space-y-2 text-sm">
              {sales.data.courses.map((row) => (
                <li key={row.slug} className="flex justify-between text-slate-300">
                  <span className="truncate pr-2">{row.title}</span>
                  <span>
                    {inr(row.revenue)} <span className="text-xs text-slate-500">({row.units})</span>
                  </span>
                </li>
              ))}
              {sales.data.plans.map((row) => (
                <li key={row.slug} className="flex justify-between text-cyan-300">
                  <span className="truncate pr-2">{row.name} (plan)</span>
                  <span>
                    {inr(row.revenue)} <span className="text-xs text-slate-500">({row.units})</span>
                  </span>
                </li>
              ))}
              {sales.data.courses.length + sales.data.plans.length === 0 ? (
                <li className="text-slate-500">No sales yet.</li>
              ) : null}
            </ul>
          ) : null}
          {sales.error ? <p className="text-sm text-red-400">{sales.error}</p> : null}
        </div>
      </section>

      {users.data ? (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {card("Registered users", String(users.data.registered_users))}
          {card("Guest customers", String(users.data.guest_customers))}
          {card("Active subscriptions", String(users.data.active_subscriptions))}
          {card("Expired subscriptions", String(users.data.expired_subscriptions))}
          {card("Failed payments", String(users.data.failed_payments))}
        </section>
      ) : null}

      {forecast.data ? (
        <section className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
          <h2 className="text-sm font-semibold text-amber-300">Forecast (not booked revenue)</h2>
          <p className="mt-1 text-xs text-amber-200/80">{forecast.data.disclaimer}</p>
          <p className="mt-3 text-lg text-white">
            If every remaining seat sells: {inr(forecast.data.forecast_revenue_if_sold_out)}
          </p>
          <ul className="mt-2 space-y-1 text-xs text-amber-100/80">
            {forecast.data.upcoming_courses.map((course) => (
              <li key={course.slug}>
                {course.title} · starts {course.start_date} · {course.seats_available} seats
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
