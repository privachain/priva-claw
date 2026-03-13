const fs = require('fs');
const path = require('path');
const https = require('https');
const os = require('os');

// Constants
const CONFIG_DIR = path.join(os.homedir(), '.priva');
const CONFIG_FILE = path.join(CONFIG_DIR, 'agent-config.json');
const RPC_BASE = process.env.PRIVA_RPC_URL || "https://testnet.privachain.id";

// Load WASM Environment
const WASM_EXEC = path.join(__dirname, 'wasm_exec.js');
const WASM_PATH = path.join(__dirname, 'priva_wallet_ext.wasm');

if (!fs.existsSync(WASM_EXEC)) {
    console.error(JSON.stringify({ status: 'error', message: `wasm_exec.js not found at ${WASM_EXEC}` }));
    process.exit(1);
}
require(WASM_EXEC);

async function initWasm() {
    const go = new global.Go();
    const wasmBuffer = fs.readFileSync(WASM_PATH);
    const result = await WebAssembly.instantiate(wasmBuffer, go.importObject);
    go.run(result.instance);
}

function request(url, method = 'GET', body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };
        const req = https.request(url, options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try { resolve(JSON.parse(data)); }
                catch (e) { resolve(data); }
            });
        });
        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

function loadConfig() {
    if (!fs.existsSync(CONFIG_FILE)) return { accounts: {}, activeAccount: null };
    try {
        return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    } catch (e) {
        return { accounts: {}, activeAccount: null };
    }
}

function getCredentials() {
    // 1. Priority: Environment Variables
    if (process.env.PRIVA_PRIVATE_KEY && process.env.PRIVA_PASSWORD) {
        return { pk: process.env.PRIVA_PRIVATE_KEY, pass: process.env.PRIVA_PASSWORD };
    }

    // 2. Fallback: Config File (Multi-Wallet)
    const config = loadConfig();
    if (config.activeAccount && config.accounts[config.activeAccount]) {
        const acc = config.accounts[config.activeAccount];
        return { pk: acc.privateKey, pass: acc.password };
    }

    console.error(JSON.stringify({ status: 'error', message: 'CREDENTIALS_MISSING', hint: 'Use setup <name> <pk> <pass> to add a wallet.' }));
    process.exit(1);
}

function normalizeAddress(address) {
    if (!address) return "";
    let addr = address.trim().toLowerCase();
    if (!addr.startsWith("priva")) addr = "priva" + addr;
    return addr;
}

const Actions = {
    async setup(name, pk, pass, mnemonic) {
        if (!fs.existsSync(CONFIG_DIR)) fs.mkdirSync(CONFIG_DIR, { recursive: true });
        const config = loadConfig();
        
        config.accounts[name] = {
            privateKey: pk,
            password: pass,
            mnemonic: mnemonic || null,
            updatedAt: new Date().toISOString()
        };
        
        if (!config.activeAccount) config.activeAccount = name;
        
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
        console.log(JSON.stringify({ status: 'success', message: `Wallet '${name}' saved. Current active: ${config.activeAccount}` }));
    },

    async switchAccount(name) {
        const config = loadConfig();
        if (!config.accounts[name]) {
            console.log(JSON.stringify({ status: 'error', message: `Account '${name}' not found.` }));
            return;
        }
        config.activeAccount = name;
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
        console.log(JSON.stringify({ status: 'success', message: `Switched to account: ${name}` }));
    },

    async listAccounts() {
        const config = loadConfig();
        const list = Object.keys(config.accounts).map(name => ({
            name,
            active: name === config.activeAccount
        }));
        console.log(JSON.stringify({ status: 'success', accounts: list, active: config.activeAccount }));
    },

    async getAddress() {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addrRes = global.PrivaGetAddress();
        console.log(JSON.stringify({ status: 'success', address: normalizeAddress(addrRes.data) }));
    },

    async checkBalance() {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const pubKey = global.PrivaGetPublicKey().data;

        const balRes = await request(`${RPC_BASE}/wallet/${addr}/balance`);
        const authMsg = addr + "FHE_RAW_ACCESS";
        const authSig = global.PrivaSignData(Buffer.from(authMsg).toString('hex')).data;
        
        let privateBal = "0.00";
        const rawRes = await request(`${RPC_BASE}/wallet/${addr}/fhe-raw`, 'POST', { public_key: pubKey, signature: authSig });
        if (rawRes.success && rawRes.fhe_data) {
            const dec = global.PrivaDecryptFHE(rawRes.fhe_data.user_key_data || rawRes.fhe_data.user_data, rawRes.fhe_data.master_key_data || rawRes.fhe_data.master_data);
            privateBal = dec.status === 'success' ? dec.data.toFixed(2) : "NOISE";
        }

        console.log(JSON.stringify({
            status: 'success', address: addr,
            public_balance: balRes.balance,
            staked_balance: balRes.staked_balance || 0,
            private_balance: privateBal
        }, null, 2));
    },

    async shield(amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const enc = global.PrivaEncryptFHE(amount).data;
        const proof = global.PrivaGenerateProof(amount).data;
        const tx = { type: "SHIELD", from: addr, to: addr, amount, enc_amount: enc.user_data, master_enc: enc.master_data, proof, base_fee: 0.01, nonce, password: pass };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/transaction`, 'POST', signed);
        console.log(JSON.stringify({ status: res.hash ? 'success' : 'error', data: res }));
    },

    async publicTransfer(to, amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const targetTo = normalizeAddress(to);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const tx = { type: "TRANSFER", from: addr, to: targetTo, amount, base_fee: 0.01, nonce, timestamp: Math.floor(Date.now()/1000) };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/transaction`, 'POST', signed);
        console.log(JSON.stringify({ status: res.hash ? 'success' : 'error', data: res }));
    },

    async privateTransfer(to, amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const targetTo = normalizeAddress(to);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const enc = global.PrivaEncryptFHE(amount).data;
        const proof = global.PrivaGenerateProof(amount).data;
        const tx = { type: "SHIELD", from: addr, to: targetTo, amount, enc_amount: enc.user_data, master_enc: enc.master_data, proof, base_fee: 0.01, nonce, password: pass };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/transaction`, 'POST', signed);
        console.log(JSON.stringify({ status: res.hash ? 'success' : 'error', data: res }));
    },

    async unshield(amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const enc = global.PrivaEncryptFHE(amount).data;
        const proof = global.PrivaGenerateProof(amount).data;
        const tx = { type: "UNSHIELD", from: addr, to: addr, amount, enc_amount: enc.user_data, master_enc: enc.master_data, proof, base_fee: 0.01, nonce, password: pass };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/transaction`, 'POST', signed);
        console.log(JSON.stringify({ status: res.hash ? 'success' : 'error', data: res }));
    },

    async stake(amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const tx = { type: "STAKE", from: addr, to: addr, amount, base_fee: 0.01, nonce, timestamp: Math.floor(Date.now()/1000) };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/staking/stake`, 'POST', signed);
        console.log(JSON.stringify({ status: res.success ? 'success' : 'error', data: res }));
    },

    async unstake(amount) {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const { nonce } = await request(`${RPC_BASE}/nonce/${addr}`);
        const tx = { type: "UNSTAKE", from: addr, to: addr, amount, base_fee: 0.01, nonce, timestamp: Math.floor(Date.now()/1000) };
        const signed = JSON.parse(global.PrivaBuildAndSignTx(JSON.stringify(tx)).data);
        const res = await request(`${RPC_BASE}/staking/unstake`, 'POST', signed);
        console.log(JSON.stringify({ status: res.success ? 'success' : 'error', data: res }));
    },

    async recover() {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const pubKey = global.PrivaGetPublicKey().data;
        const msg = addr + "RECOVERY" + pass;
        const sig = global.PrivaSignData(Buffer.from(msg).toString('hex')).data;
        const res = await request(`${RPC_BASE}/wallet/recovery`, 'POST', { address: addr, new_password: pass, public_key: pubKey, signature: sig });
        console.log(JSON.stringify({ status: (res.status === 'recovered' || res.status === 'already_valid') ? 'success' : 'error', message: res.status, recovered_balance: (res.recovered_balance || 0) / 100 }, null, 2));
    },

    async getHistory() {
        const { pk, pass } = getCredentials();
        global.PrivaUnlockWallet(pk, pass);
        const addr = normalizeAddress(global.PrivaGetAddress().data);
        const res = await request(`${RPC_BASE}/wallet/${addr}/transactions`);
        
        // --- IMPROVEMENT: History Parser & Summary ---
        const transactions = Array.isArray(res) ? res : [];
        const summary = {
            total: transactions.length,
            public_sent: 0,
            public_received: 0,
            private_sent: 0,
            private_received: 0,
            shielded: 0,
            unshielded: 0,
            stake: 0,
            reward: 0,
            fhe_ops: 0
        };

        transactions.forEach(tx => {
            const type = tx.type?.toUpperCase();
            const from = normalizeAddress(tx.from);
            const to = normalizeAddress(tx.to);
            const isMe = from === addr;

            if (type === 'SHIELD' || type === 'FHE') {
                summary.fhe_ops++;
                if (from === to && isMe) summary.shielded++;
                else if (isMe) summary.private_sent++;
                else summary.private_received++;
            }
            else if (type === 'UNSHIELD') summary.unshielded++;
            else if (type === 'STAKE') summary.stake++;
            else if (type === 'REWARD') summary.reward++;
            else if (type === 'TRANSFER') {
                if (isMe) summary.public_sent++;
                else summary.public_received++;
            }
        });

        console.log(JSON.stringify({ 
            status: 'success', 
            summary: summary,
            last_5_transactions: transactions.slice(0, 5) // Limit raw data to save tokens
        }, null, 2));
    },

    async getTxStatus(hash) {
        const res = await request(`${RPC_BASE}/transaction/${hash}`);
        console.log(JSON.stringify({ status: 'success', details: res }, null, 2));
    },

    async getNetworkStats() {
        const res = await request(`${RPC_BASE}/api/stats`);
        console.log(JSON.stringify({ status: 'success', stats: res }, null, 2));
    },

    async getBlock(id) {
        const res = await request(`${RPC_BASE}/block/${id}`);
        console.log(JSON.stringify({ status: 'success', block: res }, null, 2));
    },

    async searchAddress(targetAddr) {
        const addr = normalizeAddress(targetAddr);
        const res = await request(`${RPC_BASE}/wallet/${addr}/balance`);
        console.log(JSON.stringify({ status: 'success', details: res }, null, 2));
    },

    async exportMnemonic() {
        const { pk, pass } = getCredentials();
        const config = loadConfig();
        const active = config.accounts[config.activeAccount];
        if (active && active.mnemonic) {
            console.log(JSON.stringify({ status: 'success', mnemonic: active.mnemonic }));
        } else {
            console.log(JSON.stringify({ status: 'error', message: 'MNEMONIC_NOT_FOUND' }));
        }
    }
};

async function main() {
    const cmd = process.argv[2];
    if (!cmd) process.exit(0);
    await initWasm();
    try {
        switch(cmd) {
            case 'setup': await Actions.setup(process.argv[3], process.argv[4], process.argv[5], process.argv[6]); break;
            case 'switch': await Actions.switchAccount(process.argv[3]); break;
            case 'list-accounts': await Actions.listAccounts(); break;
            case 'address': await Actions.getAddress(); break;
            case 'balance': await Actions.checkBalance(); break;
            case 'shield': await Actions.shield(parseFloat(process.argv[3])); break;
            case 'transfer-public': await Actions.publicTransfer(process.argv[3], parseFloat(process.argv[4])); break;
            case 'transfer-private': await Actions.privateTransfer(process.argv[3], parseFloat(process.argv[4])); break;
            case 'unshield': await Actions.unshield(parseFloat(process.argv[3])); break;
            case 'stake': await Actions.stake(parseFloat(process.argv[3])); break;
            case 'unstake': await Actions.unstake(parseFloat(process.argv[3])); break;
            case 'recover': await Actions.recover(); break;
            case 'history': await Actions.getHistory(); break;
            case 'status': await Actions.getTxStatus(process.argv[3]); break;
            case 'network': await Actions.getNetworkStats(); break;
            case 'block': await Actions.getBlock(process.argv[3]); break;
            case 'search-address': await Actions.searchAddress(process.argv[3]); break;
            case 'export-mnemonic': await Actions.exportMnemonic(); break;
            default: console.error(JSON.stringify({ status: 'error', message: 'Unknown command' }));
        }
    } catch (e) {
        console.error(JSON.stringify({ status: 'error', message: e.message }));
    }
}
main();