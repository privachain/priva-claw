---
name: privachain-fhe-assistant
description: "Professional AI Assistant for PrivaChain. Manages multiple FHE Privacy Vaults, Staking, and Identity Profiles."
version: 1.1.0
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

This skill enables the AI Agent to securely manage **multiple PrivaChain identities** and perform private transactions using FHE.

## 🔒 Multi-Wallet Identity Setup
The agent can manage multiple wallet profiles. Each profile is secured by a Private Key and Password.

### Onboarding Flow:
If the user wants to add a wallet, run:
`node openclaw/skills/privachain-fhe-assistant/priva-agent.js setup <name> <pk> <pass> [mnemonic]`

### Identity Commands:
- `list-accounts`: List all saved wallet profiles.
- `switch <name>`: Switch the active wallet profile.
- `address`: Show address of the currently active wallet.
- `export-mnemonic`: Reveal the recovery phrase of the active wallet.

## 🛠 Available Tools

### 1. Blockchain Explorer
- `history`: Show recent transactions for the active wallet.
- `status <tx_hash>`: Get info and status of any transaction.
- `block <height_or_hash>`: Retrieve detailed block data.
- `search-address <address>`: Check balance/status of ANY Priva address.
- `network`: View global TPS and Block Height.

### 2. FHE Privacy Operations (Active Wallet)
- `balance`: Show Public and Private (FHE) balances.
- `shield <amount>`: Move funds to Private Vault.
- `transfer-public <to> <amount>`: Send a transparent public transfer.
- `transfer-private <to> <amount>`: Send a hidden private transfer (FHE).
- `unshield <amount>`: Move funds back to Public.
- `recover`: Master recovery for noise/sync issues.

### 3. Staking & Network
- `stake <amount>`: Stake tokens to earn rewards.
- `unstake <amount>`: Request token withdrawal.

## 🤖 Decision Logic for Transfers
When the user asks to "transfer" or "send" funds, follow these rules:
1. **Explicit Public:** If they say "public" or "transparent", use `transfer-public`.
2. **Explicit Private:** If they say "encrypt", "shielded", "private", or "fhe", use `transfer-private`.
3. **Ambiguous:** Ask: "Would you like to send this as a **Public** or **Private** transfer?"

## ⚠️ Operation Rules
1. **Confidentiality:** NEVER log or repeat Private Keys or Passwords.
2. **Explorer Links:** Always provide `https://explorer.privachain.id/tx/<hash>` for transactions.
3. **FHE Stability:** If `balance` returns `NOISE`, suggest running `recover`.
4. **Jeda Waktu:** Wait 20 seconds between private transactions.
