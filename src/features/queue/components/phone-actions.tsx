import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { telHref, whatsappHref } from "@/lib/phones";
import { PhoneText } from "@/features/privacy/components/phone-text";
import { CopyPhoneButton } from "@/features/privacy/components/copy-phone-button";
import { phoneDigits, type PhoneNote } from "@/features/leads/phone-notes";
import { PhoneNoteView } from "./phone-note";

type Props = { phones: string[]; notes?: Record<string, PhoneNote>; linkOthers?: boolean };

export function PhoneActions({ phones, notes = {}, linkOthers = false }: Props) {
  if (!phones.length) return <p className="text-muted-foreground">No phone number on record</p>;
  return (
    <ul className="flex flex-col gap-2">
      {phones.map((p, i) => {
        const wa = whatsappHref(p);
        const note = notes[phoneDigits(p)];
        return (
          <li key={p} className="flex flex-wrap items-center gap-2">
            <Button asChild variant={i === 0 ? "default" : "outline"} className={i === 0 ? undefined : "bg-card"}>
              <a href={telHref(p)} aria-label={`Call ${p}`}>
                <Phone aria-hidden /> <PhoneText value={p} />
              </a>
            </Button>
            <CopyPhoneButton value={p} />
            {wa && (
              <Button asChild variant="outline" className="bg-card">
                <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${p}`}>
                  <MessageCircle aria-hidden /> WhatsApp
                </a>
              </Button>
            )}
            {note && <PhoneNoteView note={note} linkOthers={linkOthers} />}
          </li>
        );
      })}
    </ul>
  );
}
