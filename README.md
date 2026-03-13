# 🤖 PrivaChain AI Agent Skill (for OpenClaw)

This repository contains the official skill set for AI Agents (like OpenClaw or Moltbot) to manage assets on PrivaChain using Fully Homomorphic Encryption (FHE) and Post-Quantum Signatures.

## 🚀 Quick Install

### 1. Install the Engine
```bash
npm install -g @privachain/agent
```

### 2. Provide the Skill to your AI
Copy the contents of `skill.md` from this repo and paste it into your AI Agent's "Instructions" or "Custom Tools" section.

## 🗣️ How to Talk to the Agent
Once installed, you can talk to your AI like a person:

- **You:** "Hey, check my private balance."
- **AI:** (Runs `priva-agent balance`) "Your private balance is 15.50 PRIVA. Your public balance is 2.0 PRIVA."

- **You:** "Transfer 5 PRIVA privately to priva1abc... and let me know when it's done."
- **AI:** (Runs `priva-agent transfer`) "Sure! I've initiated the private transfer. I'll monitor the status... Done! Hash: 0x..."

## 🔒 Security First
- All encryptions happen locally via WASM.
- Your Private Key never leaves your machine.
- AI only sees the JSON results, not your raw keys.

## 🛠️ Components
- `priva-agent.js`: The CLI controller.
- `priva_wallet_ext.wasm`: The high-performance FHE/PQC engine.
- `skill.md`: The instruction set for the AI.
