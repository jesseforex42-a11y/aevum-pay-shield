require("@nomicfoundation/hardhat-ethers");

const QDAY_RPC = process.env.QDAY_RPC_URL || "https://rpc-test.qday.info";
const DEPLOYER_PK = process.env.AEVUM_DEPLOYER_PK;

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      viaIR: false,
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    qdayAevum: {
      url: QDAY_RPC,
      chainId: 44005,
      accounts: DEPLOYER_PK ? [DEPLOYER_PK] : [],
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
