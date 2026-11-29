// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title EligibilityRegistry (VeroPass — HackLab Glina 2026 · Desafio 04)
 * @notice Minimal Zero-PII on-chain eligibility registry.
 *         Stores ONLY boolean eligibility and the SHA-256 commitment hash of an
 *         off-chain SD-JWT Verifiable Credential — NEVER any personal data (PII).
 */
contract EligibilityRegistry {
    struct Record {
        bool eligible;
        bytes32 commitmentHash;
        uint64 updatedAt;
    }

    address public immutable complianceIssuer;
    mapping(address => Record) private records;

    event EligibilityUpdated(
        address indexed investorWallet,
        bool eligible,
        bytes32 commitmentHash,
        uint64 updatedAt
    );

    error UnauthorizedIssuer();

    constructor(address _complianceIssuer) {
        complianceIssuer = _complianceIssuer;
    }

    function setEligibility(
        address investorWallet,
        bool eligible,
        bytes32 commitmentHash
    ) external {
        if (msg.sender != complianceIssuer) revert UnauthorizedIssuer();
        uint64 ts = uint64(block.timestamp);
        records[investorWallet] = Record({
            eligible: eligible,
            commitmentHash: commitmentHash,
            updatedAt: ts
        });
        emit EligibilityUpdated(investorWallet, eligible, commitmentHash, ts);
    }

    function getEligibility(address investorWallet)
        external
        view
        returns (bool eligible, bytes32 commitmentHash, uint64 updatedAt)
    {
        Record memory r = records[investorWallet];
        return (r.eligible, r.commitmentHash, r.updatedAt);
    }
}
