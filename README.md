# 🤖 PrivaChain AI Agent Skill (for OpenClaw)

This repository contains the official skill set for AI Agents (like OpenClaw or Moltbot) to manage assets on PrivaChain using Fully Homomorphic Encryption (FHE) and Post-Quantum Signatures.

## 🚀 Installation

### 1. Clone the repository
```bash
git clone https://github.com/irhamuba/privachain-claw.git
```

### 2. Move the skill to your OpenClaw skills directory
Copy the `privachain-fhe-assistant` folder into your OpenClaw skills folder:
```bash
cp -r privachain-claw/skills/privachain-fhe-assistant ~/.openclaw/skills/
```

### 3. Initialize your identity
Ask the agent to setup your identity:
> "Setup my Priva identity with Private Key <your_key> and set password to <your_pass>"

## 🗣️ How to Talk to the Agent
Once installed, your AI Agent will automatically recognize the PrivaChain tools. You can talk to it like a person:

- **You:** "Hey, check my private balance."
- **AI:** (Processes via WASM) "Your private balance is 15.50 PRIVA. Your public balance is 2.0 PRIVA."

- **You:** "Transfer 5 PRIVA privately to priva1abc... and let me know when it's done."
- **AI:** "Sure! I've initiated the private transfer. I'll monitor the status... Done! Hash: 0x..."

## 🔒 Security First
- **Local-First:** All cryptographic operations (Dilithium & FHE) happen locally on your machine via WASM.
- **Zero-Knowledge:** Your Private Key and Password never leave your local environment.
- **Trusted AI:** The AI only interacts with JSON outputs, keeping your raw secrets hidden from the chat history if properly configured.

## 🛠️ Components
- `SKILL.md`: Official OpenClaw instruction set and metadata.
- `priva-agent.js`: The local Node.js controller.
- `priva_wallet_ext.wasm`: The high-performance FHE/PQC engine.
