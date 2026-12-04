import type { Locale } from "../onboarding/types";

export type SyntheticSourceKind =
  | "sanctions_pep"
  | "corporate_qsa"
  | "adverse_media"
  | "vault_check";

export interface SyntheticPublicRecord {
  id: string;
  kind: SyntheticSourceKind;
  syntheticBadge: "FICTÍCIO";
  sourceName: Record<Locale, string>;
  publisher: Record<Locale, string>;
  publishedAt: string;
  /** Lowercased tokens that trigger a match when present in investor name. */
  matchNameTokens: string[];
  severity: "info" | "warning" | "high";
  summary: Record<Locale, string>;
  rawExcerpt: Record<Locale, string>;
  disambiguationNote: Record<Locale, string>;
}

export const SYNTHETIC_PUBLIC_RECORDS: SyntheticPublicRecord[] = [
  {
    id: "pep-2024-roberto-prado",
    kind: "sanctions_pep",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Portal Transparência PEP [FICTÍCIO]",
      en: "Synthetic Public PEP Registry [SYNTHETIC]",
    },
    publisher: {
      pt: "Base Aberta de Pessoas Politicamente Expostas (Simulado)",
      en: "Open Politically Exposed Persons Registry (Simulated)",
    },
    publishedAt: "2024-12-15",
    matchNameTokens: ["roberto", "prado"],
    severity: "high",
    summary: {
      pt: "Registro PEP (Secretaria Municipal de Obras, 2022–2024) para 'Roberto A. Prado' — requer confirmação humana de homonímia vs. titularidade real.",
      en: "PEP entry (Municipal Public Works, 2022–2024) for 'Roberto A. Prado' — requires human verification of homonym vs. actual match.",
    },
    rawExcerpt: {
      pt: "REGISTRO #PEP-FICT-4491 | Nome: ROBERTO A. PRADO | Cargo: Secretário Adjunto Municipal (2022-01 a 2024-12) | UF: MG | CPF: [OCULTO NA BASE PÚBLICA]",
      en: "RECORD #PEP-FICT-4491 | Name: ROBERTO A. PRADO | Role: Deputy Municipal Secretary (2022-01 to 2024-12) | State: MG | Tax ID: [MASKED IN PUBLIC SOURCE]",
    },
    disambiguationNote: {
      pt: "Como o CPF completo não aparece nesta fonte aberta, o agente NÃO descarta nem confirma automaticamente — decisão exclusiva do analista humano.",
      en: "Because full Tax ID is masked in this open registry, the agent CANNOT auto-dismiss or auto-confirm — exclusively owned by a human analyst.",
    },
  },
  {
    id: "sanction-synthetic-keyword",
    kind: "sanctions_pep",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Lista Consolidada de Sanções OFAC/ONU [FICTÍCIO]",
      en: "Consolidated Sanctions List OFAC/UN [SYNTHETIC]",
    },
    publisher: {
      pt: "Screening Internacional de Sanções (Base Sintética)",
      en: "International Sanctions Screening (Synthetic Dataset)",
    },
    publishedAt: "2026-11-01",
    matchNameTokens: ["sanctioned", "sancionado"],
    severity: "high",
    summary: {
      pt: "Correspondência em lista sintética de sanções internacionais disparada dinamicamente pelo nome informado.",
      en: "Match in synthetic international sanctions list dynamically triggered by the entered name.",
    },
    rawExcerpt: {
      pt: "REGISTRO #OFAC-FICT-9001 | Status: RESTRIÇÃO SIMULADA PARA TESTE DE COMPLIANCE",
      en: "RECORD #OFAC-FICT-9001 | Status: SIMULATED RESTRICTION FOR COMPLIANCE TESTING",
    },
    disambiguationNote: {
      pt: "Exige revisão humana imediata antes de qualquer liberação de conta internacional.",
      en: "Requires immediate human compliance review prior to any account release.",
    },
  },
  {
    id: "qsa-prado-participacoes",
    kind: "corporate_qsa",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Dados Abertos Societários · QSA [FICTÍCIO]",
      en: "Corporate Open Data Registry · QSA [SYNTHETIC]",
    },
    publisher: {
      pt: "Cadastro Nacional Societário Aberto (Simulado)",
      en: "National Corporate Registry Open Data (Simulated)",
    },
    publishedAt: "2026-09-20",
    matchNameTokens: ["roberto", "prado"],
    severity: "warning",
    summary: {
      pt: "Vínculo como sócio administrador em 'Prado Participações Imobiliárias Ltda' (sede em Belo Horizonte/MG), consistente com o endereço do comprovante divergente.",
      en: "Managing partner link at 'Prado Participações Imobiliárias Ltda' (HQ in Belo Horizonte/MG), consistent with the divergent utility bill address.",
    },
    rawExcerpt: {
      pt: "CNPJ FICTÍCIO 00.123.456/0001-99 | Razão: PRADO PARTICIPAÇÕES IMOBILIÁRIAS LTDA | Município: BELO HORIZONTE - MG | Sócio-Adm: ROBERTO ALMEIDA PRADO",
      en: "SYNTHETIC TAX ID 00.123.456/0001-99 | Entity: PRADO PARTICIPAÇÕES IMOBILIÁRIAS LTDA | City: BELO HORIZONTE - MG | Managing Partner: ROBERTO ALMEIDA PRADO",
    },
    disambiguationNote: {
      pt: "Vínculo empresarial lícito, porém indica potencial dupla residência (RJ vs. MG) a confirmar com o investidor.",
      en: "Lawful corporate link, but suggests potential dual residency (RJ vs. MG) to confirm with the investor.",
    },
  },
  {
    id: "qsa-tech-consultoria",
    kind: "corporate_qsa",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Dados Abertos Societários · QSA [FICTÍCIO]",
      en: "Corporate Open Data Registry · QSA [SYNTHETIC]",
    },
    publisher: {
      pt: "Cadastro Nacional Societário Aberto (Simulado)",
      en: "National Corporate Registry Open Data (Simulated)",
    },
    publishedAt: "2026-10-10",
    matchNameTokens: ["carlos", "mendes"],
    severity: "info",
    summary: {
      pt: "Vínculo societário ativo confirmado em 'Tech Consultoria Ltda' (São Carlos/SP), compatível com dividendos declarados.",
      en: "Active corporate link confirmed at 'Tech Consultoria Ltda' (São Carlos/SP), consistent with declared business dividends.",
    },
    rawExcerpt: {
      pt: "CNPJ FICTÍCIO 00.987.654/0001-11 | Razão: TECH CONSULTORIA LTDA | Município: SÃO CARLOS - SP | Situação: ATIVA",
      en: "SYNTHETIC TAX ID 00.987.654/0001-11 | Entity: TECH CONSULTORIA LTDA | City: SÃO CARLOS - SP | Status: ACTIVE",
    },
    disambiguationNote: {
      pt: "Dado público coerente com a origem dos recursos declarada na ficha.",
      en: "Public registry record aligns with declared source of funds.",
    },
  },
  {
    id: "media-disputa-fiscal-2025",
    kind: "adverse_media",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Diário Econômico Regional [FICTÍCIO · 08/2025]",
      en: "Regional Economic Daily [SYNTHETIC · 08/2025]",
    },
    publisher: {
      pt: "Monitoramento de Mídia Adversa Global (Simulado)",
      en: "Global Adverse Media Monitoring (Simulated)",
    },
    publishedAt: "2025-08-14",
    matchNameTokens: ["roberto", "prado"],
    severity: "warning",
    summary: {
      pt: "Nota jornalística fictícia citando questionamento administrativo de ITBI em venda imobiliária envolvendo homônimo em MG — sem condenação transitada em julgado.",
      en: "Synthetic news clip citing an administrative property-tax inquiry involving a homonym in MG — no final judicial ruling.",
    },
    rawExcerpt: {
      pt: "MATÉRIA FICTÍCIA (14/08/2025): 'Prefeitura revisa guia de ITBI em loteamento comercial ligado a R. A. Prado; defesa afirma regularidade fiscal e aguarda despacho administrativo.'",
      en: "SYNTHETIC ARTICLE (2025-08-14): 'Municipality reviews property-transfer tax filing linked to R. A. Prado; counsel confirms tax compliance pending administrative ruling.'",
    },
    disambiguationNote: {
      pt: "Menção em mídia não comprova irregularidade nem confirma identidade sem validação documental humana.",
      en: "Media mention neither proves wrongdoing nor confirms identity without human verification.",
    },
  },
  {
    id: "screening-limpo",
    kind: "sanctions_pep",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Screening Consolidado Sanções/PEP/QSA [FICTÍCIO]",
      en: "Consolidated Sanctions/PEP/QSA Screening [SYNTHETIC]",
    },
    publisher: {
      pt: "VeroPass Compliance Engine (Base Pública Sintética)",
      en: "VeroPass Compliance Engine (Synthetic Public Dataset)",
    },
    publishedAt: "2026-11-29",
    matchNameTokens: [],
    severity: "info",
    summary: {
      pt: "Zero alertas em sanções internacionais, listas PEP ou mídia adversa para os dados atuais do investidor.",
      en: "Zero hits across international sanctions, PEP registries, or adverse media for current investor details.",
    },
    rawExcerpt: {
      pt: "CONSULTA FICTÍCIA CONCLUÍDA | Sanções: 0 hits | PEP: 0 hits | Mídia Adversa: 0 hits | Próxima etapa: confirmação final humana (PAUSE).",
      en: "SYNTHETIC SCREENING COMPLETED | Sanctions: 0 hits | PEP: 0 hits | Adverse Media: 0 hits | Next step: human final sign-off (PAUSE).",
    },
    disambiguationNote: {
      pt: "Screening limpo em ambiente sintético apoia aprovação humana expressa, sem substituir auditoria regulatória real.",
      en: "Clean synthetic screening supports express human approval without replacing regulated bureau checks.",
    },
  },
  {
    id: "ocr-qualidade-rejeitada",
    kind: "vault_check",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Cofre VeroPass · Auditoria de Qualidade OCR [FICTÍCIO]",
      en: "VeroPass Vault · OCR Quality Audit [SYNTHETIC]",
    },
    publisher: {
      pt: "DocumentCrossCheckAgent (VeroPass)",
      en: "DocumentCrossCheckAgent (VeroPass)",
    },
    publishedAt: "2026-11-29",
    matchNameTokens: [],
    severity: "warning",
    summary: {
      pt: "Comprovante de residência atual foi rejeitado por baixa nitidez ou borda cortada — aguardando reenvio completo.",
      en: "Current proof of address was rejected due to low clarity or cropped edges — awaiting legible resubmission.",
    },
    rawExcerpt: {
      pt: "AUDITORIA OCR | Status: REJECTED | Motivo: Endereço ausente/ilegível na área inferior | Ação: reenviar nova versão mantendo histórico v1 → v2.",
      en: "OCR AUDIT | Status: REJECTED | Reason: Address missing/unreadable in bottom area | Action: upload new version preserving v1 → v2 history.",
    },
    disambiguationNote: {
      pt: "Documento recebido não equivale a identidade aprovada; pendência recuperável sem perder dados já digitados.",
      en: "Received file does not equal verified identity; recoverable action without losing entered form data.",
    },
  },
  {
    id: "investor-divergence-explanation",
    kind: "vault_check",
    syntheticBadge: "FICTÍCIO",
    sourceName: {
      pt: "Cofre VeroPass · Justificativa de Divergência do Investidor [FICTÍCIO]",
      en: "VeroPass Vault · Investor Address Mismatch Explanation [SYNTHETIC]",
    },
    publisher: {
      pt: "Onboarding VeroPass · Declaração Auditada do Titular",
      en: "VeroPass Onboarding · Audited Holder Statement",
    },
    publishedAt: "2026-12-04",
    matchNameTokens: [],
    severity: "info",
    summary: {
      pt: "Esclarecimento estruturado enviado pelo investidor sobre divergência de endereço entre a ficha cadastral e o comprovante enviado.",
      en: "Structured explanation submitted by the investor clarifying an address difference between the onboarding form and the uploaded bill.",
    },
    rawExcerpt: {
      pt: "DECLARAÇÃO DO INVESTIDOR (AUDITADA NO COFRE) | Tipo: Justificativa de divergência de residência | Origem: Etapa 3 (Documentos & OCR) | Status: Aguardando validação documental pelo analista humano.",
      en: "INVESTOR STATEMENT (AUDITED IN VAULT) | Type: Residential address mismatch explanation | Source: Step 3 (Docs & OCR) | Status: Pending human analyst documentary validation.",
    },
    disambiguationNote: {
      pt: "A autodeclaração do investidor registra contexto útil para a revisão, mas NÃO elimina automaticamente divergências cadastrais — decisão exclusiva do analista humano (PAUSE).",
      en: "The investor's self-statement adds helpful context for review, but does NOT auto-clear address mismatches — final decision belongs solely to a human analyst (PAUSE).",
    },
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function querySyntheticPublicSources(fullName: string): SyntheticPublicRecord[] {
  const normalized = normalizeText(fullName);
  return SYNTHETIC_PUBLIC_RECORDS.filter(
    (rec) =>
      rec.matchNameTokens.length > 0 &&
      rec.matchNameTokens.every((token) => normalized.includes(normalizeText(token))),
  );
}

export function getSyntheticSourceById(id: string): SyntheticPublicRecord | null {
  return SYNTHETIC_PUBLIC_RECORDS.find((rec) => rec.id === id) ?? null;
}
