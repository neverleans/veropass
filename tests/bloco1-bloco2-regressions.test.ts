import { describe, expect, it, vi } from "vitest";
import {
  computeVerificationSeparation,
  createBlankInvestorCase,
  createSyntheticCases,
} from "@/domain/onboarding/synthetic-profiles";
import {
  appendDocumentVersion,
  buildVaultChecklist,
  searchVaultNaturalLanguage,
} from "@/domain/vault/vault-service";
import { runComplianceOpinionAgent } from "@/domain/compliance-agent/agent";
import { appendAuditEntry, verifyAuditChain } from "@/domain/compliance-agent/audit-log";
import { generateQrMatrix } from "@/domain/credentials/qr-svg";
import {
  maybeEnrichComplianceOpinion,
  maybeEnrichVaultSearch,
} from "@/infrastructure/llm-adapter";
import {
  deserializeSignedSessionState,
  serializeSignedSessionState,
} from "@/infrastructure/serverless-state";
import {
  getOrCreateDemoSession,
  persistDemoSession,
  resetDemoSession,
} from "@/infrastructure/demo-store";
import { resolveAuthenticatedActor } from "@/infrastructure/session-auth";
import { issueSignedActorToken } from "@/infrastructure/session-token";
import { GET as getDemoState } from "@/app/api/demo/state/route";
import { GET as getSource } from "@/app/api/sources/[id]/route";
import { PATCH as patchOnboarding } from "@/app/api/onboarding/[profileId]/route";
import { POST as postUpload } from "@/app/api/vault/[profileId]/upload/route";
import { POST as postDecision } from "@/app/api/compliance/[profileId]/decision/route";
import { POST as postVerify } from "@/app/api/credentials/verify/route";

describe("Bloco 1 & Bloco 2 Regressions: Domain Fixes, Security, Tamper Proof & TESTE-004", () => {
  it("Bug #7: computeVerificationSeparation runs real validateInvestorForm and flags invalid CPF/CEP/age", () => {
    const cases = createSyntheticCases();
    const t1 = cases["TESTE-001"];

    const validSep = computeVerificationSeparation(t1.form, t1.documents);
    expect(validSep.automaticChecks.find((c) => c.id === "auto-cpf")?.passed).toBe(true);

    const invalidSep = computeVerificationSeparation(
      { ...t1.form, cpf: "111.111.111-11", cep: "123", birthDate: "2018-05-01" },
      t1.documents,
    );
    const cpfCheck = invalidSep.automaticChecks.find((c) => c.id === "auto-cpf");
    const crossCheck = invalidSep.automaticChecks.find((c) => c.id === "auto-cross");
    expect(cpfCheck?.passed).toBe(false);
    expect(cpfCheck?.detail.pt).toContain("Pendência");
    expect(crossCheck?.passed).toBe(false);
  });

  it("Bug #1: divergence explanation evidence points to dedicated investor-divergence-explanation dossier", async () => {
    const cases = createSyntheticCases();
    const t3 = {
      ...cases["TESTE-003"],
      divergenceExplanation: {
        kind: "two_residences" as const,
        note: "Moro no RJ e trabalho em BH.",
        submittedAt: new Date().toISOString(),
      },
    };
    const opinion = runComplianceOpinionAgent(t3);
    const ev = opinion.evidences.find((e) => e.id === "ev-investor-explanation");
    expect(ev?.sourceId).toBe("investor-divergence-explanation");
    expect(ev?.sourceUrl).toBe("/api/sources/investor-divergence-explanation");

    const res = await getSource(
      new Request("http://localhost/api/sources/investor-divergence-explanation"),
      { params: Promise.resolve({ id: "investor-divergence-explanation" }) },
    );
    expect(res.status).toBe(200);
    const record = await res.json();
    expect(record.id).toBe("investor-divergence-explanation");
    expect(record.rawExcerpt.en).toContain("INVESTOR STATEMENT");
    expect(record.rawExcerpt.en).not.toContain("FICTÍCIO");
  });

  it("Bug #2 & #9: appendDocumentVersion maps previewKind/rejection per category and guards empty street", () => {
    const cases = createSyntheticCases();
    const t1 = cases["TESTE-001"];

    const rejectedIdDocs = appendDocumentVersion(t1.documents, "TESTE-001", "identity", {
      fileName: "FICTICIO_CNH_blur.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 120_000,
      simulateGoodQuality: false,
      investorForm: t1.form,
    });
    const idLatest = rejectedIdDocs.find((d) => d.category === "identity")!.versions.at(-1)!;
    expect(idLatest.syntheticPreviewKind).toBe("id_rejected");
    expect(idLatest.rejectionReason?.pt).not.toContain("endereço");
    expect(idLatest.rejectionReason?.pt).toContain("CPF");

    const rejectedTaxDocs = appendDocumentVersion(t1.documents, "TESTE-001", "tax_origin", {
      fileName: "FICTICIO_holerite_blur.pdf",
      mimeType: "application/pdf",
      sizeBytes: 120_000,
      simulateGoodQuality: false,
      investorForm: t1.form,
    });
    const taxLatest = rejectedTaxDocs.find((d) => d.category === "tax_origin")!.versions.at(-1)!;
    expect(taxLatest.syntheticPreviewKind).toBe("tax_rejected");
    expect(taxLatest.rejectionReason?.pt).toContain("origem");

    // Empty street in form MUST NOT match arbitrary extracted street via "".includes("")
    const blankCase = createBlankInvestorCase();
    const withAddr = appendDocumentVersion(blankCase.documents, "TESTE-004", "proof_of_address", {
      fileName: "FICTICIO_conta.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 150_000,
      simulateGoodQuality: true,
      investorForm: blankCase.form,
      ocrFields: [
        { key: "street", labelPt: "Endereço", labelEn: "Address", value: "Rua X, 123" },
      ],
    });
    const extracted = withAddr.find((d) => d.category === "proof_of_address")!.versions[0]
      .extractedFields[0];
    expect(extracted.matchesForm).toBe(false);
  });

  it("Bug #8: relative synthetic expirations match buildVaultChecklist live dates", () => {
    const cases = createSyntheticCases();
    const checklist = buildVaultChecklist(cases["TESTE-003"].documents);
    const addr = checklist.find((c) => c.category === "proof_of_address");
    expect(addr?.state).toBe("expiring_soon");
    expect(addr?.daysUntilExpiration).toBeGreaterThanOrEqual(11);
    expect(addr?.daysUntilExpiration).toBeLessThanOrEqual(13);
  });

  it("Bug #6: SHA-256 audit chain stays valid across serverless roundtrip with > 45 events and still detects tampering", () => {
    const sessionId = "vitest-long-chain-48";
    const session = resetDemoSession(sessionId);

    for (let i = 0; i < 48; i++) {
      session.auditLog = appendAuditEntry(session.auditLog, {
        profileId: "TESTE-001",
        actorRole: "analyst",
        actorName: "Audit Stress Bot",
        action: `STRESS_EVENT_${i}`,
        summary: { pt: `Evento ${i}`, en: `Event ${i}` },
      });
    }
    expect(session.auditLog.length).toBeGreaterThan(45);
    persistDemoSession(session);

    const encoded = serializeSignedSessionState(session);
    expect(encoded).toBeTruthy();

    const restored = deserializeSignedSessionState(encoded, sessionId);
    expect(restored).not.toBeNull();
    expect(restored!.auditLog.length).toBe(40);
    expect(restored!.auditChainAnchorHash).toBeTruthy();

    // Valid with preserved anchor hash
    expect(
      verifyAuditChain(restored!.auditLog, restored!.auditChainAnchorHash),
    ).toEqual({ valid: true, checkedEntries: 40 });

    // Appending after truncation keeps monotonic indices and remains valid
    const extended = appendAuditEntry(restored!.auditLog, {
      profileId: "TESTE-001",
      actorRole: "analyst",
      actorName: "Post Truncation Analyst",
      action: "POST_TRUNCATION_EVENT",
      summary: { pt: "Após truncamento", en: "After truncation" },
    });
    expect(extended.at(-1)!.index).toBe(restored!.auditLog.at(-1)!.index + 1);
    expect(verifyAuditChain(extended, restored!.auditChainAnchorHash).valid).toBe(true);

    // Tampering inside truncated chain is STILL caught
    const tampered = [
      restored!.auditLog[0],
      { ...restored!.auditLog[1], action: "FORGED_ACTION" },
      ...restored!.auditLog.slice(2),
    ];
    expect(verifyAuditChain(tampered, restored!.auditChainAnchorHash).valid).toBe(false);
  });

  it("Bug #10 & #12: auto-revokes SD-JWT on rejected upload and localizes PT-BR audit & auth errors", async () => {
    const sessionId = "vitest-bug10-revoke";
    resetDemoSession(sessionId);

    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });
    const investorToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-001",
      displayName: "Mariana Costa Silva",
    });

    // 1. Approve TESTE-001 -> SD-JWT issued
    const approveRes = await postDecision(
      new Request("http://localhost/api/compliance/TESTE-001/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
        body: JSON.stringify({
          decision: "approved",
          analystName: "Ana Paula Ribeiro",
          justification: "Aprovado para teste de revogação automática.",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(approveRes.status).toBe(200);
    expect(getOrCreateDemoSession(sessionId).credentials["TESTE-001"]).toBeDefined();

    // 2. Investor uploads rejected document -> SD-JWT MUST be revoked automatically
    const uploadRes = await postUpload(
      new Request("http://localhost/api/vault/TESTE-001/upload", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": investorToken,
        },
        body: JSON.stringify({
          category: "proof_of_address",
          fileName: "FICTICIO_conta_cortada.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 180_000,
          simulateGoodQuality: false,
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );
    expect(uploadRes.status).toBe(200);
    const upBody = await uploadRes.json();
    expect(upBody.credential).toBeNull();
    expect(upBody.activeCase.status).toBe("action_required");

    const session = getOrCreateDemoSession(sessionId);
    expect(session.credentials["TESTE-001"]).toBeUndefined();
    const auditActions = session.auditLog.map((e) => e.action);
    expect(auditActions).toContain("SD_JWT_CREDENTIAL_REVOKED");

    // Bug #12: No raw enum leakage in PT-BR upload audit summary
    const uploadEntry = session.auditLog.find((e) => e.action === "DOCUMENT_VERSION_UPLOADED")!;
    expect(uploadEntry.summary.pt).not.toContain("proof_of_address");
    expect(uploadEntry.summary.pt).not.toContain("rejected");
    expect(uploadEntry.summary.pt).toContain("Comprovante de Residência");
    expect(uploadEntry.summary.pt).toContain("Rejeitado");

    // Bug #12: Malformed token maps to localized PT-BR reason
    const malformedAuth = resolveAuthenticatedActor(
      new Headers({ "x-veropass-token": "not-a-valid-token" }),
    );
    expect(malformedAuth.authenticated).toBe(false);
    expect(malformedAuth.authErrorReason?.pt).toContain("token malformado");
  });

  it("Bloco 2.5: POST /api/credentials/verify proves cryptographic rejection on signature & disclosure tampering + valid QR matrix", async () => {
    const sessionId = "vitest-tamper-proof";
    resetDemoSession(sessionId);

    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    await postDecision(
      new Request("http://localhost/api/compliance/TESTE-001/decision", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
        body: JSON.stringify({
          decision: "approved",
          analystName: "Ana Paula Ribeiro",
          justification: "Aprovado para prova negativa criptográfica.",
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-001" }) },
    );

    const sigTamperRes = await postVerify(
      new Request("http://localhost/api/credentials/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
        },
        body: JSON.stringify({
          profileId: "TESTE-001",
          selectedClaims: ["kyc_approved", "over_18"],
          tamperMode: "signature",
        }),
      }),
    );
    expect(sigTamperRes.status).toBe(200);
    const sigBody = await sigTamperRes.json();
    expect(sigBody.tamperMode).toBe("signature");
    expect(sigBody.verification.valid).toBe(false);
    expect(sigBody.verification.error).toBeTruthy();

    const discTamperRes = await postVerify(
      new Request("http://localhost/api/credentials/verify", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
        },
        body: JSON.stringify({
          profileId: "TESTE-001",
          selectedClaims: ["kyc_approved"],
          tamperMode: "disclosure",
        }),
      }),
    );
    expect(discTamperRes.status).toBe(200);
    const discBody = await discTamperRes.json();
    expect(discBody.tamperMode).toBe("disclosure");
    expect(discBody.verification.valid).toBe(false);
    expect(discBody.verification.error).toContain("Tampered");

    // Deterministic ISO/IEC 18004 QR Code matrix check
    const qr = generateQrMatrix("veropass://verify/vp-cred-teste-001?c=0x1234567890abcdef");
    expect(qr.size).toBeGreaterThanOrEqual(25);
    expect(qr.modules).toHaveLength(qr.size);
    // Top-left 7x7 finder outer ring corner (0,0) and inner center (3,3) MUST be dark
    expect(qr.modules[0][0]).toBe(true);
    expect(qr.modules[3][3]).toBe(true);
    expect(qr.modules[1][1]).toBe(false);
  });

  it("Bloco 2.1: TESTE-004 is created on demand without polluting default 3-case queue and supports draft progressive saves", async () => {
    const sessionId = "vitest-teste-004";
    resetDemoSession(sessionId);

    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    // Default queue has exactly 3 profiles
    const defaultRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-001", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
      }),
    );
    const defaultBody = await defaultRes.json();
    expect(defaultBody.allProfiles).toHaveLength(3);

    // Request TESTE-004 with create=1
    const createRes = await getDemoState(
      new Request("http://localhost/api/demo/state?profileId=TESTE-004&create=1", {
        headers: {
          "x-veropass-session": sessionId,
          "x-veropass-token": analystToken,
        },
      }),
    );
    expect(createRes.status).toBe(200);
    const createBody = await createRes.json();
    expect(createBody.activeCase.code).toBe("TESTE-004");
    expect(createBody.activeCase.status).toBe("draft");
    expect(createBody.allProfiles).toHaveLength(4);

    // Progressive draft save succeeds even when form is incomplete
    const investorToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-004",
      displayName: "Investor (TESTE-004)",
    });
    const draftRes = await patchOnboarding(
      new Request("http://localhost/api/onboarding/TESTE-004", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": investorToken,
        },
        body: JSON.stringify({
          draft: true,
          currentStep: 2,
          form: {
            ...createBody.activeCase.form,
            fullName: "Lucas Teste Silva",
          },
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-004" }) },
    );
    expect(draftRes.status).toBe(200);
    const draftBody = await draftRes.json();
    expect(draftBody.activeCase.form.fullName).toBe("Lucas Teste Silva");
    expect(draftBody.activeCase.currentStep).toBe(2);
  });

  it("Bloco 2.3: expanded NL Vault Search answers email, status, PEP/alerts, deposit & overview while preserving honest abstention", () => {
    const cases = createSyntheticCases();
    const t3 = cases["TESTE-003"];

    const emailRes = searchVaultNaturalLanguage(t3, "Qual o email de contato do investidor?");
    expect(emailRes.answered).toBe(true);
    expect(emailRes.answer.pt).toContain("roberto.prado@ficticio.veropass.demo");

    const pepRes = searchVaultNaturalLanguage(t3, "Existem alertas de PEP ou divergência?");
    expect(pepRes.answered).toBe(true);
    expect(pepRes.answer.pt).toContain("Divergência de endereço no cofre: Sim");
    expect(pepRes.citations.length).toBeGreaterThan(0);

    const statusRes = searchVaultNaturalLanguage(t3, "Qual o status atual e resumo dos documentos?");
    expect(statusRes.answered).toBe(true);
    expect(statusRes.answer.pt).toContain("TESTE-003");
    expect(statusRes.citations.length).toBe(4);

    const depositRes = searchVaultNaturalLanguage(t3, "Qual o aporte inicial estimado?");
    expect(depositRes.answered).toBe(true);
    expect(depositRes.answer.en).toContain("85,000");

    const abstainRes = searchVaultNaturalLanguage(t3, "Vai chover amanhã em São Paulo?");
    expect(abstainRes.answered).toBe(false);
    expect(abstainRes.citations).toHaveLength(0);

    // Localized PT-BR checklist state labels (no raw English [rejected] leak)
    const pendingT2 = searchVaultNaturalLanguage(cases["TESTE-002"], "Quais documentos estão rejeitados?");
    expect(pendingT2.answered).toBe(true);
    expect(pendingT2.answer.pt).not.toContain("[rejected]");
    expect(pendingT2.answer.pt).toContain("[Rejeitado]");
  });

  it("Review Regression #1: Ed25519 signature tampering rejects 25/25 distinct keys (0% base64url padding flake)", async () => {
    const sessionId = "vitest-sig-tamper-25";
    const analystToken = issueSignedActorToken({
      sessionId,
      role: "analyst",
      displayName: "Ana Paula Ribeiro",
    });

    for (let i = 0; i < 25; i++) {
      resetDemoSession(sessionId);
      await postDecision(
        new Request("http://localhost/api/compliance/TESTE-001/decision", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-veropass-session": sessionId,
            "x-veropass-token": analystToken,
          },
          body: JSON.stringify({
            decision: "approved",
            analystName: "Ana Paula Ribeiro",
            justification: `Trial ${i} approval for deterministic tamper verification.`,
          }),
        }),
        { params: Promise.resolve({ profileId: "TESTE-001" }) },
      );

      const res = await postVerify(
        new Request("http://localhost/api/credentials/verify", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-veropass-session": sessionId,
          },
          body: JSON.stringify({
            profileId: "TESTE-001",
            selectedClaims: ["kyc_approved"],
            tamperMode: "signature",
          }),
        }),
      );
      const body = await res.json();
      expect(body.verification.valid, `Trial ${i} must reject tampered signature`).toBe(false);
    }
  });

  it("Review Regression #2: gemini-2.5-flash llm-adapter disables thinking, skips thought parts, handles nulls, and deduplicates citedCategories", async () => {
    const cases = createSyntheticCases();
    const t1 = cases["TESTE-001"];
    const baseOpinion = runComplianceOpinionAgent(t1);
    const baseSearchFastPath = searchVaultNaturalLanguage(t1, "Resumo completo");
    const openEndedQuery = "A cliente informou profissão ou vínculo empregatício específico?";
    const baseSearchOpenEnded = searchVaultNaturalLanguage(t1, openEndedQuery);
    // Ensure this query genuinely abstains deterministically so Step 2b truly exercises the LLM path
    expect(baseSearchOpenEnded.answered).toBe(false);

    const prevKey = process.env.GEMINI_API_KEY;
    const prevModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_API_KEY = "test-synthetic-gemini-key";
    delete process.env.GEMINI_MODEL;

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      // 1. Opinion enrichment: thought part first + null optional uncertainty + fenced JSON
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: "Internal reasoning chain..." },
                    {
                      text: '```json\n{"summaryPt":"Parecer enriquecido pelo Gemini 2.5 Flash com decisão humana obrigatória.","summaryEn":"Opinion enriched by Gemini 2.5 Flash requiring mandatory human sign-off.","extraUncertaintyPt":null,"extraUncertaintyEn":""}\n```',
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

      const enrichedOp = await maybeEnrichComplianceOpinion(t1, baseOpinion);
      expect(enrichedOp.engineMode).toBe("llm_assisted");
      expect(enrichedOp.summary.pt).toContain("Gemini 2.5 Flash");
      expect(enrichedOp.uncertainties).toHaveLength(baseOpinion.uncertainties.length);

      // Verify gemini-2.5-flash URL + thinkingBudget: 0
      const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
      expect(String(calledUrl)).toContain("gemini-2.5-flash:generateContent");
      const sentBody = JSON.parse(String(calledInit?.body));
      expect(sentBody.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });

      // 2a. Fast path: grounded deterministic Vault answer returns immediately without blocking on LLM
      const callsBeforeFastPath = fetchSpy.mock.calls.length;
      const fastResult = await maybeEnrichVaultSearch(t1, "Resumo completo", baseSearchFastPath);
      expect(fastResult).toEqual(baseSearchFastPath);
      expect(fetchSpy.mock.calls.length).toBe(callsBeforeFastPath);

      // 2b. Open-ended Vault search: calls LLM, deduplicates citedCategories & ignores unknown categories
      fetchSpy.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        answered: true,
                        answerPt: "Mariana declarou residência em São Paulo conforme comprovante v1.",
                        answerEn: "Mariana declared residency in Sao Paulo per utility bill v1.",
                        citedCategories: ["proof_of_address", "proof_of_address", "nonexistent"],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

      const callsBeforeOpenEnded = fetchSpy.mock.calls.length;
      const enrichedSearch = await maybeEnrichVaultSearch(
        t1,
        openEndedQuery,
        baseSearchOpenEnded,
      );
      expect(fetchSpy.mock.calls.length).toBe(callsBeforeOpenEnded + 1);
      expect(enrichedSearch.answered).toBe(true);
      expect(enrichedSearch.citations).toHaveLength(1);
      expect(enrichedSearch.citations[0].category).toBe("proof_of_address");

      // 3. HTTP 500 -> silent Zero-SPOF deterministic fallback (must actually consume the 500 mock)
      const callsBefore500 = fetchSpy.mock.calls.length;
      fetchSpy.mockResolvedValueOnce(new Response("Upstream error", { status: 500 }));
      const fallbackOp = await maybeEnrichComplianceOpinion(t1, baseOpinion);
      expect(fetchSpy.mock.calls.length).toBe(callsBefore500 + 1);
      expect(fallbackOp.engineMode).toBe("deterministic_verified");
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      if (prevModel === undefined) delete process.env.GEMINI_MODEL;
      else process.env.GEMINI_MODEL = prevModel;
    }
  });

  it("Review Regression #3 & #4: TESTE-004 stays in draft before submission and QR handles UTF-8 truncation + dual format bits", async () => {
    const sessionId = "vitest-t4-draft-status";
    resetDemoSession(sessionId);
    const investorToken = issueSignedActorToken({
      sessionId,
      role: "investor",
      profileId: "TESTE-004",
      displayName: "Investor (TESTE-004)",
    });

    // Upload a cropped doc on blank TESTE-004 -> action_required
    const badRes = await postUpload(
      new Request("http://localhost/api/vault/TESTE-004/upload", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": investorToken,
        },
        body: JSON.stringify({
          category: "proof_of_address",
          fileName: "FICTICIO_cropped.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 120_000,
          simulateGoodQuality: false,
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-004" }) },
    );
    expect((await badRes.json()).activeCase.status).toBe("action_required");

    // Upload clean replacement BEFORE submitting -> returns to draft (NOT premature under_review)
    const cleanRes = await postUpload(
      new Request("http://localhost/api/vault/TESTE-004/upload", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-veropass-session": sessionId,
          "x-veropass-token": investorToken,
        },
        body: JSON.stringify({
          category: "proof_of_address",
          fileName: "FICTICIO_clean.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 150_000,
          simulateGoodQuality: true,
        }),
      }),
      { params: Promise.resolve({ profileId: "TESTE-004" }) },
    );
    expect((await cleanRes.json()).activeCase.status).toBe("draft");

    // QR Code UTF-8 multi-byte boundary safety + ISO 18004 Copy 1 & Copy 2 format parity (0x77C4)
    const qr = generateQrMatrix(`a${"é".repeat(60)}`);
    expect(qr.version).toBe(5);
    expect(qr.size).toBe(37);
    const n = qr.size;
    const c1Bits = [
      ...[0, 1, 2, 3, 4, 5, 7, 8].map((c) => (qr.modules[8][c] ? 1 : 0)),
      ...[7, 5, 4, 3, 2, 1, 0].map((r) => (qr.modules[r][8] ? 1 : 0)),
    ];
    const c2Bits = [
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => (qr.modules[n - 1 - i][8] ? 1 : 0)),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (qr.modules[8][n - 8 + i] ? 1 : 0)),
    ];
    expect(parseInt(c1Bits.join(""), 2)).toBe(0x77c4);
    expect(parseInt(c2Bits.join(""), 2)).toBe(0x77c4);
  });
});
