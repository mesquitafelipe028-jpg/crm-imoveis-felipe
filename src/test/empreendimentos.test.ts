import { describe, expect, it } from "vitest";
import { EMPREENDIMENTOS, FILTROS_INICIAIS, filtrarEmpreendimentos } from "@/lib/empreendimentos";

const PORTAIS = [
  "habitnet.com.br",
  "imovelweb.com.br",
  "vivareal.com.br",
  "zapimoveis.com.br",
  "chavesnamao.com.br",
  "loft.com.br",
  "arximob.com.br",
  "inov9imoveis.com.br",
];

describe("base de empreendimentos", () => {
  it("tem 207 registros com as contagens por cidade conferidas", () => {
    expect(EMPREENDIMENTOS).toHaveLength(207);
    const porCidade = Object.fromEntries(
      [...new Set(EMPREENDIMENTOS.map((item) => item.cidade))].map((cidade) => [
        cidade,
        EMPREENDIMENTOS.filter((item) => item.cidade === cidade).length,
      ]),
    );
    expect(porCidade).toEqual({
      Fortaleza: 109,
      Caucaia: 27,
      Itaitinga: 26,
      Maracanaú: 16,
      Eusébio: 21,
      Horizonte: 8,
    });
  });

  it("mantém 102 com página oficial, 97 só com canal e 8 sem canal", () => {
    expect(EMPREENDIMENTOS.filter((item) => item.linkOficial)).toHaveLength(102);
    expect(
      EMPREENDIMENTOS.filter(
        (item) => !item.linkOficial && (item.siteConstrutora || item.instagramConstrutora),
      ),
    ).toHaveLength(97);
    expect(
      EMPREENDIMENTOS.filter(
        (item) => !item.linkOficial && !item.siteConstrutora && !item.instagramConstrutora,
      ),
    ).toHaveLength(8);
  });

  it("não aponta página oficial nem site para portal ou imobiliária", () => {
    for (const item of EMPREENDIMENTOS) {
      for (const url of [item.linkOficial, item.siteConstrutora]) {
        for (const portal of PORTAIS) expect(url).not.toContain(portal);
      }
    }
  });
});

describe("filtros de empreendimentos", () => {
  it("filtra cidade e região de Fortaleza", () => {
    const resultado = filtrarEmpreendimentos(EMPREENDIMENTOS, {
      ...FILTROS_INICIAIS,
      cidade: "Fortaleza",
      regiao: "Sudeste",
    });
    expect(resultado).toHaveLength(13);
    expect(
      resultado.every((item) => item.cidade === "Fortaleza" && item.regiao === "Sudeste"),
    ).toBe(true);
  });

  it("busca sem acento e ordena por menor preço com sem-preço por último", () => {
    const busca = filtrarEmpreendimentos(EMPREENDIMENTOS, {
      ...FILTROS_INICIAIS,
      busca: "passare tenda",
    });
    expect(busca.length).toBeGreaterThan(0);
    expect(busca.every((item) => item.construtora === "Tenda")).toBe(true);

    const ordenados = filtrarEmpreendimentos(EMPREENDIMENTOS, {
      ...FILTROS_INICIAIS,
      ordenacao: "menor-preco",
    });
    expect(ordenados[0]?.precoMin).toBe(168000);
    expect(ordenados.at(-1)?.precoMin).toBeNull();
  });

  it("filtra faixa de preço e sem preço localizado", () => {
    const ate250 = filtrarEmpreendimentos(EMPREENDIMENTOS, {
      ...FILTROS_INICIAIS,
      faixaPreco: "ate250",
    });
    expect(ate250.every((item) => item.precoMin !== null && item.precoMin <= 250000)).toBe(true);

    const semPreco = filtrarEmpreendimentos(EMPREENDIMENTOS, {
      ...FILTROS_INICIAIS,
      faixaPreco: "sem-preco",
    });
    expect(semPreco).toHaveLength(25);
  });
});
