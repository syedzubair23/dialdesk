import { maskPhone } from "@/lib/phones";

/**
 * A phone number that masks itself while "Hide phone numbers" is on. Both forms render;
 * <html data-phones="hidden"> picks one, so exactly one is ever visible and nothing flashes on load.
 */
export function PhoneText({ value }: { value: string }) {
  return (
    <>
      <span className="tabular-nums in-data-[phones=hidden]:hidden">{value}</span>
      <span className="hidden tabular-nums in-data-[phones=hidden]:inline">{maskPhone(value)}</span>
    </>
  );
}
