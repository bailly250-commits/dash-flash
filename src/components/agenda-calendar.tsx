"use client";

import Link from "next/link";
import { useState } from "react";
import { cancelAppointmentAction } from "@/app/actions/appointments";
import { EmptyState, Surface } from "@/components/ui";

type CalendarAppointment = {
  id: string;
  client_id: string;
  appointment_date: string;
  appointment_time: string;
  address: string | null;
  notes: string | null;
  status: "scheduled" | "cancelled";
  client_name: string;
};

const weekdayNames = ["L", "M", "M", "J", "V", "S", "D"];

function dateFor(day: number, year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function AgendaCalendar({
  appointments,
  month,
  selectedDay,
}: {
  appointments: CalendarAppointment[];
  month: string;
  selectedDay: string;
}) {
  const [selected, setSelected] = useState(selectedDay);
  const [year, monthIndex] = month.split("-").map(Number);
  const firstWeekday = (new Date(year, monthIndex - 1, 1).getDay() + 6) % 7;
  const dayCount = new Date(year, monthIndex, 0).getDate();
  const calendarDays = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
  const monthDate = new Date(year, monthIndex - 1, 1);
  const monthLabel = new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
  }).format(monthDate);
  const previousDate = new Date(year, monthIndex - 2, 1);
  const nextDate = new Date(year, monthIndex, 1);
  const previousMonth = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, "0")}`;
  const nextMonth = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
  const appointmentsByDate = new Map<string, number>();
  for (const appointment of appointments) {
    appointmentsByDate.set(
      appointment.appointment_date,
      (appointmentsByDate.get(appointment.appointment_date) ?? 0) + 1,
    );
  }
  const selectedAppointments = appointments.filter(
    (appointment) => appointment.appointment_date === selected,
  );
  const selectedDate = new Date(`${selected}T12:00:00`);

  return (
    <>
      <Surface className="p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link
            href={`/agenda?mois=${previousMonth}`}
            aria-label="Mois précédent"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-lg font-bold text-slate-700 hover:bg-slate-50"
          >
            ‹
          </Link>
          <h2 className="text-center text-lg font-bold capitalize text-slate-950">
            {monthLabel}
          </h2>
          <Link
            href={`/agenda?mois=${nextMonth}`}
            aria-label="Mois suivant"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 text-lg font-bold text-slate-700 hover:bg-slate-50"
          >
            ›
          </Link>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {weekdayNames.map((day, index) => (
            <div
              key={`${day}-${index}`}
              className="py-2 text-center text-xs font-bold uppercase text-slate-500"
            >
              {day}
            </div>
          ))}
          {calendarDays.map((day, index) => {
            if (day === null) return <div key={`empty-${index}`} />;
            const date = dateFor(day, year, monthIndex - 1);
            const count = appointmentsByDate.get(date) ?? 0;
            const isSelected = selected === date;
            return (
              <button
                type="button"
                key={date}
                onClick={() => setSelected(date)}
                aria-pressed={isSelected}
                aria-label={`${day} ${monthLabel}${count ? `, ${count} rendez-vous` : ""}`}
                className={`flex min-h-12 flex-col items-center justify-center rounded-xl text-sm font-semibold sm:min-h-16 ${
                  isSelected
                    ? "bg-blue-800 text-white"
                    : "text-slate-800 hover:bg-blue-50"
                }`}
              >
                {day}
                {count ? (
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-white" : "bg-blue-700"
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">
          Sélectionnez une date pour afficher les rendez-vous.
        </p>
      </Surface>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              {new Intl.DateTimeFormat("fr-FR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(selectedDate)}
            </h2>
            <p className="text-sm text-slate-600">
              {selectedAppointments.length} rendez-vous
            </p>
          </div>
          <Link
            href={`/agenda/nouveau?date=${selected}`}
            className="flex min-h-11 shrink-0 items-center rounded-xl bg-blue-800 px-4 text-sm font-semibold text-white hover:bg-blue-900"
          >
            Ajouter
          </Link>
        </div>
        {selectedAppointments.length === 0 ? (
          <EmptyState
            title="Aucun rendez-vous ce jour-là"
            description="Vous pouvez ajouter un rendez-vous à cette date."
            action={{ href: `/agenda/nouveau?date=${selected}`, label: "Créer un rendez-vous" }}
          />
        ) : (
          <div className="space-y-3">
            {selectedAppointments.map((appointment) => (
              <Surface
                key={appointment.id}
                className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  appointment.status === "cancelled" ? "opacity-65" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-blue-800">
                    {appointment.appointment_time.slice(0, 5)}
                    {appointment.status === "cancelled" ? " · Annulé" : ""}
                  </p>
                  <p className="mt-1 truncate font-semibold text-slate-950">
                    {appointment.client_name}
                  </p>
                  {appointment.address ? (
                    <p className="mt-1 truncate text-sm text-slate-600">
                      {appointment.address}
                    </p>
                  ) : null}
                  {appointment.notes ? (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                      {appointment.notes}
                    </p>
                  ) : null}
                </div>
                {appointment.status === "scheduled" ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/agenda/${appointment.id}/modifier`}
                      className="flex min-h-11 items-center rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Modifier
                    </Link>
                    <form action={cancelAppointmentAction}>
                      <input type="hidden" name="id" value={appointment.id} />
                      <button
                        type="submit"
                        className="min-h-11 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                      >
                        Annuler
                      </button>
                    </form>
                  </div>
                ) : null}
              </Surface>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
