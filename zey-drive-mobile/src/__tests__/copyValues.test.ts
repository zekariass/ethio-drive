import { copyableNumber, plainAmount } from "@/components/paywall/copyValues";

// What the Copy buttons on the payment screen put on the clipboard: something Telebirr or a banking app accepts.
describe("copied payment values", () => {
  it("amount has no grouping and no currency", () => {
    expect(plainAmount(125000)).toBe("1250");
    expect(plainAmount(125050)).toBe("1250.50");
    expect(plainAmount(99)).toBe("0.99");
    expect(plainAmount(Number.NaN)).toBe("0");
  });

  it("numbers lose spaces and dashes", () => {
    expect(copyableNumber("0912 345 678")).toBe("0912345678");
    expect(copyableNumber("1000-1234-5678")).toBe("100012345678");
    expect(copyableNumber("+251 912 345678")).toBe("+251912345678");
  });
});
