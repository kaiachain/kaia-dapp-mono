// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title  CareWithShare
 * @notice Decentralized charity crowdfunding platform on Kaia, modeled after
 *         GoFundMe. Anyone can create a campaign, supporters contribute KAIA,
 *         the creator (or a designated beneficiary) can withdraw funds only once
 *         the funding goal is met, and contributors can claim refunds if the goal
 *         is not reached by the deadline or the campaign is cancelled.
 * @dev    Factory contract. Each campaign is deployed as its own {Campaign}
 *         contract so funds are isolated per campaign.
 */
contract CareWithShare {
    struct CampaignInfo {
        address campaign;
        address creator;
        uint256 createdAt;
    }

    /// @notice Every campaign ever created, in creation order.
    address[] public campaigns;

    /// @notice Metadata about each campaign.
    mapping(address => CampaignInfo) public campaignInfo;

    /// @notice Campaigns grouped by their creator.
    mapping(address => address[]) public campaignsByCreator;

    event CampaignCreated(
        address indexed campaign,
        address indexed creator,
        string title,
        uint256 goal,
        uint256 deadline
    );

    /**
     * @notice Create a new fundraising campaign. Deploys a dedicated {Campaign}.
     * @param title       Short, human readable campaign name.
     * @param description Longer description of the cause.
     * @param goal        Funding goal in wei. Must be > 0.
     * @param duration    Campaign length in seconds. Must be > 0.
     * @param beneficiary Address that receives successfully raised funds.
     *                    Defaults to msg.sender when address(0) is passed.
     * @return campaignAddress The address of the newly deployed campaign.
     */
    function createCampaign(
        string calldata title,
        string calldata description,
        uint256 goal,
        uint256 duration,
        address beneficiary
    ) external returns (address campaignAddress) {
        require(goal > 0, "CareWithShare: goal is 0");
        require(duration > 0, "CareWithShare: duration is 0");

        address to = beneficiary == address(0) ? msg.sender : beneficiary;

        Campaign c = new Campaign(
            msg.sender,
            to,
            title,
            description,
            goal,
            block.timestamp + duration
        );
        campaignAddress = address(c);

        campaigns.push(campaignAddress);
        campaignInfo[campaignAddress] = CampaignInfo({
            campaign: campaignAddress,
            creator: msg.sender,
            createdAt: block.timestamp
        });
        campaignsByCreator[msg.sender].push(campaignAddress);

        emit CampaignCreated(
            campaignAddress,
            msg.sender,
            title,
            goal,
            block.timestamp + duration
        );
    }

    /// @notice Total number of campaigns created.
    function campaignCount() external view returns (uint256) {
        return campaigns.length;
    }

    /// @notice List all campaign addresses.
    function getCampaigns() external view returns (address[] memory) {
        return campaigns;
    }

    /// @notice List all campaigns created by a given address.
    function getCampaignsByCreator(address creator)
        external
        view
        returns (address[] memory)
    {
        return campaignsByCreator[creator];
    }
}

/**
 * @title  Campaign
 * @notice A single fundraising campaign. Holds contributed KAIA and enforces the
 *         funding rules: withdraw only when the goal is met, refund only when the
 *         goal is missed by the deadline or the campaign is cancelled.
 */
contract Campaign {
    enum State {
        Active,
        Successful,
        Failed,
        Cancelled
    }

    address public immutable creator;
    address public immutable beneficiary;
    string public title;
    string public description;
    uint256 public immutable goal;
    uint256 public immutable deadline;

    uint256 public totalRaised;
    uint256 public totalWithdrawn;
    bool public cancelled;

    mapping(address => uint256) public contributions;
    address[] private _contributors;
    mapping(address => bool) private _seen;

    event Contributed(address indexed contributor, uint256 amount);
    event Withdrawn(address indexed beneficiary, uint256 amount);
    event Refunded(address indexed contributor, uint256 amount);
    event Cancelled(address indexed by);

    modifier onlyCreator() {
        require(msg.sender == creator, "Campaign: not creator");
        _;
    }

    constructor(
        address creator_,
        address beneficiary_,
        string memory title_,
        string memory description_,
        uint256 goal_,
        uint256 deadline_
    ) {
        creator = creator_;
        beneficiary = beneficiary_;
        title = title_;
        description = description_;
        goal = goal_;
        deadline = deadline_;
    }

    /// @notice Contribute KAIA to the campaign while it is still active.
    function contribute() external payable {
        require(state() == State.Active, "Campaign: not active");
        require(msg.value > 0, "Campaign: zero value");

        if (!_seen[msg.sender]) {
            _seen[msg.sender] = true;
            _contributors.push(msg.sender);
        }
        contributions[msg.sender] += msg.value;
        totalRaised += msg.value;

        emit Contributed(msg.sender, msg.value);
    }

    /// @notice Current lifecycle state of the campaign.
    function state() public view returns (State) {
        if (cancelled) return State.Cancelled;
        if (totalRaised >= goal) return State.Successful;
        if (block.timestamp >= deadline) return State.Failed;
        return State.Active;
    }

    /**
     * @notice Creator withdraws raised funds. Only allowed once the funding goal
     *         has been reached. Funds are sent to the beneficiary.
     */
    function withdraw() external onlyCreator {
        require(totalRaised >= goal, "Campaign: goal not met");
        uint256 balance = address(this).balance;
        require(balance > 0, "Campaign: nothing to withdraw");

        totalWithdrawn += balance;

        (bool ok, ) = beneficiary.call{value: balance}("");
        require(ok, "Campaign: transfer failed");

        emit Withdrawn(beneficiary, balance);
    }

    /**
     * @notice Contributor reclaims their funds. Allowed when the deadline has
     *         passed without reaching the goal, or when the campaign is cancelled.
     */
    function refund() external {
        State s = state();
        require(
            s == State.Failed || s == State.Cancelled,
            "Campaign: refund unavailable"
        );

        uint256 amount = contributions[msg.sender];
        require(amount > 0, "Campaign: no contribution");

        contributions[msg.sender] = 0;
        totalRaised -= amount;

        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Campaign: transfer failed");

        emit Refunded(msg.sender, amount);
    }

    /// @notice Creator cancels an active campaign, unlocking refunds.
    function cancel() external onlyCreator {
        require(state() == State.Active, "Campaign: not active");
        cancelled = true;
        emit Cancelled(msg.sender);
    }

    /// @notice List of all addresses that have contributed.
    function getContributors() external view returns (address[] memory) {
        return _contributors;
    }
}
