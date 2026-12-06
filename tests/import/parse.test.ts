import { describe, expect, it } from "vitest";
import { cleanPhone, parseCsv, parseJson } from "@/features/import/parse";
import { defaultScore, leadKey } from "@/features/import/key";

describe("parseCsv", () => {
  it("maps header aliases, splits phones and keeps unknown columns out", () => {
    const csv = "Full Name,Phone,Phone 2,City,Territory,KW,Notes\nAli Khan,(212) 555-0101; 212-555-0102,+44 20 7946 0000,Austin,North,12.5,vip\n";
    const { rows, errors, unknownColumns } = parseCsv(csv);
    expect(errors).toEqual([]);
    expect(unknownColumns).toEqual(["Notes"]);
    expect(rows).toEqual([{ reference: null, name: "Ali Khan", phones: ["212 555-0101", "212-555-0102", "+44 20 7946 0000"],
      address: null, location: "Austin", region: "North", size: 12.5, firstSeen: null, lastSeen: null, score: null, link: null }]);
  });

  it("reports bad rows by line and keeps the good ones", () => {
    const csv = "name,phone,size,first_seen,link\nA,5550101,big,,\n,,,,\nB,5550102,3,2024-13-01,\nC,5550103,3,,javascript:alert(1)\nD,5550104,1,2024-02-03,https://example.com\n";
    const { rows, errors } = parseCsv(csv);
    expect(rows.map((r) => r.name)).toEqual(["D"]);
    expect(errors.map((e) => e.line)).toEqual([2, 4, 5]);
    expect(errors[0].message).toContain("size");
  });

  it("refuses a row with no name, phone or reference", () => {
    expect(parseCsv("name,phone,city\n,,Austin\n").errors[0].message).toContain("at least a name");
  });

  it("reads a UTF-8 BOM and quoted commas", () => {
    const { rows } = parseCsv('\uFEFFname,address\n"Khan, Ali","1 Main St, Apt 2"\n');
    expect(rows[0]).toMatchObject({ name: "Khan, Ali", address: "1 Main St, Apt 2" });
  });
});

describe("parseJson", () => {
  it("accepts an array of objects, phones as a list", () => {
    const { rows } = parseJson(JSON.stringify([{ name: "A", phones: ["0300-1234567", "042 3512345"], ref: "R1" }]));
    expect(rows[0]).toMatchObject({ name: "A", reference: "R1", phones: ["0300-1234567", "042 3512345"] });
  });
  it("refuses anything else", () => {
    expect(parseJson('{"name":"A"}').errors[0].message).toContain("array");
  });
});

describe("cleanPhone", () => {
  it("keeps digits, spaces, dashes and a leading +", () => {
    expect(cleanPhone(" (0300) 123.4567 ext")).toBe("0300 123 4567");
    expect(cleanPhone("+1 (212) 555-0101")).toBe("+1 212 555-0101");
  });
});

describe("leadKey", () => {
  const row = { reference: null, name: "A", phones: [], address: "1 Main", location: null, region: null, size: null,
    firstSeen: null, lastSeen: null, score: null, link: null };
  it("prefers the reference, then the first phone's digits, then a hash of name and address", () => {
    expect(leadKey({ ...row, reference: "ab-1", phones: ["555 0101"] })).toBe("ref:AB-1");
    expect(leadKey({ ...row, phones: ["555-0101"] })).toBe("tel:5550101");
    expect(leadKey(row)).toMatch(/^row:[0-9a-f]{16}$/);
    expect(leadKey({ ...row, name: "a" })).toBe(leadKey(row));
  });
  it("ranks bigger sizes higher on a log scale", () => {
    expect(defaultScore(null)).toBe(0);
    expect(defaultScore(100)).toBeGreaterThan(defaultScore(10));
  });
});
