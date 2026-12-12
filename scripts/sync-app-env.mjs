import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [target, chainId = "31337"] = process.argv.slice(2);
if (!target) {
  console.error("Usage: node scripts/sync-app-env.mjs <path/to/env/local.json> [chainId]");
  process.exit(1);
}

const deploymentFile = `ignition/deployments/chain-${chainId}/deployed_addresses.json`;
if (!existsSync(deploymentFile)) {
  console.error(`No deployment found at ${deploymentFile}. Deploy first.`);
  process.exit(1);
}

const deployed = JSON.parse(readFileSync(deploymentFile, "utf8"));
const nft = deployed["MarketplaceModule#NFT"];
const marketplace = deployed["MarketplaceModule#Marketplace"];
if (!nft || !marketplace) {
  console.error("MarketplaceModule#NFT or MarketplaceModule#Marketplace is missing from the deployment.");
  process.exit(1);
}

const env = existsSync(target) ? JSON.parse(readFileSync(target, "utf8")) : {};
env.CHAIN_ID = chainId;
env.NFT_ADDRESS = nft;
env.MARKETPLACE_ADDRESS = marketplace;
writeFileSync(target, `${JSON.stringify(env, null, 2)}\n`);
console.log(`Updated ${target}\n  NFT_ADDRESS=${nft}\n  MARKETPLACE_ADDRESS=${marketplace}`);
