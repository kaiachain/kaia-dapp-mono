const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying CareWithShare with account:", deployer.address);

  const Factory = await hre.ethers.getContractFactory("CareWithShare");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();

  const address = await factory.getAddress();
  console.log("CareWithShare deployed to:", address);
  console.log(
    "Create campaigns via createCampaign(title, description, goal, duration, beneficiary)"
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
