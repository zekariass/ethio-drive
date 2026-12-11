// ── Contact Us types (aligned with contact-us.md API spec) ──────────

/** Request body for guest/public contact form */
export interface GuestContactRequest {
  guestName: string;
  guestEmail: string;
  subject: string;
  message: string;
}

/** Request body for authenticated user contact form */
export interface UserContactRequest {
  subject: string;
  message: string;
}

/** A single message within a contact thread */
export interface ContactMessage {
  id: number;
  threadId: number;
  senderType: "GUEST" | "USER" | "ADMIN";
  senderId: string | null;
  message: string;
  createdAt: string;
}

/** A contact thread returned by the backend */
export interface ContactThread {
  id: number;
  userId: string | null;
  guestEmail: string | null;
  guestName: string | null;
  reference: string;
  status: ThreadStatus;
  subject: string;
  messages: ContactMessage[];
  createdAt: string;
  updatedAt: string;
}

export type ThreadStatus = "NEW" | "READ" | "REPLIED" | "CLOSED";

/** Local form data shape used by the contact form */
export interface ContactFormData {
  guestName: string;
  guestEmail: string;
  subject: string;
  message: string;
}

export type ContactSubmitStatus = "idle" | "success" | "error";
