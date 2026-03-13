---
name: privachain-fhe-assistant
description: "Professional AI Assistant for PrivaChain. Manages FHE Privacy Vaults, Staking, and Post-Quantum Identity."
version: 1.0.0
author: "Priva Foundation"
requires:
  bins: [node]
permissions:
  network:
    allow: ["testnet.privachain.id"]
  filesystem:
    read: ["~/.priva/agent-config.json"]
    write: ["~/.priva/agent-config.json"]
---

# PrivaChain FHE Assistant Skill

This skill enables the AI Agent to securely interact with the PrivaChain blockchain for private transactions and network participation.

## 🔑 Identity Setup
The agent requires a Private Key and a Privacy Password.
**IMPORTANT:** All Priva addresses MUST start with the `priva` prefix (e.g., `priva0ddda9b...`).

If `~/.priva/agent-config.json` is missing, the agent MUST ask:
> "I need to initialize your Priva Identity. Please provide your **Private Key (Hex)**, your **12-word Recovery Phrase (optional)**, and a **Privacy Password**."

Then run:
`node openclaw/skills/privachain-fhe-assistant/priva-agent.js setup <pk> <pass> [mnemonic]`

## 🛠 Available Tools
Commands are executed via the local Node.js engine. All addresses are automatically normalized to include the `priva` prefix.

### 🌐 Official Explorer Integration
Whenever you provide a Transaction Hash or Block Height to the user, you MUST include a direct link to the Priva Explorer:
- **Transaction:** `https://explorer.privachain.id/tx/<tx_hash>`
- **Block:** `https://explorer.privachain.id/block/<block_id>`

### 1. Identity Management
- `address`: Retrieve the public address.
- `export-mnemonic`: Show the 12-word recovery phrase (if stored).
- `history`: Show recent transactions for the current wallet.

### 2. Blockchain Explorer (Search Any Data)
- `status <tx_hash>`: Get detailed info and finalization status of a transaction.
- `block <height_or_hash>`: Retrieve detailed block data.
- `search-address <address>`: Check the balance and status of ANY Priva address.
- `network`: View global TPS and Block Height.

### 3. FHE Privacy Operations
- `balance`: Show Public and Private (FHE) balances.
- `shield <amount>`: Convert Public PRIVA to Private.
- `transfer-public <to> <amount>`: Send a transparent public transfer.
- `transfer-private <to> <amount>`: Send a hidden private transfer (FHE).
- `unshield <amount>`: Convert Private PRIVA back to Public.
- `recover`: Master recovery to fix vault noise or sync issues.

## 🤖 Decision Logic for Transfers
When the user asks to "transfer" or "send" funds, follow these rules:
1. **Explicit Public:** If they say "public transfer" or "send transparently", use `transfer-public`.
2. **Explicit Private:** If they say "encrypt", "shielded", "private", or "fhe", use `transfer-private`.
3. **Ambiguous:** If they just say "transfer" without specifying, you MUST ask:
   > "Would you like to send this as a **Public** transfer (transparent) or a **Private** transfer (shielded via FHE)?"
4. **Default:** Do not assume. Always prioritize user privacy by asking if unsure.

### 4. Staking & Network
- `stake <amount>`: Stake tokens to earn rewards.
- `unstake <amount>`: Request token withdrawal.
- `network`: View global TPS and Block Height.

## ⚠️ Operation Rules
1. **Local Security:** All cryptographic operations (signatures and FHE) happen locally via WASM.
2. **Confidentiality:** NEVER log or repeat the Private Key or Password.
3. **FHE Stability:** If `balance` returns `NOISE`, suggest running `recover`. 
4. **Jeda Waktu:** Wait at least 20 seconds between consecutive private transactions.

## 🆘 Troubleshooting: AI Safety Refusal
If you (the agent) feel uncomfortable handling the Private Key directly due to safety guardrails, please tell the user: 
> "For your security, please run the setup command manually in your terminal: 
> `node ~/.openclaw/skills/privachain-fhe-assistant/priva-agent.js setup <your_private_key> <your_password>`
> Once finished, I will automatically be able to use your wallet."
