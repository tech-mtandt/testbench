"use client";

import { useState } from "react";
import { enquiryFields } from "@/content/forms";
import LeadForm from "@/ui/Forms/LeadForm";
import Modal from "@/ui/Modal";

/**
 * "Get a quote" button from a listing's Bottom content (Button block, action: quote): opens the
 * site's enquiry form, which records the range and the page it was sent from.
 */
export default function QuoteButton({ label, product }: { label: string; product: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-yellow text-xs">
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Get a ${product} quote`}>
        <LeadForm form="enquiry" fields={enquiryFields} columns={1} hidden={{ product }} submitLabel="Get a quote" />
      </Modal>
    </>
  );
}
