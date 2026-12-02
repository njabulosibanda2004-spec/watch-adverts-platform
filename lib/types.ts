export type UserRole = "customer" | "nust_student" | "form56" | "company" | "admin";
export type Audience = "all_customers" | "nust_student" | "form56";
export type VideoStatus = "pending_payment" | "pending" | "approved" | "rejected";
export type PackageViews = 100 | 500 | 1000 | 1500;

export interface UserProfile {
  uid: string;
  role: UserRole;
  name: string;
  phone: string;
  email: string;
  schoolOrStudentId: string;
  balance: number;
  verificationStatus?: "pending" | "active";
}

export interface Video {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  videoUrl: string;
  durationSeconds?: number;
  targetAudience: Audience;
  visibleToCustomer?: boolean;
  quizQuestion: string;
  optionA: string;
  optionB: string;
  optionC: string;
  correctAnswer: "A" | "B" | "C";
  totalViewsPaid: number;
  requestedViews?: PackageViews;
  viewsUsed: number;
  status: VideoStatus;
  paymentStatus?: "pending" | "paid" | "test" | "test - no payment";
  localTestUpload?: boolean;
  pricePaid: number;
  ecocashNumber?: string;
  createdAt: number;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  venue: string;
  price: string;
  description: string;
}

export interface Product {
  id: string;
  sellerId?: string;
  sellerName: string;
  title: string;
  price: number;
  phone: string;
  description: string;
  emoji: string;
}

export interface Withdrawal {
  id: string;
  userId: string;
  userName?: string;
  phone: string;
  amount: number;
  status: "pending" | "approved" | "paid";
  createdAt: number;
}
