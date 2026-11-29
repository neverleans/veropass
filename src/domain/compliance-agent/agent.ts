import type { InvestorCase, Locale } from "../onboarding/types";

export type RiskLevel = "low" | "medium" | "high";

export interface AgentTraceStep {
  step: number;
  tool: string;
  sourceLabel: string;
  syntheticBadge: "FICTÍCIO";
  durationMs: number;
  outcome: "clear" | "warning" | "alert";
  detail: Record<Locale, string>;
}

export interface AgentEvidence {
  id: string;
  sourceName: string;
  sourceUrl: string;
  syntheticBadge: "FICTÍCIO";
  severity: "info" | "warning" | "high";
  finding: Record<Locale, string>;
}

export interface ComplianceOpinion {
  opinionId: string;
  profileId: string;
  generatedAt: string;
  engineMode: "deterministic_verified" | "llm_assisted";
  suggestedRisk: RiskLevel;
  confidenceScore: number;
  requiresEnhancedDueDiligence: boolean;
  summary: Record<Locale, string>;
  trace: AgentTraceStep[];
  evidences: AgentEvidence[];
  uncertainties: Array<Record<Locale, string>>;
  pauseDisclaimer: Record<Locale, string>;
  humanDecision?: {
    decision: "approved" | "action_required" | "rejected";
    analystName: string;
    justification: string;
    decidedAt: string;
  };
}

/**
 * Autonomous Compliance Opinion Agent (D-4 Difícil + DIST_PEDRO L772 + Joe Yoder PAUSE Framework).
 * Crosses synthetic public sources (Sanctions/PEP, Corporate Open Data, Adverse Media) with Vault
 * extractions, explicitly lists uncertainties, and ALWAYS requires a human final decision.
 */
export function runComplianceOpinionAgent(investorCase: InvestorCase): ComplianceOpinion {
  const now = new Date().toISOString();
  const addrDoc = investorCase.documents.find((d) => d.category === "proof_of_address");
  const addrLatest = addrDoc?.versions[addrDoc.versions.length - 1];
  const addressRejected = addrLatest?.status === "rejected";
  const addressDivergent =
    addrLatest?.extractedFields.some((f) => f.key === "street" && !f.matchesForm) ?? false;

  const isProfile3 = investorCase.code === "TESTE-003";
  const highDeposit = investorCase.form.estimatedInitialDepositUsd >= 50000;

  const trace: AgentTraceStep[] = [
    {
      step: 1,
      tool: "vault.crossCheckDocuments",
      sourceLabel: "VeroPass Document Vault (OCR + Form)",
      syntheticBadge: "FICTÍCIO",
      durationMs: 140,
      outcome: addressRejected || addressDivergent ? "alert" : "clear",
      detail: {
        pt: addressRejected
          ? `Comprovante v${addrLatest?.version} rejeitado por corte/ilegibidade — cruzamento bloqueado.`
          : addressDivergent
            ? `Divergência detectada: ficha declara ${investorCase.form.city}/${investorCase.form.state}, mas comprovante v${addrLatest?.version} indica Belo Horizonte/MG.`
            : `Todos os campos extraídos (identidade, endereço v${addrLatest?.version ?? 1}, origem e W-8BEN) coincidem com a ficha.`,
        en: addressRejected
          ? `Proof of address v${addrLatest?.version} rejected as cropped/unreadable — cross-check blocked.`
          : addressDivergent
            ? `Mismatch detected: form declares ${investorCase.form.city}/${investorCase.form.state}, while bill v${addrLatest?.version} shows Belo Horizonte/MG.`
            : `All extracted fields (ID, address v${addrLatest?.version ?? 1}, source of funds, W-8BEN) match the form.`,
      },
    },
    {
      step: 2,
      tool: "publicSources.screenSanctionsAndPep",
      sourceLabel: "Base Pública Sanções & PEP (OFAC/UN/COAF Simulado)",
      syntheticBadge: "FICTÍCIO",
      durationMs: 280,
      outcome: isProfile3 ? "alert" : "clear",
      detail: {
        pt: isProfile3
          ? "Possível homônimo encontrado na lista PEP municipal (2022–2024): 'Roberto A. Prado' — sem CPF completo na fonte pública para descarte automático."
          : `Nenhuma correspondência para '${investorCase.form.fullName}' nas listas fictícias de sanções internacionais e PEP.`,
        en: isProfile3
          ? "Potential homonym match in municipal PEP registry (2022–2024): 'Roberto A. Prado' — public source lacks full tax ID for automated dismissal."
          : `No matches for '${investorCase.form.fullName}' across synthetic international sanctions and PEP lists.`,
      },
    },
    {
      step: 3,
      tool: "publicSources.queryCorporateOpenData",
      sourceLabel: "Dados Abertos Societários (QSA Simulado)",
      syntheticBadge: "FICTÍCIO",
      durationMs: 215,
      outcome: isProfile3 ? "warning" : "clear",
      detail: {
        pt: isProfile3
          ? "Sócio administrador em 'Prado Participações Imobiliárias Ltda' (FICTÍCIO, sede em Belo Horizonte/MG — consistente com o comprovante divergente)."
          : investorCase.code === "TESTE-002"
            ? "Vínculo societário confirmado com 'Tech Consultoria Ltda' (FICTÍCIO) — compatível com dividendos declarados."
            : "Sem vínculos societários de alto risco; origem salarial compatível com aporte estimado de US$ 5.000.",
        en: isProfile3
          ? "Managing partner at 'Prado Participações Imobiliárias Ltda' (FICTÍCIO, HQ in Belo Horizonte/MG — aligns with divergent utility bill)."
          : investorCase.code === "TESTE-002"
            ? "Corporate link confirmed at 'Tech Consultoria Ltda' (FICTÍCIO) — consistent with declared dividends."
            : "No high-risk corporate links; salary source aligns with estimated US$ 5,000 deposit.",
      },
    },
    {
      step: 4,
      tool: "publicSources.scanAdverseMedia",
      sourceLabel: "Monitoramento de Mídia Adversa Global (Simulado)",
      syntheticBadge: "FICTÍCIO",
      durationMs: 260,
      outcome: isProfile3 ? "warning" : "clear",
      detail: {
        pt: isProfile3
          ? "1 menção jornalística fictícia (08/2025) citando disputa tributária administrativa envolvendo homônimo em MG; sem condenação transitada em julgado."
          : "Nenhuma menção adversa relevante localizada nas fontes jornalísticas fictícias.",
        en: isProfile3
          ? "1 synthetic news mention (08/2025) citing an administrative tax dispute involving a homonym in MG; no final ruling."
          : "No relevant adverse media mentions found in synthetic news sources.",
      },
    },
  ];

  const evidences: AgentEvidence[] = isProfile3
    ? [
        {
          id: "ev-t3-pep",
          sourceName: "Portal Transparência PEP [FICTÍCIO]",
          sourceUrl: "https://ficticio.veropass.demo/fontes/pep-2024-roberto-prado",
          syntheticBadge: "FICTÍCIO",
          severity: "high",
          finding: {
            pt: "Registro PEP (Secretaria Municipal de Obras, 2022–2024) para 'Roberto A. Prado' — requer confirmação humana de homonímia vs. titularidade real.",
            en: "PEP entry (Municipal Public Works, 2022–2024) for 'Roberto A. Prado' — requires human verification of homonym vs. actual match.",
          },
        },
        {
          id: "ev-t3-addr",
          sourceName: "Cofre VeroPass · Comprovante v1 vs. QSA [FICTÍCIO]",
          sourceUrl: "https://ficticio.veropass.demo/fontes/qsa-prado-participacoes",
          syntheticBadge: "FICTÍCIO",
          severity: "warning",
          finding: {
            pt: "Ficha informa residência no RJ, mas o comprovante v1 e a sede societária apontam Belo Horizonte/MG (aporte inicial elevado: US$ 85.000).",
            en: "Form declares Rio de Janeiro address, while bill v1 and corporate HQ indicate Belo Horizonte/MG (elevated deposit: US$ 85,000).",
          },
        },
        {
          id: "ev-t3-media",
          sourceName: "Diário Econômico Regional [FICTÍCIO · 08/2025]",
          sourceUrl: "https://ficticio.veropass.demo/fontes/midia-disputa-fiscal-2025",
          syntheticBadge: "FICTÍCIO",
          severity: "warning",
          finding: {
            pt: "Nota sobre questionamento administrativo de ITBI em venda imobiliária — ainda sem vínculo conclusivo com o CPF do solicitante.",
            en: "Article on administrative property-tax review — not conclusively linked to applicant's tax ID.",
          },
        },
      ]
    : addressRejected
      ? [
          {
            id: "ev-t2-crop",
            sourceName: "Cofre VeroPass · Qualidade OCR [FICTÍCIO]",
            sourceUrl: "https://ficticio.veropass.demo/fontes/ocr-qualidade-t2-v1",
            syntheticBadge: "FICTÍCIO",
            severity: "warning",
            finding: {
              pt: "Comprovante de residência v1 com nitidez 34% (borda cortada). Demais fontes públicas (PEP, Sanções e QSA) sem restrições.",
              en: "Proof of address v1 scored 34% clarity (cropped edge). All other public sources (PEP, Sanctions, Corporate) are clear.",
            },
          },
        ]
      : [
          {
            id: "ev-clear-1",
            sourceName: "Screening Consolidado Sanções/PEP/QSA [FICTÍCIO]",
            sourceUrl: "https://ficticio.veropass.demo/fontes/screening-limpo",
            syntheticBadge: "FICTÍCIO",
            severity: "info",
            finding: {
              pt: "Zero alertas em sanções internacionais, listas PEP ou mídia adversa. Documentos do cofre coerentes com a ficha e o porte do aporte.",
              en: "Zero hits on international sanctions, PEP lists, or adverse media. Vault documents align with form and deposit size.",
            },
          },
        ];

  const suggestedRisk: RiskLevel =
    isProfile3 || (addressDivergent && highDeposit)
      ? "high"
      : addressRejected || addressDivergent
        ? "medium"
        : "low";

  const uncertainties: Array<Record<Locale, string>> = isProfile3
    ? [
        {
          pt: "A base pública PEP fictícia exibe apenas iniciais e nome parcial — NÃO foi possível confirmar automaticamente se trata do mesmo CPF ou de um homônimo.",
          en: "The synthetic public PEP registry only exposes partial name — could NOT automatically confirm whether it is the same tax ID or a homonym.",
        },
        {
          pt: "Não há prova biométrica/liveness ao vivo nesta demonstração sintética nem validação real com a Receita Federal ou bancos.",
          en: "No live biometric liveness check or real government/bank API verification exists in this synthetic demo.",
        },
        {
          pt: "O motivo da divergência RJ vs. MG (dupla residência vs. erro cadastral) precisa de esclarecimento humano ou novo comprovante.",
          en: "The reason for the RJ vs. MG mismatch (second residence vs. typo) requires human clarification or updated proof.",
        },
      ]
    : [
        {
          pt: "As consultas utilizam exclusivamente bases públicas sintéticas (FICTÍCIO) — este protótipo não substitui auditoria regulatória ou consulta real em birôs/OFAC.",
          en: "Checks use exclusively synthetic public datasets (FICTÍCIO) — this prototype does not replace real regulatory or OFAC/bureau screening.",
        },
        {
          pt: "Titularidade real do e-mail e prova de vida (liveness) não são executadas neste ambiente público de demonstração.",
          en: "Real email ownership and biometric liveness are outside this public demo scope.",
        },
      ];

  const summary: Record<Locale, string> =
    suggestedRisk === "high"
      ? {
          pt: "Parecer preliminar de RISCO ALTO: detectada divergência de endereço (RJ vs. MG), aporte elevado (US$ 85.000) e possível homônimo em lista PEP/mídia adversa. Recomendação: diligência adicional e decisão obrigatoriamente humana.",
          en: "Preliminary HIGH RISK opinion: address mismatch (RJ vs. MG), elevated deposit (US$ 85,000), and potential PEP/adverse-media homonym detected. Recommendation: enhanced due diligence and mandatory human decision.",
        }
      : suggestedRisk === "medium"
        ? {
            pt: "Parecer preliminar de RISCO MÉDIO (pendência documental): screening público limpo, mas o comprovante de residência v1 está ilegível/cortado. Aguardar reenvio completo v2 antes da aprovação humana.",
            en: "Preliminary MEDIUM RISK opinion (document pending): public screening is clear, but proof of address v1 is unreadable/cropped. Await clean v2 upload before human approval.",
          }
        : {
            pt: "Parecer preliminar de RISCO BAIXO: validações automáticas, OCR do cofre e screening público fictício consistentes e sem alertas. Elegível para aprovação humana expressa e emissão de Credencial Zero-PII.",
            en: "Preliminary LOW RISK opinion: automated validations, vault OCR, and synthetic public screening are consistent with zero alerts. Eligible for express human approval and Zero-PII Credential issuance.",
          };

  return {
    opinionId: `op-${investorCase.profileId.toLowerCase()}-${Date.now().toString(36)}`,
    profileId: investorCase.profileId,
    generatedAt: now,
    engineMode: "deterministic_verified",
    suggestedRisk,
    confidenceScore: suggestedRisk === "low" ? 0.94 : suggestedRisk === "medium" ? 0.86 : 0.78,
    requiresEnhancedDueDiligence: suggestedRisk !== "low",
    summary,
    trace,
    evidences,
    uncertainties,
    pauseDisclaimer: {
      pt: "Framework PAUSE (Human-in-the-Loop): este parecer é um instrumento de apoio gerado sobre bases FICTÍCIAS. A aprovação, pendência ou recusa legal é sempre responsabilidade exclusiva de um analista humano.",
      en: "PAUSE Framework (Human-in-the-Loop): this opinion is a decision-support artifact built on FICTÍCIO sources. Legal approval, hold, or rejection is always solely owned by a human analyst.",
    },
  };
}
