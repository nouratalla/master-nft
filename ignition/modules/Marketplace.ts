import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MarketplaceModule", (m) => {
  const feePercent = m.getParameter("feePercent", 1);
  const deliveryDuration = m.getParameter("deliveryDuration", 7);
  const redemptionPeriod = m.getParameter("redemptionPeriod", 7);
  const arbitrator = m.getParameter("arbitrator", m.getAccount(1));

  const nft = m.contract("NFT");
  const marketplace = m.contract("Marketplace", [
    feePercent,
    deliveryDuration,
    redemptionPeriod,
    arbitrator,
  ]);

  return { nft, marketplace };
});