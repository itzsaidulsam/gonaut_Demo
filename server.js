require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { ethers } = require('ethers');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const provider = new ethers.providers.JsonRpcProvider(process.env.RPC_URL);
const adminWallet = new ethers.Wallet(process.env.ADMIN_PRIVATE_KEY, provider);

const usdtAbi = [
    "function transfer(address to, uint amount) public returns (bool)",
    "function balanceOf(address owner) view returns (uint256)"
];
const usdtContract = new ethers.Contract(process.env.USDT_ADDRESS, usdtAbi, adminWallet);

app.post('/api/transfer-fee', async (req, res) => {
    try {
        const { amount, package_title } = req.body;
        const toAddress = process.env.DEVELOPER_WALLET;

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
    console.log(`Admin Wallet Address: ${adminWallet.address}`);
});