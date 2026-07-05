require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { ethers } = require('ethers');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Fallback BSC RPC URL added for safety
const rpcUrl = process.env.RPC_URL || "https://bsc-dataseed.binance.org/";
const provider = new ethers.providers.JsonRpcProvider(rpcUrl);

// Private Key check to prevent silent crashes
if (!process.env.ADMIN_PRIVATE_KEY) {
    console.error("CRITICAL ERROR: ADMIN_PRIVATE_KEY is not set in Environment Variables!");
}

const adminWallet = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);

const usdtAbi = [
    "function transfer(address to, uint amount) public returns (bool)",
    "function balanceOf(address owner) view returns (uint256)"
];

// BSC BEP-20 USDT Address
const usdtContractAddress = process.env.USDT_ADDRESS || "0x55d398326f99059fF775485246999027B3197955";
const usdtContract = new ethers.Contract(usdtContractAddress, usdtAbi, adminWallet);

app.post('/api/transfer-fee', async (req, res) => {
    try {
        // FIX: Extracting to_address securely from PHP request
        const { amount, package_title, to_address } = req.body;
        
        // FIX: Setting receiver address priority
        const toAddress = to_address || process.env.DEVELOPER_WALLET;

        if (!toAddress) {
            return res.status(400).json({ success: false, message: "Missing Developer Wallet address" });
        }

        if (!amount || amount <= 0) {
            return res.status(400).json({ success: false, message: "Invalid amount" });
        }

        console.log(`Request received: Transfer ${amount} USDT for ${package_title} to ${toAddress}`);

        const parsedAmount = ethers.utils.parseUnits(amount.toString(), 18);
        const balance = await usdtContract.balanceOf(adminWallet.address);

        if (balance.lt(parsedAmount)) {
            console.error("Insufficient USDT in Admin Wallet!");
            return res.status(400).json({ success: false, message: "Insufficient USDT in Admin Wallet" });
        }

        console.log("Sending transaction...");
        const tx = await usdtContract.transfer(toAddress, parsedAmount);
        
        console.log(`Transaction sent! Hash: ${tx.hash}. Waiting for confirmation...`);
        const receipt = await tx.wait();

        console.log("Transaction Confirmed!");
        return res.json({ 
            success: true, 
            message: "Fee transferred successfully",
            tx_hash: receipt.transactionHash 
        });

    } catch (error) {
        console.error("Transfer failed:", error.message);
        return res.status(500).json({ success: false, message: "Transaction failed. Check BNB Gas or Private Key." });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Web3 Fee Transfer API is running on port ${PORT}`);
    try {
        console.log(`Admin Wallet Address Connected: ${adminWallet.address}`);
    } catch(e) {
         console.log(`Admin Wallet Not Connected! Check Private Key.`);
    }
});
