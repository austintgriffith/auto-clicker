import { createPublicClient, createWalletClient, http, parseEther } from "viem";
import { arbitrum } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import dotenv from "dotenv";

dotenv.config();

// Contract configuration
const CONTRACT_ADDRESS = "0x7F5FE1a1f9ED307332365EbA6B447831C863506B";
const BUTTON_COST = parseEther("0.0001");
const TIME_THRESHOLD = 30; // seconds

// Contract ABI (only the functions we need)
const CONTRACT_ABI = [
  {
    inputs: [],
    name: "clickButton",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [],
    name: "timeRemaining",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "lastClicker",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "gameEnded",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getPotSize",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
];

// Setup clients
const account = privateKeyToAccount(process.env.PRIVATE_KEY);

const publicClient = createPublicClient({
  chain: arbitrum,
  transport: http(),
});

const walletClient = createWalletClient({
  account,
  chain: arbitrum,
  transport: http(),
});

console.log("🎮 Clicker Bot Started");
console.log(`📍 Contract: ${CONTRACT_ADDRESS}`);
console.log(`👤 Your Address: ${account.address}`);
console.log(
  `⏰ Will click when time remaining ≤ ${TIME_THRESHOLD} seconds and you're not the last clicker\n`
);

// Tracking interval state
let currentInterval = null;
let currentIntervalTime = null;
const FAST_CHECK_INTERVAL = 1000; // 1 second
const SLOW_CHECK_INTERVAL = 30000; // 30 seconds
const FAST_CHECK_THRESHOLD = 30; // Switch to fast mode when <= 30 seconds remain

function setCheckInterval(intervalTime) {
  if (currentIntervalTime !== intervalTime) {
    if (currentInterval) {
      clearInterval(currentInterval);
    }
    currentInterval = setInterval(checkAndClick, intervalTime);
    currentIntervalTime = intervalTime;

    const mode =
      intervalTime === FAST_CHECK_INTERVAL ? "FAST (1s)" : "SLOW (30s)";
    console.log(`🔄 Switched to ${mode} check mode\n`);
  }
}

async function checkAndClick() {
  try {
    // Check if game has ended
    const gameEnded = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: CONTRACT_ABI,
      functionName: "gameEnded",
    });

    if (gameEnded) {
      console.log("🏁 Game has ended! Stopping bot.");
      process.exit(0);
    }

    // Get current game state
    const [timeRemaining, lastClicker, potSize] = await Promise.all([
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: "timeRemaining",
      }),
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: "lastClicker",
      }),
      publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: "getPotSize",
      }),
    ]);

    const timeRemainingSeconds = Number(timeRemaining);
    const potSizeEth = Number(potSize) / 1e18;
    const isLastClicker =
      lastClicker.toLowerCase() === account.address.toLowerCase();

    console.log(
      `⏱️  Time remaining: ${timeRemainingSeconds}s | 💰 Pot: ${potSizeEth.toFixed(
        4
      )} ETH | 🎯 Last Clicker: ${
        isLastClicker ? "YOU" : lastClicker.slice(0, 10) + "..."
      }`
    );

    // Adjust check interval based on time remaining
    if (
      timeRemainingSeconds <= FAST_CHECK_THRESHOLD &&
      timeRemainingSeconds > 0
    ) {
      setCheckInterval(FAST_CHECK_INTERVAL);
    } else {
      setCheckInterval(SLOW_CHECK_INTERVAL);
    }

    // Check if we should click
    if (
      timeRemainingSeconds <= TIME_THRESHOLD &&
      !isLastClicker &&
      timeRemainingSeconds > 0
    ) {
      console.log("\n🚨 TIME TO CLICK! Sending transaction...");

      // Get current balance
      const balance = await publicClient.getBalance({
        address: account.address,
      });
      console.log(
        `💵 Your balance: ${(Number(balance) / 1e18).toFixed(4)} ETH`
      );

      if (balance < BUTTON_COST) {
        console.log("❌ Insufficient balance to click button!");
        return;
      }

      // Click the button
      const { request } = await publicClient.simulateContract({
        account,
        address: CONTRACT_ADDRESS,
        abi: CONTRACT_ABI,
        functionName: "clickButton",
        value: BUTTON_COST,
      });

      const hash = await walletClient.writeContract(request);
      console.log(`📤 Transaction sent: ${hash}`);

      // Wait for confirmation
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      if (receipt.status === "success") {
        console.log("✅ Button clicked successfully!");
        console.log(`🎉 You are now the last clicker!\n`);
      } else {
        console.log("❌ Transaction failed\n");
      }
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

// Start with slow interval (30 seconds)
currentInterval = setInterval(checkAndClick, SLOW_CHECK_INTERVAL);
currentIntervalTime = SLOW_CHECK_INTERVAL;

// Initial check
checkAndClick();

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n\n👋 Shutting down bot...");
  if (currentInterval) {
    clearInterval(currentInterval);
  }
  process.exit(0);
});
