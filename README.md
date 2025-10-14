# Clicker Bot 🎮

https://x.com/austingriffith/status/1978170522023150044

An automated bot that monitors and interacts with a Fomo3D-style game contract on Arbitrum.

frontend: https://bafybeihxp7yv32s3flg3syddpccq64xvsktsmbnbw2iccqnsgxky2xb2wm.ipfs.community.bgipfs.com/

## Contract Details

- **Address**: `0x7F5FE1a1f9ED307332365EbA6B447831C863506B`
- **Chain**: Arbitrum
- **Game Rules**:
  - Each button click costs 0.0001 ETH
  - Each click extends the timer by 5 minutes
  - Last clicker when timer expires wins the pot

## How It Works

The bot monitors the contract every 5 seconds and automatically clicks the button when:

1. Time remaining ≤ 15 seconds
2. You are NOT the current last clicker
3. You have sufficient balance

## Setup

1. Install dependencies:

```bash
npm install
```

2. Fund your wallet:

   - Check the generated private key in `.env`
   - Send some ETH (on Arbitrum) to your address for gas + button costs
   - The bot will display your address when it starts

3. Run the bot:

```bash
npm start
```

## Configuration

Edit `index.js` to adjust:

- `TIME_THRESHOLD`: When to click (currently 15 seconds)
- Check interval: Currently checks every 5 seconds
