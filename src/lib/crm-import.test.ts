import { describe, expect, it } from "vitest";
import {
  buildExistingPhoneSet,
  buildImportPreviewRows,
  extractContactsFromPdfText,
  isValidBrazilianPhone,
  normalizePhoneKey,
  revalidatePreviewRow,
} from "./crm-import";

describe("crm-import", () => {
  it("normaliza telefones brasileiros adicionando 55 quando faltar", () => {
    expect(normalizePhoneKey("(85) 98140-3048")).toBe("5585981403048");
    expect(normalizePhoneKey("+55 85 98140-3048")).toBe("5585981403048");
    expect(normalizePhoneKey("5585981403048")).toBe("5585981403048");
    expect(normalizePhoneKey("")).toBe("");
  });

  it("valida telefones com 10 ou 11 dígitos locais", () => {
    expect(isValidBrazilianPhone("(85) 98140-3048")).toBe(true);
    expect(isValidBrazilianPhone("(85) 3240-3048")).toBe(true);
    expect(isValidBrazilianPhone("+55 85 98140-3048")).toBe(true);
    expect(isValidBrazilianPhone("98140")).toBe(false);
    expect(isValidBrazilianPhone("")).toBe(false);
  });

  it("marca duplicados existentes, duplicados no arquivo e telefones inválidos como desmarcados", () => {
    const existing = [{ telefone: "(85) 98140-3048" }];
    const extracted = [
      { nome: "Maria Silva", telefone: "85 98140-3048", empreendimento: "Residencial Sol" },
      { nome: "João Souza", telefone: "(85) 99999-1111", empreendimento: "Parque Verde" },
      { nome: "João Duplicado", telefone: "+55 85 99999-1111", empreendimento: null },
      { nome: "Sem Telefone", telefone: "123", empreendimento: null },
    ];

    const rows = buildImportPreviewRows(extracted, existing);
    expect(rows).toHaveLength(4);

    expect(rows[0]!.isDuplicate).toBe(true);
    expect(rows[0]!.isPhoneValid).toBe(true);
    expect(rows[0]!.selected).toBe(false);

    expect(rows[1]!.isDuplicate).toBe(false);
    expect(rows[1]!.isPhoneValid).toBe(true);
    expect(rows[1]!.selected).toBe(true);
    expect(rows[1]!.empreendimento).toBe("Parque Verde");

    expect(rows[2]!.isDuplicate).toBe(true);
    expect(rows[2]!.selected).toBe(false);

    expect(rows[3]!.isPhoneValid).toBe(false);
    expect(rows[3]!.selected).toBe(false);
  });

  it("revalida linha quando o usuário edita o telefone na prévia", () => {
    const existingKeys = buildExistingPhoneSet([{ telefone: "(85) 98140-3048" }]);
    const row = {
      id: "row-0",
      nome: "Carlos",
      telefone: "85 98140-3048",
      empreendimento: "",
      selected: true,
      isDuplicate: false,
      isPhoneValid: true,
    };

    const dup = revalidatePreviewRow(row, existingKeys);
    expect(dup.isDuplicate).toBe(true);
    expect(dup.isPhoneValid).toBe(true);

    const invalid = revalidatePreviewRow({ ...row, telefone: "123" }, existingKeys);
    expect(invalid.isPhoneValid).toBe(false);
    expect(invalid.selected).toBe(false);
  });

  it("extrai contatos de tabela nome|telefone|empreendimento", () => {
    const text = [
      "Nome | Telefone | Empreendimento",
      "Maria Silva | (85) 98140-3048 | Residencial Sol",
      "João Souza | 85 99999-1111 | Parque Verde",
    ].join("\n");
    expect(extractContactsFromPdfText(text)).toEqual([
      { nome: "Maria Silva", telefone: "(85) 98140-3048", empreendimento: "Residencial Sol" },
      { nome: "João Souza", telefone: "85 99999-1111", empreendimento: "Parque Verde" },
    ]);
  });

  it("extrai formatos variados de telefone brasileiro", () => {
    const text = [
      "Ana Lima +55 85 98140-3048",
      "Bruno Reis 85988887777",
      "Carla Dias (85) 3240-3048",
      "Diego Melo 85 97777-6666",
    ].join("\n");
    const contacts = extractContactsFromPdfText(text);
    expect(contacts.map((c) => c.nome)).toEqual([
      "Ana Lima",
      "Bruno Reis",
      "Carla Dias",
      "Diego Melo",
    ]);
    expect(contacts.map((c) => normalizePhoneKey(c.telefone))).toEqual([
      "5585981403048",
      "5585988887777",
      "558532403048",
      "5585977776666",
    ]);
  });

  it("ignora cabeçalho, linha sem telefone e duplicados", () => {
    const text = [
      "Lista de clientes",
      "Nome Telefone Empreendimento",
      "Sem telefone nesta linha",
      "Maria Silva | (85) 98140-3048 | Residencial Sol",
      "Maria Repetida | +55 85 98140-3048 | Outro",
      "Página 1 de 2",
    ].join("\n");
    expect(extractContactsFromPdfText(text)).toEqual([
      { nome: "Maria Silva", telefone: "(85) 98140-3048", empreendimento: "Residencial Sol" },
    ]);
  });

  it("usa cabeçalho claro de empreendimento e nome depois do telefone", () => {
    const text = [
      "Empreendimento: Residencial Sol",
      "(85) 98140-3048 - Maria Silva",
      "1. João Souza - 85 99999-1111",
    ].join("\n");
    expect(extractContactsFromPdfText(text)).toEqual([
      { nome: "Maria Silva", telefone: "(85) 98140-3048", empreendimento: "Residencial Sol" },
      { nome: "João Souza", telefone: "85 99999-1111", empreendimento: "Residencial Sol" },
    ]);
  });

  it("extrai contatos de texto com ruído de OCR", () => {
    const text = [
      "Maria Silva (85) 98I40-3O48",
      "Joao Souza 85 99999.1111",
      "Ana Lima",
      "(85) 97777-6666",
    ].join("\n");
    const contacts = extractContactsFromPdfText(text);
    expect(contacts.map((c) => c.nome)).toEqual(["Maria Silva", "Joao Souza", "Ana Lima"]);
    expect(contacts.map((c) => normalizePhoneKey(c.telefone))).toEqual([
      "5585981403048",
      "5585999991111",
      "5585977776666",
    ]);
  });
});
