require("@nomicfoundation/hardhat-toolbox");

const PRIVATE_KEY = process.env.PRIVATE_KEY;
const accounts = PRIVATE_KEY ? [PRIVATE_KEY] : [];

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    hardhat: {},
    kaiaTestnet: {
      url:
        process.env.KAIA_TESTNET_RPC_URL ||
        "https://public-en-kairos.node.kaia.io",
      chainId: 1001,
      accounts,
    },
    kaiaMainnet: {
      url:
        process.env.KAIA_MAINNET_RPC_URL || "https://public-en.node.kaia.io",
      chainId: 8217,
      accounts,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
