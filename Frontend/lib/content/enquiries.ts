import { apiFetch } from "@/lib/api/client";
import type { EnquiryCreate, EnquiryCreated } from "@/lib/api/types";

export function submitEnquiry(
  enquiry: EnquiryCreate,
): Promise<EnquiryCreated> {
  return apiFetch<EnquiryCreated>("/api/public/enquiries", {
    method: "POST",
    body: enquiry,
    sameOrigin: true,
  });
}
