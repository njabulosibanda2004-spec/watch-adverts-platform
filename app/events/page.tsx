"use client";

import { useState } from "react";
import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { addDoc, collection, onSnapshot, query, where } from "firebase/firestore";
import { PageFrame } from "@/components/page-frame";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { Notice } from "@/components/notice";
import { demoEvents } from "@/lib/demo-data";
import { useAuth } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import { useEffect } from "react";

export default function EventsPage() {
  const [booking, setBooking] = useState("");
  const [bookedIds, setBookedIds] = useState<Set<string>>(new Set());
  const [bookingEvent, setBookingEvent] = useState("");
  const [error, setError] = useState("");
  const { user, profile } = useAuth();

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      query(collection(db, "eventBookings"), where("userId", "==", user.uid)),
      (snapshot) => setBookedIds(new Set(snapshot.docs.map((item) => String(item.data().eventId)))),
      () => setError("Could not load your event tickets."),
    );
  }, [user]);

  async function bookEvent(eventId: string, title: string) {
    if (!user || !profile) return;
    setBookingEvent(eventId);
    setError("");
    try {
      const ticket = await addDoc(collection(db, "eventBookings"), {
        eventId,
        eventTitle: title,
        userId: user.uid,
        userName: profile.name,
        status: "booked",
        createdAt: Date.now(),
      });
      setBookedIds((current) => new Set(current).add(eventId));
      setBooking(`Your free ticket for ${title} is booked. Reference: ${ticket.id.slice(0, 8).toUpperCase()}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not book this ticket. Please try again.");
    } finally {
      setBookingEvent("");
    }
  }

  return (
    <PageFrame wide>
      <RoleGuard role="nust_student">
        <SectionHeading title="Campus events" description="Good things happening in the community." />
        {booking && <div className="mb-4"><Notice tone="success">{booking}</Notice></div>}
        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {demoEvents.map((event) => (
            <article key={event.id} className="overflow-hidden rounded-2xl bg-white shadow-card">
              <div className="flex items-center justify-between bg-blue-50 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-bold text-nust"><CalendarDays size={16} />{event.date}</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-money">{event.price}</span>
              </div>
              <div className="p-4">
                <h2 className="text-lg font-extrabold">{event.title}</h2>
                <p className="mt-2 text-sm leading-5 text-slate-500">{event.description}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><MapPin size={14} className="text-nust" />{event.venue}</p>
                <button disabled={bookedIds.has(event.id) || bookingEvent === event.id} onClick={() => void bookEvent(event.id, event.title)} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nust text-sm font-bold text-white disabled:bg-money"><Ticket size={17} />{bookedIds.has(event.id) ? "Ticket booked" : bookingEvent === event.id ? "Booking…" : "Book ticket"}</button>
              </div>
            </article>
          ))}
        </div>
      </RoleGuard>
    </PageFrame>
  );
}
