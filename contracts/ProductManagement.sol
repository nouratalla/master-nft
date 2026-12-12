// SPDX-License-Identifier: MIT
pragma solidity ^0.8.4;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Marketplace is ReentrancyGuard {

    uint public DeliveryDuration;
    uint public RedemptionPeriod;
    address payable public immutable MarketplaceOwner;
    address public arbitrator;
    uint public immutable feePercent;
    uint public itemCount;


    struct Item {
        uint itemId;
        IERC721 nft;
        uint tokenId;
        uint price;
        uint SellingTime;
        uint DeliveryStartTime;
        address payable seller;
        address redeemer;
        bool sold;
        bool redeemed;
        bool disputed;
        NFTState NFTstate;
    }
    mapping(uint => Item) public items;

   
    struct Signature {
        address redeemer;
        uint itemId;
        IERC721 nft;
        uint tokenId;
        string message;
        bytes sig;
    }
    mapping(uint => Signature) public signatures;

    mapping(uint => bool) public valueClaimed;
    mapping(uint => string) public opennedDisputeIPFS;
    mapping(uint => string) public challengedDisputeIPFS;


    enum NFTState { UnListed, Listed, Purchased, RedeemInitiated, EnRoute, Delivered, Disputed, Challenged }
    /*
        0: UnListed — Not active in marketplace
        1: Listed — Available for purchase
        2: Purchased — Buyer paid; escrow holds funds
        3: RedeemInitiated — Buyer requested physical delivery
        4: EnRoute — Seller dispatched the item
        5: Delivered — Buyer confirmed receipt
        6: Disputed — Buyer flagged a problem
        7: Challenged — Seller contested the buyer's dispute
    */
    enum DisputeDecision { RejectReceiving, DamagedItem, NotDelivered }
    /*
        0: RejectReceiving — Buyer wrongfully refused item or seller invalid claim
        1: DamagedItem — Item arrived damaged
        2: NotDelivered — Item never arrived
    */
    DisputeDecision public Disputedecision;


    event Offered(uint itemId, address indexed nft, uint tokenId, uint price, address indexed seller);
    event Delisted(uint itemId, address indexed nft, uint tokenId, address indexed seller);
    event Bought(uint itemId, address indexed nft, uint tokenId, uint price, address indexed seller, address indexed buyer);
    event RedemptionRequest(uint itemID, address indexed nft, uint tokenId, address indexed buyer, uint redemptiontime);
    event DeliveryStarted(address indexed Seller, address indexed nft, uint tokenId, address indexed buyer, uint deliverytime);
    event DeliveryProof(address indexed Seller, address indexed nft, uint tokenId, address indexed buyer, uint deliverytime);
    event DisputeOpenned(address indexed Seller, address indexed nft, address indexed Buyer, uint tokenId, string IPFShash);
    event DisputeSettlement(address indexed winner, address indexed nft, address indexed redeemer, uint tokenId, DisputeDecision _decision);
    event SignatureStorage(address indexed verifiedAddress, address indexed redeemer, address indexed nft, uint tokenId, string message, bytes signature);
    event DisputeChallenged(address indexed Seller, address indexed nft, address indexed Buyer, uint tokenId, string IPFShash);

    constructor(uint _feePercent, uint _DeliveryDuration, uint _RedemptionPeriod, address _arbitrator) {
        DeliveryDuration = _DeliveryDuration * 1 days;
        RedemptionPeriod = _RedemptionPeriod * 1 days;
        MarketplaceOwner = payable(msg.sender);
        require(_arbitrator != address(0), "Arbitrator address cannot be zero");
        arbitrator = _arbitrator;
        feePercent = _feePercent;
    }

    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }

    function getArbitratorAddress() public view returns (address) {
        return arbitrator;
    }

    //This runs when a seller wants to put their healthcare product NFT up for sale
    function makeItem(IERC721 _nft, uint _tokenId, uint _price) external payable nonReentrant {
        uint securitydeposit = _price;
        //Check the price is greater than zero.
        require(_price > 0, "Price must be greater than zero");
        //Check the seller sent enough ETH to cover a security deposit (equal to the price)
        require(msg.value >= securitydeposit, "not enough Ether to cover the security deposit");

        //Increase the total item count by one (this becomes the new item's ID)
        itemCount++;

        //Move the security deposit into the contract's balance
        payable(address(this)).call{value: _price}("");

        //Move the NFT itself from the seller's wallet into the contract (it stays locked there until sold or delisted)
        _nft.transferFrom(msg.sender, address(this), _tokenId);

        //Save all these details in the items storage
        items[itemCount] = Item(
            itemCount, _nft, _tokenId, _price, 99999999999, 99999999999,
            payable(msg.sender), address(0), false, false, false, NFTState.Listed
        );

        //Announce that a new item was listed
        emit Offered(itemCount, address(_nft), _tokenId, _price, msg.sender);
    }


    //Lets a seller cancel their listing, as long as nobody has bought it yet
    function delistItem(uint _itemId) external payable nonReentrant {
        Item storage item = items[_itemId];
        //Check the caller is actually the original seller
        require(msg.sender == item.seller, "Only the seller of the item can delist it");
        //Check the item hasn't already been sold
        require(!item.sold, "The item is already sold and cannot be delisted");

        //Return the NFT back to the seller's wallet
        item.nft.transferFrom(address(this), msg.sender, item.tokenId);
        //Mark the item's status as "UnListed.
        item.NFTstate = NFTState.UnListed;
        //Return the seller's original security deposit
        payable(msg.sender).transfer(item.price);

        //Announce that the item was delisted 
        emit Delisted(item.itemId, address(item.nft), item.tokenId, item.seller);
    }

    //This runs when a buyer clicks "Buy" on a listed item
    function purchaseItem(uint _itemId) external payable nonReentrant {
        //Calculate the total price the buyer owes (item price + marketplace fee)
        uint _totalPrice = getTotalPrice(_itemId);
        Item storage item = items[_itemId];
        //Check the item ID is real
        require(_itemId > 0 && _itemId <= itemCount, "item doesn't exist");
        //Check the buyer sent enough ETH to cover that total price
        require(msg.value >= _totalPrice, "not enough ether to cover item price");
        //Check the item hasn't already been sold
        require(!item.sold, "item already sold");
        //Check the seller isn't buying their own item
        require(msg.sender != item.seller, "The item seller cannot purchase his/her own item");

        //Keep the item's price locked inside the contract (as security, in case of a dispute later)
        payable(address(this)).call{value: item.price}("");
        //Send the marketplace's fee portion straight to the marketplace owner
        MarketplaceOwner.transfer(_totalPrice - item.price);

        //Mark the item as sold
        item.sold = true;
        //Transfer the NFT from the contract to the buyer's wallet
        item.nft.transferFrom(address(this), msg.sender, item.tokenId);
        //Update the item's status to "Purchased" and record the time of sale
        item.NFTstate = NFTState.Purchased;
        item.SellingTime = block.timestamp;

        //Announce the purchase
        emit Bought(_itemId, address(item.nft), item.tokenId, item.price, item.seller, msg.sender);
    }


    //helper function to calculate the total price of an item, including the marketplace fee
    function getTotalPrice(uint _itemId) view public returns (uint) {
        return (items[_itemId].price * (100 + feePercent)) / 100;
    }


    function ClaimNFTValue(uint _itemCount) public {
        Item storage item = items[_itemCount];
        //Check the caller is the original seller
        require(msg.sender == item.seller, "Only the seller of this NFT can claim its value");
        //Check the value hasn't already been claimed once before
        require(!valueClaimed[item.itemId], "The value of the NFT has already been claimed");
        //Check that either the redemption window has closed, or delivery was already confirmed successful
        require(
            block.timestamp > item.SellingTime + RedemptionPeriod || item.NFTstate == NFTState.Delivered,
            "The value of the NFT can only be claimed if the redemption period is over"
        );
        //Check there's no active dispute (disputes are handled separately by the arbitrator)
        require(!item.disputed, "If there is a dispute, the value of the NFT will be handled by the arbitrator");

        //Send the seller double the item's price  this is their original sale price + the security deposit they locked in back when they listed the item
        payable(msg.sender).transfer(2 * item.price);

        //Mark the value as claimed, so this can't be run twice
        valueClaimed[item.itemId] = true;
    }

    //This runs when a buyer, who already owns the NFT, says: "I want the real physical product delivered now, not just the digital token"
    function RedeemNFT(uint _itemCount) external payable {
        Item storage item = items[_itemCount];
        //Check the caller actually owns the NFT right now
        require(msg.sender == item.nft.ownerOf(item.tokenId), "Only the current owner of the NFT is allowed to redeem it");
        //Check it hasn't already been redeemed before
        require(!item.redeemed, "This NFT has already been successfully redeemed");
        //Check the redemption window hasn't expired
        require(block.timestamp <= item.SellingTime + RedemptionPeriod, "Cannot redeem the NFT as the redemption period is over");
        //Check the buyer sent enough ETH to cover a second security deposit
        require(msg.value >= item.price, "Not enough Ether to cover the security deposit");

        //Record who's redeeming it
        item.redeemer = msg.sender;
        //Start the delivery countdown clock
        item.DeliveryStartTime = block.timestamp;
        //Update the item's status to "RedeemInitiated"
        item.NFTstate = NFTState.RedeemInitiated;
        //Move the NFT from the buyer back into the contract (held safely during delivery)
        item.nft.transferFrom(msg.sender, address(this), item.tokenId);
        //Move the buyer's deposit into the contract's balance
        payable(address(this)).call{value: item.price}("");

        //Announce the redemption request
        emit RedemptionRequest(_itemCount, address(item.nft), item.tokenId, msg.sender, block.timestamp);
    }

    //This runs when a seller says: "I'm now on my way to deliver this product to the buyer"
    function startDelivery(uint _itemCount) public {
        Item storage item = items[_itemCount];
        //Check the caller is actually the seller of this item
        require(msg.sender == item.seller, "Only the NFT seller can initiate the delivery process");
        //Check the buyer already redeemed the NFT (delivery can't start before that)
        require(item.NFTstate == NFTState.RedeemInitiated, "The buyer should initiate NFT redemption first or the delivery process has already started");
        //Check the delivery deadline hasn't already passed
        require(block.timestamp < item.DeliveryStartTime + DeliveryDuration, "Can't start delivery after the specified delivery duration");

        //Update the item's status to "EnRoute" (out for delivery)
        item.NFTstate = NFTState.EnRoute;

        //Announce that delivery has started
        emit DeliveryStarted(msg.sender, address(item.nft), item.tokenId, item.nft.ownerOf(item.tokenId), block.timestamp);
    }

    /*
        When the buyer receives their product in person,
        instead of trusting a paper signature, 
        they digitally sign a text message using their wallet's private key 
     */
    function isValidSignature(string memory message, uint8 v, bytes32 r, bytes32 s) public pure returns (address signer) {
        string memory header = "\x19Ethereum Signed Message:\n000000";
        uint256 lengthOffset;
        uint256 length;
        assembly {
            length := mload(message)
            lengthOffset := add(header, 57)
        }
        require(length <= 999999);
        uint256 lengthLength = 0;
        uint256 divisor = 100000;
        while (divisor != 0) {
            uint256 digit = length / divisor;
            if (digit == 0) {
                if (lengthLength == 0) {
                    divisor /= 10;
                    continue;
                }
            }
            lengthLength++;
            length -= digit * divisor;
            divisor /= 10;
            digit += 0x30;
            lengthOffset++;
            assembly {
                mstore8(lengthOffset, digit)
            }
        }
        if (lengthLength == 0) {
            lengthLength = 1 + 0x19 + 1;
        } else {
            lengthLength += 1 + 0x19;
        }
        assembly {
            mstore(header, lengthLength)
        }
        bytes32 check = keccak256(abi.encodePacked(header, message));
        return ecrecover(check, v, r, s);
    }

    /*
        Once the buyer signs their confirmation message off-chain (outside the blockchain, just using their wallet), 
        the seller submits that signature so it's permanently recorded on-chain as proof
     */
    function storeSignatures(string memory message, uint8 v, bytes32 r, bytes32 s, bytes memory sig, uint _itemCount) public {
        Item storage item = items[_itemCount];
        require(isValidSignature(message, v, r, s) == item.redeemer, "Invalid signature");
        require(msg.sender == item.seller, "Only the seller of the item can store signatures");

        signatures[_itemCount] = Signature(item.redeemer, item.itemId, item.nft, item.tokenId, message, sig);

        emit SignatureStorage(isValidSignature(message, v, r, s), item.redeemer, address(item.nft), item.tokenId, message, sig);
    }

    /*
        This is the final step of delivery
        the seller declares "delivery complete" 
        but only if the correct proof already exists
    */
    
    function ProofOfDelivery(uint _itemCount) public {
        Item storage item = items[_itemCount];
        Signature storage signature = signatures[_itemCount];
        require(msg.sender == item.seller, "Only the NFT seller is allowed to execute this function");
        require(item.NFTstate == NFTState.EnRoute, "Cannot run this function as the item is still not out for delivery");
        require(block.timestamp < item.DeliveryStartTime + DeliveryDuration, "Can't end delivery after the specified delivery duration");
        require(signature.redeemer == item.redeemer, "The seller cannot prove delivery without the signature of the buyer");

        item.NFTstate = NFTState.Delivered;
        item.redeemed = true;

        emit DeliveryProof(msg.sender, address(item.nft), item.tokenId, item.nft.ownerOf(item.tokenId), block.timestamp);
    }

    function OpenDispute(uint _itemCount, string memory _IPFShash) public {
        Item storage item = items[_itemCount];
        //Check the caller is really the buyer/redeemer of this item
        require(msg.sender == item.redeemer, "Only the redeemer of the NFT can execute this function");
        //Check the item hasn't already been marked "Delivered" (can't dispute something already confirmed successful)
        require(item.NFTstate != NFTState.Delivered, "Cannot open a dispute if the item has already been delivered successfully");
        //Check the redemption window hasn't expired
        require(block.timestamp <= item.SellingTime + RedemptionPeriod, "Cannot open a dispute if the redemption period is over");

        //Mark the item as disputed
        item.disputed = true;
        //Update the item's status to Disputed
        item.NFTstate = NFTState.Disputed;
        opennedDisputeIPFS[item.tokenId] = _IPFShash;

        emit DisputeOpenned(item.seller, address(item.nft), item.nft.ownerOf(item.tokenId), item.tokenId, _IPFShash);
    }

    function ChallengeDispute(uint _itemCount, string memory _IPFShash) public {
        Item storage item = items[_itemCount];
        require(msg.sender == item.seller, "Only the seller of the item can execute this function");
        require(item.NFTstate != NFTState.Delivered, "Cannot open a dispute if the item has already been delivered successfully");
        require(block.timestamp <= item.SellingTime + RedemptionPeriod, "Cannot open a dispute if the redemption period is over");
        require(item.disputed, "Only disputed items can be challenged");
        require(item.NFTstate != NFTState.Challenged, "This dispute has already been challenged");

        item.NFTstate = NFTState.Challenged;
        challengedDisputeIPFS[item.tokenId] = _IPFShash;

        emit DisputeChallenged(item.seller, address(item.nft), item.nft.ownerOf(item.tokenId), item.tokenId, _IPFShash);
    }

    function getopenneddisputeIPFS(uint _itemId) view public returns (string memory) {
        return (opennedDisputeIPFS[_itemId]);
    }

    function getchallengeddisputeIPFS(uint _itemId) view public returns (string memory) {
        return (challengedDisputeIPFS[_itemId]);
    }
    

    function DisputeFinalDecision(uint _itemCount, DisputeDecision _decision) public {
        Item storage item = items[_itemCount];
        address _winner;
        require(msg.sender == arbitrator, "Only the arbitrator is allowed to run this function and settle a dispute");
        require(item.disputed || item.NFTstate == NFTState.Challenged, "The item has not been disputed or challenged yet");

        if (_decision == DisputeDecision.RejectReceiving) {
            _winner = item.seller;
            payable(_winner).transfer(2 * item.price);
            valueClaimed[item.itemId] = true;
            item.nft.transferFrom(address(this), _winner, item.tokenId);
            item.redeemer = address(0);
            item.sold = false;
            item.redeemed = false;
            item.disputed = false;
        }

        if (_decision == DisputeDecision.DamagedItem) {
            _winner = item.redeemer;
            payable(_winner).transfer(2 * item.price);
            item.disputed = false;
            item.nft.transferFrom(address(this), address(0x000000000000000000000000000000000000dEaD), item.tokenId);
        }

        if (_decision == DisputeDecision.NotDelivered) {
            _winner = item.redeemer;
            payable(_winner).transfer(2 * item.price);
            item.nft.transferFrom(address(this), item.seller, item.tokenId);
        }

        emit DisputeSettlement(_winner, address(item.nft), item.redeemer, item.tokenId, _decision);
    }


}


