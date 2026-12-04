import { describe, expect, it } from "vitest";
import {
  brokerProfileSchema,
  formatCreciDisplay,
  getBrokerInitials,
} from "./crm-profile";

describe("formatCreciDisplay", () => {
  it("retorna null quando o CRECI está vazio ou só com espaços", () => {
    expect(formatCreciDisplay("")).toBeNull();
    expect(formatCreciDisplay("   ")).toBeNull();
  });

  it("adiciona o prefixo CRECI quando informado apenas o número", () => {
    expect(formatCreciDisplay("12345-F")).toBe("CRECI 12345-F");
  });

  it("não duplica o prefixo quando já começa com CRECI", () => {
    expect(formatCreciDisplay("CRECI 12345-F")).toBe("CRECI 12345-F");
    expect(formatCreciDisplay("creci 98765")).toBe("creci 98765");
  });
});

describe("getBrokerInitials", () => {
  it("retorna iniciais do primeiro e último nome", () => {
    expect(getBrokerInitials("Felipe Mesquita")).toBe("FM");
    expect(getBrokerInitials("Ana Maria Silva")).toBe("AS");
  });

  it("retorna duas letras para nome único e CR para vazio", () => {
    expect(getBrokerInitials("Felipe")).toBe("FE");
    expect(getBrokerInitials("   ")).toBe("CR");
  });
});

describe("brokerProfileSchema", () => {
  it("aceita nome e CRECI válidos e rejeita acima do limite", () => {
    expect(brokerProfileSchema.safeParse({ nome: "Felipe", creci: "" }).success).toBe(true);
    expect(
      brokerProfileSchema.safeParse({ nome: "A".repeat(121), creci: "" }).success,
    ).toBe(false);
    expect(
      brokerProfileSchema.safeParse({ nome: "Felipe", creci: "1".repeat(31) }).success,
    ).toBe(false);
  });
});