import type { EventItem, Product } from "@/lib/types";

export const demoEvents: EventItem[] = [
  {
    id: "freshers-bash",
    title: "Freshers Bash",
    date: "Friday, 28 February · 6:00 PM",
    venue: "University Sports Pavilion",
    price: "Free for students",
    description: "Meet your new campus community. Music, food and good vibes.",
  },
  {
    id: "hackathon",
    title: "Innovation Hackathon",
    date: "Saturday, 8 March · 9:00 AM",
    venue: "Faculty of Engineering",
    price: "Free",
    description: "Build useful ideas with fellow students. Teams of 2–5 welcome.",
  },
  {
    id: "church-service",
    title: "Campus Sunday Service",
    date: "Sunday, 2 March · 10:00 AM",
    venue: "Main Auditorium",
    price: "Free",
    description: "A welcoming time of worship and fellowship on campus.",
  },
];

export const demoProducts: Product[] = [
  {
    id: "wig",
    sellerName: "Tariro M.",
    title: "Everyday curly wig",
    price: 35,
    phone: "263771234567",
    description: "Soft curls, great condition. Campus meet-up available.",
    emoji: "💇🏽‍♀️",
  },
  {
    id: "room",
    sellerName: "Campus Rooms",
    title: "Room near campus",
    price: 80,
    phone: "263772345678",
    description: "Neat room available close to campus. Message for details.",
    emoji: "🛏️",
  },
  {
    id: "assignment",
    sellerName: "Study Buddy",
    title: "Assignment support",
    price: 5,
    phone: "263773456789",
    description: "Friendly peer tutoring and guidance. Learn as you go.",
    emoji: "📚",
  },
];

export const packagePrices: Record<number, number> = {
  100: 50,
  500: 300,
  1000: 500,
  1500: 800,
};
