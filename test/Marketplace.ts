import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("Marketplace", function () {
  let nft: any;
  let marketplace: any;
  let deployer: any;
  let addr1: any;
  let addr2: any;

  const feePercent = 1;
  const deliveryDuration = 7;     // days
  const redemptionPeriod = 7;     // days
  const URI = "sample URI";

  beforeEach(async function () {
    [deployer, addr1, addr2] = await ethers.getSigners();

    nft = await ethers.deployContract("NFT");
    marketplace = await ethers.deployContract("Marketplace", [
      feePercent,
      deliveryDuration,
      redemptionPeriod,
    ]);
  });

  describe("Deployment", function () {
    it("Should track name and symbol of the NFT collection", async function () {
      expect(await nft.name()).to.equal("DApp NFT");
      expect(await nft.symbol()).to.equal("DAPP");
    });

    it("Should track the marketplace owner and fee percent", async function () {
      expect(await marketplace.MarketplaceOwner()).to.equal(deployer.address);
      expect(await marketplace.feePercent()).to.equal(BigInt(feePercent));
    });
  });

  describe("Minting NFTs", function () {
    it("Should track each minted NFT", async function () {
      await nft.connect(addr1).mint(URI);
      expect(await nft.tokenCount()).to.equal(1n);
      expect(await nft.balanceOf(addr1.address)).to.equal(1n);
      expect(await nft.tokenURI(1)).to.equal(URI);

      await nft.connect(addr2).mint(URI);
      expect(await nft.tokenCount()).to.equal(2n);
      expect(await nft.balanceOf(addr2.address)).to.equal(1n);
      expect(await nft.tokenURI(2)).to.equal(URI);
    });
  });

  describe("Listing items", function () {
    const price = ethers.parseEther("1");

    beforeEach(async function () {
      await nft.connect(addr1).mint(URI);
      await nft.connect(addr1).setApprovalForAll(await marketplace.getAddress(), true);
    });

    it("Should list the item, move the NFT, and emit Offered", async function () {
      const nftAddress = await nft.getAddress();

      await expect(
        marketplace.connect(addr1).makeItem(nftAddress, 1, price, { value: price })
      )
        .to.emit(marketplace, "Offered")
        .withArgs(1n, nftAddress, 1n, price, addr1.address);

      expect(await nft.ownerOf(1)).to.equal(await marketplace.getAddress());
      expect(await marketplace.itemCount()).to.equal(1n);

      const item = await marketplace.items(1);
      expect(item.price).to.equal(price);
      expect(item.sold).to.equal(false);
    });

    it("Should fail if price is zero", async function () {
      const nftAddress = await nft.getAddress();
      await expect(
        marketplace.connect(addr1).makeItem(nftAddress, 1, 0, { value: 0 })
      ).to.be.revertedWith("Price must be greater than zero");
    });
  });

  describe("Purchasing items", function () {
    const price = ethers.parseEther("2");
    let totalPrice: bigint;

    beforeEach(async function () {
      await nft.connect(addr1).mint(URI);
      await nft.connect(addr1).setApprovalForAll(await marketplace.getAddress(), true);
      await marketplace
        .connect(addr1)
        .makeItem(await nft.getAddress(), 1, price, { value: price });

      totalPrice = await marketplace.getTotalPrice(1);
    });

    it("Should mark sold, pay seller, transfer NFT, emit Bought", async function () {
      const nftAddress = await nft.getAddress();

      await expect(
        marketplace.connect(addr2).purchaseItem(1, { value: totalPrice })
      )
        .to.emit(marketplace, "Bought")
        .withArgs(1n, nftAddress, 1n, price, addr1.address, addr2.address);

      const item = await marketplace.items(1);
      expect(item.sold).to.equal(true);
      expect(await nft.ownerOf(1)).to.equal(addr2.address);
    });

    it("Should fail for invalid item ids, insufficient payment, and already-sold items", async function () {
      await expect(
        marketplace.connect(addr2).purchaseItem(99, { value: totalPrice })
      ).to.be.revertedWith("item doesn't exist");

      await expect(
        marketplace.connect(addr2).purchaseItem(1, { value: price })
      ).to.be.revertedWith("not enough ether to cover item price");

      await marketplace.connect(addr2).purchaseItem(1, { value: totalPrice });

      await expect(
        marketplace.connect(deployer).purchaseItem(1, { value: totalPrice })
      ).to.be.revertedWith("item already sold");
    });
  });

  describe("Redeeming and delivering items", function () {
    const price = ethers.parseEther("1");

    beforeEach(async function () {
      await nft.connect(addr1).mint(URI);
      await nft.connect(addr1).setApprovalForAll(await marketplace.getAddress(), true);
      await marketplace.connect(addr1).makeItem(await nft.getAddress(), 1, price, { value: price });

      const totalPrice = await marketplace.getTotalPrice(1);
      await marketplace.connect(addr2).purchaseItem(1, { value: totalPrice });

      await nft.connect(addr2).setApprovalForAll(await marketplace.getAddress(), true);
    });

    it("Should let the buyer redeem the NFT", async function () {
      await expect(marketplace.connect(addr2).RedeemNFT(1, { value: price })).to.emit(
        marketplace,
        "RedemptionRequest"
      );

      const item = await marketplace.items(1);
      expect(item.redeemer).to.equal(addr2.address);
      expect(item.NFTstate).to.equal(3n); // 3 = RedeemInitiated
    });

    it("Should let the seller start delivery", async function () {
      await marketplace.connect(addr2).RedeemNFT(1, { value: price });

      await expect(marketplace.connect(addr1).startDelivery(1)).to.emit(
        marketplace,
        "DeliveryStarted"
      );

      const item = await marketplace.items(1);
      expect(item.NFTstate).to.equal(4n); // 4 = EnRoute
    });

    it("Should verify the buyer's signature and store it", async function () {
      await marketplace.connect(addr2).RedeemNFT(1, { value: price });
      await marketplace.connect(addr1).startDelivery(1);

      const message = "I confirm receiving item 1";
      const flatSig = await addr2.signMessage(message);
      const sig = ethers.Signature.from(flatSig);

      await expect(
        marketplace.connect(addr1).storeSignatures(message, sig.v, sig.r, sig.s, flatSig, 1)
      ).to.emit(marketplace, "SignatureStorage");

      const stored = await marketplace.signatures(1);
      expect(stored.redeemer).to.equal(addr2.address);
      expect(stored.message).to.equal(message);
    });

    it("Should complete delivery and let the seller claim payment", async function () {
      await marketplace.connect(addr2).RedeemNFT(1, { value: price });
      await marketplace.connect(addr1).startDelivery(1);

      const message = "I confirm receiving item 1";
      const flatSig = await addr2.signMessage(message);
      const sig = ethers.Signature.from(flatSig);
      await marketplace.connect(addr1).storeSignatures(message, sig.v, sig.r, sig.s, flatSig, 1);

      await expect(marketplace.connect(addr1).ProofOfDelivery(1)).to.emit(
        marketplace,
        "DeliveryProof"
      );

      const item = await marketplace.items(1);
      expect(item.NFTstate).to.equal(5n); // 5 = Delivered
      expect(item.redeemed).to.equal(true);

      const balanceBefore = await ethers.provider.getBalance(addr1.address);
      const tx = await marketplace.connect(addr1).ClaimNFTValue(1);
      const receipt = await tx.wait();
      const gasCost = receipt!.gasUsed * receipt!.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(addr1.address);

      expect(balanceAfter).to.equal(balanceBefore + 2n * price - gasCost);
    });
  });

  describe("Disputes", function () {
    const price = ethers.parseEther("1");
    const arbitratorAddress = "0xb5Ee4B7b2366425c71ABd97096079550CF4dF218";
    let arbitrator: any;

    beforeEach(async function () {
      await nft.connect(addr1).mint(URI);
      await nft.connect(addr1).setApprovalForAll(await marketplace.getAddress(), true);
      await marketplace.connect(addr1).makeItem(await nft.getAddress(), 1, price, { value: price });

      const totalPrice = await marketplace.getTotalPrice(1);
      await marketplace.connect(addr2).purchaseItem(1, { value: totalPrice });
      await nft.connect(addr2).setApprovalForAll(await marketplace.getAddress(), true);
      await marketplace.connect(addr2).RedeemNFT(1, { value: price });

      // Impersonate the hardcoded arbitrator address and give it gas money
      await ethers.provider.send("hardhat_impersonateAccount", [arbitratorAddress]);
      await ethers.provider.send("hardhat_setBalance", [arbitratorAddress, "0x56BC75E2D63100000"]); // 100 ETH
      arbitrator = await ethers.getSigner(arbitratorAddress);
    });

    it("Should let the buyer open a dispute", async function () {
      await expect(marketplace.connect(addr2).OpenDispute(1, "ipfs://evidence")).to.emit(
        marketplace,
        "DisputeOpenned"
      );

      const item = await marketplace.items(1);
      expect(item.disputed).to.equal(true);
      expect(item.NFTstate).to.equal(6n); // 6 = Disputed
    });

    it("Should let the seller challenge the dispute", async function () {
      await marketplace.connect(addr2).OpenDispute(1, "ipfs://evidence");

      await expect(
        marketplace.connect(addr1).ChallengeDispute(1, "ipfs://counter-evidence")
      ).to.emit(marketplace, "DisputeChallenged");

      const item = await marketplace.items(1);
      expect(item.NFTstate).to.equal(7n); // 7 = Challenged
    });

    it("Should settle in the seller's favor for RejectReceiving", async function () {
      await marketplace.connect(addr2).OpenDispute(1, "ipfs://evidence");

      const balanceBefore = await ethers.provider.getBalance(addr1.address);

      await expect(marketplace.connect(arbitrator).DisputeFinalDecision(1, 0)) // 0 = RejectReceiving
        .to.emit(marketplace, "DisputeSettlement")
        .withArgs(addr1.address, await nft.getAddress(), ethers.ZeroAddress, 1n, 0n);

      const balanceAfter = await ethers.provider.getBalance(addr1.address);
      expect(balanceAfter).to.equal(balanceBefore + 2n * price);
      expect(await nft.ownerOf(1)).to.equal(addr1.address);
    });

    it("Should settle in the buyer's favor and burn the NFT for DamagedItem", async function () {
      await marketplace.connect(addr2).OpenDispute(1, "ipfs://evidence");

      const balanceBefore = await ethers.provider.getBalance(addr2.address);

      await marketplace.connect(arbitrator).DisputeFinalDecision(1, 1); // 1 = DamagedItem

      const balanceAfter = await ethers.provider.getBalance(addr2.address);
      expect(balanceAfter).to.equal(balanceBefore + 2n * price);
      expect(await nft.ownerOf(1)).to.equal("0x000000000000000000000000000000000000dEaD");
    });

    it("Should settle in the buyer's favor and return the NFT for NotDelivered", async function () {
      await marketplace.connect(addr2).OpenDispute(1, "ipfs://evidence");

      const balanceBefore = await ethers.provider.getBalance(addr2.address);

      await marketplace.connect(arbitrator).DisputeFinalDecision(1, 2); // 2 = NotDelivered

      const balanceAfter = await ethers.provider.getBalance(addr2.address);
      expect(balanceAfter).to.equal(balanceBefore + 2n * price);
      expect(await nft.ownerOf(1)).to.equal(addr1.address);
    });
  });
});